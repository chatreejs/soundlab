import { describe, expect, it } from 'vitest';

import { seededRandom } from './analyser.test-util';
import {
  bandEdges,
  bandGainCompensation,
  DEFAULT_SIGNAL,
  generateSweep,
  generateWhiteNoise,
  hzToSlider,
  signalGain,
  sliderToHz,
  snapCenter,
  SWEEP_GAP_SECONDS,
  sweepFrequency,
} from './signals';

const rms = (x: Float32Array): number =>
  Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);

describe('bands', () => {
  it('keeps band-limited noise at the full-range RMS', () => {
    expect(bandGainCompensation('full', 1000)).toBe(1);
    // 500 Hz to 2 kHz is 2 of the 10 octaves, so the gain is 10·log10(5) ≈ 7 dB
    expect(20 * Math.log10(bandGainCompensation('mid', 1000))).toBeCloseTo(
      6.97,
      2,
    );
    // An octave is about a tenth of the range, so 10 dB. A third is about a
    // thirtieth, so 14.8 dB.
    expect(20 * Math.log10(bandGainCompensation('octave', 125))).toBeCloseTo(
      10,
      0,
    );
    expect(20 * Math.log10(bandGainCompensation('third', 125))).toBeCloseTo(
      14.8,
      1,
    );
  });

  it('puts an octave and a third around their center', () => {
    const octave = bandEdges('octave', 1000)!;
    expect(octave.high / octave.low).toBeCloseTo(2, 9);
    expect(Math.sqrt(octave.low * octave.high)).toBeCloseTo(1000, 6);
    const third = bandEdges('third', 1000)!;
    expect(third.high / third.low).toBeCloseTo(2 ** (1 / 3), 9);
  });

  it('snaps to the nearest band center', () => {
    expect(snapCenter('octave', 1000)).toBeCloseTo(1000, 6);
    expect(snapCenter('octave', 160)).toBeCloseTo(125.9, 0);
    expect(snapCenter('third', 160)).toBeCloseTo(158.5, 0);
  });
});

describe('levels', () => {
  it('plays a sine at its level in dBFS', () => {
    const sine = { ...DEFAULT_SIGNAL, type: 'sine' as const, level: -20 };
    // A full-scale sine is 0 dBFS, so −20 dBFS is a peak of 0.1
    expect(signalGain(sine)).toBeCloseTo(0.1, 9);
  });

  it('gives noise of RMS 1 the RMS of a sine at the same dBFS', () => {
    const white = { ...DEFAULT_SIGNAL, type: 'white' as const, level: -20 };
    expect(signalGain(white)).toBeCloseTo(0.1 / Math.SQRT2, 9);
  });
});

describe('generators', () => {
  it('makes white noise with an RMS of 1', () => {
    expect(rms(generateWhiteNoise(2 ** 16, seededRandom(3)))).toBeCloseTo(1, 1);
  });

  it('sweeps from 20 Hz to 20 kHz on a log scale', () => {
    expect(sweepFrequency(0, 10)).toBe(20);
    expect(sweepFrequency(5, 10)).toBeCloseTo(Math.sqrt(20 * 20000), 6);
    expect(sweepFrequency(10, 10)).toBeCloseTo(20000, 6);
  });

  it('makes a sweep with a peak of 1, fades and a gap', () => {
    const rate = 48000;
    const sweep = generateSweep(2, rate);
    expect(sweep.length).toBe((2 + SWEEP_GAP_SECONDS) * rate);
    expect(Math.max(...sweep.subarray(0, 2 * rate))).toBeCloseTo(1, 2);
    expect(sweep[0]).toBe(0);
    expect(sweep[sweep.length - 1]).toBe(0);
  });

  it('maps the frequency slider on a log scale', () => {
    expect(sliderToHz(0)).toBe(20);
    expect(sliderToHz(1000)).toBe(20000);
    expect(sliderToHz(500)).toBe(632);
    expect(hzToSlider(1000)).toBe(566);
  });
});
