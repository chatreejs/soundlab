import type { IRoomSize } from '../../room/dsp/roomModes';
import type { Vec } from './placement';

/**
 * A camera that circles the room's center. `yaw` turns it around the room
 * (0 looks from behind the seat toward the front wall), `pitch` raises it
 * (90 looks straight down). Both in degrees.
 */
export interface ICamera {
  yaw: number;
  pitch: number;
}

export interface IProjected {
  /** Screen position, in the same units as the room, with y down */
  x: number;
  y: number;
  /** Distance from the camera along its view; larger is further away */
  depth: number;
  /** Screen units per meter at this depth, for sizing round things like a head */
  scale: number;
}

/** The camera stands this many room diagonals from the center */
const DISTANCE = 1.9;
/** The lens's focal length, in room diagonals. A larger one gives a flatter view. */
const FOCAL = 2.2;

/**
 * Projects room points (x from the front wall, y from the left wall, z up)
 * with perspective. The room's center lands at the screen origin.
 */
export const projector = (room: IRoomSize, { yaw, pitch }: ICamera) => {
  const diagonal = Math.hypot(room.length, room.width, room.height);
  const distance = DISTANCE * diagonal;
  const focal = FOCAL * diagonal;
  const a = (yaw * Math.PI) / 180;
  const b = (pitch * Math.PI) / 180;
  const [sinA, cosA, sinB, cosB] = [
    Math.sin(a),
    Math.cos(a),
    Math.sin(b),
    Math.cos(b),
  ];
  return ([x, y, z]: Vec): IProjected => {
    // World axes: right, up, toward the back wall, from the room's center
    const wx = y - room.width / 2;
    const wy = z - room.height / 2;
    const wz = x - room.length / 2;
    // Turn around the vertical axis, then tilt
    const rx = wx * cosA - wz * sinA;
    const rz = wx * sinA + wz * cosA;
    const ry = wy * cosB - rz * sinB;
    const depthAxis = wy * sinB + rz * cosB;
    const depth = distance - depthAxis;
    const scale = focal / depth;
    return { x: rx * scale, y: -ry * scale, depth, scale };
  };
};

/** The view presets */
export const VIEWS: Record<'behind' | 'above' | 'side', ICamera> = {
  behind: { yaw: -28, pitch: 28 },
  above: { yaw: 0, pitch: 89 },
  side: { yaw: -90, pitch: 12 },
};

/** Keeps the camera above the floor and short of turning over the top */
export const clampPitch = (pitch: number): number =>
  Math.max(-5, Math.min(89, pitch));

/** The eight corners of a box from `min` to `max` */
export const boxCorners = (min: Vec, max: Vec): Vec[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
    i & 1 ? max[0] : min[0],
    i & 2 ? max[1] : min[1],
    i & 4 ? max[2] : min[2],
  ]);

/**
 * A box's six faces as corner indexes into `boxCorners`, each with its
 * outward normal
 */
export const BOX_FACES: { corners: number[]; normal: Vec }[] = [
  { corners: [0, 2, 6, 4], normal: [-1, 0, 0] },
  { corners: [1, 5, 7, 3], normal: [1, 0, 0] },
  { corners: [0, 4, 5, 1], normal: [0, -1, 0] },
  { corners: [2, 3, 7, 6], normal: [0, 1, 0] },
  { corners: [0, 1, 3, 2], normal: [0, 0, -1] },
  { corners: [4, 6, 7, 5], normal: [0, 0, 1] },
];

/**
 * Where the camera stands, in room coordinates, to tell which faces it sees
 */
export const cameraPosition = (
  room: IRoomSize,
  { yaw, pitch }: ICamera,
): Vec => {
  const distance = DISTANCE * Math.hypot(room.length, room.width, room.height);
  const a = (yaw * Math.PI) / 180;
  const b = (pitch * Math.PI) / 180;
  // The point on the view axis, turned back from camera space into the room
  const rz = distance * Math.cos(b);
  const wy = distance * Math.sin(b);
  const wx = rz * Math.sin(a);
  const wz = rz * Math.cos(a);
  return [wz + room.length / 2, wx + room.width / 2, wy + room.height / 2];
};

/** The camera sees a face from outside when it stands on the side its normal points to */
export const facesCamera = (center: Vec, normal: Vec, camera: Vec): boolean =>
  normal[0] * (camera[0] - center[0]) +
    normal[1] * (camera[1] - center[1]) +
    normal[2] * (camera[2] - center[2]) >
  0;

export interface IDrawable {
  kind: 'desk' | 'speaker' | 'other';
  /** The object's center depth, from the projector */
  depth: number;
}

/**
 * The order to draw boxes in, far to near, as indexes. A box's visible faces
 * never overlap each other, so whole boxes sort by their centers. The desk
 * breaks that: it is wide, and the speakers stand on it, so its center can
 * be nearer than a speaker's that it lies under. Seen from above the desk
 * top, the desk goes before every speaker; from below, after them.
 */
export const drawOrder = (
  items: IDrawable[],
  cameraAboveDesk: boolean,
): number[] => {
  const order = items
    .map((_, i) => i)
    .sort((a, b) => items[b].depth - items[a].depth);
  const deskAt = order.findIndex((i) => items[i].kind === 'desk');
  if (deskAt < 0) return order;
  const [desk] = order.splice(deskAt, 1);
  const speakers = order.flatMap((i, k) =>
    items[i].kind === 'speaker' ? [k] : [],
  );
  const at = !speakers.length
    ? deskAt
    : cameraAboveDesk
      ? Math.min(deskAt, speakers[0])
      : Math.max(deskAt, speakers[speakers.length - 1] + 1);
  order.splice(at, 0, desk);
  return order;
};
