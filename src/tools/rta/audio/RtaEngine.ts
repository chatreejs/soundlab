import { BASE_COUNT } from '../dsp/bands';
import { sampleLevels } from '../dsp/meter';
import {
  bandGainCompensation,
  dbfsToRms,
  generatePinkNoise,
  NOISE_BANDS,
  NOISE_SECONDS,
} from '../dsp/pinkNoise';
import {
  AveragingMode,
  binsToBandPower,
  buildBinMap,
  IBinMap,
  PowerAverager,
} from '../dsp/spectrum';
import type { FftSize, INoiseSettings } from '../interfaces';
import { isTapQuiet } from './tapGuard';

export interface IEngineStatus {
  mic: 'idle' | 'starting' | 'running' | 'error';
  error: string | null;
  sampleRate: number | null;
  deviceLabel: string | null;
  noise: boolean;
}

export interface IFrame {
  /** Averaged power per base band, in full-scale-sine units (0 dBFS = 1) */
  power: Float64Array;
  /**
   * The newest frame's power per base band, not averaged, for the
   * spectrogram. The engine reuses this buffer, so copy any values you keep.
   */
  instant: Float64Array;
  /** Frames averaged since the last reset, and the seconds they span */
  averages: number;
  seconds: number;
  /** The input reached full scale in the last second */
  clipping: boolean;
  /** Broadband input level in dBFS, as RMS over the last 125 ms (fast) and sample peak since the previous frame */
  rms: number;
  peak: number;
}

type Listener<T> = (value: T) => void;

/**
 * Something else that listens to the mic, such as the SPL meter. It is called
 * with the mic's source node each time the mic starts, and returns what to do
 * when the mic stops.
 */
export type InputTap = (
  context: AudioContext,
  source: MediaStreamAudioSourceNode,
) => () => void;

/** How often the engine sends a new frame to listeners */
const EMIT_INTERVAL_MS = 50;
const CLIP_LEVEL = 0.98;
const CLIP_HOLD_MS = 1000;
/** IEC 61672 fast time weighting */
const RMS_WINDOW_S = 0.125;
/** A little over the emit interval, so a late frame misses no peak */
const PEAK_WINDOW_S = 0.08;

const errorMessage = (error: unknown): string => {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return 'Microphone access was blocked. Allow it in the browser’s site settings, then start again.';
    }
    if (error.name === 'NotFoundError') {
      return 'No microphone was found.';
    }
    if (error.name === 'OverconstrainedError') {
      return 'The selected microphone is not available. Pick another one.';
    }
  }
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs the measurement outside React. The microphone feeds an AnalyserNode.
 * Each animation frame turns its spectrum into base band powers and averages
 * them, and listeners get the result 20 times a second. The engine also plays
 * pink noise. Every tool uses the same engine.
 */
export class RtaEngine {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private map: IBinMap | null = null;
  private binDb = new Float32Array(0);
  private timeData = new Float32Array(0);
  private scratch = new Float64Array(0);
  private framePower = new Float64Array(BASE_COUNT);
  private averager: PowerAverager;
  private frameId = 0;
  private lastTime = 0;
  private lastEmit = 0;
  private averageSeconds = 0;
  private clipUntil = 0;

  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private status: IEngineStatus = {
    mic: 'idle',
    error: null,
    sampleRate: null,
    deviceLabel: null,
    noise: false,
  };
  private frameListeners = new Set<Listener<IFrame>>();
  private inputTaps = new Set<InputTap>();
  private tapCleanups = new Map<InputTap, () => void>();
  private statusListeners = new Set<() => void>();
  private lastFrame: IFrame | null = null;

  constructor(
    private fftSize: FftSize,
    averaging: AveragingMode,
  ) {
    this.averager = new PowerAverager(BASE_COUNT, averaging);
  }

  // Status, for useSyncExternalStore

  getStatus = (): IEngineStatus => this.status;

  subscribeStatus = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  private setStatus(patch: Partial<IEngineStatus>): void {
    this.status = { ...this.status, ...patch };
    this.statusListeners.forEach((listener) => listener());
  }

  // Frames

  subscribe = (listener: Listener<IFrame>): (() => void) => {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  };

  /**
   * Connects `tap` to the mic now if it is on, and each time it starts.
   * Returns a function that disconnects it.
   */
  addInputTap = (tap: InputTap): (() => void) => {
    this.inputTaps.add(tap);
    if (this.context && this.source) {
      this.tapCleanups.set(tap, tap(this.context, this.source));
    }
    return () => {
      this.inputTaps.delete(tap);
      this.tapCleanups.get(tap)?.();
      this.tapCleanups.delete(tap);
    };
  };

  /** The latest averaged frame, or null before the first one */
  getFrame = (): IFrame | null => this.lastFrame;

  private ensureContext(): AudioContext {
    if (!this.context || this.context.state === 'closed') {
      // Leave the sample rate unset. The device's own rate avoids resampling.
      this.context = new AudioContext({ latencyHint: 'interactive' });
    }
    return this.context;
  }

  // Microphone

  async start(deviceId: string | null): Promise<void> {
    this.stopMic();
    this.setStatus({ mic: 'starting', error: null });
    try {
      const context = this.ensureContext();
      await context.resume();
      // Browsers process voice input by default. Each of these settings
      // changes the measured levels, so all are off.
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      this.source = context.createMediaStreamSource(this.stream);
      this.analyser = context.createAnalyser();
      this.analyser.smoothingTimeConstant = 0;
      this.source.connect(this.analyser);
      this.configureAnalyser();
      this.lastTime = 0;
      this.frameId = requestAnimationFrame(this.tick);
      for (const tap of this.inputTaps) {
        this.tapCleanups.set(tap, tap(context, this.source));
      }
      this.setStatus({
        mic: 'running',
        sampleRate: context.sampleRate,
        deviceLabel: this.stream.getAudioTracks()[0]?.label || null,
      });
    } catch (error) {
      this.stopMic();
      this.setStatus({ mic: 'error', error: errorMessage(error) });
    }
  }

  stop(): void {
    this.stopMic();
    this.setStatus({ mic: 'idle', error: null });
  }

  private stopMic(): void {
    cancelAnimationFrame(this.frameId);
    this.tapCleanups.forEach((cleanup) => cleanup());
    this.tapCleanups.clear();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source = null;
    this.stream = null;
    this.analyser = null;
  }

  private configureAnalyser(): void {
    if (!this.analyser || !this.context) return;
    this.analyser.fftSize = this.fftSize;
    this.map = buildBinMap(this.context.sampleRate, this.fftSize);
    this.binDb = new Float32Array(this.fftSize / 2);
    this.timeData = new Float32Array(this.fftSize);
    this.scratch = new Float64Array(this.fftSize / 2);
    this.resetAverage();
  }

  setFftSize(fftSize: FftSize): void {
    if (fftSize === this.fftSize) return;
    this.fftSize = fftSize;
    this.configureAnalyser();
  }

  setAveraging(mode: AveragingMode): void {
    if (mode === this.averager.mode) return;
    this.averager.mode = mode;
    this.resetAverage();
  }

  resetAverage(): void {
    this.averager.reset();
    this.averageSeconds = 0;
  }

  private tick = (time: number): void => {
    this.frameId = requestAnimationFrame(this.tick);
    const { analyser, map } = this;
    if (!analyser || !map) return;

    const dt = this.lastTime ? (time - this.lastTime) / 1000 : 0;
    this.lastTime = time;

    analyser.getFloatFrequencyData(this.binDb);
    binsToBandPower(this.binDb, map, this.framePower, this.scratch);
    this.averager.update(this.framePower, dt);
    if (this.averager.count > 1) this.averageSeconds += dt;

    if (time - this.lastEmit < EMIT_INTERVAL_MS) return;
    this.lastEmit = time;

    analyser.getFloatTimeDomainData(this.timeData);
    const sampleRate = this.context?.sampleRate ?? 48000;
    const { rms, peak } = sampleLevels(
      this.timeData,
      RMS_WINDOW_S * sampleRate,
      PEAK_WINDOW_S * sampleRate,
    );
    for (const sample of this.timeData) {
      if (Math.abs(sample) >= CLIP_LEVEL) {
        this.clipUntil = time + CLIP_HOLD_MS;
        break;
      }
    }

    this.lastFrame = {
      power: this.averager.values,
      instant: this.framePower,
      averages: this.averager.count,
      seconds: this.averageSeconds,
      clipping: time < this.clipUntil,
      rms,
      peak,
    };
    // getFrame() still returns the latest frame while the displays wait
    if (isTapQuiet(time)) return;
    this.frameListeners.forEach((listener) => listener(this.lastFrame!));
  };

  // Pink noise

  async startNoise(settings: INoiseSettings): Promise<void> {
    this.stopNoise(false);
    const context = this.ensureContext();
    await context.resume();

    if (this.noiseBuffer?.sampleRate !== context.sampleRate) {
      const length = NOISE_SECONDS * context.sampleRate;
      this.noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      this.noiseBuffer.copyToChannel(generatePinkNoise(length), 0);
    }

    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    // Two Butterworth biquads in a row make a 4th-order filter at each edge
    let tail: AudioNode = source;
    if (settings.band !== 'full') {
      const { low, high } = NOISE_BANDS[settings.band];
      for (const [type, frequency] of [
        ['highpass', low],
        ['highpass', low],
        ['lowpass', high],
        ['lowpass', high],
      ] as const) {
        const filter = context.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        filter.Q.value = Math.SQRT1_2;
        tail.connect(filter);
        tail = filter;
      }
    }

    const gain = context.createGain();
    gain.gain.value = 0;
    tail.connect(gain);

    const merger = context.createChannelMerger(2);
    if (settings.channel !== 'right') gain.connect(merger, 0, 0);
    if (settings.channel !== 'left') gain.connect(merger, 0, 1);
    merger.connect(context.destination);

    source.start();
    this.noiseSource = source;
    this.noiseGain = gain;
    this.setNoiseLevel(settings);
    this.setStatus({ noise: true });
  }

  /** Fades to a new level without restarting the noise */
  setNoiseLevel(settings: INoiseSettings): void {
    if (!this.noiseGain || !this.context) return;
    const target =
      dbfsToRms(settings.level) * bandGainCompensation(settings.band);
    this.noiseGain.gain.setTargetAtTime(target, this.context.currentTime, 0.03);
  }

  stopNoise(notify = true): void {
    const { noiseSource, noiseGain, context } = this;
    if (noiseSource && noiseGain && context) {
      // A short fade avoids a click
      noiseGain.gain.setTargetAtTime(0, context.currentTime, 0.02);
      noiseSource.stop(context.currentTime + 0.15);
      noiseSource.onended = () => noiseGain.disconnect();
    }
    this.noiseSource = null;
    this.noiseGain = null;
    if (notify) this.setStatus({ noise: false });
  }

  dispose(): void {
    this.stopMic();
    this.stopNoise(false);
    void this.context?.close();
    this.context = null;
    this.frameListeners.clear();
  }
}

/** Audio inputs. Labels are empty until the user allows microphone access. */
export const listInputs = async (): Promise<MediaDeviceInfo[]> => {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === 'audioinput');
};
