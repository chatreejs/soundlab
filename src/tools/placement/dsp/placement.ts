import { IRoomSize, SPEED_OF_SOUND } from '../../room/dsp/roomModes';

/** The seat goes this share of the length from the front wall */
export const SEAT_SHARE = 0.38;
/** The ears' height above the floor, sitting, in meters */
export const EAR_HEIGHT = 1.2;
/** How much of the sound a wall sends back at bass frequencies */
export const WALL_REFLECTION = 0.9;
/** Speakers stay at least this far from every wall in a suggestion, in meters */
export const MIN_GAP = 0.2;
/** A suggested triangle's side is about half the width, kept within these */
const SPACING = { share: 0.45, min: 1, max: 2.5 };

/**
 * Room coordinates in meters: x from the front wall (the one behind the
 * speakers), y from the left wall as you sit facing the front, z from the
 * floor
 */
export type Vec = [number, number, number];

export interface IPlacement {
  /** The seat's distance from the front wall */
  seat: number;
  /**
   * The seat's distance from the left wall. Half the width puts it in the
   * middle; a desk in a corner puts it off to one side.
   */
  side: number;
  /** The speakers' distance from the front wall to their woofers */
  distance: number;
  /** From one speaker to the other */
  spacing: number;
  /** The woofers' height above the floor */
  height: number;
}

/**
 * A desk in front of the seat, centered on it. Its back edge is `gap` from
 * the front wall.
 */
export interface IDesk {
  height: number;
  depth: number;
  width: number;
  gap: number;
}

export type Speaker = 'left' | 'right';
export const SPEAKERS: Speaker[] = ['left', 'right'];

export const distanceBetween = (a: Vec, b: Vec): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const positions = (
  _room: IRoomSize,
  { seat, side, distance, spacing, height }: IPlacement,
): { left: Vec; right: Vec; ears: Vec } => ({
  left: [distance, side - spacing / 2, height],
  right: [distance, side + spacing / 2, height],
  ears: [seat, side, EAR_HEIGHT],
});

/** The desk's footprint: x from and to, y from and to */
export const deskArea = (
  desk: IDesk,
  side: number,
): [number, number, number, number] => [
  desk.gap,
  desk.gap + desk.depth,
  side - desk.width / 2,
  side + desk.width / 2,
];

/**
 * The seat at 38 % of the length and the speakers in an equilateral triangle
 * with it, about half the width apart and at least 20 cm from every wall.
 * The seat stays `side` from the left wall, so a desk in a corner keeps its
 * place and the triangle narrows to fit.
 */
export const suggestPlacement = (
  room: IRoomSize,
  height: number,
  side = room.width / 2,
): IPlacement => {
  const seat = room.length * SEAT_SHARE;
  const depth = Math.sqrt(3) / 2;
  const nearest = Math.min(side, room.width - side);
  let spacing = Math.min(
    SPACING.max,
    Math.max(SPACING.min, room.width * SPACING.share),
    2 * (nearest - MIN_GAP),
  );
  // Narrow the triangle if the speakers would end up against the front wall
  spacing = Math.max(0.3, Math.min(spacing, (seat - MIN_GAP) / depth));
  return {
    seat,
    side,
    distance: seat - spacing * depth,
    spacing,
    height,
  };
};

export interface ITriangle {
  /** From each speaker to the ears, in meters */
  listening: number;
  /** The angle between the speakers, seen from the seat, in degrees. 60 is the equilateral triangle. */
  angle: number;
  /** From the left wall to the left speaker, and from the right wall to the right one */
  leftGap: number;
  rightGap: number;
}

export const triangle = (room: IRoomSize, placement: IPlacement): ITriangle => {
  const { left, right, ears } = positions(room, placement);
  const ahead = placement.seat - placement.distance;
  return {
    listening: distanceBetween(left, ears),
    angle: (2 * Math.atan2(placement.spacing / 2, ahead) * 180) / Math.PI,
    leftGap: left[1],
    rightGap: room.width - right[1],
  };
};

export type Boundary =
  'front' | 'left' | 'right' | 'floor' | 'ceiling' | 'desk';

export const BOUNDARY_NAMES: Record<Boundary, string> = {
  front: 'Front wall',
  left: 'Left wall',
  right: 'Right wall',
  floor: 'Floor',
  ceiling: 'Ceiling',
  desk: 'Desk',
};

export interface IReflection {
  boundary: Boundary;
  /** From the woofer to the surface */
  distance: number;
  /** How much longer the reflected path is than the direct one */
  extra: number;
  /** The lowest frequency the reflection cancels at the seat */
  firstDip: number;
  /**
   * The mirror point, where the sound bounces on the way to the ears. An
   * absorber there takes most of the reflection away.
   */
  point: Vec;
  /** The speaker's mirror image in the surface */
  image: Vec;
}

/** Where the line from `a` to `b` crosses the plane where coordinate `axis` is `value` */
const crossing = (a: Vec, b: Vec, axis: number, value: number): Vec => {
  const t = (value - a[axis]) / (b[axis] - a[axis]);
  return [0, 1, 2].map((i) => a[i] + t * (b[i] - a[i])) as Vec;
};

const mirror = (p: Vec, axis: number, value: number): Vec =>
  p.map((v, i) => (i === axis ? 2 * value - v : v)) as Vec;

/** A point lies over a footprint: x from and to, y from and to */
const over = (p: Vec, [x0, x1, y0, y1]: [number, number, number, number]) =>
  p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;

/**
 * The first reflections from `source` to `ears`: one per surface, from its
 * mirror image. The desk reflects only when the sound bounces off its top,
 * and it blocks the floor reflection that would pass through it.
 */
export const surfaceReflections = (
  room: IRoomSize,
  source: Vec,
  ears: Vec,
  desk: IDesk | null = null,
  side = room.width / 2,
): IReflection[] => {
  const [x, y, z] = source;
  const planes: [Boundary, number, number, number][] = [
    ['front', 0, 0, x],
    ['left', 1, 0, y],
    ['right', 1, room.width, room.width - y],
    ['floor', 2, 0, z],
    ['ceiling', 2, room.height, room.height - z],
  ];
  const area = desk ? deskArea(desk, side) : null;
  if (desk && z > desk.height && ears[2] > desk.height) {
    planes.push(['desk', 2, desk.height, z - desk.height]);
  }
  const direct = distanceBetween(source, ears);
  return planes.flatMap(([boundary, axis, value, distance]) => {
    const image = mirror(source, axis, value);
    const point = crossing(image, ears, axis, value);
    if (area && boundary === 'desk' && !over(point, area)) return [];
    if (area && boundary === 'floor' && over(point, area)) return [];
    const extra = distanceBetween(image, ears) - direct;
    return [
      {
        boundary,
        distance,
        extra,
        firstDip: SPEED_OF_SOUND / (2 * extra),
        point,
        image,
      },
    ];
  });
};

/** One speaker's first reflections at the seat */
export const reflections = (
  room: IRoomSize,
  placement: IPlacement,
  speaker: Speaker = 'left',
  desk: IDesk | null = null,
): IReflection[] => {
  const spots = positions(room, placement);
  return surfaceReflections(
    room,
    spots[speaker],
    spots.ears,
    desk,
    placement.side,
  );
};

/**
 * One speaker's level at the seat with its first reflections, in dB against
 * the direct sound alone. Each path's sound falls with distance and each
 * surface sends back `WALL_REFLECTION` of it. `boundaries` picks the
 * surfaces; leave it out for all of them.
 */
export const boundaryResponse = (
  room: IRoomSize,
  placement: IPlacement,
  frequencies: number[],
  boundaries: Boundary[] | null = null,
  speaker: Speaker = 'left',
  desk: IDesk | null = null,
): [number, number][] => {
  const spots = positions(room, placement);
  const direct = distanceBetween(spots[speaker], spots.ears);
  const paths = [
    { gain: 1, r: direct },
    ...reflections(room, placement, speaker, desk)
      .filter((r) => !boundaries || boundaries.includes(r.boundary))
      .map((r) => ({
        gain: WALL_REFLECTION,
        r: distanceBetween(r.image, spots.ears),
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

/**
 * How lopsided the setup is, as the difference between the two speakers'
 * gaps to their side walls, in meters. Above about 0.3 m their side wall
 * reflections arrive at different times and the stereo image leans.
 */
export const asymmetry = (room: IRoomSize, placement: IPlacement): number => {
  const { leftGap, rightGap } = triangle(room, placement);
  return Math.abs(leftGap - rightGap);
};

/** The same setup moved to the middle of the width */
export const centered = (
  room: IRoomSize,
  placement: IPlacement,
): IPlacement => ({ ...placement, side: room.width / 2 });

/** The tweeter's height above the woofer on the baffle, in meters */
export const TWEETER_ABOVE = 0.12;
/** Within this many degrees above or below its axis, a tweeter sounds as intended */
export const AIM_TOLERANCE = 10;

export interface IAim {
  /** The tweeter's position once the speaker leans back */
  tweeter: Vec;
  /** How high the speaker's axis passes over the ears' spot, in meters */
  axisHeight: number;
  /** How far above the ears the axis passes; negative is below */
  offset: number;
  /** The angle between the axis and the line to the ears, in degrees; positive means the ears are below the axis */
  offAxis: number;
  /** The tilt that aims the axis at the ears, in degrees */
  bestTilt: number;
}

const DEG = Math.PI / 180;

/** The tweeter of a speaker turned toward the ears and leaning back `tilt` degrees */
const tweeterAt = (woofer: Vec, ears: Vec, tilt: number): Vec => {
  const dx = ears[0] - woofer[0];
  const dy = ears[1] - woofer[1];
  const across = Math.hypot(dx, dy) || 1;
  // Leaning back moves the tweeter away from the ears and lowers it a little
  const back = TWEETER_ABOVE * Math.sin(tilt * DEG);
  return [
    woofer[0] - (dx / across) * back,
    woofer[1] - (dy / across) * back,
    woofer[2] + TWEETER_ABOVE * Math.cos(tilt * DEG),
  ];
};

/**
 * Where a speaker leaning back `tilt` degrees points, against the ears. The
 * speaker is turned toward the seat from above, so only the height is off.
 */
export const aim = (
  room: IRoomSize,
  placement: IPlacement,
  tilt: number,
  speaker: Speaker = 'left',
): IAim => {
  const spots = positions(room, placement);
  const woofer = spots[speaker];
  const ears = spots.ears;
  const axisOver = (t: number) => {
    const tweeter = tweeterAt(woofer, ears, t);
    const across = Math.hypot(ears[0] - tweeter[0], ears[1] - tweeter[1]);
    return { tweeter, across };
  };
  const { tweeter, across } = axisOver(tilt);
  const axisHeight = tweeter[2] + across * Math.tan(tilt * DEG);
  const toEars = Math.atan2(ears[2] - tweeter[2], across) / DEG;
  // The best tilt moves the tweeter, which moves the best tilt. A few rounds settle it.
  let best = 0;
  for (let i = 0; i < 5; i++) {
    const p = axisOver(best);
    best = Math.atan2(ears[2] - p.tweeter[2], p.across) / DEG;
  }
  return {
    tweeter,
    axisHeight,
    offset: axisHeight - ears[2],
    offAxis: tilt - toEars,
    bestTilt: best,
  };
};
