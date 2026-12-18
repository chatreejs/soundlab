import { describe, expect, it } from 'vitest';

import { longestRinging, waterfall } from './waterfall';

const RATE = 48000;
const SETTINGS = {
  spanMs: 300,
  slices: 16,
  windowMs: 300,
  low: 20,
  high: 300,
  smoothing: 12,
};

/**
 * A click followed by a 60 Hz tone that decays by 60 dB in `t60` seconds,
 * like a room mode, and a 150 Hz one that dies in a tenth of that
 */
const ringing = (t60: number): Float64Array => {
  const ir = new Float64Array(RATE * 2);
  const peak = 1000;
  ir[peak] = 1;
  for (let i = 0; i < ir.length - peak; i++) {
    const t = i / RATE;
    ir[peak + i] +=
      0.05 * 10 ** ((-3 * t) / t60) * Math.sin(2 * Math.PI * 60 * t) +
      0.05 * 10 ** ((-30 * t) / t60) * Math.sin(2 * Math.PI * 150 * t);
  }
  return ir;
};

describe('waterfall', () => {
  it('keeps a long-ringing note loud in later slices', () => {
    const wf = waterfall(ringing(1), 1000, RATE, SETTINGS);
    expect(wf.times).toHaveLength(16);
    expect(wf.times[15]).toBe(300);
    const at = (f: number) =>
      wf.frequencies.findIndex((x) => x >= f * 0.99 && x <= f * 1.01);
    const i60 = at(60);
    const i150 = at(150);
    // 150 ms later, 60 Hz has fallen far less than 150 Hz. The 60 Hz note
    // spreads a little into every window, so 150 Hz can't fall below it.
    const fall = (i: number) => wf.levels[0][i] - wf.levels[8][i];
    expect(fall(i60)).toBeLessThan(15);
    expect(fall(i150)).toBeGreaterThan(25);
  });
});

describe('longestRinging', () => {
  it('finds the ringing note first', () => {
    const wf = waterfall(ringing(1), 1000, RATE, SETTINGS);
    const [first] = longestRinging(wf);
    expect(first.frequency).toBeGreaterThan(55);
    expect(first.frequency).toBeLessThan(65);
    expect(first.ms).toBeGreaterThan(100);
  });

  it('lists each note once, both of them', () => {
    const wf = waterfall(ringing(1), 1000, RATE, SETTINGS);
    const notes = longestRinging(wf).map((r) => Math.round(r.frequency / 10));
    expect(notes).toEqual([6, 15]);
  });

  it('says when a note outlasts the span', () => {
    const wf = waterfall(ringing(4), 1000, RATE, SETTINGS);
    const [first] = longestRinging(wf);
    expect(first.longer).toBe(true);
    expect(first.ms).toBe(300);
  });
});
