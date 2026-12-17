export const PRIMARY_COLOR = '#3a5bd9';
export const HEADER_COLOR = '#161b33';

/**
 * The full categorical order, for charts with one series per item the user
 * makes, such as one line per snapshot. Adjacent pairs pass the color vision
 * deficiency check. Never reuse a color.
 */
export const CATEGORICAL_COLORS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
] as const;

// These follow the light or dark theme through CSS variables in index.css.
// Highcharts and CSS can use them. A canvas cannot.
export const TEXT_SECONDARY = 'var(--sl-text-secondary)';
export const GRID_COLOR = 'var(--sl-grid)';
export const SUCCESS_COLOR = '#00b894';
export const WARNING_COLOR = '#f47230';
