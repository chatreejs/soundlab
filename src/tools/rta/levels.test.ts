import { describe, expect, it } from 'vitest';

import { BASE_COUNT } from './dsp/bands';
import {
  bandLevels,
  levelsToPower,
  powerToLevels,
  toBaseLevels,
} from './levels';

describe('bandLevels', () => {
  it('sums, weights and offsets base band powers', () => {
    const power = new Float64Array(BASE_COUNT).fill(1e-6); // −60 dB each
    const levels = bandLevels(power, 3, 'Z', 100);
    // 16 base bands give −60 + 12.04 + 100
    levels.forEach((level) => expect(level).toBeCloseTo(52.04, 2));
    const aWeighted = bandLevels(power, 3, 'A', 100);
    expect(aWeighted[0]!).toBeLessThan(levels[0]! - 40);
  });

  it('gives null for silent bands', () => {
    expect(bandLevels(new Float64Array(BASE_COUNT), 1, 'Z', 0)[0]).toBeNull();
  });
});

describe('snapshot levels', () => {
  it('round-trips to 0.01 dB and keeps silence as null', () => {
    const levels = powerToLevels([1e-3, 0, 0.5]);
    expect(levels).toEqual([-30, null, -3.01]);
    expect(Array.from(levelsToPower(levels))).toEqual([1e-3, 0, 10 ** -0.301]);
  });
});

describe('toBaseLevels', () => {
  it('keeps levels that are already at 1/48 octave', () => {
    const levels = new Array<number | null>(BASE_COUNT).fill(-40);
    expect(toBaseLevels(levels)).toBe(levels);
  });

  it('sums 1/96-octave levels in pairs', () => {
    const fine = new Array<number | null>(BASE_COUNT * 2).fill(-43.01);
    fine[0] = null;
    fine[1] = null;
    fine[2] = null;
    const levels = toBaseLevels(fine)!;
    expect(levels).toHaveLength(BASE_COUNT);
    expect(levels[0]).toBeNull();
    expect(levels[1]).toBeCloseTo(-43.01, 2);
    expect(levels[2]).toBeCloseTo(-40, 2);
  });

  it('refuses any other length', () => {
    expect(toBaseLevels([1, 2, 3])).toBeNull();
  });
});
