/** A parametric EQ band */
export interface IPeakingFilter {
  frequency: number;
  /** dB, negative for a cut */
  gain: number;
  q: number;
}

/** The sample rate the filters' curves are worked out at */
export const CURVE_RATE = 48000;

/**
 * A peaking filter's biquad, from the Audio EQ Cookbook, as [b0, b1, b2, a1,
 * a2] divided by a0
 */
export const peakingCoefficients = (
  { frequency, gain, q }: IPeakingFilter,
  sampleRate: number,
): [number, number, number, number, number] => {
  const a = 10 ** (gain / 40);
  const w = (2 * Math.PI * frequency) / sampleRate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha / a;
  return [
    (1 + alpha * a) / a0,
    (-2 * cos) / a0,
    (1 - alpha * a) / a0,
    (-2 * cos) / a0,
    (1 - alpha / a) / a0,
  ];
};

/** A filter's gain at `f`, in dB */
export const peakingDb = (
  filter: IPeakingFilter,
  f: number,
  sampleRate = CURVE_RATE,
): number => {
  const [b0, b1, b2, a1, a2] = peakingCoefficients(filter, sampleRate);
  const w = (2 * Math.PI * f) / sampleRate;
  const c1 = Math.cos(w);
  const s1 = Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = Math.sin(2 * w);
  // |b0 + b1 e^-jw + b2 e^-2jw|² over the same for the poles
  const numRe = b0 + b1 * c1 + b2 * c2;
  const numIm = -(b1 * s1 + b2 * s2);
  const denRe = 1 + a1 * c1 + a2 * c2;
  const denIm = -(a1 * s1 + a2 * s2);
  return 10 * Math.log10((numRe ** 2 + numIm ** 2) / (denRe ** 2 + denIm ** 2));
};

/** Several filters' combined gain at `f`, in dB */
export const filtersDb = (filters: IPeakingFilter[], f: number): number =>
  filters.reduce((sum, filter) => sum + peakingDb(filter, f), 0);

/** The Q of a filter whose bandwidth is `octaves` wide */
export const qFromOctaves = (octaves: number): number => {
  const ratio = 2 ** octaves;
  return Math.sqrt(ratio) / (ratio - 1);
};
