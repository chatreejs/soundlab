import {
  faCopy,
  faDownload,
  faFilter,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Input,
  InputNumber,
  Row,
  Select,
  Switch,
  Table,
  Typography,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { Highcharts } from '@components';
import { downloadFile } from '@utils';

import {
  frequencyAxis,
  frequencyTooltip,
  onLogX,
} from '../manual/chartHelpers';
import { useMeasureState } from '../measure/audio/measureContext';
import { fitReference } from '../measure/dsp/reference';
import { frequencyResponse } from '../measure/dsp/response';
import { MEASURE_PATH } from '../measure/paths';
import { memoByResponse } from '../measure/views/measured';
import ToolHeader from '../rta/components/ToolHeader';
import { TARGET_PRESETS, targetShape } from '../rta/dsp/target';
import { useAppDispatch } from '../rta/hooks';
import { EXPORT_FORMATS, ExportFormat, exportFilters } from './dsp/exports';
import { filtersDb, IPeakingFilter } from './dsp/peaking';
import { DEFAULT_SUGGEST, Point, preamp, suggestFilters } from './dsp/suggest';
import { useEqSettings } from './hooks';
import { EqTarget, setEq } from './slice';

const { Paragraph, Text } = Typography;

/** The room's sound at the seat, as Measure's room window shows it */
const WINDOW_MS = 500;
/** Narrow enough to see a room mode, wide enough to skip tiny ripples */
const SMOOTHING = 12;

const responseOf = memoByResponse<Point[]>();

const TARGETS: EqTarget[] = ['flat', 'studio', 'house'];
const LOWS = [20, 30, 40, 60, 80];
const HIGHS = [200, 300, 500, 1000, 20000];
const SAMPLE_RATES = [44100, 48000, 96000];

const BEFORE_COLOR = 'var(--sl-text-tertiary)';
const TARGET_COLOR = 'var(--sl-text-secondary)';
const EQ_COLOR = 'var(--sl-zone-near)';

const hz = (f: number) =>
  f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${f} Hz`;

interface IFilterRow extends IPeakingFilter {
  index: number;
}

/**
 * Parametric EQ filters that bring a measurement from Measure closer to a
 * target curve, with the response before and after, and the filters to copy
 * into an EQ program or a DSP.
 */
const EqPage: React.FC = () => {
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const settings = useEqSettings();
  const { target, low, high, maxFilters, boost, maxBoost, format, sampleRate } =
    settings;
  const { measurements } = useMeasureState();
  const [chosen, setChosen] = useState<number | null>(null);
  const measurement =
    measurements.find((m) => m.id === chosen) ?? measurements.at(-1);
  const preset = TARGET_PRESETS[target];

  const result = useMemo(() => {
    if (!measurement) return null;
    const points = responseOf(measurement, `${WINDOW_MS}/${SMOOTHING}`, () =>
      frequencyResponse(
        measurement.ir,
        measurement.peak,
        measurement.sampleRate,
        WINDOW_MS,
        SMOOTHING,
      ),
    );
    const shape = (f: number) => targetShape(f, preset);
    // Lined up by the mean level from 500 Hz to 2 kHz, as on the Response page
    const { offset } = fitReference(points, shape, 3);
    const goal: Point[] = points.map(([f]) => [f, shape(f) + offset]);
    const filters = suggestFilters(points, goal, {
      ...DEFAULT_SUGGEST,
      low,
      high,
      maxFilters,
      maxBoost: boost ? maxBoost : 0,
    });
    const curve: Point[] = points.map(([f]) => [f, filtersDb(filters, f)]);
    const after: Point[] = points.map(([f, db], i) => [f, db + curve[i][1]]);
    return {
      points,
      goal,
      filters,
      curve,
      after,
      preamp: preamp(filters, points),
    };
  }, [measurement, preset, low, high, maxFilters, boost, maxBoost]);

  const options = useMemo<Highcharts.Options>(() => {
    if (!result || !measurement) return {};
    const outside = [
      ...(low > 20 ? [{ from: 20, to: low }] : []),
      ...(high < 20000 ? [{ from: high, to: 20000 }] : []),
    ];
    return {
      chart: { height: 440, animation: false, zooming: { type: 'xy' } },
      exporting: { enabled: false },
      xAxis: frequencyAxis({
        plotBands: outside.map(({ from, to }) => ({
          from: Math.log10(from),
          to: Math.log10(to),
          color: 'var(--sl-tolerance)',
        })),
      }),
      yAxis: [
        { title: { text: 'Level (dB)' }, tickInterval: 6, minRange: 30 },
        {
          title: { text: 'EQ (dB)' },
          opposite: true,
          gridLineWidth: 0,
          softMin: -12,
          softMax: 6,
          tickInterval: 3,
        },
      ],
      tooltip: frequencyTooltip,
      legend: { enabled: true },
      plotOptions: { series: { animation: false } },
      series: [
        {
          type: 'line',
          name: 'Before',
          color: BEFORE_COLOR,
          lineWidth: 1.25,
          data: onLogX(result.points),
        },
        {
          type: 'line',
          name: preset.name,
          color: TARGET_COLOR,
          dashStyle: 'Dash',
          lineWidth: 1.5,
          data: onLogX(result.goal),
        },
        {
          type: 'line',
          name: 'After',
          color: measurement.color,
          data: onLogX(result.after),
        },
        {
          type: 'line',
          name: 'EQ',
          color: EQ_COLOR,
          yAxis: 1,
          data: onLogX(result.curve),
        },
      ],
    };
  }, [result, measurement, preset, low, high]);

  const exported = result
    ? exportFilters(format, result.filters, result.preamp, sampleRate)
    : '';
  const file = EXPORT_FORMATS.find((f) => f.value === format)!;

  const set = (patch: Parameters<typeof setEq>[0]) => dispatch(setEq(patch));

  const header = (
    <ToolHeader
      icon={<FontAwesomeIcon icon={faFilter} />}
      name="EQ suggestions"
    />
  );

  if (!measurement || !result) {
    return (
      <>
        {header}
        <Card size="small">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <>
                Measure your speakers at the seat first, in{' '}
                <Link to={MEASURE_PATH}>Measure</Link>. This page then suggests
                the EQ filters for that measurement.
              </>
            }
            style={{ padding: 48 }}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      {header}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={17}>
          <Flex vertical gap="middle">
            <Card size="small" title="Before and after">
              <HighchartsReact highcharts={Highcharts} options={options} />
              <Paragraph
                type="secondary"
                style={{ fontSize: 13, marginBottom: 0 }}
              >
                Grey is the measurement, the dashed line the target and the
                colored line the measurement with the filters. The EQ line uses
                the scale on the right. The target is lined up by the average
                level from 500 Hz to 2 kHz, and the filters only work inside the
                range that isn&apos;t shaded.
              </Paragraph>
            </Card>
            <Card size="small" title="Filters">
              {result.filters.length ? (
                <Table<IFilterRow>
                  size="small"
                  rowKey="index"
                  pagination={false}
                  dataSource={result.filters.map((f, index) => ({
                    ...f,
                    index,
                  }))}
                  columns={[
                    { title: '#', render: (_, row) => row.index + 1 },
                    { title: 'Type', render: () => 'Peaking' },
                    {
                      title: 'Frequency',
                      render: (_, row) => `${row.frequency.toFixed(1)} Hz`,
                    },
                    {
                      title: 'Gain',
                      render: (_, row) => `${row.gain.toFixed(1)} dB`,
                    },
                    { title: 'Q', render: (_, row) => row.q.toFixed(2) },
                  ]}
                />
              ) : (
                <Text type="secondary">
                  Nothing to fix: no peak inside the range is more than{' '}
                  {DEFAULT_SUGGEST.threshold} dB above the target.
                </Text>
              )}
              {result.preamp < 0 && (
                <Paragraph style={{ margin: '12px 0 0' }}>
                  Set the preamp to <Text strong>{result.preamp} dB</Text>, so
                  the boosts can&apos;t clip.
                </Paragraph>
              )}
            </Card>
          </Flex>
        </Col>
        <Col xs={24} xl={7}>
          <Flex vertical gap="middle">
            <Card size="small" title="Settings">
              <Flex vertical gap="middle">
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Measurement
                  </Text>
                  <Select<number>
                    value={measurement.id}
                    style={{ width: '100%' }}
                    options={measurements.map((m) => ({
                      value: m.id,
                      label: m.name,
                    }))}
                    onChange={setChosen}
                  />
                </div>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Target
                  </Text>
                  <Select<EqTarget>
                    value={target}
                    style={{ width: '100%' }}
                    options={TARGETS.map((t) => ({
                      value: t,
                      label: TARGET_PRESETS[t].name,
                    }))}
                    onChange={(value) => set({ target: value })}
                  />
                </div>
                <Row gutter={8}>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      From
                    </Text>
                    <Select<number>
                      value={low}
                      style={{ width: '100%' }}
                      options={LOWS.map((f) => ({ value: f, label: hz(f) }))}
                      onChange={(value) => set({ low: value })}
                    />
                  </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Up to
                    </Text>
                    <Select<number>
                      value={high}
                      style={{ width: '100%' }}
                      options={HIGHS.map((f) => ({ value: f, label: hz(f) }))}
                      onChange={(value) => set({ high: value })}
                    />
                  </Col>
                </Row>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Most filters
                  </Text>
                  <InputNumber<number>
                    min={1}
                    max={10}
                    value={maxFilters}
                    style={{ width: '100%' }}
                    onChange={(value) => value && set({ maxFilters: value })}
                  />
                </div>
                <Flex align="center" gap="small" wrap>
                  <Switch
                    size="small"
                    checked={boost}
                    onChange={(checked) => set({ boost: checked })}
                  />
                  <Text>Allow boosts, up to</Text>
                  <InputNumber<number>
                    size="small"
                    min={1}
                    max={6}
                    value={maxBoost}
                    disabled={!boost}
                    suffix="dB"
                    style={{ width: 80 }}
                    onChange={(value) => value && set({ maxBoost: value })}
                  />
                </Flex>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Cuts only by default. A dip in the bass is usually the room
                  canceling the sound at your seat, and boosting it only makes
                  the amplifier work harder. Fix dips by moving the seat or the
                  speakers.
                </Text>
              </Flex>
            </Card>
            <Card size="small" title="Export">
              <Flex vertical gap="small">
                <Flex gap="small">
                  <Select<ExportFormat>
                    value={format}
                    style={{ flex: 1 }}
                    options={EXPORT_FORMATS.map(({ value, label }) => ({
                      value,
                      label,
                    }))}
                    onChange={(value) => set({ format: value })}
                  />
                  {format === 'minidsp' && (
                    <Select<number>
                      value={sampleRate}
                      style={{ width: 110 }}
                      options={SAMPLE_RATES.map((rate) => ({
                        value: rate,
                        label: `${rate / 1000} kHz`,
                      }))}
                      onChange={(value) => set({ sampleRate: value })}
                    />
                  )}
                </Flex>
                <Input.TextArea
                  readOnly
                  value={exported}
                  autoSize={{ minRows: 4, maxRows: 12 }}
                  style={{ fontFamily: 'monospace', fontSize: 12 }}
                />
                <Flex gap="small">
                  <Button
                    icon={<FontAwesomeIcon icon={faCopy} />}
                    disabled={!result.filters.length}
                    onClick={() =>
                      void navigator.clipboard
                        .writeText(exported)
                        .then(() => message.success('Copied the filters.'))
                    }
                  >
                    Copy
                  </Button>
                  <Button
                    icon={<FontAwesomeIcon icon={faDownload} />}
                    disabled={!result.filters.length}
                    onClick={() =>
                      downloadFile(exported, file.file, 'text/plain')
                    }
                  >
                    Download
                  </Button>
                </Flex>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {format === 'apo' &&
                    "Paste into Equalizer APO's config.txt, or import it into any EQ that reads its filter lines."}
                  {format === 'minidsp' &&
                    "Paste into a miniDSP's advanced biquad box, one output at a time. Pick the processor's own sample rate."}
                  {format === 'text' &&
                    'Type these into the parametric EQ of a DSP, a speaker or an audio interface.'}
                </Text>
              </Flex>
            </Card>
          </Flex>
        </Col>
      </Row>
    </>
  );
};

export default EqPage;
