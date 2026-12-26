import type { Weighting } from '../rta/dsp/weighting';
import type { ISignalSettings } from '../rta/dsp/signals';
import { weightingIndex } from '../spl/dsp/levels';
import type { SplLog } from '../spl/dsp/SplLog';

/**
 * Pink noise from 500 Hz to 2 kHz on both speakers at −20 dBFS. The mid band
 * keeps room modes and the mic's bass roll-off out of the reading.
 */
export const TEST_NOISE: Partial<ISignalSettings> = {
  type: 'pink',
  band: 'mid',
  channel: 'both',
  uncorrelated: false,
  level: -20,
};

/** The highest test noise level, so a slip of the slider can't damage a tweeter */
export const MAX_TEST_LEVEL = -12;
export const MIN_TEST_LEVEL = -50;

/** The usual calibration level at the seat, in dB SPL, and the range that works */
export const TARGET_SPL = 79;
export const TARGET_SPL_RANGE = [75, 85] as const;

/** The lowest mic level in dBFS that calibration accepts */
export const MIN_CALIBRATION_LEVEL = -65;

/** The mic's Slow level in dBFS with one weighting, or null when the mic is off */
export const slowLevel = (log: SplLog, weighting: Weighting): number | null => {
  const value = log.value('slow', weightingIndex(weighting));
  return value === null || !Number.isFinite(value) ? null : value;
};

/** The offset that makes `measured` dBFS read `reference` dB SPL, to 0.1 dB */
export const offsetFor = (reference: number, measured: number): number =>
  Math.round((reference - measured) * 10) / 10;
