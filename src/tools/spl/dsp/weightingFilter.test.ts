import { describe, expect, it } from 'vitest';

import { aWeighting, cWeighting } from '../../rta/dsp/weighting';
import { responseDb, weightingFilter } from './weightingFilter';

// The top octave reads a little low, and has its own test
const FREQUENCIES = [31.5, 63, 125, 250, 500, 1000, 2000, 4000];

describe('weightingFilter', () => {
  for (const sampleRate of [44100, 48000, 96000]) {
    it(`matches the A and C curves at ${sampleRate} Hz`, () => {
      const a = weightingFilter('A', sampleRate);
      const c = weightingFilter('C', sampleRate);
      for (const f of FREQUENCIES) {
        expect(responseDb(a, f, sampleRate)).toBeCloseTo(aWeighting(f), 0);
        expect(responseDb(c, f, sampleRate)).toBeCloseTo(cWeighting(f), 0);
      }
    });
  }

  it('is 0 dB at 1 kHz', () => {
    expect(responseDb(weightingFilter('A', 48000), 1000, 48000)).toBeCloseTo(
      0,
      6,
    );
    expect(responseDb(weightingFilter('C', 48000), 1000, 48000)).toBeCloseTo(
      0,
      6,
    );
  });

  it('stays within class 1 limits at 8 and 10 kHz', () => {
    for (const sampleRate of [44100, 48000]) {
      const filter = weightingFilter('A', sampleRate);
      const at8k = responseDb(filter, 8000, sampleRate) - aWeighting(8000);
      const at10k = responseDb(filter, 10000, sampleRate) - aWeighting(10000);
      expect(at8k).toBeGreaterThan(-2.5);
      expect(at8k).toBeLessThan(1.5);
      expect(at10k).toBeGreaterThan(-3);
      expect(at10k).toBeLessThan(2);
    }
  });

  it('runs a 100 Hz sine through A at about −19 dB', () => {
    const sampleRate = 48000;
    const sections = weightingFilter('A', sampleRate);
    const state = sections.map(() => [0, 0]);
    let energy = 0;
    const n = sampleRate * 2;
    for (let i = 0; i < n; i++) {
      let y = Math.sin((2 * Math.PI * 100 * i) / sampleRate);
      sections.forEach(([b0, b1, b2, a1, a2], s) => {
        const out = b0 * y + state[s][0];
        state[s][0] = b1 * y - a1 * out + state[s][1];
        state[s][1] = b2 * y - a2 * out;
        y = out;
      });
      if (i >= sampleRate) energy += y * y;
    }
    const db = 10 * Math.log10(energy / sampleRate / 0.5);
    expect(db).toBeCloseTo(aWeighting(100), 0);
  });

  it('has no sections for Z', () => {
    expect(weightingFilter('Z', 48000)).toEqual([]);
  });
});
