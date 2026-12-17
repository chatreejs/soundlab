import { describe, expect, it } from 'vitest';

import { analyse, seededRandom } from './analyser.test-util';
import { BASE_BANDS, toDb } from './bands';
import { buildBinMap, PowerAverager, WINDOW_MEAN_SQUARE } from './spectrum';

const total = (power: Float64Array): number =>
  toDb(power.reduce((sum, p) => sum + p, 0));

describe('buildBinMap', () => {
  it('gives every band its exact width in bins', () => {
    const sampleRate = 48000;
    const fftSize = 8192;
    const binWidth = sampleRate / fftSize;
    const map = buildBinMap(sampleRate, fftSize);
    BASE_BANDS.forEach((band, i) => {
      if (band.low < binWidth || band.high > sampleRate / 2 - binWidth) return;
      let weight = 0;
      for (let j = map.offsets[i]; j < map.offsets[i + 1]; j++) {
        weight += map.weights[j];
      }
      expect(weight * binWidth).toBeCloseTo(band.high - band.low, 6);
    });
  });
});

describe('binsToBandPower', () => {
  it('uses the Blackman window the analyser applies', () => {
    expect(WINDOW_MEAN_SQUARE).toBeCloseTo(0.3046, 4);
  });

  it('reads a full-scale 1 kHz sine as 0 dBFS', () => {
    const sampleRate = 48000;
    const fftSize = 4096;
    const sine = Float32Array.from({ length: fftSize * 4 }, (_, n) =>
      Math.sin((2 * Math.PI * 1000 * n) / sampleRate),
    );
    expect(total(analyse(sine, sampleRate, fftSize))).toBeCloseTo(0, 1);
  });

  it('reads white noise at its RMS level plus 3 dB', () => {
    const random = seededRandom(1);
    const rms = 0.1;
    const noise = Float32Array.from(
      { length: 4096 * 32 },
      () => (random() * 2 - 1) * rms * Math.sqrt(3),
    );
    // 20·log10(0.1) + 3.01 = −16.99 dBFS. At 44.1 kHz the bands cover
    // almost everything up to Nyquist.
    expect(total(analyse(noise, 44100, 4096))).toBeCloseTo(-16.99, 0);
  });
});

describe('PowerAverager', () => {
  it('takes the plain mean in infinite mode', () => {
    const averager = new PowerAverager(1, 'infinite');
    [1, 2, 3, 6].forEach((p) => averager.update([p], 0.016));
    expect(averager.values[0]).toBeCloseTo(3, 9);
    expect(averager.count).toBe(4);
  });

  it('decays toward new values with the time constant', () => {
    const averager = new PowerAverager(1, 'slow');
    averager.update([0], 0.1);
    averager.update([1], 1);
    // One time constant reaches 1 − 1/e
    expect(averager.values[0]).toBeCloseTo(1 - Math.exp(-1), 9);
  });

  it('shows only the last frame with no averaging', () => {
    const averager = new PowerAverager(1, 'none');
    averager.update([5], 0.1);
    averager.update([2], 0.1);
    expect(averager.values[0]).toBe(2);
  });

  it('starts over on reset', () => {
    const averager = new PowerAverager(1, 'infinite');
    averager.update([4], 0.1);
    averager.reset();
    averager.update([2], 0.1);
    expect(averager.values[0]).toBe(2);
  });
});
