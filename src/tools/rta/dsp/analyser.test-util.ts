import { BASE_COUNT } from './bands';
import { binsToBandPower, blackman, buildBinMap } from './spectrum';

/** In-place radix-2 FFT */
const fft = (re: Float64Array, im: Float64Array): void => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(angle * k);
        const wi = Math.sin(angle * k);
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
};

/** What AnalyserNode.getFloatFrequencyData returns for one frame, smoothing off */
export const analyserFrame = (frame: ArrayLike<number>): Float32Array => {
  const n = frame.length;
  const re = Float64Array.from(frame, (x, i) => x * blackman(i, n));
  const im = new Float64Array(n);
  fft(re, im);
  return Float32Array.from({ length: n / 2 }, (_, k) => {
    const magnitude = Math.hypot(re[k], im[k]) / n;
    return 20 * Math.log10(magnitude);
  });
};

/** Mean base band power of a signal, over back-to-back analyser frames */
export const analyse = (
  signal: Float32Array,
  sampleRate: number,
  fftSize: number,
): Float64Array => {
  const map = buildBinMap(sampleRate, fftSize);
  const scratch = new Float64Array(fftSize / 2);
  const frame = new Float64Array(BASE_COUNT);
  const sum = new Float64Array(BASE_COUNT);
  let frames = 0;
  for (let start = 0; start + fftSize <= signal.length; start += fftSize) {
    binsToBandPower(
      analyserFrame(signal.subarray(start, start + fftSize)),
      map,
      frame,
      scratch,
    );
    frame.forEach((p, i) => (sum[i] += p));
    frames++;
  }
  return sum.map((p) => p / frames);
};

/** A seeded uniform generator in [0, 1), so tests are repeatable */
export const seededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
};
