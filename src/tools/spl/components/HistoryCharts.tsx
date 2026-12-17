import { Card, Flex, Segmented, Select, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';
import { CATEGORICAL_COLORS } from '@config';
import { formatDb } from '@utils';

import { useAppDispatch, useDisplayUnit } from '../../rta/hooks';
import { Weighting, WEIGHTINGS } from '../../rta/dsp/weighting';
import { useSplLog } from '../audio/splContext';
import {
  LEQ_METRICS,
  LeqMetric,
  METRIC_LABELS,
  metricName,
  weightingIndex,
} from '../dsp/levels';
import { formatClock } from '../format';
import { useSplState } from '../hooks';
import { setHistory } from '../slice';
import { ZONE_COLORS } from '../zones';
import RangeStats from './RangeStats';
import { LOCAL_TIME, useHistoryChart } from './useHistoryChart';

const { Text } = Typography;

const RANGES = [
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
  { value: 3600, label: '1 h' },
  { value: 4 * 3600, label: '4 h' },
  { value: 0, label: 'All' },
];

const COLORS = {
  leq: CATEGORICAL_COLORS[1],
  eq: CATEGORICAL_COLORS[0],
  fastMax: CATEGORICAL_COLORS[4],
  peak: CATEGORICAL_COLORS[2],
};

const shift = (
  points: [number, number | null][],
  offset: number,
): [number, number | null][] =>
  points.map(([x, y]) => [x, y === null ? null : y + offset]);

const baseOptions = (unit: string): Highcharts.Options => ({
  time: LOCAL_TIME,
  chart: { animation: false, spacing: [8, 8, 8, 0] },
  title: { text: undefined },
  credits: { enabled: false },
  exporting: { enabled: false },
  legend: { enabled: false },
  // 24-hour times, like the clock
  xAxis: {
    type: 'datetime',
    crosshair: true,
    dateTimeLabelFormats: {
      second: '%H:%M:%S',
      minute: '%H:%M',
      hour: '%H:%M',
    },
  },
  // At least 20 dB tall, so steady sound draws a flat line instead of a magnified wobble
  yAxis: { title: { text: unit }, tickPixelInterval: 40, minRange: 20 },
  tooltip: {
    shared: true,
    valueDecimals: 1,
    valueSuffix: ` ${unit}`,
    xDateFormat: '%H:%M:%S',
  },
  plotOptions: {
    series: {
      animation: false,
      marker: { enabled: false },
      states: { hover: { lineWidthPlus: 0 }, inactive: { opacity: 1 } },
    },
  },
});

/** The highest rolling Leq since the reset, and when */
const LeqMax: React.FC = () => {
  const { history } = useSplState();
  const { offset, unit } = useDisplayUnit();
  const log = useSplLog(1000);
  const max = log.max(history.leq, weightingIndex(history.weighting));
  const name = metricName(history.leq, history.weighting);
  if (!max || !Number.isFinite(max.value)) {
    return <Text type="secondary">{name}: nothing logged yet</Text>;
  }
  return (
    <Text strong style={{ color: COLORS.leq, fontSize: 16 }}>
      Max {formatDb(max.value + offset)} {unit} {name} at {formatClock(max.t)}
    </Text>
  );
};

/** The rolling Leq over time, against the limit */
const LeqChart: React.FC = () => {
  const { history, limit } = useSplState();
  const { offset, unit, calibrated } = useDisplayUnit();
  const name = metricName(history.leq, history.weighting);

  const options = useMemo<Highcharts.Options>(() => {
    const base = baseOptions(unit);
    return {
      ...base,
      chart: { ...base.chart, height: 200 },
      yAxis: {
        ...base.yAxis,
        // Keep the limit line in view
        softMax: calibrated ? limit + 3 : undefined,
        plotLines: calibrated
          ? [
              {
                value: limit,
                color: ZONE_COLORS.over,
                dashStyle: 'Dash',
                width: 2,
                zIndex: 3,
                label: {
                  text: `Limit ${limit} dB`,
                  align: 'right',
                  style: { color: ZONE_COLORS.over },
                },
              },
            ]
          : [],
      },
      series: [
        { type: 'line', name, color: COLORS.leq, lineWidth: 2, data: [] },
      ],
    };
  }, [unit, calibrated, limit, name]);

  const { onChart } = useHistoryChart((chart, series, range) => {
    chart.series[0]?.setData(shift(series.leq, offset), false, false, false);
    chart.xAxis[0].setExtremes(range?.min, range?.max, false);
    chart.redraw(false);
  });

  return (
    <HighchartsReact
      highcharts={Highcharts}
      options={options}
      callback={onChart}
      immutable
    />
  );
};

/** Each second's Leq, Fast max and peak, with the rolling Leq over them */
const LevelChart: React.FC = () => {
  const { history } = useSplState();
  const { offset, unit } = useDisplayUnit();
  const w = history.weighting;

  const options = useMemo<Highcharts.Options>(() => {
    const base = baseOptions(unit);
    const line = (name: string, color: string, lineWidth = 1) => ({
      type: 'line' as const,
      name,
      color,
      lineWidth,
      data: [],
    });
    return {
      ...base,
      chart: { ...base.chart, height: 340 },
      legend: { enabled: true, align: 'right', verticalAlign: 'top' },
      series: [
        line(metricName('peak', w), COLORS.peak),
        line(`L${w}Fmax`, COLORS.fastMax),
        line(`L${w}eq 1 s`, COLORS.eq),
        line(metricName(history.leq, w), COLORS.leq, 2.5),
      ],
    };
  }, [unit, w, history.leq]);

  const { onChart } = useHistoryChart((chart, series, range) => {
    const data = [series.peak, series.fastMax, series.eq, series.leq];
    data.forEach((points, i) =>
      chart.series[i]?.setData(shift(points, offset), false, false, false),
    );
    chart.xAxis[0].setExtremes(range?.min, range?.max, false);
    chart.redraw(false);
  });

  return (
    <HighchartsReact
      highcharts={Highcharts}
      options={options}
      callback={onChart}
      immutable
    />
  );
};

/** The weighting, rolling Leq and time range both charts share */
const HistoryControls: React.FC = () => {
  const dispatch = useAppDispatch();
  const { history } = useSplState();
  return (
    <Flex gap="small" wrap align="center">
      <Segmented<Weighting>
        size="small"
        options={WEIGHTINGS}
        value={history.weighting}
        onChange={(weighting) => dispatch(setHistory({ weighting }))}
      />
      <Select<LeqMetric>
        size="small"
        value={history.leq}
        options={LEQ_METRICS.map((metric) => ({
          value: metric,
          label: METRIC_LABELS[metric],
        }))}
        onChange={(leq) => dispatch(setHistory({ leq }))}
        popupMatchSelectWidth={false}
        style={{ minWidth: 130 }}
      />
      <Segmented<number>
        size="small"
        options={RANGES}
        value={history.range}
        onChange={(range) => dispatch(setHistory({ range }))}
      />
    </Flex>
  );
};

/** The Leq chart, the level chart under it and the statistics of the range */
const HistoryCharts: React.FC = () => (
  <Card
    size="small"
    title="History"
    extra={<HistoryControls />}
    styles={{ header: { flexWrap: 'wrap', gap: 8, paddingBlock: 8 } }}
  >
    <Flex vertical gap="small">
      <LeqMax />
      <LeqChart />
      <LevelChart />
      <RangeStats />
    </Flex>
  </Card>
);

export default HistoryCharts;
