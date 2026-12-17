/** Octave band centers for reverb time, 63 Hz to 8 kHz */
export const RT_BANDS = [
  { center: 62.5, label: '63' },
  { center: 125, label: '125' },
  { center: 250, label: '250' },
  { center: 500, label: '500' },
  { center: 1000, label: '1k' },
  { center: 2000, label: '2k' },
  { center: 4000, label: '4k' },
  { center: 8000, label: '8k' },
];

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

export interface IDecay {
  /** The Schroeder decay curve in dB, 0 at the start, one value per sample */
  edc: Float64Array;
  /** Seconds, or null when the decay doesn't reach far enough down */
  edt: number | null;
  t20: number | null;
  t30: number | null;
  /** How far the decay starts above the noise, in dB */
  range: number;
}

/** The moving mean over 10 ms, for finding where the decay meets the noise */
const SMOOTH_S = 0.01;

/**
 * Reverb time from a decay that starts at index 0. The curve is the
 * Schroeder backward integral of the squared signal, with the noise floor
 * taken off and the integral stopped where the decay meets the noise.
 * EDT fits 0 to −10 dB, T20 −5 to −25 dB and T30 −5 to −35 dB, each scaled
 * to 60 dB. As ISO 3382 asks, a fit needs the noise at least 10 dB below its
 * bottom level, or the time is null.
 */
export const decayOf = (
  signal: ArrayLike<number>,
  sampleRate: number,
): IDecay => {
  const n = signal.length;
  const energy = new Float64Array(n);
  for (let i = 0; i < n; i++) energy[i] = signal[i] ** 2;

  const tail = Math.floor(n * 0.9);
  let noise = 0;
  for (let i = tail; i < n; i++) noise += energy[i];
  noise /= Math.max(1, n - tail);

  // Where the smoothed energy first falls to 3 dB above the noise
  const width = Math.max(1, Math.round(SMOOTH_S * sampleRate));
  let sum = 0;
  let loudest = 0;
  let cross = n;
  for (let i = 0; i < n; i++) {
    sum += energy[i] - (i >= width ? energy[i - width] : 0);
    const mean = sum / Math.min(i + 1, width);
    loudest = Math.max(loudest, mean);
    if (i >= width && mean <= noise * 2) {
      cross = i;
      break;
    }
  }

  const edc = new Float64Array(n).fill(-Infinity);
  let total = 0;
  for (let i = cross - 1; i >= 0; i--) {
    total += energy[i] - noise;
    edc[i] = total;
  }
  const start = edc[0] > 0 ? edc[0] : 1;
  for (let i = 0; i < cross; i++) {
    edc[i] = edc[i] > 0 ? 10 * Math.log10(edc[i] / start) : -Infinity;
  }

  const range = 10 * Math.log10(loudest / Math.max(noise, 1e-30));

  /** The decay time from a straight-line fit between two levels */
  const fit = (top: number, bottom: number): number | null => {
    if (range < -bottom + 10) return null;
    let from = -1;
    let to = -1;
    for (let i = 0; i < cross; i++) {
      if (from < 0 && edc[i] <= top) from = i;
      if (edc[i] <= bottom) {
        to = i;
        break;
      }
    }
    if (from < 0 || to <= from + 1) return null;
    // Least squares slope of dB against seconds
    let st = 0;
    let sd = 0;
    let stt = 0;
    let std = 0;
    const count = to - from + 1;
    for (let i = from; i <= to; i++) {
      const t = i / sampleRate;
      st += t;
      sd += edc[i];
      stt += t * t;
      std += t * edc[i];
    }
    const slope = (count * std - st * sd) / (count * stt - st * st);
    return slope < 0 ? -60 / slope : null;
  };

  return {
    edc,
    edt: fit(0, -10),
    t20: fit(-5, -25),
    t30: fit(-5, -35),
    range,
  };
};

export interface IBandDecay extends IDecay {
  label: string;
  center: number | null;
}

/** The band filter's delay is short, so the search for the band's own peak stops this long after the full-range peak */
const BAND_PEAK_S = 0.05;

/**
 * Reverb time per octave band and for the whole range, from an impulse
 * response and the index of its peak
 */
export const reverbTimes = (
  ir: ArrayLike<number>,
  peak: number,
  sampleRate: number,
): IBandDecay[] => {
  const from = Math.max(0, peak - Math.round(0.002 * sampleRate));
  const response = Array.prototype.slice.call(ir, from) as number[];
  const bands = RT_BANDS.filter((b) => b.center * Math.SQRT2 < sampleRate / 2);
  return [
    ...bands.map(({ center, label }) => {
      const filtered = octaveBand(response, center, sampleRate);
      let start = 0;
      const look = Math.min(
        filtered.length,
        Math.round(BAND_PEAK_S * sampleRate),
      );
      for (let i = 1; i < look; i++) {
        if (Math.abs(filtered[i]) > Math.abs(filtered[start])) start = i;
      }
      return {
        label,
        center,
        ...decayOf(filtered.subarray(start), sampleRate),
      };
    }),
    {
      label: 'All',
      center: null,
      ...decayOf(response.slice(peak - from), sampleRate),
    },
  ];
};
