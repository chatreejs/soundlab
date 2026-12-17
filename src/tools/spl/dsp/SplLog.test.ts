import { describe, expect, it } from 'vitest';

import { metricName, msToDb, peakToDb, quantile } from './levels';
import { ISplBlock, SplLog } from './SplLog';

const RATE = 48000;
const BLOCK = RATE / 20;

/** A block of steady sound at `db` dBFS on every weighting */
const steady = (db: number, peak = 0.1): ISplBlock => {
  const ms = 10 ** (db / 10) / 2;
  const all = (value: number) => [value, value, value];
  return {
    n: BLOCK,
    sum: all(ms * BLOCK),
    fast: all(ms),
    slow: all(ms),
    fastMax: all(ms),
    slowMax: all(ms),
    peak: all(peak),
  };
};

/** Feeds `seconds` of steady sound, one block every 50 ms, from time `start` */
const feed = (log: SplLog, db: number, seconds: number, start = 0) => {
  for (let i = 1; i <= seconds * 20; i++) {
    log.addBlock(steady(db), start + i * 50);
  }
};

describe('levels', () => {
  it('reads a full-scale sine as 0 dBFS RMS and +3 dBFS peak', () => {
    expect(msToDb(0.5)).toBeCloseTo(0, 6);
    expect(peakToDb(1)).toBeCloseTo(3.01, 2);
  });

  it('names metrics like a sound level meter', () => {
    expect(metricName('slow', 'A')).toBe('LAS');
    expect(metricName('peak', 'C')).toBe('LCpeak');
    expect(metricName('leq10', 'A')).toBe('LAeq 10 min');
  });

  it('interpolates quantiles', () => {
    expect(quantile([0, 10], 0.5)).toBe(5);
    expect(quantile([1, 2, 3, 4, 5], 0.9)).toBeCloseTo(4.6);
  });
});

describe('SplLog', () => {
  it('logs one record per second of samples', () => {
    const log = new SplLog(RATE);
    feed(log, -30, 3);
    expect(log.seconds).toHaveLength(3);
    expect(msToDb(log.seconds[0].eq[1])).toBeCloseTo(-30, 6);
    expect(log.value('slow', 1)).toBeCloseTo(-30, 6);
  });

  it('averages energy, not decibels, in a rolling Leq', () => {
    const log = new SplLog(RATE);
    feed(log, -20, 30);
    feed(log, -40, 30, 30_000);
    // Half the minute at -20 and half at -40. The louder half sets the Leq.
    expect(log.leq('leq1', 1)).toBeCloseTo(
      10 * Math.log10((10 ** -2 + 10 ** -4) / 2),
      6,
    );
  });

  it('drops seconds older than the window', () => {
    const log = new SplLog(RATE);
    feed(log, -20, 60);
    feed(log, -40, 60, 60_000);
    expect(log.leq('leq1', 1)).toBeCloseTo(-40, 6);
    expect(log.leq('leqAll', 1)).toBeCloseTo(
      10 * Math.log10((10 ** -2 + 10 ** -4) / 2),
      6,
    );
  });

  it('leaves the time the mic was off out of the window', () => {
    const log = new SplLog(RATE);
    feed(log, -20, 30);
    log.endSegment();
    expect(log.value('fast', 1)).toBeNull();
    // Ten minutes later, the old seconds have left the 1 minute window
    feed(log, -40, 10, 630_000);
    expect(log.leq('leq1', 1)).toBeCloseTo(-40, 6);
    expect(log.leq('leq15', 1)).not.toBeCloseTo(-40, 1);
  });

  it('keeps the highest value of each metric and when it happened', () => {
    const log = new SplLog(RATE);
    feed(log, -30, 5);
    feed(log, -10, 2, 5000);
    feed(log, -30, 5, 7000);
    expect(log.max('fast', 1)?.value).toBeCloseTo(-10, 6);
    expect(log.max('leq1', 1)?.value).toBeCloseTo(
      10 * Math.log10((5 * 10 ** -3 + 2 * 10 ** -1) / 7),
      6,
    );
    expect(log.max('leq1', 1)?.t).toBe(7000);
  });

  it('works out L10, L50 and L90 from the logged seconds', () => {
    const log = new SplLog(RATE);
    // Ten seconds at -50, -49, ..., -41
    for (let s = 0; s < 10; s++) feed(log, -50 + s, 1, s * 1000);
    const stats = log.stats(1)!;
    expect(stats.seconds).toBe(10);
    expect(stats.max).toBeCloseTo(-41, 6);
    expect(stats.l90).toBeCloseTo(-49.1, 6);
    expect(stats.l50).toBeCloseTo(-45.5, 6);
    expect(stats.l10).toBeCloseTo(-41.9, 6);
  });

  it('starts over on reset', () => {
    const log = new SplLog(RATE);
    feed(log, -20, 5);
    log.reset();
    expect(log.seconds).toHaveLength(0);
    expect(log.max('fast', 1)).toBeNull();
    expect(log.leq('leqAll', 1)).toBeNull();
    expect(log.generation).toBe(1);
  });
});
