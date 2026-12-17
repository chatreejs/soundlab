import { Card, Empty, Flex, Segmented, Table, Tag, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';

import { useAppDispatch } from '../../rta/hooks';
import type { IMeasurement } from '../audio/SweepMeasurer';
import { useMeasureState } from '../audio/measureContext';
import {
  AlignBand,
  arrivalOf,
  compareArrivals,
  IAlignment,
  IArrival,
  LOW_BAND_HZ,
  Polarity,
} from '../dsp/alignment';
import { useMeasureSettings } from '../hooks';
import { setMeasure } from '../slice';
import { memoByResponse } from './measured';

const { Paragraph, Text } = Typography;

const arrivalCache = memoByResponse<IArrival>();

const BANDS: { value: AlignBand; label: string }[] = [
  { value: 'full', label: 'Full range' },
  { value: 'low', label: `Below ${LOW_BAND_HZ} Hz (sub)` },
];

/** Points per trace on the chart */
const TRACE_POINTS = 800;

const POLARITY_TAG: Record<Polarity, { color: string; text: string }> = {
  normal: { color: 'success', text: 'Normal' },
  inverted: { color: 'error', text: 'Inverted' },
  unclear: { color: 'warning', text: 'Unclear' },
};

interface IRow extends IAlignment {
  m: IMeasurement;
  arrival: IArrival;
}

const signed = (value: number, digits: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(digits)}`;

/** What to change, in plain words */
const advice = (rows: IRow[]): string[] => {
  const tips: string[] = [];
  const last = rows.reduce((a, b) => (b.lateMs > a.lateMs ? b : a));
  if (last.lateMs >= 0.1) {
    for (const row of rows) {
      const wait = last.lateMs - row.lateMs;
      if (row === last || wait < 0.1) continue;
      tips.push(
        `Delay ${row.m.name} by ${wait.toFixed(2)} ms to meet ${last.m.name}, or move it ${Math.round(wait * 34.3)} cm further away.`,
      );
    }
  } else {
    tips.push(
      'They arrive within 0.1 ms of each other, so no delay is needed.',
    );
  }
  const inverted = rows.filter((r) => r.arrival.polarity === 'inverted');
  const normal = rows.filter((r) => r.arrival.polarity === 'normal');
  if (inverted.length && normal.length) {
    tips.push(
      `${inverted.map((r) => r.m.name).join(', ')} ${inverted.length > 1 ? 'are' : 'is'} inverted against the others. Swap the + and − wires at that speaker, or flip its polarity switch.`,
    );
  } else if (inverted.length) {
    tips.push(
      'Every speaker reads inverted, so something in the chain, such as the interface, flips the signal. Only the polarity between speakers matters, and that matches.',
    );
  }
  const quiet = rows.filter((r) => r.levelDb < -1);
  for (const row of quiet) {
    tips.push(
      `${row.m.name} is ${Math.abs(row.levelDb).toFixed(1)} dB quieter. Turn it up or the others down to match, if the mic was in the middle for every measurement.`,
    );
  }
  return tips;
};

/** When each measured speaker arrives, which way it points and how loud it is */
const DelayView: React.FC = () => {
  const dispatch = useAppDispatch();
  const { alignBand } = useMeasureSettings();
  const { measurements } = useMeasureState();
  const visible = measurements.filter((m) => m.visible);

  const rows = useMemo<IRow[]>(() => {
    const arrivals = visible.map((m) =>
      arrivalCache(m, alignBand, () => arrivalOf(m, alignBand)),
    );
    return compareArrivals(arrivals).map((alignment, i) => ({
      ...alignment,
      m: visible[i],
      arrival: arrivals[i],
    }));
  }, [visible, alignBand]);

  const options = useMemo<Highcharts.Options>(() => {
    const first = Math.min(...rows.map((r) => r.arrival.ms));
    return {
      chart: { height: 360, animation: false, zooming: { type: 'x' } },
      exporting: { enabled: false },
      xAxis: {
        title: { text: 'Time after the first arrival (ms)' },
        gridLineWidth: 1,
        plotLines: [{ value: 0, color: 'var(--sl-text-tertiary)', width: 1 }],
      },
      yAxis: {
        title: { text: 'Each at its own peak' },
        min: -1,
        max: 1,
        tickInterval: 0.5,
      },
      tooltip: { headerFormat: '{point.x:.2f} ms<br/>', valueDecimals: 2 },
      legend: { enabled: false },
      plotOptions: { series: { animation: false, lineWidth: 1.5 } },
      series: rows.map(({ m, arrival }) => {
        const { trace, traceStartMs } = arrival;
        let top = 0;
        for (const v of trace) top = Math.max(top, Math.abs(v));
        const step = Math.max(1, Math.floor(trace.length / TRACE_POINTS));
        const msPerSample = 1000 / m.sampleRate;
        const data: [number, number][] = [];
        for (let i = 0; i < trace.length; i += step) {
          data.push([
            traceStartMs - first + i * msPerSample,
            trace[i] / (top || 1),
          ]);
        }
        return { type: 'line' as const, name: m.name, color: m.color, data };
      }),
    };
  }, [rows]);

  return (
    <Card
      size="small"
      title="Delay and polarity"
      extra={
        <Segmented<AlignBand>
          size="small"
          value={alignBand}
          options={BANDS}
          onChange={(value) => dispatch(setMeasure({ alignBand: value }))}
        />
      }
    >
      {rows.length ? (
        <>
          <HighchartsReact highcharts={Highcharts} options={options} />
          <Table<IRow>
            size="small"
            rowKey={(row) => row.m.id}
            pagination={false}
            dataSource={rows}
            style={{ margin: '12px 0' }}
            columns={[
              {
                title: 'Measurement',
                render: (_, row) => (
                  <Text>
                    <span style={{ color: row.m.color }}>●</span> {row.m.name}
                  </Text>
                ),
              },
              {
                title: 'Arrives',
                render: (_, row) => `${signed(row.lateMs, 2)} ms`,
              },
              {
                title: 'Further',
                render: (_, row) => `${signed(row.furtherCm, 0)} cm`,
              },
              {
                title: 'Level',
                render: (_, row) => `${signed(row.levelDb, 1)} dB`,
              },
              {
                title: 'Polarity',
                render: (_, row) => {
                  const tag = POLARITY_TAG[row.arrival.polarity];
                  return <Tag color={tag.color}>{tag.text}</Tag>;
                },
              },
            ]}
          />
          {rows.length > 1 && (
            <Flex vertical gap={4} style={{ marginBottom: 12 }}>
              {advice(rows).map((tip) => (
                <Text key={tip}>{tip}</Text>
              ))}
            </Flex>
          )}
        </>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure each speaker on its own to compare them here."
          style={{ padding: 48 }}
        />
      )}
      <Paragraph type="secondary" style={{ fontSize: 13 }}>
        Measure each speaker on its own, Left and then Right, with the mic at
        the seat. Times compare only within one visit to the page, because the
        device&apos;s own audio delay can change when the page reloads or the
        output changes.
      </Paragraph>
      <Paragraph type="secondary" style={{ fontSize: 13 }}>
        For a subwoofer, measure the mains first, then switch them off and
        measure the sub with Both. Below {LOW_BAND_HZ} Hz compares only the
        bass, where the sub and the mains overlap: delay whichever arrives first
        so their peaks line up. The sub&apos;s own crossover adds delay, so it
        can look several ms late even when it stands close.
      </Paragraph>
      <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
        Polarity is the direction of the first peak. Inverted means the cone
        pulls in where the others push out, usually + and − swapped on one
        speaker. Unclear means the peaks either way were close in size, which
        happens with reflections near the speaker or a long crossover.
      </Paragraph>
    </Card>
  );
};

export default DelayView;
