/** −12.345 → "−12.3", or "–" for a missing or infinite level */
export const formatDb = (
  value: number | null | undefined,
  digits = 1,
): string =>
  value === null || value === undefined || !Number.isFinite(value)
    ? '–'
    : value.toFixed(digits).replace('-', '−');

/** 2.5 → "+2.5", for offsets and deviations */
export const formatSignedDb = (
  value: number | null | undefined,
  digits = 1,
): string =>
  value !== null && value !== undefined && value > 0
    ? `+${formatDb(value, digits)}`
    : formatDb(value, digits);

/** 75 → "1:15", 4.2 → "0:04" */
export const formatSeconds = (seconds: number): string => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
