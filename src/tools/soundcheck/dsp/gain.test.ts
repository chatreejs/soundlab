import { describe, expect, it } from 'vitest';

import { gainAdvice, loudestIndex, RecentMax } from './gain';

describe('RecentMax', () => {
  it('returns null when empty', () => {
    expect(new RecentMax(1000).max(0)).toBeNull();
  });

  it('keeps the highest value inside the window', () => {
    const recent = new RecentMax(1000);
    recent.add(-20, 0);
    recent.add(-10, 100);
    recent.add(-30, 200);
    expect(recent.max(500)).toBe(-10);
  });

  it('forgets values older than the window', () => {
    const recent = new RecentMax(1000);
    recent.add(-10, 0);
    recent.add(-30, 600);
    recent.add(-25, 800);
    expect(recent.max(1000)).toBe(-10);
    expect(recent.max(1001)).toBe(-25);
    expect(recent.max(1801)).toBeNull();
  });

  it('skips silence and missing values', () => {
    const recent = new RecentMax(1000);
    recent.add(-Infinity, 0);
    recent.add(null, 0);
    recent.add(Number.NaN, 0);
    expect(recent.max(0)).toBeNull();
  });

  it('empties on reset', () => {
    const recent = new RecentMax(1000);
    recent.add(-10, 0);
    recent.reset();
    expect(recent.max(0)).toBeNull();
  });
});

describe('gainAdvice', () => {
  const zone: [number, number] = [-12, -6];

  it('is happy inside the zone, edges included', () => {
    expect(gainAdvice(-12, zone, false)).toEqual({ kind: 'good' });
    expect(gainAdvice(-9, zone, false)).toEqual({ kind: 'good' });
    expect(gainAdvice(-6, zone, false)).toEqual({ kind: 'good' });
  });

  it('asks to turn up toward the middle of the zone', () => {
    expect(gainAdvice(-30, zone, false)).toEqual({
      kind: 'too-low',
      change: 21,
    });
  });

  it('asks to turn down toward the middle of the zone', () => {
    expect(gainAdvice(-3, zone, false)).toEqual({ kind: 'too-hot', change: 6 });
  });

  it('never asks for less than 1 dB', () => {
    const narrow: [number, number] = [-10, -9.5];
    expect(gainAdvice(-10.1, narrow, false)).toEqual({
      kind: 'too-low',
      change: 1,
    });
    expect(gainAdvice(-9.4, narrow, false)).toEqual({
      kind: 'too-hot',
      change: 1,
    });
  });

  it('asks for at least 6 dB less after clipping', () => {
    expect(gainAdvice(-0.1, zone, false)).toEqual({
      kind: 'clipping',
      change: 9,
    });
    expect(gainAdvice(-20, zone, true)).toEqual({
      kind: 'clipping',
      change: 6,
    });
    expect(gainAdvice(null, zone, true)).toEqual({
      kind: 'clipping',
      change: 9,
    });
  });

  it('reports silence below the noise floor', () => {
    expect(gainAdvice(null, zone, false)).toEqual({ kind: 'silent' });
    expect(gainAdvice(-70, zone, false)).toEqual({ kind: 'silent' });
  });
});

describe('loudestIndex', () => {
  it('finds the loudest level, skipping missing ones', () => {
    expect(loudestIndex([null, -40, -10, null, -20])).toBe(2);
  });

  it('returns null when every level is missing', () => {
    expect(loudestIndex([null, null])).toBeNull();
    expect(loudestIndex([])).toBeNull();
  });
});
