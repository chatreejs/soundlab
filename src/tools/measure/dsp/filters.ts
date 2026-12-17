type Section = [number, number, number, number, number];

/** A second-order Butterworth high- or low-pass, as [b0, b1, b2, a1, a2] */
const butterworth = (
  type: 'highpass' | 'lowpass',
  frequency: number,
  sampleRate: number,
): Section => {
  const w = (2 * Math.PI * frequency) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  const b =
    type === 'highpass'
      ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
      : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * cos) / a0, (1 - alpha) / a0];
};

const runSections = (input: ArrayLike<number>, sections: Section[]) => {
  const out = Float64Array.from(input);
  for (const [b0, b1, b2, a1, a2] of sections) {
    let s1 = 0;
    let s2 = 0;
    for (let i = 0; i < out.length; i++) {
      // Transposed direct form II
      const x = out[i];
      const y = b0 * x + s1;
      s1 = b1 * x - a1 * y + s2;
      s2 = b2 * x - a2 * y;
      out[i] = y;
    }
  }
  return out;
};

/** One octave around `center`, with fourth-order slopes on each side */
export const octaveBand = (
  signal: ArrayLike<number>,
  center: number,
  sampleRate: number,
): Float64Array => {
  const low = center / Math.SQRT2;
  const high = Math.min(center * Math.SQRT2, 0.45 * sampleRate);
  return runSections(signal, [
    butterworth('highpass', low, sampleRate),
    butterworth('highpass', low, sampleRate),
    butterworth('lowpass', high, sampleRate),
    butterworth('lowpass', high, sampleRate),
  ]);
};

/**
 * A low-pass with no phase shift: a fourth-order Butterworth run forward and
 * then backward. Peaks stay where they were, so arrival times in the filtered
 * signal compare with each other.
 */
export const zeroPhaseLowpass = (
  signal: ArrayLike<number>,
  frequency: number,
  sampleRate: number,
): Float64Array => {
  const sections = [
    butterworth('lowpass', frequency, sampleRate),
    butterworth('lowpass', frequency, sampleRate),
  ];
  const forward = runSections(signal, sections).reverse();
  return runSections(forward, sections).reverse();
};
