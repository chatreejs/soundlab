import { BASE_BANDS, BASE_COUNT } from './bands';

/**
 * Converts the output of a Web Audio AnalyserNode into base band powers.
 *
 * The analyser returns |X[k]| in dB, where X[k] = 1/N · Σ w[n]·x[n]·e^(−2πikn/N)
 * and w is a Blackman window (α = 0.16). For a signal with mean square σ², the
 * one-sided bins sum to σ² · mean(w²) / 2, so scaling each bin's power by
 * 2 / mean(w²) gives the mean square again. Levels are then in dBFS as AES17
 * defines it. A full-scale sine reads 0 dBFS, which is 3 dB above its mean
 * square of 0.5.
 */

const BLACKMAN_ALPHA = 0.16;
const A0 = (1 - BLACKMAN_ALPHA) / 2;
const A1 = 0.5;
const A2 = BLACKMAN_ALPHA / 2;

/** The mean of the squared Blackman window, about 0.3046 */
export const WINDOW_MEAN_SQUARE = A0 ** 2 + A1 ** 2 / 2 + A2 ** 2 / 2;

/** Multiplies |X[k]|² to give each bin's share of the full-scale-sine-referenced power */
export const BIN_POWER_SCALE = (2 / WINDOW_MEAN_SQUARE) * 2;

/** The Blackman window the analyser applies, for tests and offline use */
export const blackman = (n: number, size: number): number =>
  A0 -
  A1 * Math.cos((2 * Math.PI * n) / size) +
  A2 * Math.cos((4 * Math.PI * n) / size);

/**
 * Which FFT bins feed each base band and by how much. Bin k covers
 * (k − ½)·Δf … (k + ½)·Δf. A bin that straddles a band edge splits its power
 * by overlap, and a band narrower than a bin takes the bin's power density
 * times its own width. Pink noise then reads flat in every band, at any FFT size.
 */
export interface IBinMap {
  sampleRate: number;
  fftSize: number;
  /** Entries of band i are offsets[i] … offsets[i + 1] − 1 */
  offsets: Uint32Array;
  bins: Uint32Array;
  weights: Float64Array;
}

export const buildBinMap = (sampleRate: number, fftSize: number): IBinMap => {
  const binWidth = sampleRate / fftSize;
  const binCount = fftSize / 2;
  const offsets = new Uint32Array(BASE_COUNT + 1);
  const bins: number[] = [];
  const weights: number[] = [];

  BASE_BANDS.forEach((band, i) => {
    offsets[i] = bins.length;
    const first = Math.max(1, Math.round(band.low / binWidth));
    const last = Math.min(binCount - 1, Math.round(band.high / binWidth));
    for (let k = first; k <= last; k++) {
      const overlap =
        Math.min(band.high, (k + 0.5) * binWidth) -
        Math.max(band.low, (k - 0.5) * binWidth);
      if (overlap > 0) {
        bins.push(k);
        weights.push(overlap / binWidth);
      }
    }
  });
  offsets[BASE_COUNT] = bins.length;

  return {
    sampleRate,
    fftSize,
    offsets,
    bins: Uint32Array.from(bins),
    weights: Float64Array.from(weights),
  };
};

/**
 * Fills `out` with the power of each base band, from analyser bins in dB.
 * `scratch` must hold fftSize / 2 values. Pass the same one on every call.
 */
export const binsToBandPower = (
  binDb: Float32Array,
  map: IBinMap,
  out: Float64Array,
  scratch: Float64Array,
): void => {
  for (let k = 0; k < binDb.length; k++) {
    const db = binDb[k];
    scratch[k] = db === -Infinity ? 0 : 10 ** (db / 10) * BIN_POWER_SCALE;
  }
  for (let i = 0; i < BASE_COUNT; i++) {
    let power = 0;
    for (let j = map.offsets[i]; j < map.offsets[i + 1]; j++) {
      power += scratch[map.bins[j]] * map.weights[j];
    }
    out[i] = power;
  }
};

export type AveragingMode = 'none' | 'fast' | 'slow' | 'infinite';

/** Exponential time constants in seconds, as on a sound level meter */
export const TIME_CONSTANTS: Record<'fast' | 'slow', number> = {
  fast: 0.125,
  slow: 1,
};

/**
 * Averages band powers over time. Fast and Slow are exponential; Infinite is
 * the plain mean of every frame since the last reset, which settles on a
 * steady curve for pink noise.
 */
export class PowerAverager {
  readonly values: Float64Array;
  count = 0;

  constructor(
    size: number,
    public mode: AveragingMode,
  ) {
    this.values = new Float64Array(size);
  }

  reset(): void {
    this.count = 0;
    this.values.fill(0);
  }

  /** Adds a frame that arrived `dt` seconds after the previous one */
  update(power: ArrayLike<number>, dt: number): void {
    this.count++;
    const { values, mode } = this;
    if (this.count === 1 || mode === 'none') {
      for (let i = 0; i < values.length; i++) values[i] = power[i];
      return;
    }
    const alpha =
      mode === 'infinite'
        ? 1 / this.count
        : 1 - Math.exp(-dt / TIME_CONSTANTS[mode]);
    for (let i = 0; i < values.length; i++) {
      values[i] += (power[i] - values[i]) * alpha;
    }
  }
}
