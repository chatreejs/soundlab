import { describe, expect, it } from 'vitest';

import { filterCurve, filterGain } from './filters';
import { instrumentById } from './instruments';

describe('filterGain', () => {
  it('is −3 dB at each corner', () => {
    expect(filterGain(100, 100, null)).toBeCloseTo(-3.01, 2);
    expect(filterGain(5000, null, 5000)).toBeCloseTo(-3.01, 2);
  });

  it('falls 12 dB per octave beyond the corner', () => {
    const oneOctave = filterGain(50, 100, null);
    const twoOctaves = filterGain(25, 100, null);
    expect(twoOctaves - oneOctave).toBeCloseTo(-12, 0);
    expect(
      filterGain(40000, null, 5000) - filterGain(20000, null, 5000),
    ).toBeCloseTo(-12, 0);
  });

  it('is flat between corners far apart, and with no filters', () => {
    expect(filterGain(1000, 50, 10000)).toBeCloseTo(0, 2);
    expect(filterGain(1000, null, null)).toBe(0);
  });
});

describe('filterCurve', () => {
  it('spans the range on a log scale', () => {
    const curve = filterCurve(instrumentById('bass'), 20, 20000, 4);
    [20, 200, 2000, 20000].forEach((f, i) => {
      expect(curve[i][0]).toBeCloseTo(Math.log10(f), 9);
    });
    // The bass's high-pass at 30 Hz and low-pass at 5 kHz cut both ends
    expect(curve[0][1]).toBeLessThan(-6);
    expect(curve[3][1]).toBeCloseTo(-24.1, 1);
  });
});
