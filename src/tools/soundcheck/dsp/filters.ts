import type { IInstrument } from './instruments';

/**
 * The slope of the guide's filters. Most mixers' high-pass filters are
 * 12 dB/octave (second order) or 18 dB/octave.
 */
export const FILTER_DB_PER_OCTAVE = 12;

/**
 * The gain in dB of a second-order Butterworth high-pass and low-pass at `f`.
 * Each is −3 dB at its corner and falls 12 dB per octave beyond it. A null
 * corner leaves that filter out.
 */
export const filterGain = (
  f: number,
  highPass: number | null,
  lowPass: number | null,
): number => {
  let power = 1;
  if (highPass !== null) {
    const r = (f / highPass) ** 4;
    power *= r / (1 + r);
  }
  if (lowPass !== null) power *= 1 / (1 + (f / lowPass) ** 4);
  return 10 * Math.log10(power);
};

/** The instrument's suggested filters as [log10 f, dB] points from `low` to `high` Hz */
export const filterCurve = (
  instrument: IInstrument,
  low: number,
  high: number,
  points = 200,
): [number, number][] => {
  const from = Math.log10(low);
  const to = Math.log10(high);
  return Array.from({ length: points }, (_, i) => {
    const x = from + ((to - from) * i) / (points - 1);
    return [x, filterGain(10 ** x, instrument.highPass, instrument.lowPass)];
  });
};
