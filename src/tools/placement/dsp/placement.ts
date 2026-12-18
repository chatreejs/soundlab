import { IRoomSize, SPEED_OF_SOUND } from '../../room/dsp/roomModes';

/** The seat goes this share of the length from the front wall */
export const SEAT_SHARE = 0.38;
/** The ears' height above the floor, sitting, in meters */
export const EAR_HEIGHT = 1.2;
/** How much of the sound a wall sends back at bass frequencies */
export const WALL_REFLECTION = 0.9;
/** Speakers stay at least this far from every wall in a suggestion, in meters */
const MIN_GAP = 0.2;
/** A suggested triangle's side is about half the width, kept within these */
const SPACING = { share: 0.45, min: 1, max: 2.5 };

export interface IPlacement {
  /** The seat's distance from the front wall */
  seat: number;
  /** The speakers' distance from the front wall to their woofers */
  distance: number;
  /** From one speaker to the other */
  spacing: number;
  /** The woofers' height above the floor */
  height: number;
}

type Vec = [number, number, number];

const distanceBetween = (a: Vec, b: Vec) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * The positions in room coordinates: x from the front wall, y from the left
 * wall, z from the floor. The seat is in the middle of the width.
 */
export const positions = (
  room: IRoomSize,
  { seat, distance, spacing, height }: IPlacement,
): { left: Vec; right: Vec; ears: Vec } => ({
  left: [distance, (room.width - spacing) / 2, height],
  right: [distance, (room.width + spacing) / 2, height],
  ears: [seat, room.width / 2, EAR_HEIGHT],
});

/**
 * The seat at 38 % of the length and the speakers in an equilateral triangle
 * with it, about half the width apart and at least 20 cm from every wall
 */
export const suggestPlacement = (
  room: IRoomSize,
  height: number,
): IPlacement => {
  const seat = room.length * SEAT_SHARE;
  const depth = Math.sqrt(3) / 2;
  let spacing = Math.min(
    SPACING.max,
    Math.max(SPACING.min, room.width * SPACING.share),
    room.width - 2 * MIN_GAP,
  );
  // Narrow the triangle if the speakers would end up against the front wall
  spacing = Math.min(spacing, (seat - MIN_GAP) / depth);
  return { seat, distance: seat - spacing * depth, spacing, height };
};

export interface ITriangle {
  /** From each speaker to the ears, in meters */
  listening: number;
  /** The angle between the speakers, seen from the seat, in degrees. 60 is the equilateral triangle. */
  angle: number;
  /** From the side walls to the speakers */
  sideGap: number;
}

export const triangle = (room: IRoomSize, placement: IPlacement): ITriangle => {
  const { left, ears } = positions(room, placement);
  const ahead = placement.seat - placement.distance;
  return {
    listening: distanceBetween(left, ears),
    angle: (2 * Math.atan2(placement.spacing / 2, ahead) * 180) / Math.PI,
    sideGap: left[1],
  };
};

export type Boundary = 'front' | 'side' | 'floor' | 'ceiling';

export const BOUNDARY_NAMES: Record<Boundary, string> = {
  front: 'Front wall',
  side: 'Side wall',
  floor: 'Floor',
  ceiling: 'Ceiling',
};

export interface IReflection {
  boundary: Boundary;
  /** From the woofer to the surface */
  distance: number;
  /** How much longer the reflected path is than the direct one */
  extra: number;
  /** The lowest frequency the reflection cancels at the seat */
  firstDip: number;
}

/**
 * The left speaker and its mirror image in each surface near it. Its
 * reflection arrives later than the direct sound, and cancels it where the
 * delay is half a wavelength. That is speaker boundary interference (SBIR).
 */
export const reflections = (
  room: IRoomSize,
  placement: IPlacement,
): IReflection[] => {
  const { left, ears } = positions(room, placement);
  const [x, y, z] = left;
  const direct = distanceBetween(left, ears);
  const images: [Boundary, number, Vec][] = [
    ['front', x, [-x, y, z]],
    ['side', y, [x, -y, z]],
    ['floor', z, [x, y, -z]],
    ['ceiling', room.height - z, [x, y, 2 * room.height - z]],
  ];
  return images.map(([boundary, distance, image]) => {
    const extra = distanceBetween(image, ears) - direct;
    return {
      boundary,
      distance,
      extra,
      firstDip: SPEED_OF_SOUND / (2 * extra),
    };
  });
};

const ALL_BOUNDARIES: Boundary[] = ['front', 'side', 'floor', 'ceiling'];

/**
 * The left speaker's level at the seat with the reflections from the front
 * wall, both side walls, the floor and the ceiling, in dB against the direct
 * sound alone. Each path's sound falls with distance and each surface sends
 * back `WALL_REFLECTION` of it. `boundaries` picks the surfaces.
 */
export const boundaryResponse = (
  room: IRoomSize,
  placement: IPlacement,
  frequencies: number[],
  boundaries = ALL_BOUNDARIES,
): [number, number][] => {
  const { left, ears } = positions(room, placement);
  const [x, y, z] = left;
  const images: [Boundary, Vec][] = [
    ['front', [-x, y, z]],
    ['side', [x, -y, z]],
    ['side', [x, 2 * room.width - y, z]],
    ['floor', [x, y, -z]],
    ['ceiling', [x, y, 2 * room.height - z]],
  ];
  const direct = distanceBetween(left, ears);
  const paths = [
    { gain: 1, r: direct },
    ...images
      .filter(([boundary]) => boundaries.includes(boundary))
      .map(([, image]) => ({
        gain: WALL_REFLECTION,
        r: distanceBetween(image, ears),
      })),
  ];
  return frequencies.map((f) => {
    const k = (2 * Math.PI * f) / SPEED_OF_SOUND;
    let re = 0;
    let im = 0;
    for (const { gain, r } of paths) {
      re += (gain / r) * Math.cos(k * r);
      im -= (gain / r) * Math.sin(k * r);
    }
    return [f, 20 * Math.log10(Math.hypot(re, im) * direct)];
  });
};

/**
 * Pairs of dips less than a third of an octave apart. They land on the same
 * notes and make one deeper dip.
 */
export const stackedDips = (
  list: IReflection[],
): [IReflection, IReflection][] => {
  const pairs: [IReflection, IReflection][] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (Math.abs(Math.log2(list[i].firstDip / list[j].firstDip)) < 1 / 3) {
        pairs.push([list[i], list[j]]);
      }
    }
  }
  return pairs;
};
