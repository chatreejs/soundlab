import { describe, expect, it } from 'vitest';

import { offsetFor } from './micLevel';

describe('offsetFor', () => {
  it('makes the measured level read the meter', () => {
    expect(offsetFor(79, -32.04)).toBe(111);
    expect(offsetFor(79, -32.06)).toBe(111.1);
  });

  it('works for a mic louder than the meter', () => {
    expect(offsetFor(70, 75)).toBe(-5);
  });
});
