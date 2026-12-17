import { describe, expect, it } from 'vitest';

import {
  fitReference,
  referencePoints,
  studioReverbRange,
  studioReverbTime,
} from './reference';
import type { Point } from './response';

const frequencies = Array.from({ length: 481 }, (_, i) => 20 * 2 ** (i / 48));

describe('fitReference', () => {
  const tilt = (f: number) => -Math.log2(f / 1000);

  it('lines the reference up and finds no error on a matching curve', () => {
    const measured: Point[] = frequencies.map((f) => [f, tilt(f) - 20]);
    const fit = fitReference(measured, tilt, 3);
    expect(fit.offset).toBeCloseTo(-20, 9);
    expect(fit.rms).toBeCloseTo(0, 9);
    expect(fit.within).toBe(1);
  });

  it('counts the points outside the tolerance', () => {
    // 6 dB too loud above 4 kHz
    const measured: Point[] = frequencies.map((f) => [f, f > 4000 ? 6 : 0]);
    const fit = fitReference(measured, () => 0, 3);
    expect(fit.offset).toBe(0);
    expect(fit.within).toBeLessThan(0.85);
    expect(fit.rms).toBeGreaterThan(2);
  });

  it('draws the reference only over its range', () => {
    const points = referencePoints(frequencies, () => 0, 5);
    expect(points[0][0]).toBeGreaterThanOrEqual(40);
    expect(points.at(-1)![0]).toBeLessThanOrEqual(16000);
    expect(points[0][1]).toBe(5);
  });
});

describe('studio reverb time', () => {
  it('is 0.25 s for 100 m³ and grows with the cube root of the volume', () => {
    expect(studioReverbTime(100)).toBeCloseTo(0.25, 9);
    expect(studioReverbTime(800)).toBeCloseTo(0.5, 9);
  });

  it('allows ±0.05 s in the mids, more bass and less treble', () => {
    expect(studioReverbRange(1000, 0.25)).toEqual({ low: 0.2, high: 0.3 });
    expect(studioReverbRange(63, 0.25).high).toBeCloseTo(0.55, 9);
    expect(studioReverbRange(8000, 0.25).low).toBeCloseTo(0.15, 9);
    expect(studioReverbRange(125, 0.25).high).toBeGreaterThan(0.3);
  });
});
