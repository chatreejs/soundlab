import { describe, expect, it } from 'vitest';

import {
  axialDimension,
  modePressure,
  roomModes,
  schroederFrequency,
  SPEED_OF_SOUND,
  stackedModes,
} from './roomModes';

const room = { length: 5, width: 4, height: 2.5 };

describe('roomModes', () => {
  const modes = roomModes(room, 200);

  it('starts with the length mode at c / 2L', () => {
    expect(modes[0].frequency).toBeCloseTo(SPEED_OF_SOUND / 10, 6);
    expect(modes[0].order).toEqual([1, 0, 0]);
    expect(modes[0].kind).toBe('axial');
    expect(axialDimension(modes[0])).toBe('length');
  });

  it('sorts the modes and stops at the highest frequency', () => {
    for (let i = 1; i < modes.length; i++) {
      expect(modes[i].frequency).toBeGreaterThanOrEqual(modes[i - 1].frequency);
    }
    expect(modes.at(-1)!.frequency).toBeLessThanOrEqual(200);
  });

  it('names tangential and oblique modes', () => {
    const tangential = modes.find((m) => m.order.join() === '1,1,0')!;
    expect(tangential.kind).toBe('tangential');
    expect(tangential.frequency).toBeCloseTo(
      (SPEED_OF_SOUND / 2) * Math.sqrt(1 / 25 + 1 / 16),
      6,
    );
    expect(modes.find((m) => m.order.join() === '1,1,1')!.kind).toBe('oblique');
  });

  it('finds axial modes that stack up', () => {
    // With 5 m and 2.5 m, the second length mode and the first height mode match
    const pairs = stackedModes(modes);
    expect(
      pairs.some(
        ([a, b]) =>
          [a.order.join(), b.order.join()].sort().join() === '0,0,1,2,0,0',
      ),
    ).toBe(true);
  });
});

describe('room acoustics', () => {
  it('gives the Schroeder frequency', () => {
    // A 50 m³ room with a reverb time of 0.4 s
    expect(schroederFrequency(0.4, 50)).toBeCloseTo(178.9, 1);
  });

  it('has a null in the middle of the room for the first length mode', () => {
    expect(modePressure(1, 2.5, 5)).toBeCloseTo(0, 9);
    expect(modePressure(1, 0, 5)).toBe(1);
    expect(modePressure(2, 2.5, 5)).toBeCloseTo(1, 9);
  });
});
