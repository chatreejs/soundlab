import { describe, expect, it } from 'vitest';

import { SPEED_OF_SOUND } from '../../room/dsp/roomModes';
import {
  Boundary,
  boundaryResponse,
  IReflection,
  reflections,
  stackedDips,
  suggestPlacement,
  triangle,
} from './placement';

const room = { length: 5, width: 4, height: 2.7 };

describe('suggestPlacement', () => {
  it('puts the seat at 38 % and makes an equilateral triangle', () => {
    const placement = suggestPlacement(room, 1.2);
    expect(placement.seat).toBeCloseTo(1.9, 9);
    expect(placement.spacing).toBeCloseTo(1.8, 9);
    const t = triangle(room, placement);
    expect(t.angle).toBeCloseTo(60, 6);
    // With the speakers at ear height, each side equals the spacing
    expect(t.listening).toBeCloseTo(placement.spacing, 6);
    expect(t.sideGap).toBeCloseTo(1.1, 9);
  });

  it('narrows the triangle in a short room', () => {
    const short = { length: 2.5, width: 4, height: 2.5 };
    const placement = suggestPlacement(short, 1.2);
    expect(placement.distance).toBeCloseTo(0.2, 9);
    expect(triangle(short, placement).angle).toBeCloseTo(60, 6);
  });
});

describe('reflections', () => {
  it('puts the front wall dip near a quarter wavelength of the distance', () => {
    const placement = { seat: 3, distance: 0.5, spacing: 2, height: 1.2 };
    const front = reflections(room, placement).find(
      (r) => r.boundary === 'front',
    )!;
    expect(front.distance).toBe(0.5);
    // The seat is ahead and a little to the side, so the extra path is a
    // little under twice the distance
    expect(front.extra).toBeLessThan(1);
    expect(front.extra).toBeGreaterThan(0.85);
    expect(front.firstDip).toBeCloseTo(SPEED_OF_SOUND / (2 * front.extra), 9);
  });

  it('finds dips that land together', () => {
    const dip = (boundary: Boundary, firstDip: number): IReflection => ({
      boundary,
      firstDip,
      distance: 1,
      extra: SPEED_OF_SOUND / (2 * firstDip),
    });
    const pairs = stackedDips([
      dip('front', 100),
      dip('side', 115),
      dip('floor', 200),
    ]);
    expect(pairs.map(([a, b]) => [a.boundary, b.boundary])).toEqual([
      ['front', 'side'],
    ]);
  });
});

describe('boundaryResponse', () => {
  it('dips where the front wall reflection cancels', () => {
    // The seat stays 2 m ahead of the speaker, so only the front wall's
    // path changes between the two placements
    const at = (distance: number) => ({
      seat: distance + 2,
      distance,
      spacing: 2,
      height: 1.2,
    });
    const dipOf = (distance: number) =>
      reflections(room, at(distance)).find((r) => r.boundary === 'front')!
        .firstDip;
    const level = (distance: number, f: number) =>
      boundaryResponse(room, at(distance), [f], ['front'])[0][1];
    const near = dipOf(0.5);
    const far = dipOf(1);
    expect(near).toBeGreaterThan(160);
    expect(far).toBeLessThan(100);
    expect(level(0.5, near)).toBeLessThan(level(1, near) - 6);
    expect(level(1, far)).toBeLessThan(level(0.5, far) - 6);
  });
});
