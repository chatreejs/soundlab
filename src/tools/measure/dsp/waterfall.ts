import { spectrumPoints } from './response';

/** Each slice fades in over this time before its start, so the cut adds no ripple */
const RISE_MS = 1;

export interface IWaterfallSettings {
  /** Slices start from the peak up to this time, in ms */
  spanMs: number;
  slices: number;
  /** Each slice's length. A longer one shows finer bass detail but blurs time. */
  windowMs: number;
  low: number;
  high: number;
  smoothing: number;
}

export interface IWaterfall {
  /** Each slice's start after the peak, in ms */
  times: number[];
  frequencies: number[];
  /** dB per slice and frequency, 0 dB at the first slice's loudest point */
  levels: number[][];
}

/**
 * The spectral decay of an impulse response. Each slice is the spectrum of
 * the response from its start time onward, through a window of `windowMs`
 * with a 1 ms fade in and a fade out over its last quarter. A note that
 * keeps ringing keeps its level in later slices.
 */
export const waterfall = (
  ir: ArrayLike<number>,
  peak: number,
  sampleRate: number,
  settings: IWaterfallSettings,
): IWaterfall => {
  const { spanMs, slices, windowMs, low, high, smoothing } = settings;
  const rise = Math.round((RISE_MS / 1000) * sampleRate);
  const length = Math.round((windowMs / 1000) * sampleRate);
  const fade = Math.max(1, Math.floor(length / 4));
  const times: number[] = [];
  const spectra: [number, number][][] = [];
  for (let s = 0; s < slices; s++) {
    const ms = (spanMs * s) / Math.max(1, slices - 1);
    const start = peak + Math.round((ms / 1000) * sampleRate) - rise;
    const part = new Float64Array(rise + length);
    for (let i = 0; i < part.length; i++) {
      const at = start + i;
      if (at < 0 || at >= ir.length) continue;
      const tail = i - (part.length - fade);
      let gain = 1;
      if (i < rise) gain = 0.5 * (1 - Math.cos((Math.PI * i) / rise));
      else if (tail > 0) gain = 0.5 * (1 + Math.cos((Math.PI * tail) / fade));
      part[i] = ir[at] * gain;
    }
    times.push(ms);
    spectra.push(spectrumPoints(part, sampleRate, smoothing, low, high));
  }
  const top = Math.max(...spectra[0].map(([, db]) => db));
  return {
    times,
    frequencies: spectra[0].map(([f]) => f),
    levels: spectra.map((points) => points.map(([, db]) => db - top)),
  };
};

export interface IRinging {
  frequency: number;
  /** The time for this frequency to fall by `drop` dB, in ms */
  ms: number;
  /** True when it hadn't fallen that far by the last slice */
  longer: boolean;
}

/**
 * The notes that ring longest. A note is a point of the first slice that is
 * the loudest within a quarter octave either side and no more than `floor`
 * dB below the loudest point. For each one it finds the time its level takes
 * to fall `drop` dB, and returns the longest. Only peaks count, because the
 * sides of a ringing note, and the small bumps the window adds beside it,
 * fade as slowly as the note.
 */
export const longestRinging = (
  { times, frequencies, levels }: IWaterfall,
  count = 5,
  drop = 20,
  floor = 30,
): IRinging[] => {
  const first = levels[0];
  const last = times[times.length - 1];
  const ringing = (i: number): IRinging => {
    const end = first[i] - drop;
    for (let s = 1; s < times.length; s++) {
      const level = levels[s][i];
      if (level <= end) {
        // Between the slices on either side of the crossing
        const before = levels[s - 1][i];
        const t = (before - end) / (before - level || 1);
        const ms = times[s - 1] + t * (times[s] - times[s - 1]);
        return { frequency: frequencies[i], ms, longer: false };
      }
    }
    return { frequency: frequencies[i], ms: last, longer: true };
  };

  // The points are evenly spaced on a log scale
  const perOctave = 1 / Math.log2(frequencies[1] / frequencies[0]);
  const reach = Math.max(1, Math.round(perOctave / 4));
  const peaks: IRinging[] = [];
  for (let i = 1; i < frequencies.length - 1; i++) {
    if (first[i] < -floor) continue;
    let loudest = true;
    const end = Math.min(frequencies.length - 1, i + reach);
    for (let j = Math.max(0, i - reach); j <= end; j++) {
      // Ties go to the lower frequency, so a flat top counts once
      const louder = j < i ? first[j] >= first[i] : first[j] > first[i];
      if (j !== i && louder) loudest = false;
    }
    if (loudest) peaks.push(ringing(i));
  }
  return peaks.sort((a, b) => b.ms - a.ms).slice(0, count);
};
