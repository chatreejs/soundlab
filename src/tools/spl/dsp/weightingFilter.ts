import type { Weighting } from '../../rta/dsp/weighting';

/**
 * One second-order filter section, as [b0, b1, b2, a1, a2] with a0 = 1:
 * y[n] = b0 x[n] + b1 x[n-1] + b2 x[n-2] - a1 y[n-1] - a2 y[n-2]
 */
export type Biquad = [number, number, number, number, number];

// The pole frequencies of IEC 61672-1, in Hz
const F1 = 20.598997;
const F2 = 107.65265;
const F3 = 737.86223;
const F4 = 12194.217;

/**
 * Turns an analog section (b0 s² + b1 s + b2) / (a0 s² + a1 s + a2) into a
 * digital one with the bilinear transform.
 */
const bilinear = (
  [b0, b1, b2]: [number, number, number],
  [a0, a1, a2]: [number, number, number],
  sampleRate: number,
): Biquad => {
  const k = 2 * sampleRate;
  const k2 = k * k;
  const d0 = a0 * k2 + a1 * k + a2;
  return [
    (b0 * k2 + b1 * k + b2) / d0,
    (2 * b2 - 2 * b0 * k2) / d0,
    (b0 * k2 - b1 * k + b2) / d0,
    (2 * a2 - 2 * a0 * k2) / d0,
    (a0 * k2 - a1 * k + a2) / d0,
  ];
};

/** The gain of `sections` at `frequency`, in dB */
export const responseDb = (
  sections: Biquad[],
  frequency: number,
  sampleRate: number,
): number => {
  const w = (2 * Math.PI * frequency) / sampleRate;
  // z⁻¹ and z⁻² as complex numbers
  const c1 = Math.cos(w);
  const s1 = -Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = -Math.sin(2 * w);
  let power = 1;
  for (const [b0, b1, b2, a1, a2] of sections) {
    const nr = b0 + b1 * c1 + b2 * c2;
    const ni = b1 * s1 + b2 * s2;
    const dr = 1 + a1 * c1 + a2 * c2;
    const di = a1 * s1 + a2 * s2;
    power *= (nr * nr + ni * ni) / (dr * dr + di * di);
  }
  return 10 * Math.log10(power);
};

/**
 * The digital filter for a frequency weighting at a sample rate, as sections
 * to run one after the other. Z has none. The gain is 0 dB at 1 kHz, as the
 * standard defines it.
 *
 * The bilinear transform squeezes the response toward the Nyquist frequency,
 * so the top octave reads low: at 48 kHz, 0.5 dB at 8 kHz and 1.2 dB at
 * 10 kHz. That is inside the IEC 61672 class 1 limits. Pre-warping the high
 * pole overshoots by as much instead.
 */
export const weightingFilter = (
  weighting: Weighting,
  sampleRate: number,
): Biquad[] => {
  if (weighting === 'Z') return [];
  const w1 = 2 * Math.PI * F1;
  const w2 = 2 * Math.PI * F2;
  const w3 = 2 * Math.PI * F3;
  const w4 = 2 * Math.PI * F4;
  // s² / (s + ω1)²: the low cut both weightings share
  const lowCut = bilinear([1, 0, 0], [1, 2 * w1, w1 * w1], sampleRate);
  // 1 / (s + ω4)²: the high cut both weightings share
  const highCut = bilinear([0, 0, 1], [1, 2 * w4, w4 * w4], sampleRate);
  const sections =
    weighting === 'A'
      ? [
          lowCut,
          // s² / ((s + ω2)(s + ω3)): A's extra cut of the bass
          bilinear([1, 0, 0], [1, w2 + w3, w2 * w3], sampleRate),
          highCut,
        ]
      : [lowCut, highCut];

  const gain = 10 ** (-responseDb(sections, 1000, sampleRate) / 20);
  const [b0, b1, b2, a1, a2] = sections[0];
  sections[0] = [b0 * gain, b1 * gain, b2 * gain, a1, a2];
  return sections;
};
