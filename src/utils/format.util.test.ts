import { describe, expect, it } from 'vitest';

import { formatDb, formatSeconds, formatSignedDb } from './format.util';

describe('format', () => {
  it('formats levels with a true minus sign', () => {
    expect(formatDb(-12.345)).toBe('−12.3');
    expect(formatDb(-Infinity)).toBe('–');
    expect(formatDb(null)).toBe('–');
    expect(formatSignedDb(2.5)).toBe('+2.5');
    expect(formatSignedDb(-2.5)).toBe('−2.5');
  });

  it('formats a duration as minutes and seconds', () => {
    expect(formatSeconds(75.9)).toBe('1:15');
    expect(formatSeconds(4.2)).toBe('0:04');
  });
});
