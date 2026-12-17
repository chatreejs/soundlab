/**
 * Fractional-octave bands in the base-10 system of IEC 61260-1, where an
 * octave is G = 10^(3/10) (≈ 1.9953) and 1 kHz is a band center.
 *
 * The app measures everything in 1/48-octave "base bands". The edges of every
 * coarser resolution (1/1 … 1/24) fall on base band edges, so a coarse band
 * is the power sum of a whole number of base bands. Snapshots store base band
 * levels and can be shown at any resolution.
 */

export type Resolution = 1 | 3 | 6 | 12 | 24 | 48;

export const RESOLUTIONS: Resolution[] = [1, 3, 6, 12, 24, 48];

/** Base bands per octave */
export const BASE_DIVISIONS = 48;

/** log10 of the octave ratio G */
const LOG10_G = 0.3;

/**
 * Base band k spans G^(k/48) … G^((k+1)/48) kHz. The range runs from the
 * lower edge of the 20 Hz third-octave band (17.8 Hz) to the upper edge of
 * the 20 kHz one (22.4 kHz).
 */
export const BASE_FIRST = -280;
export const BASE_END = 216;
export const BASE_COUNT = BASE_END - BASE_FIRST;

/** The frequency of base band edge m, which is G^(m/48) kHz */
export const edgeFrequency = (m: number): number =>
  1000 * 10 ** ((LOG10_G * m) / BASE_DIVISIONS);

export interface IBaseBand {
  low: number;
  high: number;
  center: number;
}

/** Every base band, low to high */
export const BASE_BANDS: IBaseBand[] = Array.from(
  { length: BASE_COUNT },
  (_, i) => {
    const m = BASE_FIRST + i;
    return {
      low: edgeFrequency(m),
      high: edgeFrequency(m + 1),
      center: edgeFrequency(m + 0.5),
    };
  },
);

export interface IBand {
  /** Exact mid-band frequency in Hz */
  center: number;
  low: number;
  high: number;
  /** The nominal frequency, such as "31.5" or "1.25k" */
  label: string;
  /** The first base band, as an index into BASE_BANDS */
  start: number;
  /** How many base bands it spans */
  count: number;
}

/** The R10 preferred numbers that name 1/1- and 1/3-octave bands */
const R10 = [1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8];

/** 1250 → "1.25k", 31.62 → "31.6", 8 → "8" */
export const formatFrequency = (hz: number, digits = 3): string => {
  if (hz >= 1000) {
    return `${Number((hz / 1000).toPrecision(digits))}k`;
  }
  return `${Number(hz.toPrecision(digits))}`;
};

/** The nominal name of a third-octave or octave center, such as 31.62 → "31.5" */
const nominalLabel = (center: number): string => {
  const exponent = Math.round(Math.log10(center) * 10);
  const decade = Math.floor(exponent / 10);
  const mantissa = R10[exponent - decade * 10];
  return formatFrequency(mantissa * 10 ** decade);
};

const cache = new Map<Resolution, IBand[]>();

/**
 * The bands at a resolution of 1/`resolution` octave that lie inside the
 * base range. That is 10 octaves from 31.5 Hz to 16 kHz, 31 thirds from
 * 20 Hz to 20 kHz, and so on.
 */
export const bandsFor = (resolution: Resolution): IBand[] => {
  const cached = cache.get(resolution);
  if (cached) return cached;

  const count = BASE_DIVISIONS / resolution;
  // Odd fractions center a band on 1 kHz, even fractions put an edge there
  const offset = resolution % 2 === 1 ? count / 2 : 0;
  const bands: IBand[] = [];
  for (let m = BASE_FIRST; m + count <= BASE_END; m++) {
    if ((((m - offset) % count) + count) % count !== 0) continue;
    const center = edgeFrequency(m + count / 2);
    bands.push({
      center,
      low: edgeFrequency(m),
      high: edgeFrequency(m + count),
      label: resolution <= 3 ? nominalLabel(center) : formatFrequency(center),
      start: m - BASE_FIRST,
      count,
    });
  }
  cache.set(resolution, bands);
  return bands;
};

export const toPower = (db: number): number => 10 ** (db / 10);

/** Power to dB. Zero power gives -Infinity. */
export const toDb = (power: number): number => 10 * Math.log10(power);

/**
 * Sums base band powers into the bands of a resolution. `baseDb` holds one
 * level in dB per base band.
 */
export const aggregate = (
  baseDb: ArrayLike<number>,
  resolution: Resolution,
): number[] =>
  bandsFor(resolution).map((band) => {
    let power = 0;
    for (let i = band.start; i < band.start + band.count; i++) {
      power += toPower(baseDb[i]);
    }
    return toDb(power);
  });

/** The log10 frequency where a chart draws a band */
export const bandX = (band: Pick<IBand, 'center'>): number =>
  Math.log10(band.center);

/** A band's width on a log10 axis */
export const bandWidth = (resolution: Resolution): number =>
  LOG10_G / resolution;
