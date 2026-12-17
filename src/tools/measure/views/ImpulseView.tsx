import { Card, Empty, Flex, Segmented, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';

import { useAppDispatch } from '../../rta/hooks';
import { useMeasureState } from '../audio/measureContext';
import type { IMeasurement } from '../audio/SweepMeasurer';
import type { Point } from '../dsp/response';
import { useMeasureSettings } from '../hooks';
import { ImpulseScale, setMeasure } from '../slice';
import { memoByResponse } from './measured';

const { Paragraph } = Typography;

const SPANS = [20, 100, 500, 2000];
/** Shown before the first peak, in ms */
const BEFORE_MS = 5;
/** Points per series on screen */
const MAX_POINTS = 2400;
const FLOOR_DB = -80;

const tracesOf = memoByResponse<Point[]>();

/**
 * The response from `fromMs` for `spanMs`, on the delay's time scale, scaled
 * to its own peak. Each group of samples keeps its extremes so spikes stay.
 */
const trace = (
  m: IMeasurement,
  fromMs: number,
  spanMs: number,
  scale: ImpulseScale,
): Point[] => {
  const rate = m.sampleRate;
  const msAt = (i: number) => m.delayMs + ((i - m.peak) / rate) * 1000;
  const first = Math.max(
    0,
    Math.round(m.peak + ((fromMs - m.delayMs) / 1000) * rate),
  );
  const last = Math.min(
    m.ir.length,
    first + Math.round((spanMs / 1000) * rate),
  );
  const peak = Math.abs(m.ir[m.peak]) || 1;
  const step = Math.max(1, Math.ceil((last - first) / (MAX_POINTS / 2)));
  const points: Point[] = [];
  for (let i = first; i < last; i += step) {
    let low = Infinity;
    let high = -Infinity;
    for (let j = i; j < Math.min(last, i + step); j++) {
      low = Math.min(low, m.ir[j]);
      high = Math.max(high, m.ir[j]);
    }
    if (scale === 'db') {
      const loudest = Math.max(Math.abs(low), Math.abs(high)) / peak;
      points.push([
        msAt(i),
        Math.max(FLOOR_DB, 20 * Math.log10(loudest || 1e-12)),
      ]);
    } else {
      points.push([msAt(i), low / peak], [msAt(i + step / 2), high / peak]);
    }
  }
  return points;
};

/** The impulse responses on one time scale, so arrival times compare */
const ImpulseView: React.FC = () => {
  const dispatch = useAppDispatch();
  const { scale, spanMs } = useMeasureSettings();
  const { measurements } = useMeasureState();
  const visible = measurements.filter((m) => m.visible);
  const fromMs = Math.min(...visible.map((m) => m.delayMs)) - BEFORE_MS;

  const options = useMemo<Highcharts.Options>(
    () => ({
      chart: { height: 440, animation: false, zooming: { type: 'x' } },
      exporting: { enabled: false },
      xAxis: {
        title: { text: 'Time (ms)' },
        gridLineWidth: 1,
        crosshair: true,
      },
      yAxis:
        scale === 'db'
          ? {
              title: { text: 'Level (dB)' },
              min: FLOOR_DB,
              max: 0,
              tickInterval: 10,
            }
          : { title: { text: 'Amplitude' }, min: -1, max: 1 },
      tooltip: {
        headerFormat: '{point.x:.2f} ms<br/>',
        valueDecimals: scale === 'db' ? 1 : 3,
      },
      legend: { enabled: false },
      plotOptions: {
        series: { animation: false, turboThreshold: 0 },
        line: { lineWidth: 1 },
      },
      series: visible.map((m) => ({
        type: 'line' as const,
        name: m.name,
        color: m.color,
        data: tracesOf(m, `${fromMs}/${spanMs}/${scale}`, () =>
          trace(m, fromMs, spanMs, scale),
        ),
      })),
    }),
    [visible, fromMs, spanMs, scale],
  );

  return (
    <Card
      size="small"
      title="Impulse response"
      extra={
        <Flex gap="small" wrap>
          <Segmented<ImpulseScale>
            size="small"
            value={scale}
            options={[
              { value: 'db', label: 'dB' },
              { value: 'linear', label: 'Linear' },
            ]}
            onChange={(value) => dispatch(setMeasure({ scale: value }))}
          />
          <Segmented<number>
            size="small"
            value={spanMs}
            options={SPANS.map((ms) => ({
              value: ms,
              label: ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`,
            }))}
            onChange={(value) => dispatch(setMeasure({ spanMs: value }))}
          />
        </Flex>
      }
    >
      {visible.length ? (
        <HighchartsReact highcharts={Highcharts} options={options} />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure to see the impulse response here."
          style={{ padding: 48 }}
        />
      )}
      <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
        The first spike is the sound straight from the speaker. The spikes after
        it are reflections: each millisecond later means 34 cm more path, so a
        spike 3 ms after the first is a surface about 50 cm further away. On the
        dB scale, the slope of the tail is the room&apos;s decay. Drag across
        the chart to zoom in.
      </Paragraph>
    </Card>
  );
};

export default ImpulseView;
