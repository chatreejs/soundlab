import type { Weighting } from '../../rta/dsp/weighting';

/** The order of the weightings in every array the meter sends */
export const SPL_WEIGHTINGS: Weighting[] = ['Z', 'A', 'C'];

export const weightingIndex = (weighting: Weighting): number =>
  SPL_WEIGHTINGS.indexOf(weighting);

/** IEC 61672 time constants, in seconds */
export const FAST_S = 0.125;
export const SLOW_S = 1;

/**
 * A mean square in dBFS. A full-scale sine has a mean square of 0.5 and reads
 * 0 dBFS (AES17), the same as the RTA's levels.
 */
export const msToDb = (meanSquare: number): number =>
  10 * Math.log10(2 * meanSquare);

/**
 * A sample peak on the same scale as `msToDb`. A sine's peak reads 3 dB above
 * its RMS level, as a sound level meter's peak does.
 */
export const peakToDb = (peak: number): number =>
  20 * Math.log10(peak * Math.SQRT2);

export type LeqMetric =
  'leq1' | 'leq5' | 'leq10' | 'leq15' | 'leq60' | 'leqAll';

export type SplMetric = 'fast' | 'slow' | 'peak' | LeqMetric;

/** Each rolling Leq's window in seconds. `leqAll` runs since the last reset. */
export const LEQ_WINDOWS: Record<LeqMetric, number | null> = {
  leq1: 60,
  leq5: 300,
  leq10: 600,
  leq15: 900,
  leq60: 3600,
  leqAll: null,
};

export const LEQ_METRICS = Object.keys(LEQ_WINDOWS) as LeqMetric[];

export const isLeq = (metric: SplMetric): metric is LeqMetric =>
  metric in LEQ_WINDOWS;

const LEQ_NAMES: Record<LeqMetric, string> = {
  leq1: '1 min',
  leq5: '5 min',
  leq10: '10 min',
  leq15: '15 min',
  leq60: '1 h',
  leqAll: 'total',
};

/** The usual short name, such as LAS, LCpeak or LAeq 10 min */
export const metricName = (metric: SplMetric, weighting: Weighting): string => {
  switch (metric) {
    case 'fast':
      return `L${weighting}F`;
    case 'slow':
      return `L${weighting}S`;
    case 'peak':
      return `L${weighting}peak`;
    default:
      return `L${weighting}eq ${LEQ_NAMES[metric]}`;
  }
};

/** What each metric means, for the picker */
export const METRIC_LABELS: Record<SplMetric, string> = {
  fast: 'Fast (125 ms)',
  slow: 'Slow (1 s)',
  peak: 'Peak',
  leq1: 'Leq 1 min',
  leq5: 'Leq 5 min',
  leq10: 'Leq 10 min',
  leq15: 'Leq 15 min',
  leq60: 'Leq 1 hour',
  leqAll: 'Leq since reset',
};

/**
 * The value below which `fraction` of the sorted values fall, with linear
 * interpolation between neighbors
 */
export const quantile = (sorted: number[], fraction: number): number => {
  const position = (sorted.length - 1) * fraction;
  const below = Math.floor(position);
  const above = Math.min(below + 1, sorted.length - 1);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
};
