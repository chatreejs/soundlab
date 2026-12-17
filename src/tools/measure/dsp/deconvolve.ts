import { fft, nextPowerOfTwo, realFft } from './fft';

/** The smallest ε in the band, as a share of the sweep's strongest bin power */
const IN_BAND_FLOOR = 1e-5;
/**
 * How steeply ε grows past the band edges. A gradual edge, like an
 * eighth-order filter, rings for less time than a hard cut, so a short
 * window doesn't clip the ringing and ripple the bass.
 */
const EDGE_ORDER = 8;
/** What the result keeps from before playback started */
export const PRE_ROLL_S = 0.125;

/**
 * The impulse response of whatever the sweep went through, which is the
 * speaker, the room and the mic. It divides the recording's spectrum by the
 * played sweep's, H = Y·X* / (|X|² + ε). ε is tiny where the sweep has energy
 * and grows past 20 Hz and 20 kHz, so the division doesn't amplify noise
 * outside the sweep.
 *
 * Index `zero` of the result is the moment playback started, so the peak
 * lands at `zero` plus the delay from playing to recording. The band edges
 * ring on both sides of the peak, so the result keeps `PRE_ROLL_S` from
 * before that moment. Distortion from a log sweep comes out further back, at
 * least a tenth of the sweep's length before it, and is cut off.
 */
export const impulseResponse = (
  recording: Float32Array,
  played: Float32Array,
  sampleRate: number,
  { low = 20, high = 20000 } = {},
): { ir: Float64Array; zero: number } => {
  const size = nextPowerOfTwo(recording.length + played.length);
  const x = realFft(played, size);
  const y = realFft(recording, size);

  const top = Math.min(high, 0.45 * sampleRate);
  // Search only the band, because the sweep's start leaves a large offset near 0 Hz
  let strongest = 0;
  for (
    let k = Math.ceil((low * size) / sampleRate);
    k <= Math.floor((top * size) / sampleRate);
    k++
  ) {
    strongest = Math.max(strongest, x.re[k] ** 2 + x.im[k] ** 2);
  }
  // A log sweep's power falls as 1/f, so at the top frequency it is low ÷ top
  // times the strongest bin's power. ε meets the sweep's power at both edges.
  const topShare = low / top;
  for (let k = 0; k < size; k++) {
    const f = Math.max(1e-9, (Math.min(k, size - k) * sampleRate) / size);
    const floor = Math.min(
      1,
      IN_BAND_FLOOR +
        (low / f) ** EDGE_ORDER +
        topShare * (f / top) ** EDGE_ORDER,
    );
    const power = x.re[k] ** 2 + x.im[k] ** 2 + strongest * floor;
    // Y · conj(X) / power
    const re = (y.re[k] * x.re[k] + y.im[k] * x.im[k]) / power;
    const im = (y.im[k] * x.re[k] - y.re[k] * x.im[k]) / power;
    y.re[k] = re;
    y.im[k] = im;
  }
  fft(y.re, y.im, true);
  // Negative times wrap to the end of the transform
  const zero = Math.round(PRE_ROLL_S * sampleRate);
  const ir = new Float64Array(zero + recording.length);
  ir.set(y.re.subarray(size - zero), 0);
  ir.set(y.re.subarray(0, recording.length), zero);
  return { ir, zero };
};

/** The index of the largest absolute value */
export const peakIndex = (signal: ArrayLike<number>): number => {
  let best = 0;
  for (let i = 1; i < signal.length; i++) {
    if (Math.abs(signal[i]) > Math.abs(signal[best])) best = i;
  }
  return best;
};

/**
 * How far the peak stands above the noise at the end of the response, in dB.
 * Under about 40 dB the decay can't be read to −35 dB for T30.
 */
export const peakToNoise = (ir: ArrayLike<number>, peak: number): number => {
  const tail = Math.floor(ir.length * 0.9);
  let noise = 0;
  for (let i = tail; i < ir.length; i++) noise += ir[i] ** 2;
  noise /= Math.max(1, ir.length - tail);
  return 10 * Math.log10(ir[peak] ** 2 / Math.max(noise, 1e-30));
};
