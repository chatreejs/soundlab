/**
 * Pink noise (−3 dB per octave, equal power in every fractional-octave band),
 * from white noise through Paul Kellet's refined filter. It is within
 * ±0.05 dB of pink above 9.2 Hz at 44.1 kHz.
 */
export const generatePinkNoise = (
  length: number,
  random: () => number = Math.random,
): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
  }
  // Drop the filter's start-up offset and scale to an RMS of 1
  const mean = out.reduce((sum, v) => sum + v, 0) / length;
  let squares = 0;
  for (let i = 0; i < length; i++) {
    out[i] -= mean;
    squares += out[i] * out[i];
  }
  const scale = 1 / Math.sqrt(squares / length);
  for (let i = 0; i < length; i++) out[i] *= scale;
  return out;
};

export type NoiseBand = 'full' | 'mid' | 'sub';

export const NOISE_BANDS: Record<
  NoiseBand,
  { name: string; low: number; high: number; description: string }
> = {
  full: {
    name: 'Full range',
    low: 20,
    high: 20000,
    description: 'For the frequency response of each speaker.',
  },
  mid: {
    name: '500 Hz – 2 kHz',
    low: 500,
    high: 2000,
    description: 'For level matching: set each speaker to the same SPL.',
  },
  sub: {
    name: 'Subwoofer 30–80 Hz',
    low: 30,
    high: 80,
    description: 'For the subwoofer level and its crossover region.',
  },
};

/**
 * The gain that keeps band-limited pink noise at the RMS of the full-range
 * signal. Pink noise has the same power in every octave, so the share in
 * low…high is ln(high/low) / ln(20000/20).
 */
export const bandGainCompensation = (band: NoiseBand): number => {
  const { low, high } = NOISE_BANDS[band];
  const full = NOISE_BANDS.full;
  return Math.sqrt(Math.log(full.high / full.low) / Math.log(high / low));
};

/** dBFS (AES17, full-scale sine = 0 dBFS) to the RMS of a signal */
export const dbfsToRms = (dbfs: number): number =>
  10 ** (dbfs / 20) / Math.SQRT2;

export const NOISE_SECONDS = 10;
