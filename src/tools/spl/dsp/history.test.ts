import { describe, expect, it } from 'vitest';

import { historySeries, MAX_POINTS } from './history';
import { SplLog } from './SplLog';

/** Logs a second at `db` on every weighting, ending at time `t` */
const second = (log: SplLog, db: number, t: number) => {
  const ms = 10 ** (db / 10) / 2;
  const all = [ms, ms, ms];
  log.addBlock(
    {
      n: 48000,
      sum: all.map((value) => value * 48000),
      fast: all,
      slow: all,
      fastMax: all,
      slowMax: all,
      peak: [0.1, 0.1, 0.1],
    },
    t,
  );
};

describe('historySeries', () => {
  it('has one point a second for a short log', () => {
    const log = new SplLog(48000);
    for (let s = 1; s <= 10; s++) second(log, -30, s * 1000);
    const series = historySeries(log, 1, 'leq1');
    expect(series.eq).toHaveLength(10);
    expect(series.eq[0]).toEqual([1000, expect.closeTo(-30, 6)]);
    expect(series.leq[9][1]).toBeCloseTo(-30, 6);
  });

  it('starts after `from`', () => {
    const log = new SplLog(48000);
    for (let s = 1; s <= 10; s++) second(log, -30, s * 1000);
    expect(historySeries(log, 1, 'leq1', 7000).eq).toHaveLength(3);
  });

  it('groups seconds on a long log', () => {
    const log = new SplLog(48000);
    const count = MAX_POINTS * 3;
    for (let s = 1; s <= count; s++) second(log, -30, s * 1000);
    const series = historySeries(log, 1, 'leq1');
    expect(series.eq.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(series.eq.length).toBeGreaterThan(MAX_POINTS / 2);
  });

  it('breaks the line where the mic was off', () => {
    const log = new SplLog(48000);
    for (let s = 1; s <= 3; s++) second(log, -30, s * 1000);
    for (let s = 60; s <= 62; s++) second(log, -30, s * 1000);
    const series = historySeries(log, 1, 'leq1');
    expect(series.eq.map(([, y]) => y === null)).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
  });
});
