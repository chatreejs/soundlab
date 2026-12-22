/**
 * The highest value over the last `windowMs`, such as the loudest peak in the
 * last 10 s. It keeps only the values that can still become the maximum, so
 * each add and read costs little.
 */
export class RecentMax {
  private values: { t: number; v: number }[] = [];

  constructor(private windowMs: number) {}

  /** Adds a value at time `t` in ms. It skips infinite and missing values. */
  add(v: number | null, t: number): void {
    if (v === null || !Number.isFinite(v)) return;
    while (this.values.length && this.values[this.values.length - 1].v <= v) {
      this.values.pop();
    }
    this.values.push({ t, v });
  }

  /** The highest value added within the window before `now`, or null */
  max(now: number): number | null {
    const from = now - this.windowMs;
    while (this.values.length && this.values[0].t < from) this.values.shift();
    return this.values[0]?.v ?? null;
  }

  reset(): void {
    this.values = [];
  }
}

/** Below this peak level nothing is playing, or the input is not connected */
export const SILENT_PEAK = -50;
/** A peak this close to full scale counts as clipping */
const CLIP_PEAK = -0.5;
/** Turning down this much is the least that helps after clipping */
const MIN_CLIP_CHANGE = 6;

export type GainAdvice =
  | { kind: 'silent' }
  | { kind: 'clipping'; change: number }
  | { kind: 'too-hot'; change: number }
  | { kind: 'too-low'; change: number }
  | { kind: 'good' };

/**
 * What to do with a channel's gain, given its loudest recent peak in dBFS and
 * the zone the peaks should land in. `change` is in whole dB, toward the
 * middle of the zone. A clipped peak hides how loud the signal really was, so
 * clipping asks for at least `MIN_CLIP_CHANGE` dB.
 */
export const gainAdvice = (
  peak: number | null,
  zone: [min: number, max: number],
  clipped: boolean,
): GainAdvice => {
  const middle = (zone[0] + zone[1]) / 2;
  if (clipped || (peak !== null && peak >= CLIP_PEAK)) {
    const change = Math.round((peak ?? 0) - middle);
    return { kind: 'clipping', change: Math.max(MIN_CLIP_CHANGE, change) };
  }
  if (peak === null || peak < SILENT_PEAK) return { kind: 'silent' };
  if (peak > zone[1]) {
    return { kind: 'too-hot', change: Math.max(1, Math.round(peak - middle)) };
  }
  if (peak < zone[0]) {
    return { kind: 'too-low', change: Math.max(1, Math.round(middle - peak)) };
  }
  return { kind: 'good' };
};

/** The index of the loudest level, or null when every level is missing */
export const loudestIndex = (levels: (number | null)[]): number | null => {
  let best: number | null = null;
  levels.forEach((level, i) => {
    if (level === null) return;
    if (best === null || level > levels[best]!) best = i;
  });
  return best;
};
