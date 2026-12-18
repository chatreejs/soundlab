import type Highcharts from 'highcharts';

import { pointColor } from '@components';
import { GRID_COLOR } from '@config';
import { formatDb } from '@utils';
import { bandsFor, IBand } from './dsp/bands';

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

/**
 * The labelled ticks are the octave band centers, with the names a graphic
 * EQ uses, such as 31.5, 63 and 125. Each label is under its octave column.
 */
export const MAJOR_TICKS = bandsFor(1).map(({ center, label }) => ({
  frequency: center,
  label,
}));

/** Grid lines at the third-octave centers between the octaves */
const MINOR_TICKS = bandsFor(3)
  .map((band) => band.center)
  .filter(
    (f) => !MAJOR_TICKS.some((t) => Math.abs(t.frequency / f - 1) < 0.01),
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
    tickPositions: MAJOR_TICKS.map((t) => t.frequency)
      .filter(inRange)
      .map(Math.log10),
    gridLineWidth: 1,
    gridLineColor: GRID_COLOR,
    plotLines: MINOR_TICKS.filter(inRange).map((f) => ({
      value: Math.log10(f),
      color: 'var(--sl-grid-minor)',
      width: 1,
      zIndex: 0,
    })),
    labels: {
      // Highcharts shortens a label wider than its slot, such as 31.5 on a
      // phone. These labels are short, so show them in full.
      style: { textOverflow: 'none', whiteSpace: 'nowrap' },
      formatter() {
        const value = Number(this.value);
        return (
          MAJOR_TICKS.find(
            (t) => Math.abs(Math.log10(t.frequency) - value) < 1e-9,
          )?.label ?? ''
        );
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
