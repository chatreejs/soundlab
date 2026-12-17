import type { Highcharts } from '@components';

/** Frequency ticks for a log axis */
export const FREQUENCY_TICKS = [
  20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000,
];

export const frequencyLabel = (hz: number): string =>
  hz >= 1000 ? `${hz / 1000}k` : String(hz);

/**
 * A frequency x axis from 20 Hz to 20 kHz. Like the analyzer, it plots
 * log10(frequency) on a linear axis; pass points through `onLogX`.
 */
export const frequencyAxis = (
  extra: Highcharts.XAxisOptions = {},
): Highcharts.XAxisOptions => ({
  min: Math.log10(20),
  max: Math.log10(20000),
  tickPositions: FREQUENCY_TICKS.map(Math.log10),
  labels: {
    formatter() {
      return frequencyLabel(Math.round(10 ** Number(this.value)));
    },
  },
  crosshair: true,
  title: { text: 'Frequency (Hz)' },
  gridLineWidth: 1,
  ...extra,
});

/** Points with a frequency x, moved onto the log10 axis */
export const onLogX = (points: [number, number][]): [number, number][] =>
  points.map(([f, y]) => [Math.log10(f), y]);

/** A tooltip header that shows the frequency */
export const frequencyTooltip: Highcharts.TooltipOptions = {
  shared: true,
  headerFormat: '',
  formatter() {
    const f = 10 ** Number(this.x);
    const hz =
      f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(1)} Hz`;
    const lines = (this.points ?? []).map(
      (point) =>
        `<span style="color:${point.color as string}">●</span> ${point.series.name}: <b>${Number(point.y).toFixed(1)} dB</b>`,
    );
    return [hz, ...lines].join('<br/>');
  },
};
