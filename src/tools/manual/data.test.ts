import { describe, expect, it } from 'vitest';

import {
  addLevels,
  allowedHours,
  binsPerBand,
  burstResponse,
  leqExample,
  noiseBands,
  splFromPascal,
  targetExample,
} from './data';

describe('manual data', () => {
  it('puts 1 Pa at 94 dB SPL', () => {
    expect(splFromPascal(1)).toBeCloseTo(93.98, 2);
  });

  it('adds two equal sources to 3 dB more', () => {
    expect(addLevels(80, 80)).toBeCloseTo(83.01, 2);
    expect(addLevels(80, 70)).toBeCloseTo(80.41, 2);
  });

  it('lets a Fast meter follow a burst that a Slow meter misses', () => {
    const { fast, slow } = burstResponse();
    const peak = (points: [number, number][]) =>
      Math.max(...points.map(([, y]) => y));
    expect(peak(fast)).toBeGreaterThan(84.9);
    expect(peak(slow)).toBeLessThan(83);
  });

  it('averages energy, so loud parts dominate the Leq', () => {
    const { stats } = leqExample();
    expect(stats.leq).toBeGreaterThan(stats.mean + 5);
    expect(stats.l10).toBeGreaterThan(stats.l50);
    expect(stats.l50).toBeGreaterThan(stats.l90);
  });

  it('halves the allowed time every 3 dB above 85', () => {
    expect(allowedHours(85)).toBe(8);
    expect(allowedHours(94)).toBe(1);
  });

  it('shows white noise rising 3 dB an octave and pink flat', () => {
    const { white, pink } = noiseBands();
    const at = (f: number) =>
      white.find(([center]) => Math.abs(center - f) / f < 0.02)![1];
    expect(at(2000) - at(1000)).toBeCloseTo(3.01, 1);
    expect(pink.every(([, y]) => y === 0)).toBe(true);
  });

  it('gives the low bands few FFT bins', () => {
    const bins = binsPerBand(48000, 4096);
    expect(bins[0][1]).toBeLessThan(1);
    expect(bins[bins.length - 1][1]).toBeGreaterThan(300);
  });

  it('works out the target error', () => {
    const { deviation, rms } = targetExample();
    expect(deviation.length).toBeGreaterThan(25);
    expect(rms).toBeGreaterThan(1);
  });
});
