import { describe, expect, it } from 'vitest';

import { bandsFor } from './bands';
import {
  DEFAULT_TARGET,
  deviations,
  ITargetCurve,
  summarizeDeviation,
  TARGET_PRESETS,
  targetLevels,
  targetOffset,
  targetShape,
} from './target';

const bands = bandsFor(3);

describe('targetShape', () => {
  it('is flat for the flat preset', () => {
    bands.forEach((band) =>
      expect(targetShape(band.center, TARGET_PRESETS.flat)).toBe(0),
    );
  });

  it('lifts the bass and slopes the treble for the house curve', () => {
    const house = TARGET_PRESETS.house;
    expect(targetShape(20, house)).toBeCloseTo(5.77, 2);
    expect(targetShape(100, house)).toBeCloseTo(3, 9);
    // Two octaves above 1 kHz at −1 dB per octave, plus a trace of the shelf
    expect(targetShape(4000, house)).toBeCloseTo(-2, 2);
  });
});

describe('targetOffset', () => {
  it('lines a flat target up with the mean level from 500 Hz to 2 kHz', () => {
    const measured = bands.map((band) =>
      band.center >= 500 && band.center <= 2000
        ? 70 + (band.center > 1000 ? 2 : 0)
        : 90,
    );
    // 500, 630, 800, 1k at 70 dB; 1.25k, 1.6k, 2k at 72 dB
    expect(targetOffset(measured, bands, DEFAULT_TARGET)).toBeCloseTo(
      (4 * 70 + 3 * 72) / 7,
      9,
    );
  });

  it('puts a fixed-level target at that level at 1 kHz', () => {
    const curve: ITargetCurve = {
      ...DEFAULT_TARGET,
      ...TARGET_PRESETS.house,
      level: 75,
    };
    const offset = targetOffset([], bands, curve);
    const at1k = bands.findIndex((band) => band.label === '1k');
    expect(targetLevels(bands, curve, offset)[at1k]).toBeCloseTo(75, 9);
  });

  it('leaves bands without a measurement out', () => {
    const measured = bands.map(() => null);
    expect(targetOffset(measured, bands, DEFAULT_TARGET)).toBe(0);
  });
});

describe('targetLevels', () => {
  it('is null outside the target range', () => {
    const levels = targetLevels(bands, DEFAULT_TARGET, 0);
    expect(levels[0]).toBeNull(); // 20 Hz, below 40 Hz
    expect(levels.at(-1)).toBeNull(); // 20 kHz, above 16 kHz
    expect(levels[bands.findIndex((band) => band.label === '40')]).toBe(0);
  });
});

describe('deviation', () => {
  it('subtracts the target and summarizes against the tolerance', () => {
    const deviation = deviations([72, 65, null, 70], [70, 70, 70, null]);
    expect(deviation).toEqual([2, -5, null, null]);
    expect(summarizeDeviation(deviation, 3)).toEqual({
      rms: Math.sqrt((4 + 25) / 2),
      worst: -5,
      worstIndex: 1,
      within: 1,
      total: 2,
    });
  });

  it('has no summary without data', () => {
    expect(summarizeDeviation([null], 3)).toBeNull();
  });
});
