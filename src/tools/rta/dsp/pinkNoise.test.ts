import { describe, expect, it } from 'vitest';

import { analyse, seededRandom } from './analyser.test-util';
import { aggregate, bandsFor, toDb } from './bands';
import {
  bandGainCompensation,
  dbfsToRms,
  generatePinkNoise,
} from './pinkNoise';

describe('generatePinkNoise', () => {
  const noise = generatePinkNoise(2 ** 19, seededRandom(7));

  it('has an RMS of 1 and no DC', () => {
    const mean = noise.reduce((sum, v) => sum + v, 0) / noise.length;
    const rms = Math.sqrt(
      noise.reduce((sum, v) => sum + v * v, 0) / noise.length,
    );
    expect(mean).toBeCloseTo(0, 6);
    expect(rms).toBeCloseTo(1, 6);
  });

  it('has the same power in every octave', () => {
    const base = Array.from(analyse(noise, 48000, 8192), toDb);
    const octaves = aggregate(base, 1);
    const bands = bandsFor(1);
    const levels = octaves.filter(
      (_, i) => bands[i].center >= 63 && bands[i].center <= 8000,
    );
    const mean = levels.reduce((sum, v) => sum + v, 0) / levels.length;
    levels.forEach((level) => expect(Math.abs(level - mean)).toBeLessThan(1));
  });
});

describe('levels', () => {
  it('keeps band-limited noise at the full-range RMS', () => {
    expect(bandGainCompensation('full')).toBe(1);
    // 500 Hz to 2 kHz is 2 of the 10 octaves, so the gain is 10·log10(5) ≈ 7 dB
    expect(20 * Math.log10(bandGainCompensation('mid'))).toBeCloseTo(6.97, 2);
  });

  it('references dBFS to a full-scale sine', () => {
    expect(dbfsToRms(0)).toBeCloseTo(Math.SQRT1_2, 9);
  });
});
