import { describe, expect, it } from 'vitest';

import { SPEED_OF_SOUND } from '../../room/dsp/roomModes';
import {
  aim,
  AIM_TOLERANCE,
  asymmetry,
  Boundary,
  boundaryResponse,
  IDesk,
  IPlacement,
  IReflection,
  reflections,
  stackedDips,
  suggestPlacement,
  triangle,
  TWEETER_ABOVE,
} from './placement';

const room = { length: 5, width: 4, height: 2.7 };

const byBoundary = (list: IReflection[], boundary: Boundary) =>
  list.find((r) => r.boundary === boundary);

describe('suggestPlacement', () => {
  it('puts the seat at 38 % and makes an equilateral triangle', () => {
    const placement = suggestPlacement(room, 1.2);
    expect(placement.seat).toBeCloseTo(1.9, 9);
    expect(placement.side).toBe(2);
    expect(placement.spacing).toBeCloseTo(1.8, 9);
    const t = triangle(room, placement);
    expect(t.angle).toBeCloseTo(60, 6);
    // With the speakers at ear height, each side equals the spacing
    expect(t.listening).toBeCloseTo(placement.spacing, 6);
    expect(t.leftGap).toBeCloseTo(1.1, 9);
    expect(t.rightGap).toBeCloseTo(1.1, 9);
  });

  it('narrows the triangle in a short room', () => {
    const short = { length: 2.5, width: 4, height: 2.5 };
    const placement = suggestPlacement(short, 1.2);
    expect(placement.distance).toBeCloseTo(0.2, 9);
    expect(triangle(short, placement).angle).toBeCloseTo(60, 6);
  });

  it('keeps an off-center seat and fits the speakers between it and the wall', () => {
    const placement = suggestPlacement(room, 1.2, 0.8);
    expect(placement.side).toBe(0.8);
    // 0.8 m to the left wall leaves 0.6 m for each half of the spacing
    expect(placement.spacing).toBeCloseTo(1.2, 9);
    const t = triangle(room, placement);
    expect(t.leftGap).toBeCloseTo(0.2, 9);
    expect(t.angle).toBeCloseTo(60, 6);
  });
});

describe('asymmetry', () => {
  it('is zero in the middle and grows as the seat moves to one side', () => {
    const middle = suggestPlacement(room, 1.2);
    expect(asymmetry(room, middle)).toBeCloseTo(0, 9);
    expect(asymmetry(room, { ...middle, side: 1.5 })).toBeCloseTo(1, 9);
  });
});

describe('reflections', () => {
  const placement: IPlacement = {
    seat: 3,
    side: 2,
    distance: 0.5,
    spacing: 2,
    height: 1.2,
  };

  it('puts the front wall dip near a quarter wavelength of the distance', () => {
    const front = byBoundary(reflections(room, placement), 'front')!;
    expect(front.distance).toBe(0.5);
    // The seat is ahead and a little to the side, so the extra path is a
    // little under twice the distance
    expect(front.extra).toBeLessThan(1);
    expect(front.extra).toBeGreaterThan(0.85);
    expect(front.firstDip).toBeCloseTo(SPEED_OF_SOUND / (2 * front.extra), 9);
  });

  it('finds the mirror point on the surface, on the way to the ears', () => {
    const side = byBoundary(reflections(room, placement), 'left')!;
    // On the left wall, between the speaker (0.5 m) and the seat (3 m)
    expect(side.point[1]).toBeCloseTo(0, 9);
    expect(side.point[0]).toBeGreaterThan(0.5);
    expect(side.point[0]).toBeLessThan(3);
    // The left speaker is 1 m from the wall and the ears 2 m, so the bounce
    // is a third of the way along
    expect(side.point[0]).toBeCloseTo(0.5 + 2.5 / 3, 9);
  });

  it('gives the speakers different side walls when the seat is off center', () => {
    const offCenter = { ...placement, side: 1.2, spacing: 1.6 };
    const left = byBoundary(reflections(room, offCenter, 'left'), 'left')!;
    const right = byBoundary(reflections(room, offCenter, 'right'), 'right')!;
    expect(left.distance).toBeCloseTo(0.4, 9);
    expect(right.distance).toBeCloseTo(2, 9);
    // The near wall's reflection is shorter, so its dip is higher
    expect(left.firstDip).toBeGreaterThan(right.firstDip);
  });

  it('adds a desk reflection and blocks the floor under the desk', () => {
    const desk: IDesk = { height: 0.75, depth: 0.8, width: 1.6, gap: 0 };
    const onDesk = { seat: 1.3, side: 2, distance: 0.3, spacing: 1, height: 1 };
    const list = reflections(room, onDesk, 'left', desk);
    const top = byBoundary(list, 'desk')!;
    expect(top.distance).toBeCloseTo(0.25, 9);
    expect(top.point[2]).toBeCloseTo(0.75, 9);
    expect(top.point[0]).toBeLessThanOrEqual(0.8);
    // The floor's bounce point would be under the desk
    expect(byBoundary(list, 'floor')).toBeUndefined();
  });

  it('skips the desk when the bounce lands beyond its edge', () => {
    const shallow: IDesk = { height: 0.75, depth: 0.2, width: 1.6, gap: 0 };
    const onDesk = {
      seat: 1.3,
      side: 2,
      distance: 0.1,
      spacing: 1,
      height: 1.15,
    };
    const list = reflections(room, onDesk, 'left', shallow);
    expect(byBoundary(list, 'desk')).toBeUndefined();
    expect(byBoundary(list, 'floor')).toBeDefined();
  });

  it('finds dips that land together', () => {
    const dip = (boundary: Boundary, firstDip: number): IReflection => ({
      boundary,
      firstDip,
      distance: 1,
      extra: SPEED_OF_SOUND / (2 * firstDip),
      point: [0, 0, 0],
      image: [0, 0, 0],
    });
    const pairs = stackedDips([
      dip('front', 100),
      dip('left', 115),
      dip('floor', 200),
    ]);
    expect(pairs.map(([a, b]) => [a.boundary, b.boundary])).toEqual([
      ['front', 'left'],
    ]);
  });
});

describe('boundaryResponse', () => {
  it('dips where the front wall reflection cancels', () => {
    // The seat stays 2 m ahead of the speaker, so only the front wall's
    // path changes between the two placements
    const at = (distance: number): IPlacement => ({
      seat: distance + 2,
      side: 2,
      distance,
      spacing: 2,
      height: 1.2,
    });
    const dipOf = (distance: number) =>
      byBoundary(reflections(room, at(distance)), 'front')!.firstDip;
    const level = (distance: number, f: number) =>
      boundaryResponse(room, at(distance), [f], ['front'])[0][1];
    const near = dipOf(0.5);
    const far = dipOf(1);
    expect(near).toBeGreaterThan(160);
    expect(far).toBeLessThan(100);
    expect(level(0.5, near)).toBeLessThan(level(1, near) - 6);
    expect(level(1, far)).toBeLessThan(level(0.5, far) - 6);
  });

  it('gives mirror-image speakers the same response in the middle', () => {
    const placement = suggestPlacement(room, 1.2);
    const f = [40, 80, 160];
    const left = boundaryResponse(room, placement, f, null, 'left');
    const right = boundaryResponse(room, placement, f, null, 'right');
    left.forEach(([, db], i) => expect(db).toBeCloseTo(right[i][1], 9));
  });
});

describe('aim', () => {
  // Woofers 20 cm above a 75 cm desk, 0.9 m from the ears
  const onDesk: IPlacement = {
    seat: 1.2,
    side: 2,
    distance: 0.42,
    spacing: 0.9,
    height: 0.95,
  };

  it('points straight ahead without tilt, so the axis passes at tweeter height', () => {
    const level = aim(room, onDesk, 0);
    expect(level.tweeter[2]).toBeCloseTo(0.95 + TWEETER_ABOVE, 9);
    expect(level.axisHeight).toBeCloseTo(0.95 + TWEETER_ABOVE, 9);
    expect(level.offset).toBeLessThan(0);
  });

  it('aims well over the ears at 30° this close', () => {
    const steep = aim(room, onDesk, 30);
    expect(steep.offset).toBeGreaterThan(0.3);
    expect(steep.offAxis).toBeGreaterThan(AIM_TOLERANCE);
  });

  it('finds the tilt that aims at the ears', () => {
    const { bestTilt } = aim(room, onDesk, 0);
    expect(bestTilt).toBeGreaterThan(0);
    expect(bestTilt).toBeLessThan(15);
    const exact = aim(room, onDesk, bestTilt);
    expect(exact.offset).toBeCloseTo(0, 3);
    expect(exact.offAxis).toBeCloseTo(0, 2);
  });

  it('leans the tweeter back, away from the ears', () => {
    const upright = aim(room, onDesk, 0).tweeter;
    const leaning = aim(room, onDesk, 30).tweeter;
    expect(leaning[0]).toBeLessThan(upright[0]);
    expect(leaning[2]).toBeLessThan(upright[2]);
  });
});
