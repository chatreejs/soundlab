import { describe, expect, it } from 'vitest';

import { BASE_COUNT } from './bands';
import { aWeighting, cWeighting, weightedLevel } from './weighting';

describe('weighting curves', () => {
  it.each([
    // IEC 61672-1 tables are at the exact base-10 frequencies
    [10 ** 1.5, -39.4],
    [100, -19.1],
    [1000, 0],
    [4000, 1.0],
    [10000, -2.5],
  ])('A-weights %f Hz by %f dB', (f, db) => {
    expect(aWeighting(f)).toBeCloseTo(db, 1);
  });

  it.each([
    [31.5, -3.0],
    [100, -0.3],
    [1000, 0],
    [10000, -4.4],
  ])('C-weights %f Hz by %f dB', (f, db) => {
    expect(cWeighting(f)).toBeCloseTo(db, 1);
  });
});

describe('weightedLevel', () => {
  it('sums every band for Z', () => {
    const power = new Float64Array(BASE_COUNT).fill(1);
    expect(weightedLevel(power, 'Z')).toBeCloseTo(10 * Math.log10(BASE_COUNT));
  });

  it('weights pink noise less with A than with C', () => {
    const power = new Float64Array(BASE_COUNT).fill(1);
    expect(weightedLevel(power, 'A')).toBeLessThan(weightedLevel(power, 'C'));
  });
});
