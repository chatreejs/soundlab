import { BASE_BANDS, BASE_DIVISIONS } from './dsp/bands';

/**
 * The spectrogram color scale used by many RTA apps. Silence is black, then
 * the colors run through purple, blue, green, orange and red, with white at
 * the top.
 */
const COLOR_STOPS: [number, [number, number, number]][] = [
  [0, [0, 0, 0]],
  [0.14, [30, 0, 90]],
  [0.3, [25, 35, 225]],
  [0.46, [0, 175, 70]],
  [0.6, [70, 225, 0]],
  [0.74, [255, 140, 0]],
  [0.88, [255, 35, 10]],
  [1, [255, 255, 255]],
];

export const COLOR_STEPS = 256;

/** RGBA for each of 256 steps from quiet to loud */
export const colorTable = (): Uint8ClampedArray => {
  const table = new Uint8ClampedArray(COLOR_STEPS * 4);
  for (let step = 0; step < COLOR_STEPS; step++) {
    const t = step / (COLOR_STEPS - 1);
    const upper = COLOR_STOPS.findIndex(([at]) => at >= t);
    const [t1, c1] = COLOR_STOPS[Math.max(0, upper - 1)];
    const [t2, c2] = COLOR_STOPS[upper];
    const f = t2 > t1 ? (t - t1) / (t2 - t1) : 0;
    for (let k = 0; k < 3; k++) {
      table[step * 4 + k] = Math.round(c1[k] + (c2[k] - c1[k]) * f);
    }
    table[step * 4 + 3] = 255;
  }
  return table;
};

/** The same scale as a CSS gradient, for the legend */
export const COLOR_GRADIENT = `linear-gradient(to right, ${COLOR_STOPS.map(
  ([at, [r, g, b]]) => `rgb(${r}, ${g}, ${b}) ${at * 100}%`,
).join(', ')})`;

/**
 * For each pixel column across log10 frequencies `minLog` to `maxLog`, the base
 * band holding the column's center frequency, or -1 outside all bands.
 */
export const columnBands = (
  width: number,
  minLog: number,
  maxLog: number,
): Int32Array => {
  const columns = new Int32Array(width).fill(-1);
  let band = 0;
  for (let x = 0; x < width; x++) {
    const f = 10 ** (minLog + ((x + 0.5) / width) * (maxLog - minLog));
    while (band < BASE_BANDS.length && BASE_BANDS[band].high <= f) band++;
    if (band < BASE_BANDS.length && BASE_BANDS[band].low <= f) {
      columns[x] = band;
    }
  }
  return columns;
};

/**
 * A base band holds 1/48 octave of energy. Adding this makes its level read
 * like a band of the chosen resolution, so the colors match the RTA's scale
 * for steady, broadband sound such as pink noise.
 */
export const densityOffset = (resolution: number): number =>
  10 * Math.log10(BASE_DIVISIONS / resolution);

/** A level's step in the color table, given the scale's top and range */
export const colorStep = (db: number, top: number, range: number): number => {
  if (!Number.isFinite(db)) return 0;
  const t = (db - (top - range)) / range;
  return Math.round(Math.min(1, Math.max(0, t)) * (COLOR_STEPS - 1));
};
