import { describe, expect, it } from 'vitest';

import {
  aggregate,
  BASE_BANDS,
  BASE_COUNT,
  bandsFor,
  formatFrequency,
  RESOLUTIONS,
} from './bands';

describe('bandsFor', () => {
  it('gives the 31 standard third-octave bands from 20 Hz to 20 kHz', () => {
    const labels = bandsFor(3).map((band) => band.label);
    expect(labels).toHaveLength(31);
    expect(labels.slice(0, 5)).toEqual(['20', '25', '31.5', '40', '50']);
    expect(labels).toContain('1k');
    expect(labels).toContain('1.25k');
    expect(labels).toContain('3.15k');
    expect(labels.at(-1)).toBe('20k');
  });

  it('gives the 10 octave bands from 31.5 Hz to 16 kHz', () => {
    expect(bandsFor(1).map((band) => band.label)).toEqual([
      '31.5',
      '63',
      '125',
      '250',
      '500',
      '1k',
      '2k',
      '4k',
      '8k',
      '16k',
    ]);
  });

  it('centers odd fractions on 1 kHz and puts an edge there for even ones', () => {
    expect(bandsFor(3).some((b) => Math.abs(b.center - 1000) < 1e-9)).toBe(
      true,
    );
    expect(bandsFor(6).some((b) => Math.abs(b.low - 1000) < 1e-9)).toBe(true);
  });

  it.each(RESOLUTIONS)(
    'makes contiguous 1/%i-octave bands of whole base bands',
    (resolution) => {
      const bands = bandsFor(resolution);
      bands.forEach((band, i) => {
        expect(band.count).toBe(48 / resolution);
        expect(band.low).toBeCloseTo(BASE_BANDS[band.start].low, 9);
        expect(band.high).toBeCloseTo(
          BASE_BANDS[band.start + band.count - 1].high,
          9,
        );
        expect(band.high / band.low).toBeCloseTo(10 ** (0.3 / resolution), 9);
        if (i > 0) expect(band.low).toBeCloseTo(bands[i - 1].high, 9);
      });
    },
  );

  it('has one band per base band at 1/48 octave', () => {
    expect(bandsFor(48)).toHaveLength(BASE_COUNT);
  });
});

describe('aggregate', () => {
  it('sums base band powers', () => {
    const base = new Array<number>(BASE_COUNT).fill(0);
    // 16 base bands of 0 dB each make a third-octave band of 10·log10(16) dB
    aggregate(base, 3).forEach((level) => expect(level).toBeCloseTo(12.04, 2));
    aggregate(base, 48).forEach((level) => expect(level).toBeCloseTo(0, 9));
  });
});

describe('formatFrequency', () => {
  it('uses k above 1 kHz', () => {
    expect(formatFrequency(1258.9)).toBe('1.26k');
    expect(formatFrequency(31.62)).toBe('31.6');
    expect(formatFrequency(20000)).toBe('20k');
  });
});
