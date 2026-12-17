import { describe, expect, it } from 'vitest';

import { BASE_BANDS } from './dsp/bands';
import {
  COLOR_STEPS,
  colorStep,
  colorTable,
  columnBands,
  densityOffset,
} from './spectrogram';

describe('colorTable', () => {
  it('runs from black through green to white, opaque', () => {
    const table = colorTable();
    expect(table.length).toBe(COLOR_STEPS * 4);
    expect([...table.slice(0, 4)]).toEqual([0, 0, 0, 255]);
    const mid = Math.round(0.6 * (COLOR_STEPS - 1)) * 4;
    expect(table[mid + 1]).toBeGreaterThan(200);
    expect([...table.slice(-4)]).toEqual([255, 255, 255, 255]);
  });
});

describe('columnBands', () => {
  it('maps each column to the base band holding its frequency', () => {
    const columns = columnBands(1000, Math.log10(20), Math.log10(20000));
    columns.forEach((band, x) => {
      const f = 10 ** (Math.log10(20) + ((x + 0.5) / 1000) * 3);
      expect(BASE_BANDS[band].low).toBeLessThanOrEqual(f);
      expect(BASE_BANDS[band].high).toBeGreaterThan(f);
    });
  });

  it('marks columns outside the bands', () => {
    const columns = columnBands(10, Math.log10(5), Math.log10(15));
    expect([...columns].every((band) => band === -1)).toBe(true);
  });
});

describe('densityOffset', () => {
  it('turns a 1/48-octave level into a 1/3-octave one', () => {
    expect(densityOffset(3)).toBeCloseTo(12.04, 2);
    expect(densityOffset(48)).toBe(0);
  });
});

describe('colorStep', () => {
  it('spreads the range over the table and clamps outside it', () => {
    expect(colorStep(-10, -10, 80)).toBe(COLOR_STEPS - 1);
    expect(colorStep(-90, -10, 80)).toBe(0);
    expect(colorStep(-50, -10, 80)).toBe(128);
    expect(colorStep(0, -10, 80)).toBe(COLOR_STEPS - 1);
    expect(colorStep(-Infinity, -10, 80)).toBe(0);
  });
});
