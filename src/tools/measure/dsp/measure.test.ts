import { describe, expect, it } from 'vitest';

import { seededRandom } from '../../rta/dsp/analyser.test-util';
import { generateSweep } from '../../rta/dsp/signals';
import { impulseResponse, peakIndex, peakToNoise } from './deconvolve';
import { fft, nextPowerOfTwo } from './fft';
import { frequencyResponse, windowLowLimit } from './response';
import { decayOf, octaveBand, reverbTimes } from './reverb';
import { encodeWav } from './wav';

const RATE = 16000;

describe('fft', () => {
  it('finds a sine in its bin and gives it back on the inverse', () => {
    const n = 64;
    const re = Float64Array.from({ length: n }, (_, i) =>
      Math.cos((2 * Math.PI * 5 * i) / n),
    );
    const im = new Float64Array(n);
    const original = re.slice();
    fft(re, im);
    expect(re[5]).toBeCloseTo(n / 2, 9);
    expect(re[n - 5]).toBeCloseTo(n / 2, 9);
    expect(Math.hypot(re[6], im[6])).toBeCloseTo(0, 9);
    fft(re, im, true);
    re.forEach((v, i) => expect(v).toBeCloseTo(original[i], 9));
  });

  it('rounds up to a power of two', () => {
    expect(nextPowerOfTwo(1000)).toBe(1024);
    expect(nextPowerOfTwo(1024)).toBe(1024);
  });
});

/** A sweep played through a system of taps: [delay in samples, gain] */
const through = (played: Float32Array, taps: [number, number][]) => {
  const out = new Float32Array(played.length + RATE);
  for (const [delay, gain] of taps) {
    for (let i = 0; i < played.length; i++) out[i + delay] += played[i] * gain;
  }
  return out;
};

describe('impulseResponse', () => {
  const played = generateSweep(2, RATE).map((v) => v * 0.5);

  it('finds the delay and a reflection 6 dB down', () => {
    const recording = through(played, [
      [400, 0.8],
      [560, 0.4],
    ]);
    const { ir, zero } = impulseResponse(recording, played, RATE);
    const peak = peakIndex(ir);
    expect(peak - zero).toBe(400);
    // The response is band-limited to 20 Hz to 7.2 kHz, so compare the taps
    expect(ir[zero + 560] / ir[zero + 400]).toBeCloseTo(0.5, 1);
  });

  it('reads flat for a plain delay, and well above the noise', () => {
    const recording = through(played, [[100, 1]]);
    const random = seededRandom(1);
    for (let i = 0; i < recording.length; i++) {
      recording[i] += (random() - 0.5) * 1e-4;
    }
    const { ir } = impulseResponse(recording, played, RATE);
    const peak = peakIndex(ir);
    expect(peakToNoise(ir, peak)).toBeGreaterThan(50);
    const response = frequencyResponse(ir, peak, RATE, 500, 6);
    // Away from the band edges, 20 Hz and 7.2 kHz at this sample rate
    const flat = response.filter(([f]) => f >= 40 && f <= 3000);
    flat.forEach(([, db]) => expect(Math.abs(db)).toBeLessThan(0.1));
  });

  it('says how low a window can see', () => {
    expect(windowLowLimit(5)).toBe(200);
  });
});

/** Noise that decays 60 dB in `rt60` seconds, over a noise floor */
const decayingNoise = (rt60: number, seconds: number, floor = 1e-5) => {
  const random = seededRandom(9);
  return Float64Array.from({ length: seconds * RATE }, (_, i) => {
    const t = i / RATE;
    return (
      (random() * 2 - 1) * 10 ** ((-3 * t) / rt60) + (random() * 2 - 1) * floor
    );
  });
};

describe('reverb time', () => {
  it('reads T20 and T30 of a known decay', () => {
    const decay = decayOf(decayingNoise(0.5, 2), RATE);
    expect(decay.t20).toBeCloseTo(0.5, 1);
    expect(decay.t30).toBeCloseTo(0.5, 1);
    expect(decay.edc[0]).toBe(0);
    expect(decay.range).toBeGreaterThan(60);
  });

  it('gives no T30 when the decay sinks into the noise first', () => {
    const decay = decayOf(decayingNoise(0.5, 2, 3e-2), RATE);
    expect(decay.t30).toBeNull();
  });

  it('keeps the decay in an octave band', () => {
    const band = octaveBand(decayingNoise(0.8, 3), 1000, RATE);
    expect(decayOf(band, RATE).t30).toBeCloseTo(0.8, 1);
  });

  it('measures every band from an impulse response', () => {
    const ir = new Float64Array(RATE * 3);
    ir.set(decayingNoise(0.6, 2), 200);
    const bands = reverbTimes(ir, 200, RATE);
    const all = bands.at(-1)!;
    expect(all.label).toBe('All');
    expect(all.t30).toBeCloseTo(0.6, 1);
    // 8 kHz is too close to the 8 kHz Nyquist frequency at this rate
    expect(bands.some((b) => b.label === '8k')).toBe(false);
  });
});

describe('encodeWav', () => {
  it('writes a float WAV header and the samples', () => {
    const view = new DataView(encodeWav([0.5, -0.25], 48000));
    expect(view.byteLength).toBe(52);
    expect(view.getUint16(20, true)).toBe(3);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getFloat32(44, true)).toBe(0.5);
    expect(view.getFloat32(48, true)).toBe(-0.25);
  });
});
