import { describe, expect, it } from 'vitest';

import { exportFilters } from './exports';
import {
  filtersDb,
  IPeakingFilter,
  peakingCoefficients,
  peakingDb,
  qFromOctaves,
} from './peaking';
import { DEFAULT_SUGGEST, Point, preamp, suggestFilters } from './suggest';

const frequencies = Array.from(
  { length: 48 * 10 },
  (_, i) => 20 * 2 ** (i / 48),
);

describe('peakingDb', () => {
  const filter = { frequency: 100, gain: -6, q: 4 };

  it('has its gain at its frequency and none far away', () => {
    expect(peakingDb(filter, 100)).toBeCloseTo(-6, 6);
    expect(Math.abs(peakingDb(filter, 1000))).toBeLessThan(0.05);
    expect(Math.abs(peakingDb(filter, 20))).toBeLessThan(0.1);
  });

  it('is half its gain one half bandwidth away', () => {
    // A Q of 4 is about a third of an octave wide
    const half = 2 ** (1 / 6.8);
    expect(peakingDb(filter, 100 * half)).toBeGreaterThan(-4);
    expect(peakingDb(filter, 100 * half)).toBeLessThan(-2);
  });

  it('turns a bandwidth into Q', () => {
    expect(qFromOctaves(1)).toBeCloseTo(1.414, 3);
    expect(qFromOctaves(1 / 3)).toBeCloseTo(4.318, 3);
  });
});

describe('suggestFilters', () => {
  const flat: Point[] = frequencies.map((f) => [f, 0]);
  const shaped = (filters: IPeakingFilter[]): Point[] =>
    frequencies.map((f) => [f, -filtersDb(filters, f)]);

  it('finds the filters that made two room peaks', () => {
    // The response has peaks the inverse of two cuts
    const cuts = [
      { frequency: 45, gain: -8, q: 6 },
      { frequency: 120, gain: -5, q: 3 },
    ];
    const filters = suggestFilters(shaped(cuts), flat, DEFAULT_SUGGEST);
    expect(filters.length).toBeGreaterThanOrEqual(2);
    const near = (f: number) =>
      filters.find((x) => Math.abs(Math.log2(x.frequency / f)) < 1 / 12);
    expect(near(45)?.gain).toBeLessThan(-6);
    expect(near(120)?.gain).toBeLessThan(-3.5);
    // What is left is small
    const left = frequencies
      .filter((f) => f <= DEFAULT_SUGGEST.high)
      .map((f) => Math.abs(-filtersDb(cuts, f) + filtersDb(filters, f)));
    expect(Math.max(...left)).toBeLessThan(1);
  });

  it('leaves a dip alone when boosts are off', () => {
    const dip = shaped([{ frequency: 80, gain: 10, q: 5 }]);
    expect(suggestFilters(dip, flat, DEFAULT_SUGGEST)).toEqual([]);
  });

  it('boosts a dip by no more than the limit', () => {
    const dip = shaped([{ frequency: 80, gain: 10, q: 5 }]);
    const filters = suggestFilters(dip, flat, {
      ...DEFAULT_SUGGEST,
      maxBoost: 3,
    });
    expect(filters.length).toBeGreaterThan(0);
    filters.forEach((f) => expect(f.gain).toBeLessThanOrEqual(3));
  });

  it('only fits inside its range', () => {
    const high = shaped([{ frequency: 2000, gain: -8, q: 2 }]);
    expect(suggestFilters(high, flat, DEFAULT_SUGGEST)).toEqual([]);
  });

  it('follows the target, not 0 dB', () => {
    // The response matches a target with a bass lift, so nothing needs fixing
    const target: Point[] = frequencies.map((f) => [f, f < 100 ? 6 : 0]);
    expect(suggestFilters(target, target, DEFAULT_SUGGEST)).toEqual([]);
  });
});

describe('preamp', () => {
  const points: Point[] = frequencies.map((f) => [f, 0]);

  it('is 0 for cuts only', () => {
    expect(preamp([{ frequency: 50, gain: -6, q: 4 }], points)).toBe(0);
  });

  it('takes off the largest boost', () => {
    expect(preamp([{ frequency: 50, gain: 3, q: 4 }], points)).toBeCloseTo(
      -3,
      1,
    );
  });
});

describe('exportFilters', () => {
  const filters = [{ frequency: 63, gain: -6.5, q: 4.321 }];

  it('writes Equalizer APO lines', () => {
    expect(exportFilters('apo', filters, 0, 48000)).toBe(
      'Preamp: 0.0 dB\nFilter 1: ON PK Fc 63.0 Hz Gain -6.5 dB Q 4.32\n',
    );
  });

  it("writes miniDSP's biquads with a1 and a2 flipped", () => {
    const [, , , a1, a2] = peakingCoefficients(filters[0], 96000);
    const lines = exportFilters('minidsp', filters, 0, 96000).split('\n');
    expect(lines[0]).toBe('biquad1,');
    expect(Number(lines[4].slice(3, -1))).toBeCloseTo(-a1, 12);
    expect(Number(lines[5].slice(3))).toBeCloseTo(-a2, 12);
  });
});
