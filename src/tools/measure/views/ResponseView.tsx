import { Card, Empty, Flex, Segmented, Select, Table, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';

import {
  frequencyAxis,
  frequencyTooltip,
  onLogX,
} from '../../manual/chartHelpers';
import { TOLERANCE_COLOR } from '../../rta/colors';
import { TARGET_PRESETS, targetShape } from '../../rta/dsp/target';
import { useAppDispatch } from '../../rta/hooks';
import { useMeasureState } from '../audio/measureContext';
import {
  frequencyResponse,
  Point,
  RESPONSE_WINDOWS,
  SMOOTHINGS,
  windowLowLimit,
} from '../dsp/response';
import {
  fitReference,
  IReferenceFit,
  REFERENCE_RANGE,
  referencePoints,
} from '../dsp/reference';
import { useMeasureSettings } from '../hooks';
import { ReferenceCurve, setMeasure } from '../slice';
import { memoByResponse } from './measured';

const { Paragraph, Text } = Typography;

const responseOf = memoByResponse<Point[]>();

const REFERENCE_OPTIONS: { value: ReferenceCurve; label: string }[] = [
  { value: 'off', label: 'No reference' },
  { value: 'flat', label: TARGET_PRESETS.flat.name },
  { value: 'studio', label: TARGET_PRESETS.studio.name },
  { value: 'house', label: TARGET_PRESETS.house.name },
];

const TOLERANCES = [1, 2, 3, 6];

const REFERENCE_COLOR = 'var(--sl-text-secondary)';

interface IFitRow extends IReferenceFit {
  id: number;
  name: string;
  color: string;
}

/** The frequency response of every visible measurement */
const ResponseView: React.FC = () => {
  const dispatch = useAppDispatch();
  const { windowMs, smoothing, reference, tolerance } = useMeasureSettings();
  const { measurements } = useMeasureState();
  const visible = measurements.filter((m) => m.visible);
  const lowLimit = windowLowLimit(windowMs);
  const preset = reference === 'off' ? null : TARGET_PRESETS[reference];

  const responses = useMemo(
    () =>
      visible.map((m) => ({
        m,
        points: responseOf(m, `${windowMs}/${smoothing}`, () =>
          frequencyResponse(m.ir, m.peak, m.sampleRate, windowMs, smoothing),
        ),
      })),
    [visible, windowMs, smoothing],
  );

  // A gated window can't see below its low limit, so the reference starts there
  const referenceLow = Math.max(REFERENCE_RANGE.low, lowLimit);
  const fits = useMemo<IFitRow[]>(() => {
    if (!preset) return [];
    const shape = (f: number) => targetShape(f, preset);
    return responses.map(({ m, points }) => ({
      id: m.id,
      name: m.name,
      color: m.color,
      ...fitReference(points, shape, tolerance, referenceLow),
    }));
  }, [responses, preset, tolerance, referenceLow]);

  const options = useMemo<Highcharts.Options>(() => {
    const series: Highcharts.SeriesOptionsType[] = [];
    // The reference lines up with the first visible measurement
    if (preset && responses.length) {
      const shape = (f: number) => targetShape(f, preset);
      const line = referencePoints(
        responses[0].points.map(([f]) => f),
        shape,
        fits[0].offset,
        referenceLow,
      );
      series.push(
        {
          type: 'arearange',
          name: `±${tolerance} dB`,
          color: TOLERANCE_COLOR,
          fillColor: TOLERANCE_COLOR,
          lineWidth: 0,
          enableMouseTracking: false,
          zIndex: 0,
          data: onLogX(line).map(([x, y]) => [x, y - tolerance, y + tolerance]),
        },
        {
          type: 'line',
          name: preset.name,
          color: REFERENCE_COLOR,
          dashStyle: 'Dash',
          lineWidth: 1.5,
          zIndex: 1,
          data: onLogX(line),
        },
      );
    }
    responses.forEach(({ m, points }) =>
      series.push({
        type: 'line',
        name: m.name,
        color: m.color,
        zIndex: 2,
        data: onLogX(points),
      }),
    );
    return {
      chart: { height: 440, animation: false, zooming: { type: 'xy' } },
      exporting: { enabled: false },
      xAxis: frequencyAxis({
        plotBands:
          lowLimit > 20
            ? [
                {
                  from: Math.log10(20),
                  to: Math.log10(lowLimit),
                  color: 'var(--sl-tolerance)',
                  label: {
                    text: 'Too low for this window',
                    style: { color: 'var(--sl-text-tertiary)' },
                  },
                },
              ]
            : [],
      }),
      yAxis: { title: { text: 'Level (dB)' }, tickInterval: 6, minRange: 30 },
      tooltip: frequencyTooltip,
      legend: { enabled: false },
      plotOptions: { series: { animation: false } },
      series,
    };
  }, [responses, fits, preset, tolerance, lowLimit, referenceLow]);

  return (
    <Card
      size="small"
      title="Frequency response"
      extra={
        <Flex gap="small" wrap>
          <Segmented<number>
            size="small"
            value={windowMs}
            options={RESPONSE_WINDOWS}
            onChange={(value) => dispatch(setMeasure({ windowMs: value }))}
          />
          <Select<number>
            size="small"
            value={smoothing}
            style={{ width: 110 }}
            options={SMOOTHINGS.map((n) => ({
              value: n,
              label: n ? `1/${n} octave` : 'No smoothing',
            }))}
            onChange={(value) => dispatch(setMeasure({ smoothing: value }))}
          />
          <Select<ReferenceCurve>
            size="small"
            value={reference}
            style={{ width: 160 }}
            options={REFERENCE_OPTIONS}
            onChange={(value) => dispatch(setMeasure({ reference: value }))}
          />
          {preset && (
            <Select<number>
              size="small"
              value={tolerance}
              style={{ width: 80 }}
              options={TOLERANCES.map((n) => ({ value: n, label: `±${n} dB` }))}
              onChange={(value) => dispatch(setMeasure({ tolerance: value }))}
            />
          )}
        </Flex>
      }
    >
      {visible.length ? (
        <HighchartsReact highcharts={Highcharts} options={options} />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure to see the frequency response here."
          style={{ padding: 48 }}
        />
      )}
      {preset && fits.length > 0 && (
        <>
          <Table<IFitRow>
            size="small"
            rowKey="id"
            pagination={false}
            style={{ margin: '12px 0' }}
            dataSource={fits}
            columns={[
              {
                title: 'Measurement',
                render: (_, row) => (
                  <Text>
                    <span style={{ color: row.color }}>●</span> {row.name}
                  </Text>
                ),
              },
              {
                title: `Within ±${tolerance} dB`,
                render: (_, row) => `${Math.round(row.within * 100)} %`,
              },
              {
                title: 'RMS off',
                render: (_, row) => `${row.rms.toFixed(1)} dB`,
              },
            ]}
          />
          <Paragraph type="secondary" style={{ fontSize: 13 }}>
            {preset.description} The dashed line is lined up with{' '}
            {responses[0].m.name} by its average level from 500 Hz to 2 kHz, and
            the table compares each measurement from {Math.round(referenceLow)}{' '}
            Hz to 16 kHz after lining it up the same way.
          </Paragraph>
        </>
      )}
      <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
        The room window keeps 500 ms of the room&apos;s sound, what you hear at
        the seat. A short window keeps only the sound that arrives before the
        first reflection, so it shows the speaker itself, but only above 1000 ÷
        window ms Hz: 200 Hz for 5 ms. Levels are relative: the same sweep level
        and mic volume give comparable curves.
      </Paragraph>
    </Card>
  );
};

export default ResponseView;
