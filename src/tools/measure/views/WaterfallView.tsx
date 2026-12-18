import { Card, Empty, Flex, Segmented, Select, Table, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { Highcharts } from '@components';

import { frequencyLabel } from '../../manual/chartHelpers';
import { EQ_PATH } from '../../eq/paths';
import { useRoomState } from '../../room/hooks';
import { ROOM_PATH } from '../../room/paths';
import { axialDimension, IRoomMode, roomModes } from '../../room/dsp/roomModes';
import { useAppDispatch } from '../../rta/hooks';
import { useMeasureState } from '../audio/measureContext';
import { studioReverbRange, studioReverbTime } from '../dsp/reference';
import {
  IRinging,
  IWaterfall,
  IWaterfallSettings,
  longestRinging,
  waterfall,
} from '../dsp/waterfall';
import { useMeasureSettings } from '../hooks';
import { setMeasure, WaterfallRange } from '../slice';
import { memoByResponse } from './measured';

const { Paragraph, Text } = Typography;

const waterfallOf = memoByResponse<IWaterfall>();

const SLICES = 30;
const FLOOR_DB = -60;
/** Room modes are marked up to here */
const MODE_LIMIT = 300;
/** How far a ringing note falls before it counts as gone */
const DROP_DB = 20;

/**
 * Each range's window. Bass needs a long one to tell notes a few Hz apart.
 * Treble dies away fast and needs a short one to show it.
 */
const RANGES: Record<
  WaterfallRange,
  { label: string } & Omit<IWaterfallSettings, 'spanMs' | 'slices'>
> = {
  bass: { label: 'Bass', low: 20, high: 300, windowMs: 300, smoothing: 24 },
  low: {
    label: 'To 1 kHz',
    low: 20,
    high: 1000,
    windowMs: 100,
    smoothing: 12,
  },
  full: {
    label: 'Full range',
    low: 20,
    high: 20000,
    windowMs: 20,
    smoothing: 6,
  },
};

const SPANS = [100, 200, 300, 500];

const TICKS = [20, 30, 50, 100, 200, 300, 500, 1000, 2000, 5000, 10000, 20000];

const DIMENSION_LETTER = { length: 'L', width: 'W', height: 'H' };

/** "L2" for the second length mode */
const modeName = (mode: IRoomMode): string => {
  const dimension = axialDimension(mode);
  return dimension
    ? `${DIMENSION_LETTER[dimension]}${Math.max(...mode.order)}`
    : '';
};

const MODE_WORDS = { L: 'Length', W: 'Width', H: 'Height' };

interface IRingRow extends IRinging {
  mode: IRoomMode | null;
  /** The ring time scaled to 60 dB is longer than the studio allows */
  long: boolean;
}

/**
 * Shows one measurement's spectrum in slices, from the first sound to a few
 * hundred ms later. Notes that keep ringing stay high.
 */
const WaterfallView: React.FC = () => {
  const dispatch = useAppDispatch();
  const { waterfallRange, waterfallSpanMs } = useMeasureSettings();
  const { measurements } = useMeasureState();
  const [chosen, setChosen] = useState<number | null>(null);
  const measurement =
    measurements.find((m) => m.id === chosen) ?? measurements.at(-1);
  const range = RANGES[waterfallRange];
  const room = useRoomState();
  const { length, width, height } = room;

  const wf = useMemo(
    () =>
      measurement
        ? waterfallOf(measurement, `${waterfallRange}/${waterfallSpanMs}`, () =>
            waterfall(
              measurement.ir,
              measurement.peak,
              measurement.sampleRate,
              {
                ...range,
                spanMs: waterfallSpanMs,
                slices: SLICES,
              },
            ),
          )
        : null,
    [measurement, waterfallRange, waterfallSpanMs, range],
  );

  const axial = useMemo(
    () =>
      roomModes({ length, width, height }, MODE_LIMIT).filter(
        (m) => m.kind === 'axial' && m.frequency <= range.high,
      ),
    [length, width, height, range.high],
  );

  const tm = studioReverbTime(length * width * height);
  const rows = useMemo<IRingRow[]>(() => {
    if (!wf) return [];
    return longestRinging(wf, 5, DROP_DB).map((ring) => {
      const mode =
        axial.find(
          (m) => Math.abs(Math.log2(m.frequency / ring.frequency)) < 1 / 12,
        ) ?? null;
      const t60 = ((ring.ms / 1000) * 60) / DROP_DB;
      const long = t60 > studioReverbRange(ring.frequency, tm).high;
      return { ...ring, mode, long };
    });
  }, [wf, axial, tm]);

  const options = useMemo<Highcharts.Options>(() => {
    if (!wf || !measurement) return {};
    const x = wf.frequencies.map(Math.log10);
    return {
      chart: { height: 460, animation: false, zooming: { type: 'xy' } },
      exporting: { enabled: false },
      xAxis: {
        min: Math.log10(range.low),
        max: Math.log10(range.high),
        tickPositions: TICKS.filter(
          (f) => f >= range.low && f <= range.high,
        ).map(Math.log10),
        labels: {
          formatter() {
            return frequencyLabel(Math.round(10 ** Number(this.value)));
          },
        },
        title: { text: 'Frequency (Hz)' },
        gridLineWidth: 1,
        plotLines: axial.map((mode) => ({
          value: Math.log10(mode.frequency),
          color: 'var(--sl-text-tertiary)',
          dashStyle: 'Dot' as const,
          width: 1,
          zIndex: 3,
          label: {
            text: modeName(mode),
            rotation: 0,
            y: 12,
            style: { color: 'var(--sl-text-secondary)', fontSize: '11px' },
          },
        })),
      },
      yAxis: {
        title: { text: 'Level (dB)' },
        min: FLOOR_DB,
        max: 0,
        tickInterval: 10,
      },
      tooltip: {
        shared: false,
        formatter() {
          const f = 10 ** Number(this.x);
          const hz =
            f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(1)} Hz`;
          return `${hz} at ${this.series.name}<br/><b>${Number(this.y).toFixed(1)} dB</b>`;
        },
      },
      legend: { enabled: false },
      plotOptions: {
        series: { animation: false, turboThreshold: 0 },
        line: { lineWidth: 1.25 },
      },
      // The first slice on top and solid, later ones fainter behind it
      series: wf.times.map((ms, s) => ({
        type: 'line' as const,
        name: `${Math.round(ms)} ms`,
        color: measurement.color,
        opacity: 1 - (0.85 * s) / (wf.times.length - 1),
        lineWidth: s === 0 ? 2 : 1.25,
        zIndex: wf.times.length - s,
        data: wf.levels[s].map((db, i) => [x[i], Math.max(FLOOR_DB, db)]),
      })),
    };
  }, [wf, measurement, axial, range]);

  const controls = (
    <Flex gap="small" wrap>
      {measurement && (
        <Select<number>
          size="small"
          value={measurement.id}
          style={{ width: 150 }}
          options={measurements.map((m) => ({ value: m.id, label: m.name }))}
          onChange={setChosen}
        />
      )}
      <Segmented<WaterfallRange>
        size="small"
        value={waterfallRange}
        options={(Object.keys(RANGES) as WaterfallRange[]).map((key) => ({
          value: key,
          label: RANGES[key].label,
        }))}
        onChange={(value) => dispatch(setMeasure({ waterfallRange: value }))}
      />
      <Segmented<number>
        size="small"
        value={waterfallSpanMs}
        options={SPANS.map((ms) => ({ value: ms, label: `${ms} ms` }))}
        onChange={(value) => dispatch(setMeasure({ waterfallSpanMs: value }))}
      />
    </Flex>
  );

  if (!measurement || !wf) {
    return (
      <Card size="small" title="Waterfall" extra={controls}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure to see how the sound dies away here."
          style={{ padding: 48 }}
        />
      </Card>
    );
  }

  return (
    <Flex vertical gap="middle">
      <Card size="small" title="Waterfall" extra={controls}>
        <HighchartsReact highcharts={Highcharts} options={options} />
        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
          Each line is the spectrum from a later moment on: the solid front line
          is the first sound, and every fainter line starts{' '}
          {Math.round(waterfallSpanMs / (SLICES - 1))} ms later. Where the lines
          stay close together, that note keeps ringing after the speaker stops.
          Dotted lines are the room&apos;s axial modes from{' '}
          <Link to={ROOM_PATH}>Room modes</Link>: L for length, W for width, H
          for height, then the order. Drag across the chart to zoom in.
        </Paragraph>
      </Card>
      <Card size="small" title="Longest ringing">
        <Table<IRingRow>
          size="small"
          rowKey="frequency"
          pagination={false}
          dataSource={rows}
          columns={[
            {
              title: 'Note',
              render: (_, row) =>
                row.frequency >= 1000
                  ? `${(row.frequency / 1000).toFixed(2)} kHz`
                  : `${Math.round(row.frequency)} Hz`,
            },
            {
              title: `Falls ${DROP_DB} dB in`,
              render: (_, row) =>
                row.longer
                  ? `over ${Math.round(row.ms)} ms`
                  : `${Math.round(row.ms)} ms`,
            },
            {
              title: 'Room mode',
              render: (_, row) => {
                if (!row.mode) return <Text type="secondary">–</Text>;
                const name = modeName(row.mode);
                const word =
                  MODE_WORDS[name.charAt(0) as keyof typeof MODE_WORDS];
                return `${word} ${name.slice(1)}, ${Math.round(row.mode.frequency)} Hz`;
              },
            },
            {
              title: 'Verdict',
              render: (_, row) =>
                row.long ? (
                  <Text type="warning">Rings long</Text>
                ) : (
                  <Text type="success">OK</Text>
                ),
            },
          ]}
        />
        <Paragraph
          type="secondary"
          style={{ fontSize: 13, margin: '12px 0 0' }}
        >
          &quot;Rings long&quot; means the note fades more slowly than the
          studio reverb time allows at that frequency, {tm.toFixed(2)} s for
          this room plus the extra the standard gives the bass. A long ring on a
          room mode is a peak at the seat: a cut from{' '}
          <Link to={EQ_PATH}>EQ suggestions</Link> lowers it and shortens the
          ring there. If the bass rings at every seat, bass traps in the corners
          help more than EQ.
        </Paragraph>
      </Card>
    </Flex>
  );
};

export default WaterfallView;
