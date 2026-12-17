import type { Highcharts } from '@components';

const TICKS = [20, 30, 40, 50, 60, 80, 100, 150, 200, 300];

/** A log frequency axis from 20 to 300 Hz, drawn as log10(f) on a linear axis */
export const bassAxis = (
  extra: Highcharts.XAxisOptions = {},
): Highcharts.XAxisOptions => ({
  min: Math.log10(20),
  max: Math.log10(300),
  tickPositions: TICKS.map(Math.log10),
  labels: {
    formatter() {
      return String(Math.round(10 ** Number(this.value)));
    },
  },
  title: { text: 'Frequency (Hz)' },
  gridLineWidth: 1,
  ...extra,
});
