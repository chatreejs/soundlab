import type Highcharts from 'highcharts';

import { pointColor } from '@components';
import { GRID_COLOR } from '@config';
import { formatDb } from '@utils';
import { formatFrequency, IBand } from './dsp/bands';

/**
 * Charts plot log10(frequency) on a linear axis. Fractional-octave bands are
 * evenly spaced there, so columns get one width and labels sit where they
 * would on a log axis.
 */

/**
 * Fixed plot margins for the monitor's spectrum chart, so the spectrogram
 * under it can put each frequency at the same x
 */
export const MONITOR_PLOT_MARGIN = { left: 64, right: 16 };

export const MAJOR_TICKS = [
  20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000,
];

const MINOR_TICKS = [1, 10, 100, 1000].flatMap((decade) =>
  [3, 4, 6, 7, 8, 9].map((m) => m * 10 * decade),
);

export const frequencyAxis = (bands: IBand[]): Highcharts.XAxisOptions => {
  const min = Math.log10(bands[0].low);
  const max = Math.log10(bands[bands.length - 1].high);
  const inRange = (f: number) => {
    const x = Math.log10(f);
    return x >= min && x <= max;
  };
  return {
    type: 'linear',
    min,
    max,
    startOnTick: false,
    endOnTick: false,
    tickPositions: MAJOR_TICKS.filter(inRange).map(Math.log10),
    gridLineWidth: 1,
    gridLineColor: GRID_COLOR,
    plotLines: MINOR_TICKS.filter(inRange).map((f) => ({
      value: Math.log10(f),
      color: 'var(--sl-grid-minor)',
      width: 1,
      zIndex: 0,
    })),
    labels: {
      formatter() {
        return formatFrequency(10 ** Number(this.value), 2);
      },
    },
    title: { text: 'Frequency (Hz)' },
    crosshair: { color: 'var(--sl-crosshair)' },
  };
};

export const levelAxis = (
  max: number,
  range: number,
  unit: string,
): Highcharts.YAxisOptions => ({
  min: max - range,
  max,
  startOnTick: false,
  endOnTick: false,
  tickInterval: range <= 40 ? 5 : 10,
  title: { text: unit },
});

/** Points at band centers, null where a band has no level */
export const bandPoints = (
  bands: IBand[],
  levels: (number | null)[],
): [number, number | null][] =>
  bands.map((band, i) => [Math.log10(band.center), levels[i] ?? null]);

/** Low and high points at band centers, for an arearange series */
export const rangePoints = (
  bands: IBand[],
  ranges: ([number, number] | null)[],
): [number, number | null, number | null][] =>
  bands.map((band, i) => [
    Math.log10(band.center),
    ranges[i]?.[0] ?? null,
    ranges[i]?.[1] ?? null,
  ]);

/** The band under a point on the axis */
const bandAt = (bands: IBand[], x: number): IBand | undefined => {
  const f = 10 ** x;
  return bands.find((band) => f >= band.low && f < band.high) ?? bands.at(-1);
};

/** A shared tooltip that names the band and lists each series in dB */
export const bandTooltip = (
  bands: IBand[],
  unit: string,
): Highcharts.TooltipOptions => ({
  shared: true,
  formatter() {
    const band = bandAt(bands, Number(this.x));
    const header = band ? `<b>${band.label} Hz</b>` : '';
    const rows = (this.points ?? [this])
      .filter((point) => point.series.type !== 'arearange')
      .map(
        (point) =>
          `<span style="color:${pointColor(point)}">●</span> ${point.series.name}: <b>${formatDb(point.y)} ${unit}</b>`,
      );
    return [header, ...rows].join('<br/>');
  },
});
