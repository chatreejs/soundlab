import { describe, expect, it } from 'vitest';

import type { ISoundCheckResult } from '../slice';
import { buildSheet } from './sheet';

const result = (
  peak: number | null,
  level: number | null,
): ISoundCheckResult => ({
  peak,
  rms: null,
  level,
  at: '2026-12-22T12:00:00Z',
});

describe('buildSheet', () => {
  it('is empty with no results', () => {
    expect(buildSheet({})).toEqual({ rows: [], drums: null, loudest: null });
  });

  it('lists results in check order, not save order', () => {
    const sheet = buildSheet({
      guitar: result(-10, null),
      kick: result(-9, null),
    });
    expect(sheet.rows.map((row) => row.instrument.id)).toEqual([
      'kick',
      'guitar',
    ]);
  });

  it('gives each row its gain verdict', () => {
    const sheet = buildSheet({
      kick: result(-9, null),
      snare: result(-30, null),
      guitar: result(-2, null),
    });
    expect(sheet.rows.map((row) => row.gain)).toEqual([
      'good',
      'too-low',
      'too-hot',
    ]);
  });

  it('compares levels with the loudest drum', () => {
    const sheet = buildSheet({
      kick: result(-9, 98),
      snare: result(-9, 104),
      guitar: result(-10, 108),
      bass: result(-10, 105),
      acoustic: result(-10, 110),
    });
    expect(sheet.drums).toBe(104);
    expect(sheet.loudest).toBe(110);
    const byId = Object.fromEntries(
      sheet.rows.map((row) => [row.instrument.id, row]),
    );
    expect(byId.snare.vsDrums).toBeNull();
    expect(byId.guitar.vsDrums).toBe(4);
    expect(byId.guitar.tooLoud).toBe(true);
    // Within OVER_DRUMS_DB of the drums is fine
    expect(byId.bass.tooLoud).toBe(false);
    // No volume knob, so nothing to turn down
    expect(byId.acoustic.tooLoud).toBe(false);
  });

  it('skips the drum comparison without drum or instrument levels', () => {
    const sheet = buildSheet({
      kick: result(-9, null),
      guitar: result(-10, 108),
    });
    expect(sheet.drums).toBeNull();
    expect(sheet.rows[1].vsDrums).toBeNull();
    expect(sheet.rows[1].tooLoud).toBe(false);
  });
});
