import { describe, expect, it } from 'vitest';

import type { Vec } from './placement';
import {
  BOX_FACES,
  boxCorners,
  cameraPosition,
  drawOrder,
  facesCamera,
  IDrawable,
  projector,
} from './projection';

const room = { length: 5, width: 4, height: 2.7 };
const center: Vec = [2.5, 2, 1.35];

describe('projector', () => {
  it('puts the room center at the origin', () => {
    const p = projector(room, { yaw: 30, pitch: 20 })(center);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(0, 9);
  });

  it('looks from behind the seat at yaw 0: the front wall is further away', () => {
    const project = projector(room, { yaw: 0, pitch: 0 });
    const front = project([0, 2, 1.35]);
    const back = project([5, 2, 1.35]);
    expect(front.depth).toBeGreaterThan(back.depth);
  });

  it('keeps left on the left and up on top', () => {
    const project = projector(room, { yaw: 0, pitch: 0 });
    expect(project([2.5, 0, 1.35]).x).toBeLessThan(0);
    expect(project([2.5, 2, 2.7]).y).toBeLessThan(0);
  });

  it('gives a scale that grows as things come nearer', () => {
    const project = projector(room, { yaw: 0, pitch: 0 });
    expect(project([5, 2, 1.35]).scale).toBeGreaterThan(
      project([0, 2, 1.35]).scale,
    );
  });

  it('draws nearer things larger', () => {
    const project = projector(room, { yaw: 0, pitch: 0 });
    const size = (x: number) =>
      project([x, 3, 1.35]).x - project([x, 1, 1.35]).x;
    expect(size(5)).toBeGreaterThan(size(0));
  });
});

describe('cameraPosition', () => {
  it('stands behind the back wall at yaw 0 and above the room at pitch 89', () => {
    expect(cameraPosition(room, { yaw: 0, pitch: 0 })[0]).toBeGreaterThan(5);
    expect(cameraPosition(room, { yaw: 0, pitch: 89 })[2]).toBeGreaterThan(2.7);
  });

  it('lies on the projector view axis', () => {
    const camera = { yaw: -40, pitch: 25 };
    const p = projector(room, camera);
    const eye = cameraPosition(room, camera);
    // A point halfway from the eye to the center projects onto the center
    const half = eye.map((v, i) => (v + center[i]) / 2) as Vec;
    expect(p(half).x).toBeCloseTo(0, 6);
    expect(p(half).y).toBeCloseTo(0, 6);
  });
});

describe('facesCamera', () => {
  it('shows a box the three faces turned toward the camera', () => {
    const corners = boxCorners([1, 1, 0], [2, 2, 1]);
    const eye = cameraPosition(room, { yaw: -30, pitch: 30 });
    const seen = BOX_FACES.filter(({ corners: c, normal }) => {
      const mid = [0, 1, 2].map(
        (k) => c.reduce((sum, i) => sum + corners[i][k], 0) / 4,
      ) as Vec;
      return facesCamera(mid, normal, eye);
    });
    expect(seen).toHaveLength(3);
  });
});

describe('drawOrder', () => {
  // The desk's center is nearer than the speakers on it, as it is from some angles
  const items: IDrawable[] = [
    { kind: 'speaker', depth: 9 },
    { kind: 'desk', depth: 8 },
    { kind: 'speaker', depth: 7 },
    { kind: 'other', depth: 10 },
  ];

  it('sorts far to near', () => {
    const plain: IDrawable[] = [
      { kind: 'other', depth: 1 },
      { kind: 'other', depth: 3 },
      { kind: 'other', depth: 2 },
    ];
    expect(drawOrder(plain, true)).toEqual([1, 2, 0]);
  });

  it('draws the desk before the speakers on it when seen from above', () => {
    expect(drawOrder(items, true)).toEqual([3, 1, 0, 2]);
  });

  it('draws the desk after the speakers when seen from below its top', () => {
    expect(drawOrder(items, false)).toEqual([3, 0, 2, 1]);
  });

  it('keeps the depth order without a desk or without speakers', () => {
    const noDesk = items.filter((i) => i.kind !== 'desk');
    expect(drawOrder(noDesk, true)).toEqual([2, 0, 1]);
    const noSpeakers = items.filter((i) => i.kind !== 'speaker');
    expect(drawOrder(noSpeakers, true)).toEqual([1, 0]);
  });
});
