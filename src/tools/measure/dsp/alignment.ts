import { zeroPhaseLowpass } from './filters';

/** Compare the full range, or only the bass, to line up a subwoofer */
export type AlignBand = 'full' | 'low';

/** The bass comparison keeps everything below this */
export const LOW_BAND_HZ = 150;

/** How much of the response around the peak each comparison looks at, in seconds */
const SPAN: Record<AlignBand, { before: number; after: number }> = {
  full: { before: 0.005, after: 0.02 },
  low: { before: 0.05, after: 0.1 },
};

/** Opposite peaks this close in size make the polarity unclear */
const UNCLEAR_RATIO = 0.8;

export type Polarity = 'normal' | 'inverted' | 'unclear';

export interface IArrival {
  /** When the sound arrives, in ms after playback, device delay included */
  ms: number;
  polarity: Polarity;
  /** The direct sound's energy in dB, relative to an impulse of 1 */
  level: number;
  /** The response around the arrival, `before` seconds earlier to `after` later */
  trace: Float64Array;
  /** The trace's first sample, in ms after playback */
  traceStartMs: number;
}

export interface IAlignInput {
  ir: Float64Array;
  /** Index of the largest sample in `ir` */
  peak: number;
  /** When `peak` arrives, in ms after playback */
  delayMs: number;
  sampleRate: number;
}

/**
 * When a speaker's sound arrives, which way its first peak points and how loud
 * its direct sound is. The bass comparison low-passes the response first,
 * so a subwoofer compares with the mains in the range where they overlap.
 */
export const arrivalOf = (
  { ir, peak, delayMs, sampleRate }: IAlignInput,
  band: AlignBand,
): IArrival => {
  const span = SPAN[band];
  const from = Math.max(0, peak - Math.round(span.before * 2 * sampleRate));
  const to = Math.min(
    ir.length,
    peak + Math.round(span.after * 2 * sampleRate),
  );
  let part = ir.subarray(from, to);
  if (band === 'low') part = zeroPhaseLowpass(part, LOW_BAND_HZ, sampleRate);

  // The largest sample near the full-range peak
  const searchFrom = Math.max(
    0,
    peak - from - Math.round(span.before * sampleRate),
  );
  const searchTo = Math.min(
    part.length,
    peak - from + Math.round(span.after * sampleRate),
  );
  let top = searchFrom;
  for (let i = searchFrom; i < searchTo; i++) {
    if (Math.abs(part[i]) > Math.abs(part[top])) top = i;
  }

  // Compare it with the biggest swing the other way within half a cycle
  const halfCycle = Math.round(
    (band === 'low' ? 0.5 / LOW_BAND_HZ : 0.0005) * sampleRate,
  );
  const sign = Math.sign(part[top]);
  let opposite = 0;
  for (
    let i = Math.max(0, top - halfCycle);
    i < Math.min(part.length, top + halfCycle);
    i++
  ) {
    if (Math.sign(part[i]) === -sign) {
      opposite = Math.max(opposite, Math.abs(part[i]));
    }
  }
  const polarity: Polarity =
    opposite > UNCLEAR_RATIO * Math.abs(part[top])
      ? 'unclear'
      : sign > 0
        ? 'normal'
        : 'inverted';

  // Energy from two half cycles before the peak to eight after, 1 ms to 4 ms at full range
  const energyFrom = Math.max(0, top - halfCycle * 2);
  const energyTo = Math.min(part.length, top + halfCycle * 8);
  let energy = 0;
  for (let i = energyFrom; i < energyTo; i++) energy += part[i] ** 2;

  const msPerSample = 1000 / sampleRate;
  const traceFrom = Math.max(0, top - Math.round(span.before * sampleRate));
  const traceTo = Math.min(
    part.length,
    top + Math.round(span.after * sampleRate),
  );
  return {
    ms: delayMs + (from + top - peak) * msPerSample,
    polarity,
    level: 10 * Math.log10(energy || 1e-30),
    trace: part.slice(traceFrom, traceTo),
    traceStartMs: delayMs + (from + traceFrom - peak) * msPerSample,
  };
};

export interface IAlignment {
  /** ms after the earliest speaker */
  lateMs: number;
  /** The extra path, in cm */
  furtherCm: number;
  /** dB relative to the loudest */
  levelDb: number;
}

/** Sound travels 34.3 cm per ms at 20 °C */
const CM_PER_MS = 34.3;

/** Each arrival compared with the earliest and the loudest */
export const compareArrivals = (arrivals: IArrival[]): IAlignment[] => {
  const first = Math.min(...arrivals.map((a) => a.ms));
  const loudest = Math.max(...arrivals.map((a) => a.level));
  return arrivals.map((a) => ({
    lateMs: a.ms - first,
    furtherCm: (a.ms - first) * CM_PER_MS,
    levelDb: a.level - loudest,
  }));
};
