import { bandsFor } from './bands';
import { dbfsToRms } from './pinkNoise';

export type SignalType = 'pink' | 'white' | 'sine' | 'sweep' | 'lr';
export type SignalChannel = 'left' | 'both' | 'right';
export type SignalSide = 'left' | 'right' | 'both';
/** Pink noise bands: full range, two fixed ranges, or one octave or third */
export type NoiseBand = 'full' | 'mid' | 'sub' | 'octave' | 'third';

export interface ISignalSettings {
  type: SignalType;
  /** Pink and L/R only. White noise is always full range. */
  band: NoiseBand;
  /** The center of an octave or third band, in Hz */
  bandCenter: number;
  channel: SignalChannel;
  /** Separate noise for each speaker when both play */
  uncorrelated: boolean;
  /** For noise, the full-range signal's RMS in dBFS. For a sine or sweep, the tone's level in dBFS. */
  level: number;
  /** Sine frequency in Hz */
  frequency: number;
  sweepSeconds: number;
  /** How long L/R stays on each side */
  stepSeconds: number;
}

export const DEFAULT_SIGNAL: ISignalSettings = {
  type: 'pink',
  band: 'full',
  bandCenter: 1000,
  channel: 'both',
  uncorrelated: false,
  level: -20,
  frequency: 1000,
  sweepSeconds: 10,
  stepSeconds: 2,
};

export const SIGNAL_TYPES: { value: SignalType; label: string }[] = [
  { value: 'pink', label: 'Pink noise' },
  { value: 'white', label: 'White noise' },
  { value: 'sine', label: 'Sine tone' },
  { value: 'sweep', label: 'Sine sweep' },
  { value: 'lr', label: 'Left/right check' },
];

/** Tones put all their power at one frequency, so they start quieter than noise */
export const isTone = (type: SignalType): boolean =>
  type === 'sine' || type === 'sweep';
export const MAX_TONE_START_LEVEL = -30;

export const FULL_RANGE = { low: 20, high: 20000 };
export const SWEEP_RANGE = FULL_RANGE;
export const SWEEP_SECONDS = [5, 10, 20];
export const STEP_SECONDS = [1, 2, 3];
export const SINE_PRESETS = [40, 80, 100, 1000, 10000];
/** L/R plays left, then right, then both, and starts over */
export const LR_SIDES: SignalSide[] = ['left', 'right', 'both'];
/** Silence after each sweep, so the start of the next one is easy to hear */
export const SWEEP_GAP_SECONDS = 0.5;

export const NOISE_BAND_PRESETS: Record<
  'full' | 'mid' | 'sub',
  { low: number; high: number }
> = {
  full: FULL_RANGE,
  mid: { low: 500, high: 2000 },
  sub: { low: 30, high: 80 },
};

export const NOISE_BAND_OPTIONS: {
  value: NoiseBand;
  label: string;
  description: string;
}[] = [
  {
    value: 'full',
    label: 'Full range',
    description: 'For the frequency response of each speaker.',
  },
  {
    value: 'mid',
    label: '500 Hz – 2 kHz',
    description: 'For level matching: set each speaker to the same SPL.',
  },
  {
    value: 'sub',
    label: 'Subwoofer 30–80 Hz',
    description: 'For the subwoofer level and its crossover region.',
  },
  {
    value: 'octave',
    label: 'One octave',
    description:
      'Noise only around one frequency, while you adjust an EQ band.',
  },
  {
    value: 'third',
    label: 'One third octave',
    description: 'A narrower band, for a single room mode or EQ notch.',
  },
];

/** The centers a band of this kind can have */
export const bandCenters = (band: 'octave' | 'third') =>
  bandsFor(band === 'octave' ? 1 : 3);

/** The nearest center of that kind, so switching between octave and third keeps the frequency */
export const snapCenter = (band: 'octave' | 'third', hz: number): number =>
  bandCenters(band).reduce((best, b) =>
    Math.abs(Math.log(b.center / hz)) < Math.abs(Math.log(best.center / hz))
      ? b
      : best,
  ).center;

/** The band's edges in Hz, or null when the noise plays unfiltered */
export const bandEdges = (
  band: NoiseBand,
  center: number,
): { low: number; high: number } | null => {
  if (band === 'full') return null;
  if (band === 'mid' || band === 'sub') return NOISE_BAND_PRESETS[band];
  const half = 2 ** (1 / (band === 'octave' ? 2 : 6));
  return { low: center / half, high: center * half };
};

/**
 * The gain that keeps band-limited pink noise at the RMS of the full-range
 * signal. Pink noise has the same power in every octave, so the share in
 * low…high is ln(high/low) / ln(20000/20).
 */
export const bandGainCompensation = (
  band: NoiseBand,
  center: number,
): number => {
  const edges = bandEdges(band, center);
  if (!edges) return 1;
  return Math.sqrt(
    Math.log(FULL_RANGE.high / FULL_RANGE.low) /
      Math.log(edges.high / edges.low),
  );
};

/**
 * The gain for the generator's buffer or oscillator. Noise buffers have an
 * RMS of 1; tones have a peak of 1, and a full-scale sine is 0 dBFS.
 */
export const signalGain = (s: ISignalSettings): number => {
  switch (s.type) {
    case 'sine':
    case 'sweep':
      return 10 ** (s.level / 20);
    case 'white':
      return dbfsToRms(s.level);
    default:
      return dbfsToRms(s.level) * bandGainCompensation(s.band, s.bandCenter);
  }
};

/** Uniform white noise with an RMS of 1 */
export const generateWhiteNoise = (
  length: number,
  random: () => number = Math.random,
): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(length);
  // A uniform value in −1…1 has an RMS of 1/√3
  for (let i = 0; i < length; i++) out[i] = (random() * 2 - 1) * Math.sqrt(3);
  return out;
};

/** The frequency of a log sweep at time t of `seconds` */
export const sweepFrequency = (
  t: number,
  seconds: number,
  { low, high } = SWEEP_RANGE,
): number => low * (high / low) ** (t / seconds);

/**
 * A logarithmic sine sweep with a peak of 1. It spends equal time on each
 * octave, as long on 20 to 40 Hz as on 10 to 20 kHz. Short fades at both ends
 * avoid clicks, and a gap of silence follows.
 */
export const generateSweep = (
  seconds: number,
  sampleRate: number,
  { low, high } = SWEEP_RANGE,
): Float32Array<ArrayBuffer> => {
  const length = Math.round(seconds * sampleRate);
  const out = new Float32Array(
    length + Math.round(SWEEP_GAP_SECONDS * sampleRate),
  );
  const rate = Math.log(high / low);
  const fade = Math.round(0.02 * sampleRate);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    // The phase is the integral of the frequency
    const phase =
      ((2 * Math.PI * low * seconds) / rate) *
      (Math.exp((t * rate) / seconds) - 1);
    const edge = Math.min(1, i / fade, (length - 1 - i) / fade);
    out[i] = Math.sin(phase) * edge;
  }
  return out;
};

/** The sine's frequency slider maps steps 0 to 1000 onto 20 Hz to 20 kHz on a log scale */
export const SLIDER_STEPS = 1000;
export const sliderToHz = (x: number): number => {
  const hz =
    FULL_RANGE.low * (FULL_RANGE.high / FULL_RANGE.low) ** (x / SLIDER_STEPS);
  return Number(hz.toPrecision(3));
};
export const hzToSlider = (hz: number): number =>
  Math.round(
    (Math.log(hz / FULL_RANGE.low) /
      Math.log(FULL_RANGE.high / FULL_RANGE.low)) *
      SLIDER_STEPS,
  );
