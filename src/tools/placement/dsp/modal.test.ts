import { describe, expect, it } from 'vitest';

import { SPEED_OF_SOUND } from '../../room/dsp/roomModes';
import {
  bassMap,
  logFrequencies,
  mapColor,
  modalResponse,
  modeTerms,
  normalize,
  unevenness,
} from './modal';
import type { Vec } from './placement';

const room = { length: 5, width: 4, height: 2.7 };
const first = SPEED_OF_SOUND / (2 * room.length);

describe('modeTerms', () => {
  it('starts with the 0,0,0 mode and halves the norm for each nonzero order', () => {
    const terms = modeTerms(room, 100);
    expect(terms[0].order).toEqual([0, 0, 0]);
    expect(terms[0].norm).toBeCloseTo(54, 9);
    const axial = terms.find((t) => t.order.join() === '1,0,0')!;
    expect(axial.omega).toBeCloseTo(2 * Math.PI * first, 9);
    expect(axial.norm).toBeCloseTo(27, 9);
  });

  it('stops before a large room has too many modes', () => {
    const hall = { length: 30, width: 25, height: 10 };
    expect(modeTerms(hall, 200).length).toBeLessThanOrEqual(601);
  });
});

describe('modalResponse', () => {
  const corner: Vec = [0.01, 0.01, 0.01];

  it('peaks at the first length mode between the end walls', () => {
    // On the center lines of the width and height, where odd width and
    // height modes have their nulls. Below 68 Hz only the first length mode
    // is left.
    const f = logFrequencies(20, 60, 81);
    const levels = modalResponse(
      room,
      0.4,
      [[0.01, 2, 1.35]],
      [4.99, 2, 1.35],
      f,
    );
    const peak = f[levels.indexOf(Math.max(...levels))];
    expect(peak).toBeGreaterThan(first * 0.95);
    expect(peak).toBeLessThan(first * 1.05);
  });

  it('loses the first length mode in the middle of the length', () => {
    const [atEnd] = modalResponse(
      room,
      0.4,
      [corner],
      [4.99, 2, 1.35],
      [first],
    );
    const [atMiddle] = modalResponse(
      room,
      0.4,
      [corner],
      [2.5, 2, 1.35],
      [first],
    );
    expect(atMiddle).toBeLessThan(atEnd - 6);
  });

  it('sharpens the peaks in a room with a longer reverb', () => {
    const f = logFrequencies(25, 80, 60);
    const spread = (rt60: number) =>
      unevenness(modalResponse(room, rt60, [corner], [4.2, 0.6, 1.2], f));
    expect(spread(1.2)).toBeGreaterThan(spread(0.25));
  });

  it('has no tilt: averaged over the room, a flat speaker is as loud at 150 Hz as at 75 Hz', () => {
    // A large room, so its modes are dense from about 60 Hz and the sum
    // stays under its cap. One seat can sit in a dip, so average the energy
    // over several. A speaker modelled as pushing a set volume of air would
    // rise 6 dB per octave.
    const hall = { length: 10, width: 8, height: 4 };
    const seats: Vec[] = [
      [3.8, 4, 1.2],
      [6.2, 2.6, 1.1],
      [4.8, 5.8, 1.4],
      [8.4, 1.6, 1.2],
      [2.6, 6.8, 0.9],
      [7.2, 4.4, 1.6],
    ];
    const mean = (low: number, high: number) => {
      const f = logFrequencies(low, high, 80);
      let power = 0;
      for (const seat of seats) {
        modalResponse(hall, 0.6, [[4.6, 3.4, 1.3]], seat, f).forEach((db) => {
          power += 10 ** (db / 10);
        });
      }
      return 10 * Math.log10(power / (f.length * seats.length));
    };
    expect(Math.abs(mean(120, 180) - mean(60, 90))).toBeLessThan(3);
  });

  it('is the same for mirror-image positions', () => {
    const f = [30, 50, 90];
    const a = modalResponse(room, 0.4, [[1, 0.5, 1]], [3, 1.5, 1.2], f);
    const b = modalResponse(room, 0.4, [[1, 3.5, 1]], [3, 2.5, 1.2], f);
    a.forEach((level, i) => expect(level).toBeCloseTo(b[i], 6));
  });
});

describe('normalize and unevenness', () => {
  it('centers levels on 0 dB and measures their spread', () => {
    expect(normalize([1, 3])).toEqual([-1, 1]);
    expect(unevenness([1, 3])).toBeCloseTo(1, 9);
    expect(unevenness([5, 5, 5])).toBe(0);
  });
});

describe('logFrequencies', () => {
  it('spaces frequencies evenly on a log scale', () => {
    const f = logFrequencies(20, 80, 3);
    expect(f[0]).toBeCloseTo(20, 9);
    expect(f[1]).toBeCloseTo(40, 9);
    expect(f[2]).toBeCloseTo(80, 9);
  });
});

describe('bassMap', () => {
  it('covers the room with cell centers and is mirror-symmetric for centered speakers', () => {
    const speakers: Vec[] = [
      [0.4, 1.1, 1.2],
      [0.4, 2.9, 1.2],
    ];
    const map = bassMap(
      room,
      0.4,
      speakers,
      1.2,
      logFrequencies(30, 150, 12),
      10,
    );
    expect(map.xs[0]).toBeGreaterThan(0);
    expect(map.xs.at(-1)).toBeLessThan(room.length);
    expect(map.values).toHaveLength(map.xs.length);
    map.values.forEach((row) => {
      expect(row).toHaveLength(map.ys.length);
      row.forEach((v, j) => {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeCloseTo(row[row.length - 1 - j], 6);
      });
    });
  });
});

describe('mapColor', () => {
  it('runs from green for even bass to red for uneven bass', () => {
    expect(mapColor(0)).toBe('hsl(130, 70%, 48%)');
    expect(mapColor(3)).toBe('hsl(130, 70%, 48%)');
    expect(mapColor(8)).toBe('hsl(0, 70%, 48%)');
    expect(mapColor(20)).toBe('hsl(0, 70%, 48%)');
  });
});
