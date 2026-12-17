import type { AveragingMode } from './dsp/spectrum';

export const AVERAGING_OPTIONS: { label: string; value: AveragingMode }[] = [
  { label: 'None', value: 'none' },
  { label: 'Fast', value: 'fast' },
  { label: 'Slow', value: 'slow' },
  { label: '∞', value: 'infinite' },
];

export const AVERAGING_NAMES: Record<AveragingMode, string> = {
  none: 'No averaging',
  fast: 'Fast (125 ms)',
  slow: 'Slow (1 s)',
  infinite: 'Infinite',
};

export const MIN_SIGNAL_LEVEL = -60;
/** Pink noise peaks about 12 dB above its RMS, so this keeps it from clipping */
export const MAX_SIGNAL_LEVEL = -12;
