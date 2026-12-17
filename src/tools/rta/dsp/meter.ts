import { toDb } from './bands';

export interface ISampleLevels {
  /** RMS in dBFS per AES17, where a full-scale sine reads 0 */
  rms: number;
  /** Highest sample in dBFS, where full scale reads 0 */
  peak: number;
}

/** The RMS of a full-scale sine is 1/√2, so AES17 adds 3.01 dB to plain RMS */
const SINE_RMS_POWER = 0.5;

/**
 * RMS and sample peak of the last `rmsLength` and `peakLength` samples. The
 * analyser's time buffer holds the newest samples at its end.
 */
export const sampleLevels = (
  samples: Float32Array,
  rmsLength: number,
  peakLength: number,
): ISampleLevels => {
  const n = samples.length;
  const rmsStart = Math.max(0, n - Math.max(1, Math.round(rmsLength)));
  const peakStart = Math.max(0, n - Math.max(1, Math.round(peakLength)));
  let sum = 0;
  let peak = 0;
  for (let i = Math.min(rmsStart, peakStart); i < n; i++) {
    const x = samples[i];
    if (i >= rmsStart) sum += x * x;
    if (i >= peakStart && Math.abs(x) > peak) peak = Math.abs(x);
  }
  const meanSquare = sum / Math.max(1, n - rmsStart);
  return {
    rms: toDb(meanSquare / SINE_RMS_POWER),
    peak: toDb(peak * peak),
  };
};
