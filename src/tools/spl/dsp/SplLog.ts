import {
  LEQ_METRICS,
  LEQ_WINDOWS,
  LeqMetric,
  msToDb,
  peakToDb,
  quantile,
  SPL_WEIGHTINGS,
  SplMetric,
} from './levels';

/**
 * What the audio worklet sends about each block of samples, one value per
 * weighting in `SPL_WEIGHTINGS` order. Levels are linear: mean squares, and
 * absolute sample values for the peak.
 */
export interface ISplBlock {
  /** Samples in the block */
  n: number;
  /** Sum of squares over the block */
  sum: number[];
  /** Fast and Slow mean squares at the end of the block */
  fast: number[];
  slow: number[];
  /** The highest Fast and Slow mean squares during the block */
  fastMax: number[];
  slowMax: number[];
  /** The largest absolute sample */
  peak: number[];
}

/** One logged second, per weighting */
export interface ISplSecond {
  /** When the second ended, in ms since the epoch */
  t: number;
  /** Mean square over the second, which is the 1 s Leq */
  eq: number[];
  /** The highest Fast mean square */
  fastMax: number[];
  /** The largest absolute sample */
  peak: number[];
}

export interface ISplMax {
  /** dBFS */
  value: number;
  /** ms since the epoch */
  t: number;
}

export interface ISplStats {
  /** dBFS: the highest Fast level, the levels exceeded 10, 50 and 90 % of the time, and the Leq */
  max: number;
  l10: number;
  l50: number;
  l90: number;
  leq: number;
  /** Logged seconds in the range */
  seconds: number;
}

/** How many blocks the live peak looks back over: one second */
const PEAK_BLOCKS = 20;
/** The log keeps a day, then drops its oldest hour */
const MAX_SECONDS = 24 * 3600;

const zeros = () => SPL_WEIGHTINGS.map(() => 0);

/**
 * The sound level log. It takes blocks from the audio worklet and keeps the
 * live Fast, Slow and peak levels, a record of every second, rolling Leq and
 * the highest value of each metric since the last reset. Levels come out in
 * dBFS; the page adds the calibration offset.
 */
export class SplLog {
  readonly seconds: ISplSecond[] = [];
  /** cumulative[w][i] is the sum of `eq` over seconds 0..i */
  private cumulative: number[][] = SPL_WEIGHTINGS.map(() => []);
  private partial = { n: 0, sum: zeros(), fastMax: zeros(), peak: zeros() };
  private recentPeaks: number[][] = [];
  private live: { fast: number[]; slow: number[] } | null = null;
  private maxima = new Map<string, ISplMax>();
  /** Changes on reset, so charts know to start over */
  generation = 0;
  startedAt: number | null = null;

  constructor(public samplesPerSecond: number) {}

  /** Adds a block. Returns true when it completed a second. */
  addBlock(block: ISplBlock, now: number): boolean {
    this.startedAt ??= now;
    this.live = { fast: block.fast, slow: block.slow };
    this.recentPeaks.push(block.peak);
    if (this.recentPeaks.length > PEAK_BLOCKS) this.recentPeaks.shift();

    const p = this.partial;
    p.n += block.n;
    SPL_WEIGHTINGS.forEach((_, w) => {
      p.sum[w] += block.sum[w];
      p.fastMax[w] = Math.max(p.fastMax[w], block.fastMax[w]);
      p.peak[w] = Math.max(p.peak[w], block.peak[w]);
      this.raise('fast', w, msToDb(block.fastMax[w]), now);
      this.raise('slow', w, msToDb(block.slowMax[w]), now);
      this.raise('peak', w, peakToDb(block.peak[w]), now);
    });

    if (p.n < this.samplesPerSecond) return false;
    this.pushSecond({
      t: now,
      eq: p.sum.map((sum) => sum / p.n),
      fastMax: p.fastMax,
      peak: p.peak,
    });
    this.partial = { n: 0, sum: zeros(), fastMax: zeros(), peak: zeros() };
    return true;
  }

  /** Called when the mic stops. The live levels go blank and the log drops the partial second. */
  endSegment(): void {
    this.live = null;
    this.recentPeaks = [];
    this.partial = { n: 0, sum: zeros(), fastMax: zeros(), peak: zeros() };
  }

  reset(): void {
    this.seconds.length = 0;
    this.cumulative = SPL_WEIGHTINGS.map(() => []);
    this.maxima.clear();
    this.partial = { n: 0, sum: zeros(), fastMax: zeros(), peak: zeros() };
    this.recentPeaks = [];
    this.startedAt = this.live ? Date.now() : null;
    this.generation++;
  }

  get running(): boolean {
    return this.live !== null;
  }

  /** A metric's current value in dBFS, or null when there is nothing to show */
  value(metric: SplMetric, w: number): number | null {
    switch (metric) {
      case 'fast':
        return this.live ? msToDb(this.live.fast[w]) : null;
      case 'slow':
        return this.live ? msToDb(this.live.slow[w]) : null;
      case 'peak':
        return this.recentPeaks.length
          ? peakToDb(Math.max(...this.recentPeaks.map((peak) => peak[w])))
          : null;
      default:
        return this.leq(metric, w);
    }
  }

  /** The highest value of a metric since the last reset */
  max(metric: SplMetric, w: number): ISplMax | null {
    return this.maxima.get(`${metric}:${w}`) ?? null;
  }

  /** A rolling Leq in dBFS, at the last logged second or at second `at` */
  leq(
    metric: LeqMetric,
    w: number,
    at = this.seconds.length - 1,
  ): number | null {
    if (at < 0) return null;
    const window = LEQ_WINDOWS[metric];
    const first =
      window === null ? 0 : this.firstAfter(this.seconds[at].t - window * 1000);
    const cumulative = this.cumulative[w];
    const sum = cumulative[at] - (first > 0 ? cumulative[first - 1] : 0);
    return msToDb(sum / (at - first + 1));
  }

  /** The index of the first second that ended after `t` */
  firstAfter(t: number): number {
    let low = 0;
    let high = this.seconds.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.seconds[mid].t > t) high = mid;
      else low = mid + 1;
    }
    return low;
  }

  /** Statistics over the seconds that ended after `from`, or null if there are none */
  stats(w: number, from = -Infinity): ISplStats | null {
    const first = this.firstAfter(from);
    const range = this.seconds.slice(first);
    if (!range.length) return null;
    const levels = range.map((second) => msToDb(second.eq[w]));
    levels.sort((a, b) => a - b);
    const energy = range.reduce((sum, second) => sum + second.eq[w], 0);
    return {
      max: msToDb(Math.max(...range.map((second) => second.fastMax[w]))),
      // L10 is the level exceeded 10 % of the time
      l10: quantile(levels, 0.9),
      l50: quantile(levels, 0.5),
      l90: quantile(levels, 0.1),
      leq: msToDb(energy / range.length),
      seconds: range.length,
    };
  }

  private pushSecond(second: ISplSecond): void {
    if (this.seconds.length >= MAX_SECONDS) this.dropOldest(3600);
    const i = this.seconds.length;
    this.seconds.push(second);
    SPL_WEIGHTINGS.forEach((_, w) => {
      const cumulative = this.cumulative[w];
      cumulative.push((i > 0 ? cumulative[i - 1] : 0) + second.eq[w]);
      for (const metric of LEQ_METRICS) {
        this.raise(metric, w, this.leq(metric, w) ?? -Infinity, second.t);
      }
    });
  }

  private dropOldest(count: number): void {
    this.seconds.splice(0, count);
    this.cumulative = SPL_WEIGHTINGS.map((_, w) => {
      let sum = 0;
      return this.seconds.map((second) => (sum += second.eq[w]));
    });
  }

  private raise(metric: SplMetric, w: number, value: number, t: number): void {
    const key = `${metric}:${w}`;
    const current = this.maxima.get(key);
    if (!current || value > current.value) this.maxima.set(key, { value, t });
  }
}
