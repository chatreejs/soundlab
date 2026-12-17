import { describe, expect, it } from 'vitest';

import { sampleLevels } from './meter';

const sine = (amplitude: number, length = 4800): Float32Array =>
  Float32Array.from(
    { length },
    (_, n) => amplitude * Math.sin((2 * Math.PI * 1000 * n) / 48000),
  );

describe('sampleLevels', () => {
  it('reads a full-scale sine as 0 dBFS RMS and peak', () => {
    const { rms, peak } = sampleLevels(sine(1), 4800, 4800);
    expect(rms).toBeCloseTo(0, 2);
    expect(peak).toBeCloseTo(0, 2);
  });

  it('reads a sine 20 dB down as −20 dBFS', () => {
    const { rms, peak } = sampleLevels(sine(0.1), 4800, 4800);
    expect(rms).toBeCloseTo(-20, 2);
    expect(peak).toBeCloseTo(-20, 2);
  });

  it('reads a square wave 3 dB above its peak in RMS', () => {
    const square = Float32Array.from({ length: 1000 }, (_, n) =>
      n % 2 ? 0.5 : -0.5,
    );
    const { rms, peak } = sampleLevels(square, 1000, 1000);
    expect(peak).toBeCloseTo(-6.02, 2);
    expect(rms).toBeCloseTo(-3.01, 2);
  });

  it('looks only at the newest samples', () => {
    const samples = new Float32Array(1000);
    samples[0] = 1;
    samples[999] = 0.5;
    expect(sampleLevels(samples, 10, 10).peak).toBeCloseTo(-6.02, 2);
    expect(sampleLevels(samples, 10, 1000).peak).toBeCloseTo(0, 2);
  });

  it('reads silence as minus infinity', () => {
    const { rms, peak } = sampleLevels(new Float32Array(100), 100, 100);
    expect(rms).toBe(-Infinity);
    expect(peak).toBe(-Infinity);
  });
});
