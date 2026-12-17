import { LeqMetric, msToDb, peakToDb } from './levels';
import type { SplLog } from './SplLog';

type Point = [number, number | null];

export interface IHistorySeries {
  /** The rolling Leq the user picked */
  leq: Point[];
  /** Leq over each second, or over each bucket when seconds are grouped */
  eq: Point[];
  /** The highest Fast level */
  fastMax: Point[];
  peak: Point[];
}

/** Above this many seconds the series group seconds into buckets */
export const MAX_POINTS = 1200;
/** A longer pause between logged seconds breaks the line */
const GAP_MS = 2500;

/**
 * The chart series for the seconds that ended after `from`, in dBFS. A long
 * range groups seconds so no series has more than about `MAX_POINTS` points.
 * A bucket's Leq averages its energy, its Fast max and peak take the highest,
 * and its rolling Leq is the value at its last second. A pause in the log
 * leaves a gap.
 */
export const historySeries = (
  log: SplLog,
  w: number,
  leq: LeqMetric,
  from = -Infinity,
): IHistorySeries => {
  const series: IHistorySeries = { leq: [], eq: [], fastMax: [], peak: [] };
  const { seconds } = log;
  const first = log.firstAfter(from);
  const size = Math.max(1, Math.ceil((seconds.length - first) / MAX_POINTS));
  let previous = -Infinity;

  for (let start = first; start < seconds.length; start += size) {
    let end = Math.min(start + size, seconds.length);
    // A bucket stops at a gap, and the next one starts after it
    for (let i = start + 1; i < end; i++) {
      if (seconds[i].t - seconds[i - 1].t > GAP_MS) {
        end = i;
        break;
      }
    }
    const t = seconds[end - 1].t;
    if (previous > -Infinity && seconds[start].t - previous > GAP_MS) {
      const gap: Point = [previous + 1, null];
      series.leq.push(gap);
      series.eq.push(gap);
      series.fastMax.push(gap);
      series.peak.push(gap);
    }
    let energy = 0;
    let fastMax = 0;
    let peak = 0;
    for (let i = start; i < end; i++) {
      energy += seconds[i].eq[w];
      fastMax = Math.max(fastMax, seconds[i].fastMax[w]);
      peak = Math.max(peak, seconds[i].peak[w]);
    }
    series.eq.push([t, msToDb(energy / (end - start))]);
    series.fastMax.push([t, msToDb(fastMax)]);
    series.peak.push([t, peakToDb(peak)]);
    series.leq.push([t, log.leq(leq, w, end - 1)]);
    previous = t;
    // A gap shortened this bucket; carry on from where it stopped
    start = end - size;
  }
  return series;
};
