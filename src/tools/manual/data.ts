/**
 * The numbers behind the manual's example charts. They come from the same
 * formulas the app measures with, so the charts match what the app does.
 */
import { decayOf } from '../measure/dsp/reverb';
import {
  modePressure,
  SPEED_OF_SOUND as ROOM_SPEED,
} from '../room/dsp/roomModes';
import { bandsFor } from '../rta/dsp/bands';
import { sweepFrequency } from '../rta/dsp/signals';
import { targetShape, TARGET_PRESETS } from '../rta/dsp/target';
import { Weighting, weightingDb } from '../rta/dsp/weighting';
import { FAST_S, SLOW_S } from '../spl/dsp/levels';

export type Point = [number, number];

/** p0, the quietest sound a young ear hears at 1 kHz, in pascals */
export const REFERENCE_PA = 20e-6;

/** Sound pressure level in dB of an RMS pressure in pascals */
export const splFromPascal = (pascal: number): number =>
  20 * Math.log10(pascal / REFERENCE_PA);

/** dB SPL from 20 µPa to 200 Pa, ten points a decade */
export const pressureCurve = (): Point[] =>
  Array.from({ length: 71 }, (_, i) => {
    const pascal = REFERENCE_PA * 10 ** (i / 10);
    return [pascal, splFromPascal(pascal)];
  });

/** Two levels added as power */
export const addLevels = (...levels: number[]): number =>
  10 * Math.log10(levels.reduce((sum, level) => sum + 10 ** (level / 10), 0));

/** How much a quieter second source adds to the louder one, by the gap between them */
export const additionCurve = (): Point[] =>
  Array.from({ length: 41 }, (_, i) => {
    const difference = i / 2;
    return [difference, addLevels(0, -difference)];
  });

/** A weighting from 10 Hz to 20 kHz, 24 points an octave */
export const weightingCurve = (weighting: Weighting): Point[] => {
  const points: Point[] = [];
  for (let f = 10; f <= 20000 * 1.001; f *= 2 ** (1 / 24)) {
    points.push([f, weightingDb(weighting, f)]);
  }
  return points;
};

/** A weighting at the octave bands, for the table */
export const OCTAVE_CENTERS = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000];

/** Two cycles of a 1 kHz sine with an amplitude of 1, over 2 ms */
export const sineCurve = (): Point[] =>
  Array.from({ length: 201 }, (_, i) => {
    const ms = i / 100;
    return [ms, Math.sin(2 * Math.PI * ms)];
  });

/**
 * A 0.5 s burst at 85 dB over 60 dB of background, as the true level and as
 * Fast and Slow meters read it. 1 ms steps over 3 s.
 */
export const burstResponse = (): {
  level: Point[];
  fast: Point[];
  slow: Point[];
} => {
  const dt = 0.001;
  const fastStep = 1 - Math.exp(-dt / FAST_S);
  const slowStep = 1 - Math.exp(-dt / SLOW_S);
  const background = 10 ** (60 / 10);
  let fast = background;
  let slow = background;
  const level: Point[] = [];
  const fastPoints: Point[] = [];
  const slowPoints: Point[] = [];
  for (let i = 0; i <= 3000; i++) {
    const t = i * dt;
    const power = t >= 0.5 && t < 1 ? 10 ** (85 / 10) : background;
    fast += fastStep * (power - fast);
    slow += slowStep * (power - slow);
    if (i % 10 === 0) {
      level.push([t, 10 * Math.log10(power)]);
      fastPoints.push([t, 10 * Math.log10(fast)]);
      slowPoints.push([t, 10 * Math.log10(slow)]);
    }
  }
  return { level, fast: fastPoints, slow: slowPoints };
};

/**
 * Ten minutes of a made-up evening, one level every 10 s: talk around 62 dB,
 * two loud songs and a quiet break, with the Leq since the start.
 */
export const leqExample = (): {
  levels: Point[];
  leq: Point[];
  stats: { leq: number; mean: number; l10: number; l50: number; l90: number };
} => {
  const levels: Point[] = [];
  for (let i = 0; i < 60; i++) {
    const minute = i / 6;
    const base =
      minute < 2
        ? 62
        : minute < 4.5
          ? 88
          : minute < 6
            ? 55
            : minute < 8.5
              ? 91
              : 63;
    // A fixed wobble, so the chart looks like a real recording
    const wobble = 2.5 * Math.sin(i * 1.7) + 1.5 * Math.sin(i * 0.6);
    levels.push([minute, Math.round((base + wobble) * 10) / 10]);
  }
  let energy = 0;
  const leq = levels.map(([minute, level], i): Point => {
    energy += 10 ** (level / 10);
    return [minute, 10 * Math.log10(energy / (i + 1))];
  });
  const values = levels.map(([, level]) => level).sort((a, b) => a - b);
  const at = (fraction: number) => {
    const position = (values.length - 1) * fraction;
    const below = Math.floor(position);
    const above = Math.min(below + 1, values.length - 1);
    return values[below] + (values[above] - values[below]) * (position - below);
  };
  return {
    levels,
    leq,
    stats: {
      leq: leq[leq.length - 1][1],
      mean: values.reduce((sum, value) => sum + value, 0) / values.length,
      l10: at(0.9),
      l50: at(0.5),
      l90: at(0.1),
    },
  };
};

/** How long a day's exposure may last at a level, by NIOSH: 8 h at 85 dB(A), halved every 3 dB */
export const allowedHours = (level: number): number =>
  8 / 2 ** ((level - 85) / 3);

export const exposureCurve = (): Point[] =>
  Array.from({ length: 31 }, (_, i) => [80 + i, allowedHours(80 + i)]);

/** Third-octave bands from 20 Hz to 20 kHz */
const thirdOctaves = () =>
  bandsFor(3).filter((band) => band.center > 19 && band.center < 21000);

/**
 * White and pink noise as the RTA shows them, per third-octave band, relative
 * to the 1 kHz band. White noise has equal power per hertz, so a band's level
 * follows its width. Pink noise has equal power per band.
 */
export const noiseBands = (): { white: Point[]; pink: Point[] } => {
  const bands = thirdOctaves();
  const at1k = bands.find((band) => Math.abs(band.center - 1000) < 1)!;
  const reference = at1k.high - at1k.low;
  return {
    white: bands.map((band) => [
      band.center,
      10 * Math.log10((band.high - band.low) / reference),
    ]),
    pink: bands.map((band) => [band.center, 0]),
  };
};

/** How many FFT bins land in each third-octave band */
export const binsPerBand = (sampleRate: number, fftSize: number): Point[] => {
  const spacing = sampleRate / fftSize;
  return thirdOctaves().map((band) => [
    band.center,
    (band.high - band.low) / spacing,
  ]);
};

/**
 * The room house curve, a made-up measurement around it and the difference,
 * at third-octave bands from 31.5 Hz to 16 kHz
 */
export const targetExample = (): {
  target: Point[];
  measured: Point[];
  deviation: Point[];
  rms: number;
} => {
  const bands = thirdOctaves().filter(
    (band) => band.center > 30 && band.center < 17000,
  );
  const target: Point[] = [];
  const measured: Point[] = [];
  const deviation: Point[] = [];
  let squares = 0;
  bands.forEach((band, i) => {
    const goal = 75 + targetShape(band.center, TARGET_PRESETS.house);
    // A room mode near 50 Hz, a dip near 120 Hz and some ripple
    const room =
      7 * Math.exp(-((Math.log2(band.center / 50) / 0.25) ** 2)) -
      6 * Math.exp(-((Math.log2(band.center / 120) / 0.2) ** 2)) +
      1.2 * Math.sin(i * 1.3);
    const value = Math.round((goal + room) * 10) / 10;
    target.push([band.center, goal]);
    measured.push([band.center, value]);
    deviation.push([band.center, value - goal]);
    squares += (value - goal) ** 2;
  });
  return {
    target,
    measured,
    deviation,
    rms: Math.sqrt(squares / bands.length),
  };
};

/** A 10 s log sweep's frequency over time, as the generator plays it */
export const sweepExample = (seconds = 10): Point[] =>
  Array.from({ length: 201 }, (_, i) => {
    const t = (i / 200) * seconds;
    return [t, sweepFrequency(t, seconds)];
  });

/** The floor for levels that would be −∞ dB on a chart */
const FLOOR_DB = -30;

/**
 * Two equal signals added with a phase difference, relative to one alone.
 * In phase they give +6 dB, and at 180° they cancel. 20·log10(2·|cos(φ/2)|).
 */
export const phaseSum = (): Point[] =>
  Array.from({ length: 361 }, (_, deg) => [
    deg,
    Math.max(
      FLOOR_DB,
      20 * Math.log10(Math.abs(2 * Math.cos((deg * Math.PI) / 360))),
    ),
  ]);

export const SPEED_OF_SOUND = 343;

/**
 * Two speakers, one of them `pathCm` farther from the mic, relative to one
 * speaker. With the same noise in both, the sum swings between +6 dB and
 * notches. With separate noise, the powers add to +3 dB everywhere.
 */
export const combExample = (
  pathCm = 10,
): { same: Point[]; separate: Point[]; firstNotch: number } => {
  const delay = pathCm / 100 / SPEED_OF_SOUND;
  const frequencies = Array.from(
    { length: 601 },
    (_, i) => 20 * 1000 ** (i / 600),
  );
  return {
    same: frequencies.map((f) => [
      f,
      Math.max(
        FLOOR_DB,
        20 * Math.log10(Math.abs(2 * Math.cos(Math.PI * f * delay))),
      ),
    ]),
    separate: frequencies.map((f) => [f, 10 * Math.log10(2)]),
    firstNotch: 1 / (2 * delay),
  };
};

/** The first three length modes' pressure along a 5 m room */
export const lengthModes = (length = 5): { name: string; data: Point[] }[] =>
  [1, 2, 3].map((n) => ({
    name: `${((n * ROOM_SPEED) / (2 * length)).toFixed(0)} Hz`,
    data: Array.from({ length: 101 }, (_, i) => {
      const x = (i / 100) * length;
      return [x, modePressure(n, x, length)];
    }),
  }));

/** A fixed random sequence, so the example charts never change */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 2 ** 32) * 2 - 1;
};

/**
 * A made-up impulse response in dB, one point per 0.25 ms over 200 ms. It has
 * the direct sound, two reflections and a room decay of 0.4 s.
 */
export const impulseExample = (): Point[] => {
  const random = seeded(3);
  const step = 0.25;
  return Array.from({ length: 801 }, (_, i) => {
    const ms = i * step;
    // The room's decay builds up after the first millisecond
    const diffuse = random() * 0.02 * 10 ** ((-3 * ms) / 400);
    let level = ms < 1 ? diffuse * 0.05 : diffuse;
    if (ms === 0) level = 1;
    if (ms === 4) level = 0.5;
    if (ms === 9) level = 0.35;
    return [ms, Math.max(-80, 20 * Math.log10(Math.abs(level) || 1e-6))];
  });
};

/** Decaying noise with a reverb time of 0.5 s, its decay curve and T30 */
export const decayExample = (): { edc: Point[]; t30: number | null } => {
  const rate = 8000;
  const random = seeded(5);
  const signal = Float64Array.from({ length: rate * 2 }, (_, i) => {
    const t = i / rate;
    return random() * 10 ** ((-3 * t) / 0.5) + random() * 1e-4;
  });
  const { edc, t30 } = decayOf(signal, rate);
  const points: Point[] = [];
  for (let i = 0; i < edc.length && edc[i] > -60; i += 40) {
    points.push([i / rate, edc[i]]);
  }
  return { edc: points, t30 };
};
