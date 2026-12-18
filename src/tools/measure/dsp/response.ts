import { nextPowerOfTwo, realFft } from './fft';

export type Point = [number, number];

/**
 * How much of the response before the peak to keep, in ms. It is a quarter
 * of the window, clamped between these. The band edges of the measurement ring before the
 * peak too, and cutting that off would dent the bass.
 */
const MIN_PRE_PEAK_MS = 1;
const MAX_PRE_PEAK_MS = 125;
/** Output points per octave */
const POINTS_PER_OCTAVE = 48;

/**
 * The response windows. A long one keeps the room's reflections and its bass
 * detail. A short one keeps only the direct sound, like a measurement outside,
 * but can't see below about 1000 / ms Hz.
 */
export const RESPONSE_WINDOWS = [
  { value: 500, label: 'Room 500 ms' },
  { value: 100, label: '100 ms' },
  { value: 20, label: '20 ms' },
  { value: 5, label: 'Gated 5 ms' },
];

/** 1/N octave smoothing; 0 shows the raw response */
export const SMOOTHINGS = [0, 48, 24, 12, 6, 3, 1];

/** The lowest frequency a window of `ms` can show */
export const windowLowLimit = (ms: number): number => 1000 / ms;

/**
 * Cuts the response from a little before its peak to `ms` after it. Half-Hann
 * fades in before the peak and out over the last quarter keep the cuts from
 * adding ripple.
 */
export const windowed = (
  ir: ArrayLike<number>,
  peak: number,
  sampleRate: number,
  ms: number,
): Float64Array => {
  const preMs = Math.min(MAX_PRE_PEAK_MS, Math.max(MIN_PRE_PEAK_MS, ms / 4));
  const start = Math.max(0, peak - Math.round((preMs / 1000) * sampleRate));
  const pre = peak - start;
  const post = Math.min(ir.length - peak, Math.round((ms / 1000) * sampleRate));
  const fade = Math.max(1, Math.floor(post / 4));
  const out = new Float64Array(pre + post);
  for (let i = 0; i < out.length; i++) {
    const tail = i - (out.length - fade);
    let gain = 1;
    if (i < pre) gain = 0.5 * (1 - Math.cos((Math.PI * i) / pre));
    else if (tail > 0) gain = 0.5 * (1 + Math.cos((Math.PI * tail) / fade));
    out[i] = ir[start + i] * gain;
  }
  return out;
};

/**
 * The spectrum of `part` in dB at 1/48-octave points from `low` to `high`.
 * With smoothing, each point is the mean power over 1/N octave around it, as
 * the RTA's bands are.
 */
export const spectrumPoints = (
  part: ArrayLike<number>,
  sampleRate: number,
  smoothing: number,
  low = 20,
  high = 20000,
): Point[] => {
  // Zero padding past the window gives smooth curves on screen
  const size = nextPowerOfTwo(Math.max(part.length, sampleRate / 2));
  const { re, im } = realFft(part, size);
  const bins = size / 2 + 1;
  const binHz = sampleRate / size;
  // Running sums make any band's mean power a subtraction
  const sums = new Float64Array(bins + 1);
  for (let k = 0; k < bins; k++)
    sums[k + 1] = sums[k] + re[k] ** 2 + im[k] ** 2;
  const powerAt = (f: number) => {
    const k = Math.min(bins - 2, Math.floor(f / binHz));
    const t = f / binHz - k;
    const a = sums[k + 1] - sums[k];
    const b = sums[k + 2] - sums[k + 1];
    return a + (b - a) * t;
  };

  const count = Math.round(Math.log2(high / low) * POINTS_PER_OCTAVE);
  const half = smoothing ? 2 ** (1 / (2 * smoothing)) : 1;
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const f = low * 2 ** (i / POINTS_PER_OCTAVE);
    if (f >= sampleRate / 2) break;
    let power: number;
    const from = Math.ceil(f / half / binHz);
    const to = Math.min(bins - 1, Math.floor((f * half) / binHz));
    if (smoothing && to >= from) {
      power = (sums[to + 1] - sums[from]) / (to - from + 1);
    } else {
      power = powerAt(f);
    }
    points.push([f, 10 * Math.log10(Math.max(power, 1e-30))]);
  }
  return points;
};

/** The frequency response in dB from 20 Hz to 20 kHz, cut by `windowed` */
export const frequencyResponse = (
  ir: ArrayLike<number>,
  peak: number,
  sampleRate: number,
  ms: number,
  smoothing: number,
): Point[] =>
  spectrumPoints(windowed(ir, peak, sampleRate, ms), sampleRate, smoothing);
