import { CATEGORICAL_COLORS } from '@config';

/** The live curve is green. Its color comes from index.css, so it follows the theme. */
export const LIVE_COLOR = 'var(--sl-rta-live)';
export const PEAK_COLOR = '#9aa4b1';
/** Theme colors from index.css */
export const TARGET_COLOR = 'var(--sl-target)';
export const TOLERANCE_COLOR = 'var(--sl-tolerance)';

/**
 * Snapshots take the categorical colors that aren't green, so none looks
 * like the live curve. Orange comes first, as before.
 */
const SNAPSHOT_COLORS = [1, 3, 4, 6, 7, 0].map((i) => CATEGORICAL_COLORS[i]);

export const snapshotColor = (index: number): string =>
  SNAPSHOT_COLORS[index % SNAPSHOT_COLORS.length];
