import type { IBand } from './bands';

export type TargetPreset = 'flat' | 'studio' | 'house' | 'custom';

export interface ITargetCurve {
  enabled: boolean;
  preset: TargetPreset;
  /** Bass shelf boost in dB, reaching half of it at `bassCorner` */
  bassGain: number;
  bassCorner: number;
  /** Slope in dB per octave above `tiltStart`; negative falls toward treble */
  tilt: number;
  tiltStart: number;
  /** The target applies only between these frequencies */
  low: number;
  high: number;
  /** ± dB around the target that counts as on target */
  tolerance: number;
  /** `auto` lines the target up with the measurement; a number fixes its level at 1 kHz */
  level: 'auto' | number;
  /** The frequencies whose average level sets the target level in `auto` */
  alignLow: number;
  alignHigh: number;
}

type IShape = Pick<
  ITargetCurve,
  'bassGain' | 'bassCorner' | 'tilt' | 'tiltStart'
>;

export const TARGET_PRESETS: Record<
  Exclude<TargetPreset, 'custom'>,
  IShape & { name: string; description: string }
> = {
  flat: {
    name: 'Flat',
    description: 'Equal level at every frequency. For near-field mixing.',
    bassGain: 0,
    bassCorner: 100,
    tilt: 0,
    tiltStart: 1000,
  },
  studio: {
    name: 'Studio tilt',
    description:
      'A small bass lift and a gentle treble slope, which sounds neutral in most control rooms.',
    bassGain: 3,
    bassCorner: 100,
    tilt: -0.5,
    tiltStart: 1000,
  },
  house: {
    name: 'Room house curve',
    description:
      'A 6 dB bass lift and a 1 dB per octave treble slope, as in many home listening rooms.',
    bassGain: 6,
    bassCorner: 100,
    tilt: -1,
    tiltStart: 1000,
  },
};

export const DEFAULT_TARGET: ITargetCurve = {
  enabled: true,
  preset: 'flat',
  ...TARGET_PRESETS.flat,
  low: 40,
  high: 16000,
  tolerance: 3,
  level: 'auto',
  alignLow: 500,
  alignHigh: 2000,
};

/** The target's shape in dB at a frequency, about 0 dB from 300 Hz to `tiltStart` */
export const targetShape = (f: number, curve: IShape): number => {
  const shelf = curve.bassGain / (1 + (f / curve.bassCorner) ** 2);
  const slope =
    f > curve.tiltStart ? curve.tilt * Math.log2(f / curve.tiltStart) : 0;
  return shelf + slope;
};

/** Rounding room, so the nominal 40 Hz band (39.8 Hz) counts from 40 Hz */
const NOMINAL_SLACK = 10 ** (0.3 / 24);

/** Whether a band's center lies in low…high */
const inRange = (band: IBand, low: number, high: number): boolean =>
  band.center * NOMINAL_SLACK >= low && band.center <= high * NOMINAL_SLACK;

/**
 * The level that puts the target on the measurement. In auto mode it is the
 * mean difference between them over the alignment range. With a fixed level,
 * it is that level minus the shape at 1 kHz.
 */
export const targetOffset = (
  measured: (number | null)[],
  bands: IBand[],
  curve: ITargetCurve,
): number => {
  if (curve.level !== 'auto') return curve.level - targetShape(1000, curve);
  let sum = 0;
  let count = 0;
  bands.forEach((band, i) => {
    const value = measured[i];
    if (
      value !== null &&
      Number.isFinite(value) &&
      inRange(band, curve.alignLow, curve.alignHigh)
    ) {
      sum += value - targetShape(band.center, curve);
      count++;
    }
  });
  return count ? sum / count : 0;
};

/** The target level at each band, or null outside the target's range */
export const targetLevels = (
  bands: IBand[],
  curve: ITargetCurve,
  offset: number,
): (number | null)[] =>
  bands.map((band) =>
    inRange(band, curve.low, curve.high)
      ? targetShape(band.center, curve) + offset
      : null,
  );

export interface IDeviationSummary {
  /** Root mean square deviation in dB over the target range */
  rms: number;
  /** The largest deviation either way, with its band */
  worst: number;
  worstIndex: number;
  /** Bands inside the tolerance, out of those measured */
  within: number;
  total: number;
}

/** Measured minus target at each band, null where either is missing */
export const deviations = (
  measured: (number | null)[],
  target: (number | null)[],
): (number | null)[] =>
  measured.map((value, i) => {
    const t = target[i];
    return value === null || t === null || !Number.isFinite(value)
      ? null
      : value - t;
  });

export const summarizeDeviation = (
  deviation: (number | null)[],
  tolerance: number,
): IDeviationSummary | null => {
  let squares = 0;
  let total = 0;
  let within = 0;
  let worst = 0;
  let worstIndex = -1;
  deviation.forEach((value, i) => {
    if (value === null) return;
    total++;
    squares += value * value;
    if (Math.abs(value) <= tolerance) within++;
    if (Math.abs(value) > Math.abs(worst) || worstIndex < 0) {
      worst = value;
      worstIndex = i;
    }
  });
  if (!total) return null;
  return { rms: Math.sqrt(squares / total), worst, worstIndex, within, total };
};
