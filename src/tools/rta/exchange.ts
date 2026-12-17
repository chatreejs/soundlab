import { aggregate, bandsFor, Resolution } from './dsp/bands';
import type { ISnapshot } from './interfaces';

/** Quotes a CSV field when it needs it */
const csvField = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/**
 * One row per band at a resolution, one column per snapshot, levels in dB
 * plus the SPL offset.
 */
export const snapshotsToCsv = (
  snapshots: ISnapshot[],
  resolution: Resolution,
  offset: number,
  unit: string,
): string => {
  const bands = bandsFor(resolution);
  const columns = snapshots.map((snapshot) =>
    aggregate(
      snapshot.levels.map((v) => v ?? -Infinity),
      resolution,
    ),
  );
  const header = [
    'Frequency (Hz)',
    'Band',
    ...snapshots.map((s) => `${s.name} (${unit})`),
  ];
  const rows = bands.map((band, i) => [
    band.center.toFixed(2),
    band.label,
    ...columns.map((levels) =>
      Number.isFinite(levels[i]) ? (levels[i] + offset).toFixed(2) : '',
    ),
  ]);
  return [header, ...rows].map((row) => row.map(csvField).join(',')).join('\n');
};

export interface ISnapshotBackup {
  app: 'soundlab';
  kind: 'rta-snapshots';
  version: 1;
  /** The SPL offset when exported, for reference; levels stay in dBFS */
  offset: number | null;
  snapshots: ISnapshot[];
}

export const snapshotsToJson = (
  snapshots: ISnapshot[],
  offset: number | null,
): string =>
  JSON.stringify(
    {
      app: 'soundlab',
      kind: 'rta-snapshots',
      version: 1,
      offset,
      snapshots,
    } satisfies ISnapshotBackup,
    null,
    2,
  );

/** The snapshot list in a backup, or a bare list. The import checks each entry. */
export const parseSnapshotBackup = (text: string): unknown[] => {
  const data = JSON.parse(text) as unknown;
  if (Array.isArray(data)) return data as unknown[];
  const backup = data as Partial<ISnapshotBackup> | null;
  if (backup && Array.isArray(backup.snapshots)) return backup.snapshots;
  throw new Error('This file has no snapshots.');
};
