import { describe, expect, it } from 'vitest';

import {
  decayExample,
  impulseExample,
  lengthModes,
  combExample,
  phaseSum,
  sweepExample,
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

  it('adds equal signals by their phase difference', () => {
    const sum = phaseSum();
    expect(sum[0][1]).toBeCloseTo(6.02, 2);
    expect(sum[90][1]).toBeCloseTo(3.01, 2);
    expect(sum[180][1]).toBe(-30);
  });

  it('puts the first comb notch at half a wavelength of path difference', () => {
    const { firstNotch, separate } = combExample(10);
    expect(firstNotch).toBeCloseTo(1715, 0);
    expect(separate[0][1]).toBeCloseTo(3.01, 2);
  });

  it('sweeps equal time per octave', () => {
    const sweep = sweepExample(10);
    expect(sweep[0][1]).toBe(20);
    expect(sweep[200][1]).toBeCloseTo(20000, 6);
  });

  it('draws the first length mode with a null in the middle', () => {
    const [first] = lengthModes(5);
    expect(first.name).toBe('34 Hz');
    expect(first.data[50][1]).toBeCloseTo(0, 9);
  });

  it('starts the example impulse at 0 dB with a reflection 6 dB down', () => {
    const points = impulseExample();
    expect(points[0]).toEqual([0, 0]);
    expect(points[16][1]).toBeCloseTo(-6.02, 1);
  });

  it('reads the example decay at its reverb time', () => {
    expect(decayExample().t30).toBeCloseTo(0.5, 1);
  });
});
