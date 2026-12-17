import { describe, expect, it } from 'vitest';

import { BASE_COUNT } from './dsp/bands';
import {
  parseSnapshotBackup,
  snapshotsToCsv,
  snapshotsToJson,
} from './exchange';
import type { ISnapshot } from './interfaces';

const snapshot = (name: string, level: number | null): ISnapshot => ({
  id: name,
  name,
  createdAt: '2026-12-17T00:00:00.000Z',
  levels: new Array<number | null>(BASE_COUNT).fill(level),
  averaging: 'infinite',
  averages: 100,
  seconds: 10,
  visible: true,
});

describe('snapshotsToCsv', () => {
  it('writes one row per band and one column per snapshot', () => {
    const csv = snapshotsToCsv(
      [snapshot('Left, near', -60), snapshot('Silent', null)],
      1,
      100,
      'dB SPL',
    );
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'Frequency (Hz),Band,"Left, near (dB SPL)",Silent (dB SPL)',
    );
    expect(lines).toHaveLength(11);
    // 48 base bands of −60 dB sum to −43.19 dB, plus 100
    expect(lines[6]).toBe('1000.00,1k,56.81,');
  });
});

describe('snapshot backup', () => {
  it('round-trips through JSON', () => {
    const json = snapshotsToJson([snapshot('A', -50)], 100);
    expect(parseSnapshotBackup(json)).toHaveLength(1);
    expect(parseSnapshotBackup('[1, 2]')).toEqual([1, 2]);
  });

  it('rejects a file without snapshots', () => {
    expect(() => parseSnapshotBackup('{"plans": []}')).toThrow(
      'This file has no snapshots.',
    );
  });
});
