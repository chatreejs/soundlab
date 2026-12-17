/** Level colors against the limit, from index.css, so they change with the theme */
export const ZONE_COLORS = {
  ok: 'var(--sl-zone-ok)',
  near: 'var(--sl-zone-near)',
  over: 'var(--sl-zone-over)',
  /** Uncalibrated levels are dBFS, which a limit in dB SPL says nothing about */
  neutral: 'var(--sl-text)',
} as const;

/** How close to the limit a level turns yellow, in dB */
export const NEAR_LIMIT_DB = 3;

export const zoneColor = (
  level: number | null,
  limit: number,
  calibrated: boolean,
): string => {
  if (!calibrated || level === null) return ZONE_COLORS.neutral;
  if (level >= limit) return ZONE_COLORS.over;
  if (level >= limit - NEAR_LIMIT_DB) return ZONE_COLORS.near;
  return ZONE_COLORS.ok;
};
