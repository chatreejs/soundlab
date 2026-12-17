/** Octave band centers that NC and NR cover, 31.5 Hz to 8 kHz */
export const RATING_BANDS = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000];

export const RATING_LABELS = [
  '31.5',
  '63',
  '125',
  '250',
  '500',
  '1k',
  '2k',
  '4k',
  '8k',
];

/**
 * Noise Rating curves from ISO R1996:1971, still used in Europe and in
 * BS 8233. The NR-n curve is a + b·n dB in each band of `RATING_BANDS`.
 */
const NR_A = [55.4, 35.5, 22.0, 12.0, 4.8, 0, -3.5, -6.1, -8.0];
const NR_B = [0.681, 0.79, 0.87, 0.93, 0.974, 1, 1.015, 1.025, 1.03];

/** The NR-n curve, one level per band */
export const nrCurve = (n: number): number[] =>
  NR_A.map((a, i) => a + NR_B[i] * n);

/**
 * Noise Criterion curves by Beranek, as in ANSI S12.2, from NC-15 to NC-65
 * and from 63 Hz to 8 kHz. NC has no 31.5 Hz band.
 */
const NC_TABLE: Record<number, number[]> = {
  15: [47, 36, 29, 22, 17, 14, 12, 11],
  20: [51, 40, 33, 26, 22, 19, 17, 16],
  25: [54, 44, 37, 31, 27, 24, 22, 21],
  30: [57, 48, 41, 35, 31, 29, 28, 27],
  35: [60, 52, 45, 40, 36, 34, 33, 32],
  40: [64, 56, 50, 45, 41, 39, 38, 37],
  45: [67, 60, 54, 49, 46, 44, 43, 42],
  50: [71, 64, 58, 54, 51, 49, 48, 47],
  55: [74, 67, 62, 58, 56, 54, 53, 52],
  60: [77, 71, 67, 63, 61, 59, 58, 57],
  65: [80, 75, 71, 68, 66, 64, 63, 62],
};

export const NC_STEPS = Object.keys(NC_TABLE).map(Number);
export const NC_MIN = NC_STEPS[0];
export const NC_MAX = NC_STEPS.at(-1)!;

/** The NC-n curve from 31.5 Hz, with null at 31.5 Hz */
export const ncCurve = (n: (typeof NC_STEPS)[number]): (number | null)[] => [
  null,
  ...NC_TABLE[n],
];

/** An NC curve at any rating, between the table's curves. Past the ends it extends the nearest two. */
export const ncCurveAt = (n: number): (number | null)[] => {
  const k = Math.min(
    NC_STEPS.length - 1,
    Math.max(
      1,
      NC_STEPS.findIndex((step) => step >= n),
    ),
  );
  const [n0, n1] = [NC_STEPS[k - 1], NC_STEPS[k]];
  const t = (n - n0) / (n1 - n0);
  return [
    null,
    ...NC_TABLE[n0].map((l0, i) => l0 + t * (NC_TABLE[n1][i] - l0)),
  ];
};

export interface IRating {
  /** The rating, rounded up to a whole number */
  value: number;
  /** Below the lowest curve, or above the highest */
  beyond: 'below' | 'above' | null;
  /** Index into `RATING_BANDS` of the band that sets it */
  band: number;
  /** The rating each band alone would give, null without a level */
  perBand: (number | null)[];
}

const fromPerBand = (
  perBand: (number | null)[],
  min: number,
  max: number,
): IRating | null => {
  let band = -1;
  perBand.forEach((v, i) => {
    if (v !== null && (band < 0 || v > perBand[band]!)) band = i;
  });
  if (band < 0) return null;
  const raw = perBand[band]!;
  // Round up, because the rating's curve must lie on or above every band. The
  // small offset keeps float error from adding 1.
  const value = Math.ceil(raw - 1e-9);
  return {
    value: Math.min(max, Math.max(min, value)),
    beyond: value < min ? 'below' : value > max ? 'above' : null,
    band,
    perBand,
  };
};

const usable = (level: number | null | undefined): level is number =>
  level !== null && level !== undefined && Number.isFinite(level);

/**
 * The NR rating of octave levels in dB SPL from 31.5 Hz to 8 kHz. It is the
 * highest NR curve any band touches. NR runs from 0 up; this reports it to NR-130.
 */
export const nrRating = (levels: (number | null)[]): IRating | null =>
  fromPerBand(
    RATING_BANDS.map((_, i) =>
      usable(levels[i]) ? (levels[i] - NR_A[i]) / NR_B[i] : null,
    ),
    0,
    130,
  );

/**
 * The NC rating of octave levels in dB SPL, from 63 Hz to 8 kHz; it ignores
 * 31.5 Hz. Each band is placed between the two curves around it, and the
 * rating is the highest, as in ANSI S12.2's tangency method. Outside NC-15
 * to NC-65 the value stops at the end and `beyond` says which way.
 */
export const ncRating = (levels: (number | null)[]): IRating | null =>
  fromPerBand(
    RATING_BANDS.map((_, i) => {
      if (i === 0 || !usable(levels[i])) return null;
      const level = levels[i];
      const column = NC_STEPS.map((n) => NC_TABLE[n][i - 1]);
      let k = column.findIndex((v) => v >= level);
      if (k <= 0) k = k === 0 ? 1 : column.length - 1;
      const [n0, n1] = [NC_STEPS[k - 1], NC_STEPS[k]];
      const [l0, l1] = [column[k - 1], column[k]];
      return n0 + ((level - l0) * (n1 - n0)) / (l1 - l0);
    }),
    NC_MIN,
    NC_MAX,
  );

/** Recommended ratings by room, close to the ranges in ANSI S12.2 */
export const ROOM_TARGETS = [
  { room: 'Recording studio, live room', nc: 15, nr: 15 },
  { room: 'Mixing or mastering room', nc: 20, nr: 20 },
  { room: 'Home theater, bedroom', nc: 25, nr: 25 },
  { room: 'Living room, classroom', nc: 30, nr: 30 },
  { room: 'Private office', nc: 35, nr: 35 },
  { room: 'Open office', nc: 40, nr: 40 },
];
