import { IRoomSize, roomModes, SPEED_OF_SOUND } from '../../room/dsp/roomModes';
import type { Vec } from './placement';

/**
 * A room-mode model of the bass. Every mode of the rectangular room adds
 * sound at the seat by how strongly the speakers drive it and how loud it is
 * at the seat, and the reverb time sets how sharp each peak is. Below the
 * Schroeder frequency the modes decide the bass, so the model covers the
 * room modes and the walls near the speakers together.
 */

/** The sum takes modes up to this many times the top frequency asked for */
const MODE_HEADROOM = 1.5;
/** Large rooms have thousands of modes; the sum stops at this many */
const MAX_MODES = 600;

interface IModeTerm {
  order: [number, number, number];
  /** Angular frequency, rad/s */
  omega: number;
  /** ∫ψ² over the room, which is the volume times ½ for each nonzero order */
  norm: number;
}

/** The modes worth summing for frequencies up to `top` Hz, with the 0,0,0 mode */
export const modeTerms = (room: IRoomSize, top: number): IModeTerm[] => {
  const volume = room.length * room.width * room.height;
  // About 4πVf³/3c³ modes lie below f, so stop before there are too many
  const crowded =
    SPEED_OF_SOUND * ((3 * MAX_MODES) / (4 * Math.PI * volume)) ** (1 / 3);
  const limit = Math.min(top * MODE_HEADROOM, Math.max(top, crowded));
  const modes = roomModes(room, limit).slice(0, MAX_MODES);
  return [
    { order: [0, 0, 0] as [number, number, number], frequency: 0 },
    ...modes,
  ].map(({ order, frequency }) => ({
    order,
    omega: 2 * Math.PI * frequency,
    norm: volume * order.reduce((n, o) => n * (o ? 0.5 : 1), 1),
  }));
};

/** The mode's shape at a point: 1 or −1 at the walls, 0 at its nulls */
const shape = (room: IRoomSize, [nx, ny, nz]: number[], p: Vec): number =>
  Math.cos((nx * Math.PI * p[0]) / room.length) *
  Math.cos((ny * Math.PI * p[1]) / room.width) *
  Math.cos((nz * Math.PI * p[2]) / room.height);

/**
 * The level at `receiver` in dB, from `sources` playing the same bass, at
 * each frequency. Only the differences between frequencies and positions
 * mean anything, so normalize the levels before showing them.
 */
export const modalResponse = (
  room: IRoomSize,
  rt60: number,
  sources: Vec[],
  receiver: Vec,
  frequencies: number[],
  terms = modeTerms(room, Math.max(...frequencies)),
): number[] => {
  // Each mode decays 60 dB in rt60 seconds
  const damping = 6.91 / rt60;
  const weights = terms.map(
    (t) =>
      (sources.reduce((sum, s) => sum + shape(room, t.order, s), 0) *
        shape(room, t.order, receiver)) /
      t.norm,
  );
  return frequencies.map((f) => {
    const omega = 2 * Math.PI * f;
    let re = 0;
    let im = 0;
    terms.forEach((t, i) => {
      // w / (ωn² − ω² + 2jδω)
      const a = t.omega ** 2 - omega ** 2;
      const b = 2 * damping * omega;
      const scale = weights[i] / (a * a + b * b);
      re += a * scale;
      im -= b * scale;
    });
    // The modal sum alone is a speaker that measures flat in open air. Below
    // the first mode the 0,0,0 term lifts the bass, as a closed room does.
    return 20 * Math.log10(Math.hypot(re, im));
  });
};

/** Levels moved so their mean is 0 dB */
export const normalize = (levels: number[]): number[] => {
  const mean = levels.reduce((sum, l) => sum + l, 0) / levels.length;
  return levels.map((l) => l - mean);
};

/** How uneven a response is: the standard deviation of its levels, in dB */
export const unevenness = (levels: number[]): number => {
  const normal = normalize(levels);
  return Math.sqrt(
    normal.reduce((sum, l) => sum + l * l, 0) / Math.max(1, normal.length),
  );
};

/** `count` frequencies spaced evenly on a log scale from `low` to `high` */
export const logFrequencies = (
  low: number,
  high: number,
  count: number,
): number[] =>
  Array.from(
    { length: count },
    (_, i) => low * (high / low) ** (i / Math.max(1, count - 1)),
  );

export interface IBassMap {
  /** Cell centers: x from the front wall, y from the left wall */
  xs: number[];
  ys: number[];
  /** unevenness[i][j] at xs[i], ys[j], in dB */
  values: number[][];
}

/**
 * How even the bass is at each point of a grid at ear height, with the
 * speakers where they are. Each value is the unevenness of the modal
 * response over `frequencies`, and low values are the smoothest places to sit.
 */
export const bassMap = (
  room: IRoomSize,
  rt60: number,
  sources: Vec[],
  height: number,
  frequencies: number[],
  cells = 24,
): IBassMap => {
  const step = Math.max(room.length, room.width) / cells;
  const along = (size: number) => {
    const count = Math.max(2, Math.round(size / step));
    return Array.from({ length: count }, (_, i) => ((i + 0.5) * size) / count);
  };
  const xs = along(room.length);
  const ys = along(room.width);
  const terms = modeTerms(room, Math.max(...frequencies));
  const values = xs.map((x) =>
    ys.map((y) =>
      unevenness(
        modalResponse(room, rt60, sources, [x, y, height], frequencies, terms),
      ),
    ),
  );
  return { xs, ys, values };
};

/** The map's color scale. This unevenness and below is green, and `MAP_BAD` and above is red. */
export const MAP_GOOD = 3;
export const MAP_BAD = 8;

/** Green for an even place, through yellow, to red for an uneven one */
export const mapColor = (db: number): string => {
  const t = Math.max(0, Math.min(1, (db - MAP_GOOD) / (MAP_BAD - MAP_GOOD)));
  return `hsl(${Math.round(130 - 130 * t)}, 70%, 48%)`;
};
