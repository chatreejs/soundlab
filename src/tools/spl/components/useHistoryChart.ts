import { useEffect, useRef } from 'react';

import { Highcharts } from '@components';

import { useSplListener, useSplMeter } from '../audio/splContext';
import { historySeries, IHistorySeries } from '../dsp/history';
import { weightingIndex } from '../dsp/levels';
import type { SplLog } from '../dsp/SplLog';
import { useSplState } from '../hooks';

/** Charts show the browser's local time */
export const LOCAL_TIME: Highcharts.TimeOptions = {
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

/**
 * Feeds a history chart: it rebuilds the series in the chosen range when a
 * second is logged, the log resets or a setting changes. `apply` puts the
 * series on the chart and redraws it.
 */
export const useHistoryChart = (
  apply: (
    chart: Highcharts.Chart,
    series: IHistorySeries,
    range: { min: number; max: number } | null,
    log: SplLog,
  ) => void,
) => {
  const chartRef = useRef<Highcharts.Chart | null>(null);
  const meter = useSplMeter();
  const { history } = useSplState();
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  const shown = useRef({ count: -1, generation: -1 });

  const draw = (log: SplLog) => {
    const chart = chartRef.current;
    if (!chart) return;
    shown.current = { count: log.seconds.length, generation: log.generation };
    const last = log.seconds.at(-1);
    const from =
      history.range && last ? last.t - history.range * 1000 : -Infinity;
    const series = historySeries(
      log,
      weightingIndex(history.weighting),
      history.leq,
      from,
    );
    const first = log.seconds[log.firstAfter(from)];
    const range =
      last && first
        ? { min: history.range ? from : first.t, max: last.t }
        : null;
    applyRef.current(chart, series, range, log);
  };

  // A new setting redraws right away
  useEffect(() => {
    draw(meter.log);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meter, history.weighting, history.leq, history.range]);

  useSplListener((log) => {
    const { count, generation } = shown.current;
    if (log.seconds.length !== count || log.generation !== generation) {
      draw(log);
    }
  });

  return {
    chartRef,
    /** Pass to HighchartsReact's callback, to draw once the chart exists */
    onChart: (chart: Highcharts.Chart) => {
      chartRef.current = chart;
      draw(meter.log);
    },
  };
};
