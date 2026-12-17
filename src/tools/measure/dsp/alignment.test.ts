import { describe, expect, it } from 'vitest';

import { arrivalOf, compareArrivals } from './alignment';
import { zeroPhaseLowpass } from './filters';

const RATE = 48000;

/** A response with one click at `at` samples, scaled by `gain` */
const click = (at: number, gain = 1) => {
  const ir = new Float64Array(RATE);
  ir[at] = gain;
  ir[at + 3] = gain * 0.2;
  return { ir, peak: at, delayMs: (at / RATE) * 1000, sampleRate: RATE };
};

/** A pulse like a woofer's, from a click low-passed at 100 Hz */
const bassPulse = (at: number, gain = 1) => {
  const { ir } = click(at, gain);
  const low = zeroPhaseLowpass(ir, 100, RATE);
  return { ir: low, peak: at, delayMs: (at / RATE) * 1000, sampleRate: RATE };
};

describe('arrivalOf', () => {
  it('finds the arrival time and a normal polarity', () => {
    const a = arrivalOf(click(4800), 'full');
    expect(a.ms).toBeCloseTo(100, 6);
    expect(a.polarity).toBe('normal');
    expect(a.level).toBeCloseTo(10 * Math.log10(1.04), 6);
  });

  it('sees a speaker wired backwards', () => {
    expect(arrivalOf(click(4800, -1), 'full').polarity).toBe('inverted');
    expect(arrivalOf(bassPulse(9600, -1), 'low').polarity).toBe('inverted');
  });

  it('times bass pulses without the filter shifting them', () => {
    const a = arrivalOf(bassPulse(9600), 'low');
    expect(a.ms).toBeCloseTo(200, 0);
    expect(a.polarity).toBe('normal');
  });

  it('keeps a trace centered on the arrival', () => {
    const a = arrivalOf(click(4800), 'full');
    expect(a.trace.length).toBe(Math.round(0.025 * RATE));
    expect(a.traceStartMs).toBeCloseTo(95, 6);
  });
});

describe('compareArrivals', () => {
  it('gives the delay, the extra distance and the level difference', () => {
    const near = arrivalOf(click(4800), 'full');
    // 48 samples (1 ms) later and half the amplitude
    const far = arrivalOf(click(4848, 0.5), 'full');
    const [a, b] = compareArrivals([near, far]);
    expect(a).toEqual({ lateMs: 0, furtherCm: 0, levelDb: 0 });
    expect(b.lateMs).toBeCloseTo(1, 6);
    expect(b.furtherCm).toBeCloseTo(34.3, 6);
    expect(b.levelDb).toBeCloseTo(-6.02, 1);
  });
});
