/** The mic level range that leaves room above for peaks and stays clear of room noise below */
export const GOOD_RMS_MIN = -50;
export const GOOD_RMS_MAX = -20;
/** The level a change of mic volume aims for, in the middle of the good range */
const AIM_RMS = (GOOD_RMS_MIN + GOOD_RMS_MAX) / 2;
const HOT_PEAK = -3;

export type LevelAdvice =
  | { kind: 'no-noise' }
  | { kind: 'clipping' }
  | { kind: 'too-loud'; change: number }
  | { kind: 'too-quiet'; change: number }
  | { kind: 'good' };

/**
 * What a beginner should do with the computer's mic volume, given the input
 * level in dBFS. `change` is how many dB to turn it down or up, rounded to
 * whole dB.
 */
export const levelAdvice = (
  rms: number,
  peak: number,
  clipping: boolean,
  noisePlaying: boolean,
): LevelAdvice => {
  if (clipping || peak >= HOT_PEAK) return { kind: 'clipping' };
  if (!noisePlaying) return { kind: 'no-noise' };
  if (rms > GOOD_RMS_MAX) {
    return { kind: 'too-loud', change: Math.round(rms - AIM_RMS) };
  }
  if (!Number.isFinite(rms) || rms < GOOD_RMS_MIN) {
    const change = Number.isFinite(rms) ? Math.round(AIM_RMS - rms) : 30;
    return { kind: 'too-quiet', change };
  }
  return { kind: 'good' };
};
