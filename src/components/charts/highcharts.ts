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

export { Highcharts };

/** Returns a point's color. Our series use plain colors, never gradients or patterns. */
export const pointColor = (point: Highcharts.Point): string =>
  typeof point.color === 'string' ? point.color : '#8c8c8c';
