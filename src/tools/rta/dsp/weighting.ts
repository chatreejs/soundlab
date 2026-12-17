import { BASE_BANDS, toDb } from './bands';

export type Weighting = 'Z' | 'A' | 'C';

export const WEIGHTINGS: Weighting[] = ['Z', 'A', 'C'];

const F1 = 20.598997;
const F2 = 107.65265;
const F3 = 737.86223;
const F4 = 12194.217;

/** A-weighting in dB, from IEC 61672-1 */
export const aWeighting = (f: number): number => {
  const f2 = f * f;
  const ra =
    (F4 ** 2 * f2 * f2) /
    ((f2 + F1 ** 2) *
      Math.sqrt((f2 + F2 ** 2) * (f2 + F3 ** 2)) *
      (f2 + F4 ** 2));
  return 20 * Math.log10(ra) + 2.0;
};

/** C-weighting in dB, from IEC 61672-1 */
export const cWeighting = (f: number): number => {
  const f2 = f * f;
  const rc = (F4 ** 2 * f2) / ((f2 + F1 ** 2) * (f2 + F4 ** 2));
  return 20 * Math.log10(rc) + 0.06;
};

export const weightingDb = (weighting: Weighting, f: number): number => {
  switch (weighting) {
    case 'A':
      return aWeighting(f);
    case 'C':
      return cWeighting(f);
    default:
      return 0;
  }
};

const gainCache = new Map<Weighting, Float64Array>();

/** The linear power gain of a weighting at each base band's center */
export const baseWeightGains = (weighting: Weighting): Float64Array => {
  let gains = gainCache.get(weighting);
  if (!gains) {
    gains = Float64Array.from(
      BASE_BANDS,
      (band) => 10 ** (weightingDb(weighting, band.center) / 10),
    );
    gainCache.set(weighting, gains);
  }
  return gains;
};

/** The overall weighted level in dB of base band powers */
export const weightedLevel = (
  basePower: ArrayLike<number>,
  weighting: Weighting,
): number => {
  const gains = baseWeightGains(weighting);
  let total = 0;
  for (let i = 0; i < gains.length; i++) total += basePower[i] * gains[i];
  return toDb(total);
};
