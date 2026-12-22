import { describe, expect, it } from 'vitest';

import { allowedTime, formatHours, levelZone } from './levelGuide';

describe('levelZone', () => {
  it('puts levels in the zone below their edge', () => {
    expect(levelZone(70).name).toBe('Safe');
    expect(levelZone(85).name).toBe('Loud');
    expect(levelZone(93.9).name).toBe('Loud');
    expect(levelZone(94).name).toBe('Very loud');
    expect(levelZone(100).name).toBe('Too loud');
    expect(levelZone(130).name).toBe('Too loud');
  });
});

describe('formatHours', () => {
  it('writes hours and minutes', () => {
    expect(formatHours(8)).toBe('8 h');
    expect(formatHours(2.5)).toBe('2 h 30 min');
    expect(formatHours(0.25)).toBe('15 min');
  });

  it('caps very short and very long times', () => {
    expect(formatHours(0.001)).toBe('under 1 min');
    expect(formatHours(100)).toBe('over 24 h');
  });
});

describe('allowedTime', () => {
  it('follows NIOSH: 8 h at 85 dB(A), halved every 3 dB', () => {
    expect(allowedTime(85)).toBe('8 h');
    expect(allowedTime(94)).toBe('1 h');
    expect(allowedTime(100)).toBe('15 min');
  });
});
