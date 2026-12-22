import Highcharts from 'highcharts';
import 'highcharts/highcharts-more';
import 'highcharts/modules/accessibility';
import 'highcharts/modules/exporting';
import 'highcharts/modules/export-data';
// Follows the highcharts-light or highcharts-dark class on the body
import 'highcharts/themes/adaptive';

import { GRID_COLOR, TEXT_SECONDARY } from '@config';

Highcharts.setOptions({
  chart: {
    style: { fontFamily: 'Outfit, sans-serif' },
    backgroundColor: 'transparent',
    plotBackgroundColor: 'var(--sl-plot)',
    spacingTop: 16,
  },
  title: { text: undefined },
  credits: { enabled: false },
  accessibility: { point: { valueDecimals: 1 } },
  legend: {
    align: 'left',
    verticalAlign: 'top',
    itemStyle: { fontWeight: '500', color: 'var(--sl-text)' },
  },
  xAxis: {
    lineColor: GRID_COLOR,
    tickColor: GRID_COLOR,
    gridLineColor: GRID_COLOR,
    labels: { style: { color: TEXT_SECONDARY } },
  },
  yAxis: {
    gridLineColor: GRID_COLOR,
    title: { text: undefined },
    labels: { style: { color: TEXT_SECONDARY } },
  },
  tooltip: {
    shared: true,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: 'var(--sl-surface-raised)',
    borderColor: 'var(--sl-border-strong)',
    shadow: false,
    style: { color: 'var(--sl-text)' },
  },
  plotOptions: {
    series: {
      marker: { enabled: false, radius: 3 },
    },
    line: { lineWidth: 2 },
  },
  exporting: {
    buttons: {
      contextButton: {
        menuItems: [
          'viewFullscreen',
          'downloadPNG',
          'downloadSVG',
          'downloadCSV',
        ],
      },
    },
  },
});

/**
 * "View in full screen" in the chart menu sizes the chart from its options,
 * so a chart with a set height keeps its old size, and so does the RTA's
 * chart, which SpectrumPanel sizes itself. While a chart is fullscreen, this
 * resizes it to its element whenever the element changes size, which
 * includes the browser's fullscreen animation. Highcharts restores the old
 * size when fullscreen ends.
 */
let fullscreenObserver: ResizeObserver | null = null;

const followFullscreenChart = () => {
  fullscreenObserver?.disconnect();
  fullscreenObserver = null;
  const element = document.fullscreenElement;
  const chart = Highcharts.charts.find(
    (c) => c?.container.parentElement === element,
  );
  if (!element || !chart) return;
  fullscreenObserver = new ResizeObserver(() => {
    if (element.clientWidth && element.clientHeight) {
      chart.setSize(element.clientWidth, element.clientHeight, false);
    }
  });
  fullscreenObserver.observe(element);
};
document.addEventListener('fullscreenchange', followFullscreenChart);

export { Highcharts };

/** Returns a point's color. Our series use plain colors, never gradients or patterns. */
export const pointColor = (point: Highcharts.Point): string =>
  typeof point.color === 'string' ? point.color : '#8c8c8c';
