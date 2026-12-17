import { describe, expect, it } from 'vitest';

import { ncCurve, ncCurveAt, ncRating, nrCurve, nrRating } from './noiseRating';

describe('nrRating', () => {
  it('rates a level exactly on a curve as that curve', () => {
    const rating = nrRating(nrCurve(25));
    expect(rating?.value).toBe(25);
    expect(rating?.beyond).toBeNull();
  });

  it('reads NR-n as n dB at 1 kHz', () => {
    expect(nrCurve(30)[5]).toBe(30);
  });

  it('takes the band that reaches the highest curve and rounds up', () => {
    const levels = nrCurve(20);
    levels[2] = nrCurve(31.4)[2]; // 125 Hz hum
    const rating = nrRating(levels);
    expect(rating?.value).toBe(32);
    expect(rating?.band).toBe(2);
  });

  it('skips bands without a level', () => {
    expect(
      nrRating([null, null, null, null, null, 40, null, null, null])?.value,
    ).toBe(40);
    expect(nrRating(Array<number | null>(9).fill(null))).toBeNull();
  });
});

describe('ncRating', () => {
  it('rates each table curve as itself and ignores 31.5 Hz', () => {
    for (const n of [15, 30, 65] as const) {
      const levels = ncCurve(n).map((v) => v ?? 120);
      expect(ncRating(levels)?.value).toBe(n);
    }
  });

  it('places a level between two curves', () => {
    // 1 kHz halfway between NC-30 (31) and NC-35 (36)
    const levels = [null, 0, 0, 0, 0, 33.5, 0, 0, 0];
    const rating = ncRating(levels);
    expect(rating?.value).toBe(33);
    expect(rating?.perBand[5]).toBeCloseTo(32.5, 9);
  });

  it('stops at NC-15 and NC-65 and says which way it went', () => {
    const quiet = ncRating([null, 30, 20, 10, 5, 5, 5, 5, 5]);
    expect(quiet?.beyond).toBe('below');
    expect(quiet?.value).toBe(15);
    const loud = ncRating([null, 90, 90, 90, 90, 90, 90, 90, 90]);
    expect(loud?.beyond).toBe('above');
    expect(loud?.value).toBe(65);
  });

  it('draws curves between the table steps', () => {
    expect(ncCurveAt(30)).toEqual(ncCurve(30));
    expect(ncCurveAt(32.5)[5]).toBeCloseTo(33.5, 9);
    expect(ncCurveAt(65)).toEqual(ncCurve(65));
  });
});
