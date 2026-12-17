import { describe, expect, it } from 'vitest';

import { levelAdvice } from './levelAdvice';

describe('levelAdvice', () => {
  it('warns about clipping first, noise or not', () => {
    expect(levelAdvice(-30, -10, true, false)).toEqual({ kind: 'clipping' });
    expect(levelAdvice(-30, -2, false, true)).toEqual({ kind: 'clipping' });
  });

  it('asks for the noise before judging the level', () => {
    expect(levelAdvice(-80, -70, false, false)).toEqual({ kind: 'no-noise' });
  });

  it('says how far to turn a hot input down', () => {
    expect(levelAdvice(-15, -6, false, true)).toEqual({
      kind: 'too-loud',
      change: 20,
    });
  });

  it('says how far to turn a quiet input up', () => {
    expect(levelAdvice(-62, -50, false, true)).toEqual({
      kind: 'too-quiet',
      change: 27,
    });
    expect(levelAdvice(-Infinity, -Infinity, false, true)).toEqual({
      kind: 'too-quiet',
      change: 30,
    });
  });

  it('accepts the range between −50 and −20 dBFS', () => {
    expect(levelAdvice(-50, -38, false, true)).toEqual({ kind: 'good' });
    expect(levelAdvice(-20, -8, false, true)).toEqual({ kind: 'good' });
  });
});
