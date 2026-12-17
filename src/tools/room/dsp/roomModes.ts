/** The speed of sound in air at about 20 °C, in m/s */
export const SPEED_OF_SOUND = 343;

/** The calculator lists and draws modes up to this frequency */
export const MAX_MODE_FREQUENCY = 300;

export type ModeKind = 'axial' | 'tangential' | 'oblique';

export interface IRoomSize {
  /** Front wall to back wall, in meters */
  length: number;
  width: number;
  height: number;
}

export interface IRoomMode {
  frequency: number;
  /** How many half wavelengths fit along the length, width and height */
  order: [number, number, number];
  kind: ModeKind;
}

/**
 * A rough strength for each kind. Axial modes bounce between two walls and
 * are strongest; tangential modes touch four surfaces and lose about 3 dB,
 * oblique modes all six and lose about 6 dB.
 */
export const KIND_GAIN_DB: Record<ModeKind, number> = {
  axial: 0,
  tangential: -3,
  oblique: -6,
};

const kindOf = (order: number[]): ModeKind => {
  const nonZero = order.filter((n) => n > 0).length;
  return nonZero === 1 ? 'axial' : nonZero === 2 ? 'tangential' : 'oblique';
};

/**
 * Every mode of a rectangular room up to `maxFrequency`, lowest first:
 * f = c/2 · √((nx/L)² + (ny/W)² + (nz/H)²)
 */
export const roomModes = (
  { length, width, height }: IRoomSize,
  maxFrequency: number,
): IRoomMode[] => {
  const half = SPEED_OF_SOUND / 2;
  const most = (size: number) => Math.floor((maxFrequency * size) / half);
  const modes: IRoomMode[] = [];
  for (let x = 0; x <= most(length); x++) {
    for (let y = 0; y <= most(width); y++) {
      for (let z = 0; z <= most(height); z++) {
        if (x + y + z === 0) continue;
        const frequency =
          half *
          Math.sqrt((x / length) ** 2 + (y / width) ** 2 + (z / height) ** 2);
        if (frequency > maxFrequency) continue;
        modes.push({ frequency, order: [x, y, z], kind: kindOf([x, y, z]) });
      }
    }
  }
  return modes.sort((a, b) => a.frequency - b.frequency);
};

/**
 * Above the Schroeder frequency, modes overlap so densely that EQ and
 * absorption work as usual. Below it, single modes decide what you hear.
 * fS = 2000 · √(T60 / V).
 */
export const schroederFrequency = (rt60: number, volume: number): number =>
  2000 * Math.sqrt(rt60 / volume);

/**
 * Axial modes along the same or different dimensions that fall within
 * `tolerance` of each other, as a fraction. They add up into one stronger
 * peak.
 */
export const stackedModes = (
  modes: IRoomMode[],
  tolerance = 0.05,
): [IRoomMode, IRoomMode][] => {
  const axial = modes.filter((m) => m.kind === 'axial');
  const pairs: [IRoomMode, IRoomMode][] = [];
  for (let i = 0; i < axial.length; i++) {
    for (let j = i + 1; j < axial.length; j++) {
      if (axial[j].frequency > axial[i].frequency * (1 + tolerance)) break;
      pairs.push([axial[i], axial[j]]);
    }
  }
  return pairs;
};

/**
 * The relative pressure of the nth length mode at `x` meters from the front
 * wall: |cos(nπx / L)|. 1 is the full peak, 0 a null.
 */
export const modePressure = (n: number, x: number, length: number): number =>
  Math.abs(Math.cos((n * Math.PI * x) / length));

/** "1,0,0" style name of a mode's order */
export const orderLabel = ({ order }: IRoomMode): string => order.join(',');

/** The dimension of an axial mode: length, width or height */
export const axialDimension = ({
  order,
}: IRoomMode): keyof IRoomSize | null => {
  if (kindOf(order) !== 'axial') return null;
  if (order[0]) return 'length';
  return order[1] ? 'width' : 'height';
};
