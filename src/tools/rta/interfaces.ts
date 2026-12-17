import type { Resolution } from './dsp/bands';
import type { NoiseBand } from './dsp/pinkNoise';
import type { AveragingMode } from './dsp/spectrum';
import type { ITargetCurve } from './dsp/target';
import type { Weighting } from './dsp/weighting';

export type FftSize = 8192 | 16384 | 32768;

export const FFT_SIZES: FftSize[] = [8192, 16384, 32768];

export interface IAnalyzerSettings {
  resolution: Resolution;
  averaging: AveragingMode;
  fftSize: FftSize;
  /** Weighting applied to the spectrum curve */
  curveWeighting: Weighting;
  /** Weighting of the overall level readout */
  meterWeighting: Weighting;
  peakHold: boolean;
  /** Top of the level axis, in display units */
  yMax: number;
  /** Span of the level axis in dB */
  yRange: number;
  /** The microphone, or null for the system default */
  deviceId: string | null;
}

export type NoiseChannel = 'left' | 'both' | 'right';

export interface INoiseSettings {
  band: NoiseBand;
  channel: NoiseChannel;
  /** RMS level in dBFS before the band filter takes its share */
  level: number;
}

export interface ICalibration {
  /** Added to dBFS to give dB SPL; null while uncalibrated */
  offset: number | null;
  /** The weighting the reference meter used */
  weighting: Weighting;
  /** The last reference reading, to prefill the form */
  reference: number;
  date: string | null;
}

export interface ISnapshot {
  id: string;
  name: string;
  createdAt: string;
  /** dBFS per 1/48-octave base band, null where there was no signal */
  levels: (number | null)[];
  averaging: AveragingMode;
  /** Frames averaged and their span in seconds */
  averages: number;
  seconds: number;
  visible: boolean;
}

export interface IRtaState {
  analyzer: IAnalyzerSettings;
  noise: INoiseSettings;
  calibration: ICalibration;
  target: ITargetCurve;
  snapshots: ISnapshot[];
}
