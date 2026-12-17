import type { IBand } from './dsp/bands';
import {
  deviations,
  IDeviationSummary,
  ITargetCurve,
  summarizeDeviation,
  targetLevels,
  targetOffset,
} from './dsp/target';

export interface ITargetView {
  levels: (number | null)[];
  /** The tolerance band around the target, for an arearange series */
  tolerance: ([number, number] | null)[];
  deviation: (number | null)[];
  summary: IDeviationSummary | null;
}

/**
 * The target placed on a measurement, with the deviation from it. With no
 * measurement, `auto` level has nothing to align to and gives an empty view.
 */
export const targetView = (
  bands: IBand[],
  measured: (number | null)[] | null,
  curve: ITargetCurve,
): ITargetView | null => {
  if (!curve.enabled) return null;
  if (!measured?.some((v) => v !== null) && curve.level === 'auto') {
    return null;
  }
  const values = measured ?? bands.map(() => null);
  const levels = targetLevels(bands, curve, targetOffset(values, bands, curve));
  const deviation = deviations(values, levels);
  return {
    levels,
    tolerance: levels.map((level) =>
      level === null
        ? null
        : [level - curve.tolerance, level + curve.tolerance],
    ),
    deviation,
    summary: summarizeDeviation(deviation, curve.tolerance),
  };
};
