import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Row,
  Segmented,
  Select,
  Table,
  Typography,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { useAppDispatch } from '../../rta/hooks';
import { useRoomState } from '../../room/hooks';
import { ROOM_PATH } from '../../room/paths';
import { setRoom } from '../../room/slice';
import { TOLERANCE_COLOR } from '../../rta/colors';
import { useMeasureState } from '../audio/measureContext';
import { studioReverbRange, studioReverbTime } from '../dsp/reference';
import { IBandDecay, reverbTimes } from '../dsp/reverb';
import { memoByResponse } from './measured';

const { Paragraph, Text } = Typography;

const bandsOf = memoByResponse<IBandDecay[]>();
const NO_BANDS: IBandDecay[] = [];

/** Points on the decay chart */
const EDC_POINTS = 600;
/** The decay chart stops here */
const EDC_FLOOR_DB = -60;

const seconds = (value: number | null) =>
  value === null ? '–' : `${value.toFixed(2)} s`;

/** T30 if the decay reached far enough, else T20 */
const bestTime = (band: IBandDecay): number | null => band.t30 ?? band.t20;

/** The reverb time to send to the room tool, the mean of 500 Hz and 1 kHz */
const midTime = (bands: IBandDecay[]): number | null => {
  const times = bands
    .filter((b) => b.center === 500 || b.center === 1000)
    .map(bestTime)
    .filter((t): t is number => t !== null);
  return times.length
    ? times.reduce((sum, t) => sum + t, 0) / times.length
    : null;
};

/** Reverb time per octave band from one measurement, and its decay curves */
const Rt60View: React.FC = () => {
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const { measurements } = useMeasureState();
  const [chosen, setChosen] = useState<number | null>(null);
  const [bandLabel, setBandLabel] = useState('1k');
  const measurement =
    measurements.find((m) => m.id === chosen) ?? measurements.at(-1);

  const bands = measurement
    ? bandsOf(measurement, 'bands', () =>
        reverbTimes(measurement.ir, measurement.peak, measurement.sampleRate),
      )
    : NO_BANDS;
  const band = bands.find((b) => b.label === bandLabel) ?? bands[0];
  const mid = midTime(bands);
  const room = useRoomState();
  const volume = room.length * room.width * room.height;
  const tm = studioReverbTime(volume);

  const timeOptions = useMemo<Highcharts.Options>(
    () => ({
      chart: { height: 280, animation: false },
      exporting: { enabled: false },
      xAxis: {
        categories: bands.map((b) => (b.center ? `${b.label} Hz` : b.label)),
      },
      yAxis: { title: { text: 'Seconds' }, min: 0, softMax: 1 },
      tooltip: { valueDecimals: 2, valueSuffix: ' s' },
      legend: { enabled: true },
      plotOptions: {
        column: { animation: false, borderWidth: 0, groupPadding: 0.15 },
      },
      series: [
        {
          type: 'arearange',
          name: 'Studio range',
          color: TOLERANCE_COLOR,
          fillColor: TOLERANCE_COLOR,
          lineWidth: 0,
          enableMouseTracking: false,
          pointPlacement: 'on',
          zIndex: 0,
          // One step per band, wide enough to sit behind its three columns
          data: bands.flatMap((b, i) => {
            const { low, high } = studioReverbRange(b.center ?? 1000, tm);
            return [
              [i - 0.45, low, high],
              [i + 0.45, low, high],
            ];
          }),
        },
        {
          type: 'line',
          name: `Studio ${tm.toFixed(2)} s`,
          color: 'var(--sl-text-secondary)',
          dashStyle: 'Dash',
          lineWidth: 1.5,
          marker: { enabled: false },
          enableMouseTracking: false,
          zIndex: 3,
          data: bands.flatMap((_, i) => [
            [i - 0.45, tm],
            [i + 0.45, tm],
          ]),
        },
        {
          type: 'column',
          name: 'EDT',
          color: CATEGORICAL_COLORS[2],
          data: bands.map((b) => b.edt),
        },
        {
          type: 'column',
          name: 'T20',
          color: CATEGORICAL_COLORS[1],
          data: bands.map((b) => b.t20),
        },
        {
          type: 'column',
          name: 'T30',
          color: CATEGORICAL_COLORS[0],
          data: bands.map((b) => b.t30),
        },
      ],
    }),
    [bands, tm],
  );

  const decayOptions = useMemo<Highcharts.Options>(() => {
    const rate = measurement?.sampleRate ?? 48000;
    const edc = band?.edc ?? new Float64Array();
    let end = edc.findIndex((v) => !(v > EDC_FLOOR_DB));
    if (end < 0) end = edc.length;
    const step = Math.max(1, Math.ceil(end / EDC_POINTS));
    const data: [number, number][] = [];
    for (let i = 0; i < end; i += step) data.push([i / rate, edc[i]]);
    const level = (value: number, text: string) => ({
      value,
      color: 'var(--sl-text-tertiary)',
      dashStyle: 'Dash' as const,
      width: 1,
      label: { text, style: { color: 'var(--sl-text-tertiary)' } },
    });
    return {
      chart: { height: 280, animation: false },
      exporting: { enabled: false },
      xAxis: { title: { text: 'Time (s)' }, min: 0, gridLineWidth: 1 },
      yAxis: {
        title: { text: 'Decay (dB)' },
        min: EDC_FLOOR_DB,
        max: 0,
        tickInterval: 10,
        plotLines: [
          level(-5, '−5'),
          level(-25, '−25: T20'),
          level(-35, '−35: T30'),
        ],
      },
      tooltip: { headerFormat: '{point.x:.3f} s<br/>', valueDecimals: 1 },
      legend: { enabled: false },
      plotOptions: { series: { animation: false } },
      series: [
        {
          type: 'line',
          name: 'Decay',
          color: measurement?.color,
          data,
        },
      ],
    };
  }, [band, measurement]);

  if (!measurement) {
    return (
      <Card size="small" title="Reverb time">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure to see the reverb time here."
          style={{ padding: 48 }}
        />
      </Card>
    );
  }

  return (
    <Flex vertical gap="middle">
      <Card
        size="small"
        title="Reverb time"
        extra={
          <Select<number>
            size="small"
            value={measurement.id}
            style={{ width: 160 }}
            options={measurements.map((m) => ({ value: m.id, label: m.name }))}
            onChange={setChosen}
          />
        }
      >
        <HighchartsReact highcharts={Highcharts} options={timeOptions} />
        <Table<IBandDecay>
          size="small"
          rowKey="label"
          pagination={false}
          dataSource={bands}
          columns={[
            {
              title: 'Band',
              render: (_, b) => (b.center ? `${b.label} Hz` : 'All'),
            },
            { title: 'EDT', render: (_, b) => seconds(b.edt) },
            { title: 'T20', render: (_, b) => seconds(b.t20) },
            { title: 'T30', render: (_, b) => seconds(b.t30) },
            {
              title: 'Above noise',
              render: (_, b) => `${Math.round(b.range)} dB`,
            },
          ]}
        />
        <Flex align="center" gap="middle" wrap style={{ marginTop: 12 }}>
          <Text>
            Mid-band reverb time (500 Hz and 1 kHz):{' '}
            <Text strong>{seconds(mid)}</Text>
          </Text>
          <Button
            size="small"
            disabled={mid === null}
            onClick={() => {
              if (mid === null) return;
              const rt60 = Math.round(mid * 100) / 100;
              dispatch(setRoom({ rt60 }));
              void message.success(`Room modes now uses ${rt60} s.`);
            }}
          >
            Use in Room modes
          </Button>
        </Flex>
      </Card>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            size="small"
            title="Decay curve"
            extra={
              <Segmented<string>
                size="small"
                value={band?.label}
                options={bands.map((b) => b.label)}
                onChange={setBandLabel}
              />
            }
          >
            <HighchartsReact highcharts={Highcharts} options={decayOptions} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card size="small" title="Reading it">
            <Paragraph>
              <Text strong>RT60</Text> is how long sound takes to fade by 60 dB
              after it stops. T20 and T30 time a 20 or 30 dB part of the fade
              and scale it to 60. EDT times the first 10 dB, which is what the
              ear notices most.
            </Paragraph>
            <Paragraph>
              The shaded band is the studio reference from ITU-R BS.1116 and EBU
              Tech 3276: a mean reverb time of 0.25 × ∛(V / 100 m³) s, within
              ±0.05 s from 200 Hz to 4 kHz. It allows up to 0.3 s more at 63 Hz,
              because bass is hard to absorb, and 0.1 s less at 8 kHz. For the{' '}
              {volume.toFixed(0)} m³ room set in{' '}
              <Link to={ROOM_PATH}>Room modes</Link>, that is {tm.toFixed(2)} s.
              A furnished living room is about 0.4 to 0.6 s.
            </Paragraph>
            <Paragraph style={{ marginBottom: 0 }}>
              A dash means the fade didn&apos;t rise far enough above the noise:
              T20 needs 35 dB and T30 45 dB. Use a longer or louder sweep, or
              measure when the room is quieter.
            </Paragraph>
          </Card>
        </Col>
      </Row>
    </Flex>
  );
};

export default Rt60View;
