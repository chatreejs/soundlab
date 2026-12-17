import type { Point } from './response';

/** The reference applies over this range, as the RTA's target does */
export const REFERENCE_RANGE = { low: 40, high: 16000 };
/** The reference is lined up with a measurement over this range */
const ALIGN = { low: 500, high: 2000 };

export interface IReferenceFit {
  /** Added to the shape to line it up with the measurement */
  offset: number;
  /** Root mean square difference over the range, in dB */
  rms: number;
  /** Share of points within the tolerance, 0 to 1 */
  within: number;
}

/**
 * Lines a reference shape up with a measured response, by the mean
 * difference from 500 Hz to 2 kHz, and says how far the response strays
 * from it between `low` and `high`
 */
export const fitReference = (
  measured: Point[],
  shape: (f: number) => number,
  tolerance: number,
  low = REFERENCE_RANGE.low,
  high = REFERENCE_RANGE.high,
): IReferenceFit => {
  const aligned = measured.filter(([f]) => f >= ALIGN.low && f <= ALIGN.high);
  const offset = aligned.length
    ? aligned.reduce((sum, [f, db]) => sum + db - shape(f), 0) / aligned.length
    : 0;
  const inRange = measured.filter(([f]) => f >= low && f <= high);
  let squares = 0;
  let inside = 0;
  for (const [f, db] of inRange) {
    const miss = db - shape(f) - offset;
    squares += miss * miss;
    if (Math.abs(miss) <= tolerance) inside++;
  }
  const count = Math.max(1, inRange.length);
  return { offset, rms: Math.sqrt(squares / count), within: inside / count };
};

/** The reference curve on the measurement's frequencies, between `low` and `high` */
export const referencePoints = (
  frequencies: number[],
  shape: (f: number) => number,
  offset: number,
  low = REFERENCE_RANGE.low,
  high = REFERENCE_RANGE.high,
): Point[] =>
  frequencies
    .filter((f) => f >= low && f <= high)
    .map((f) => [f, shape(f) + offset]);

/** The volume ITU-R BS.1116 and EBU Tech 3276 scale the reverb time from */
const REFERENCE_VOLUME = 100;

/**
 * The mean reverb time from 200 Hz to 4 kHz that ITU-R BS.1116 and EBU Tech
 * 3276 ask of a listening room: Tm = 0.25 · (V / 100 m³)^(1/3) seconds
 */
export const studioReverbTime = (volume: number): number =>
  0.25 * Math.cbrt(volume / REFERENCE_VOLUME);

/** A straight line between two points on a log frequency scale */
const logLerp = (f: number, f0: number, v0: number, f1: number, v1: number) =>
  v0 + ((v1 - v0) * Math.log(f / f0)) / Math.log(f1 / f0);

/**
 * The tolerance around Tm at a frequency. It is ±0.05 s from 200 Hz to 4 kHz. The
 * upper limit rises to +0.3 s at 63 Hz, since bass is hard to damp, and the
 * lower one falls to −0.1 s at 8 kHz, since air absorbs treble.
 */
export const studioReverbRange = (
  f: number,
  tm: number,
): { low: number; high: number } => {
  const high = f >= 200 ? 0.05 : logLerp(Math.max(f, 63), 63, 0.3, 200, 0.05);
  const low =
    f <= 4000 ? -0.05 : logLerp(Math.min(f, 8000), 4000, -0.05, 8000, -0.1);
  return { low: tm + low, high: tm + high };
};
