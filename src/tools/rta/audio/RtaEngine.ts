import { BASE_COUNT } from '../dsp/bands';
import { sampleLevels } from '../dsp/meter';
import { generatePinkNoise, NOISE_SECONDS } from '../dsp/pinkNoise';
import {
  bandEdges,
  generateSweep,
  generateWhiteNoise,
  ISignalSettings,
  LR_SIDES,
  SignalChannel,
  signalGain,
  SignalSide,
} from '../dsp/signals';
import {
  AveragingMode,
  binsToBandPower,
  buildBinMap,
  IBinMap,
  PowerAverager,
} from '../dsp/spectrum';
import type { FftSize, InputChannel } from '../interfaces';
import { isTapQuiet } from './tapGuard';

export interface IEngineStatus {
  mic: 'idle' | 'starting' | 'running' | 'error';
  error: string | null;
  sampleRate: number | null;
  deviceLabel: string | null;
  /** The channel being measured, or null for a mic with only one */
  inputChannel: InputChannel | null;
  /** The signal generator is playing */
  signal: boolean;
  /** Where the L/R signal plays right now, or null for other signals */
  side: SignalSide | null;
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
 * Something else that listens to the mic, such as the SPL meter. The engine
 * calls it with the mic's chosen channel, in mono, each time the mic starts,
 * and it returns what to do when the mic stops.
 */
export type InputTap = (context: AudioContext, source: AudioNode) => () => void;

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
 * the signal generator. Every tool uses the same engine.
 */
export class RtaEngine {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private input: MediaStreamAudioSourceNode | null = null;
  /** The chosen channel of `input`, in mono */
  private source: AudioNode | null = null;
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

  /** The settings the generator plays with, or null when it is off */
  private playing: ISignalSettings | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private levelGains: GainNode[] = [];
  private oscillator: OscillatorNode | null = null;
  private output: ChannelMergerNode | null = null;
  private stepTimer: number | null = null;
  /** Generated signals by kind and sample rate */
  private buffers = new Map<string, AudioBuffer>();

  private status: IEngineStatus = {
    mic: 'idle',
    error: null,
    sampleRate: null,
    deviceLabel: null,
    inputChannel: null,
    signal: false,
    side: null,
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

  async start(
    deviceId: string | null,
    inputChannel: InputChannel,
  ): Promise<void> {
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
          channelCount: { ideal: 2 },
        },
      });
      const track = this.stream.getAudioTracks()[0];
      // A mic with one channel is silent on Input 2, so ignore that setting
      const singleChannel = isSingleChannel(track);
      this.input = context.createMediaStreamSource(this.stream);
      // Every tool gets this one channel. With two, the analyser would mix
      // them while the SPL worklet read only the first, so the RTA and the
      // SPL meter would show different levels.
      const splitter = context.createChannelSplitter(2);
      const mono = context.createGain();
      this.input.connect(splitter);
      splitter.connect(mono, singleChannel ? 0 : inputChannel - 1);
      this.source = mono;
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
        deviceLabel: track?.label || null,
        inputChannel: singleChannel ? null : inputChannel,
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
    this.input?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.input = null;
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

  // Signal generator

  /** A generated signal, made once per kind and sample rate */
  private buffer(
    context: AudioContext,
    key: string,
    make: (rate: number) => Float32Array<ArrayBuffer>,
  ): AudioBuffer {
    const id = `${key}@${context.sampleRate}`;
    let buffer = this.buffers.get(id);
    if (!buffer) {
      const data = make(context.sampleRate);
      buffer = context.createBuffer(1, data.length, context.sampleRate);
      buffer.copyToChannel(data, 0);
      this.buffers.set(id, buffer);
    }
    return buffer;
  }

  /** A looping noise source, through the band filter when there is one */
  private noise(
    context: AudioContext,
    settings: ISignalSettings,
    copy: number,
  ): AudioNode {
    const white = settings.type === 'white';
    const source = context.createBufferSource();
    source.buffer = this.buffer(
      context,
      `${white ? 'white' : 'pink'}${copy}`,
      (rate) =>
        (white ? generateWhiteNoise : generatePinkNoise)(NOISE_SECONDS * rate),
    );
    source.loop = true;
    this.sources.push(source);

    const edges = white ? null : bandEdges(settings.band, settings.bandCenter);
    if (!edges) return source;
    // Two Butterworth biquads in a row make a 4th-order filter at each edge
    let tail: AudioNode = source;
    for (const [type, frequency] of [
      ['highpass', edges.low],
      ['highpass', edges.low],
      ['lowpass', edges.high],
      ['lowpass', edges.high],
    ] as const) {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = Math.SQRT1_2;
      tail.connect(filter);
      tail = filter;
    }
    return tail;
  }

  /** A gain that `updateSignal` sets to the level, starting silent */
  private levelGain(context: AudioContext, input: AudioNode): GainNode {
    const gain = context.createGain();
    gain.gain.value = 0;
    input.connect(gain);
    this.levelGains.push(gain);
    return gain;
  }

  async startSignal(settings: ISignalSettings): Promise<void> {
    this.stopSignal(false);
    const context = this.ensureContext();
    await context.resume();

    const output = context.createChannelMerger(2);
    output.connect(context.destination);
    this.output = output;
    const route = (node: AudioNode, channel: SignalChannel) => {
      if (channel !== 'right') node.connect(output, 0, 0);
      if (channel !== 'left') node.connect(output, 0, 1);
    };

    switch (settings.type) {
      case 'sine': {
        const oscillator = context.createOscillator();
        oscillator.frequency.value = settings.frequency;
        this.oscillator = oscillator;
        this.sources.push(oscillator);
        route(this.levelGain(context, oscillator), settings.channel);
        break;
      }
      case 'sweep': {
        const source = context.createBufferSource();
        source.buffer = this.buffer(
          context,
          `sweep${settings.sweepSeconds}`,
          (rate) => generateSweep(settings.sweepSeconds, rate),
        );
        source.loop = true;
        this.sources.push(source);
        route(this.levelGain(context, source), settings.channel);
        break;
      }
      case 'lr': {
        const level = this.levelGain(context, this.noise(context, settings, 0));
        const sides = [0, 1].map((input) => {
          const gain = context.createGain();
          gain.gain.value = 0;
          level.connect(gain);
          gain.connect(output, 0, input);
          return gain;
        });
        let step = 0;
        const next = () => {
          const side = LR_SIDES[step++ % LR_SIDES.length];
          const now = context.currentTime;
          sides[0].gain.setTargetAtTime(side === 'right' ? 0 : 1, now, 0.01);
          sides[1].gain.setTargetAtTime(side === 'left' ? 0 : 1, now, 0.01);
          this.setStatus({ side });
        };
        next();
        this.stepTimer = window.setInterval(next, settings.stepSeconds * 1000);
        break;
      }
      default: {
        // The same noise on both sides adds up in the middle and cancels at
        // some frequencies off it. Separate noise for each side doesn't.
        if (settings.uncorrelated && settings.channel === 'both') {
          [0, 1].forEach((input) =>
            this.levelGain(
              context,
              this.noise(context, settings, input),
            ).connect(output, 0, input),
          );
        } else {
          route(
            this.levelGain(context, this.noise(context, settings, 0)),
            settings.channel,
          );
        }
      }
    }

    this.sources.forEach((source) => source.start());
    this.playing = settings;
    this.updateSignal(settings);
    this.setStatus(
      settings.type === 'lr' ? { signal: true } : { signal: true, side: null },
    );
  }

  /** Fades to a new level, and glides a sine to a new frequency, without a restart */
  updateSignal(settings: ISignalSettings): void {
    const { playing, context } = this;
    if (!playing || !context) return;
    // The gain follows the settings the chain was built with. A new type or
    // band needs a restart.
    const target = signalGain({ ...playing, level: settings.level });
    const now = context.currentTime;
    this.levelGains.forEach((gain) =>
      gain.gain.setTargetAtTime(target, now, 0.03),
    );
    this.oscillator?.frequency.setTargetAtTime(settings.frequency, now, 0.02);
  }

  stopSignal(notify = true): void {
    const { context, sources, levelGains, output } = this;
    if (context) {
      // A short fade avoids a click
      levelGains.forEach((gain) =>
        gain.gain.setTargetAtTime(0, context.currentTime, 0.02),
      );
      sources.forEach((source) => source.stop(context.currentTime + 0.15));
      if (sources[0] && output) {
        sources[0].onended = () => output.disconnect();
      }
    }
    if (this.stepTimer !== null) window.clearInterval(this.stepTimer);
    this.stepTimer = null;
    this.sources = [];
    this.levelGains = [];
    this.oscillator = null;
    this.output = null;
    this.playing = null;
    if (notify) this.setStatus({ signal: false, side: null });
  }

  dispose(): void {
    this.stopMic();
    this.stopSignal(false);
    void this.context?.close();
    this.context = null;
    this.frameListeners.clear();
  }
}

/**
 * Whether a mic, or its running track, has only one channel. Returns false
 * when the browser doesn't report the channel count, so the user can still
 * pick a channel.
 */
export const isSingleChannel = (
  source: MediaDeviceInfo | MediaStreamTrack | undefined,
): boolean => {
  if (!source || !('getCapabilities' in source)) return false;
  const { channelCount } = (
    source as { getCapabilities: () => MediaTrackCapabilities }
  ).getCapabilities();
  return channelCount?.max === 1;
};

/** Audio inputs. Labels are empty until the user allows microphone access. */
export const listInputs = async (): Promise<MediaDeviceInfo[]> => {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === 'audioinput');
};
