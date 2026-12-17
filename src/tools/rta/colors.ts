import { CATEGORICAL_COLORS } from '@config';

/** The live curve takes the first categorical color in every chart */
export const LIVE_COLOR = CATEGORICAL_COLORS[0];
export const PEAK_COLOR = '#9aa4b1';
/** Theme colors from index.css */
export const TARGET_COLOR = 'var(--sl-target)';
export const TOLERANCE_COLOR = 'var(--sl-tolerance)';

/** Snapshots take the remaining categorical colors in list order */
export const snapshotColor = (index: number): string =>
  CATEGORICAL_COLORS[(index + 1) % CATEGORICAL_COLORS.length];
