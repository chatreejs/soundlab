import { bandsFor } from '../../rta/dsp/bands';
import { weightingDb } from '../../rta/dsp/weighting';
import { RATING_BANDS, RATING_LABELS } from './noiseRating';

const OCTAVES = bandsFor(1);

/** The analyzer's octave band for each rating band */
const RATING_OCTAVES = RATING_LABELS.map((label) => {
  const band = OCTAVES.find((b) => b.label === label);
  if (!band) throw new Error(`No octave band ${label}`);
  return band;
});

/**
 * The energy average (Leq) of the background noise in each rating band,
 * from the analyzer's base band powers. One frame counts as much as any
 * other, and the engine sends them at a steady rate.
 */
export class NoiseLog {
  private sums = new Float64Array(RATING_BANDS.length);
  private frames = 0;

  add(basePower: ArrayLike<number>): void {
    RATING_OCTAVES.forEach((band, i) => {
      let power = 0;
      for (let k = band.start; k < band.start + band.count; k++) {
        power += basePower[k];
      }
      this.sums[i] += power;
    });
    this.frames++;
  }

  get count(): number {
    return this.frames;
  }

  /** Leq per rating band in dBFS, or null before any frame */
  levels(): (number | null)[] {
    return Array.from(this.sums, (sum) =>
      this.frames && sum > 0 ? 10 * Math.log10(sum / this.frames) : null,
    );
  }

  reset(): void {
    this.sums.fill(0);
    this.frames = 0;
  }
}

/** The A-weighted total of octave levels, which is close to a dB(A) reading */
export const aWeightedTotal = (levels: (number | null)[]): number | null => {
  let power = 0;
  levels.forEach((level, i) => {
    if (level !== null) {
      power += 10 ** ((level + weightingDb('A', RATING_BANDS[i])) / 10);
    }
  });
  return power > 0 ? 10 * Math.log10(power) : null;
};
