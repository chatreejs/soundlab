import { filtersDb, IPeakingFilter, peakingDb, qFromOctaves } from './peaking';

export type Point = [number, number];

export interface ISuggestSettings {
  /** Filters go only between these frequencies */
  low: number;
  high: number;
  maxFilters: number;
  /** The deepest cut, in dB */
  maxCut: number;
  /** The largest boost, in dB; 0 means cuts only */
  maxBoost: number;
  /** Peaks smaller than this, in dB, get no filter */
  threshold: number;
}

export const DEFAULT_SUGGEST: ISuggestSettings = {
  low: 20,
  high: 500,
  maxFilters: 6,
  maxCut: 15,
  maxBoost: 0,
  threshold: 2,
};

const MIN_Q = 0.5;
const MAX_Q = 12;
/** A new filter must take away at least this share of the remaining error */
const MIN_GAIN_SHARE = 0.02;

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/**
 * Starts a filter at the point of the error furthest from 0. Its gain undoes
 * that error and its Q comes from the width where the error is half as big.
 */
const startFilter = (
  points: Point[],
  error: number[],
  index: number,
  settings: ISuggestSettings,
): IPeakingFilter => {
  const peak = error[index];
  const half = peak / 2;
  let left = index;
  while (left > 0 && error[left - 1] * Math.sign(peak) > Math.abs(half)) left--;
  let right = index;
  while (
    right < error.length - 1 &&
    error[right + 1] * Math.sign(peak) > Math.abs(half)
  )
    right++;
  const octaves = Math.max(
    1 / 24,
    Math.log2(points[right][0] / points[left][0]),
  );
  return {
    frequency: points[index][0],
    gain: clamp(-peak, -settings.maxCut, settings.maxBoost),
    q: clamp(qFromOctaves(octaves), MIN_Q, MAX_Q),
  };
};

/** Squared error left after the filters */
const cost = (points: Point[], error: number[], filters: IPeakingFilter[]) =>
  points.reduce(
    (sum, [f], i) => sum + (error[i] + filtersDb(filters, f)) ** 2,
    0,
  );

/**
 * Moves one filter's frequency, gain and Q in small steps while the squared
 * error keeps falling, halving the steps when no move helps
 */
const refine = (
  points: Point[],
  error: number[],
  others: IPeakingFilter[],
  start: IPeakingFilter,
  settings: ISuggestSettings,
): IPeakingFilter => {
  // The other filters don't change, so add their curve to the error once
  const rest = points.map(([f], i) => error[i] + filtersDb(others, f));
  const costOf = (filter: IPeakingFilter) =>
    points.reduce(
      (sum, [f], i) => sum + (rest[i] + peakingDb(filter, f)) ** 2,
      0,
    );
  const valid = (filter: IPeakingFilter): IPeakingFilter => ({
    frequency: clamp(filter.frequency, settings.low, settings.high),
    gain: clamp(filter.gain, -settings.maxCut, settings.maxBoost),
    q: clamp(filter.q, MIN_Q, MAX_Q),
  });

  let best = valid(start);
  let bestCost = costOf(best);
  let steps = { octave: 1 / 12, gain: 1, q: 1 / 4 };
  for (let round = 0; round < 80 && steps.gain > 0.02; round++) {
    const tries = [
      { ...best, frequency: best.frequency * 2 ** steps.octave },
      { ...best, frequency: best.frequency * 2 ** -steps.octave },
      { ...best, gain: best.gain + steps.gain },
      { ...best, gain: best.gain - steps.gain },
      { ...best, q: best.q * 2 ** steps.q },
      { ...best, q: best.q * 2 ** -steps.q },
    ].map(valid);
    let moved = false;
    for (const filter of tries) {
      const next = costOf(filter);
      if (next < bestCost) {
        best = filter;
        bestCost = next;
        moved = true;
      }
    }
    if (!moved) {
      steps = {
        octave: steps.octave / 2,
        gain: steps.gain / 2,
        q: steps.q / 2,
      };
    }
  }
  return best;
};

/**
 * Parametric filters that bring a measured response closer to a target
 * between `low` and `high`. It adds one filter at a time at the biggest
 * error left, fits it, then fits every filter again with the others in
 * place. With `maxBoost` 0 it only cuts. Boosting can't fill a dip from a
 * room null and only wastes amplifier power.
 *
 * `measured` and `target` share their frequencies. Filters come back sorted
 * by frequency.
 */
export const suggestFilters = (
  measured: Point[],
  target: Point[],
  settings: ISuggestSettings,
): IPeakingFilter[] => {
  const inRange = measured
    .map((point, i): [Point, number] => [point, point[1] - target[i][1]])
    .filter(([[f]]) => f >= settings.low && f <= settings.high);
  const points = inRange.map(([point]) => point);
  const error = inRange.map(([, e]) => e);
  if (!points.length) return [];

  let filters: IPeakingFilter[] = [];
  for (let n = 0; n < settings.maxFilters; n++) {
    const left = points.map(([f], i) => error[i] + filtersDb(filters, f));
    // Too loud needs a cut. Too quiet needs a boost, if boosts are on.
    let index = -1;
    let size = settings.threshold;
    left.forEach((e, i) => {
      const fixable = e > 0 || settings.maxBoost > 0;
      if (fixable && Math.abs(e) > size) {
        size = Math.abs(e);
        index = i;
      }
    });
    if (index < 0) break;

    const before = cost(points, error, filters);
    const filter = refine(
      points,
      error,
      filters,
      startFilter(points, left, index, settings),
      settings,
    );
    const after = cost(points, error, [...filters, filter]);
    if (before - after < before * MIN_GAIN_SHARE) break;
    filters.push(filter);

    // Fit each filter again with the new one in place
    filters = filters.map((f, i) =>
      refine(
        points,
        error,
        filters.filter((_, j) => j !== i),
        f,
        settings,
      ),
    );
  }
  return filters.sort((a, b) => a.frequency - b.frequency);
};

/** The gain to take off before the filters so a boost can't clip */
export const preamp = (filters: IPeakingFilter[], points: Point[]): number => {
  const most = Math.max(0, ...points.map(([f]) => filtersDb(filters, f)));
  return most > 0 ? -Math.ceil(most * 10) / 10 : 0;
};
