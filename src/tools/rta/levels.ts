import { aggregate, BASE_COUNT, Resolution, toDb, toPower } from './dsp/bands';
import { baseWeightGains, Weighting } from './dsp/weighting';

/**
 * Band levels for display. It weights the base band powers, sums them into
 * the bands of a resolution and adds the SPL offset. A band with no signal
 * gets null.
 */
export const bandLevels = (
  basePower: ArrayLike<number>,
  resolution: Resolution,
  weighting: Weighting,
  offset: number,
): (number | null)[] => {
  const gains = baseWeightGains(weighting);
  const weightedDb = Array.from({ length: BASE_COUNT }, (_, i) =>
    toDb(basePower[i] * gains[i]),
  );
  return aggregate(weightedDb, resolution).map((db) =>
    Number.isFinite(db) ? db + offset : null,
  );
};

/** A snapshot's stored dB levels back to powers */
export const levelsToPower = (levels: (number | null)[]): Float64Array =>
  Float64Array.from(levels, (db) => (db === null ? 0 : toPower(db)));

/** Base band powers to the dB levels a snapshot stores, to 0.01 dB */
export const powerToLevels = (power: ArrayLike<number>): (number | null)[] =>
  Array.from(power, (p) => {
    const db = toDb(p);
    return Number.isFinite(db) ? Math.round(db * 100) / 100 : null;
  });

/**
 * Snapshot levels at the 1/48-octave base resolution. Levels saved while the
 * app briefly measured in 1/96-octave bands (twice as many) are power-summed
 * in pairs, so every resolution reads as it did then. Null for any other
 * length.
 */
export const toBaseLevels = (
  levels: (number | null)[],
): (number | null)[] | null => {
  if (levels.length === BASE_COUNT) return levels;
  if (levels.length !== BASE_COUNT * 2) return null;
  return Array.from({ length: BASE_COUNT }, (_, i) => {
    const [a, b] = [levels[2 * i], levels[2 * i + 1]];
    if (a === null && b === null) return null;
    const power = (a === null ? 0 : toPower(a)) + (b === null ? 0 : toPower(b));
    return Math.round(toDb(power) * 100) / 100;
  });
};
