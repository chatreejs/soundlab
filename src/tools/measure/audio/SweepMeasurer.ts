import { CATEGORICAL_COLORS } from '@config';

import type { RtaEngine } from '../../rta/audio/RtaEngine';
import { generateSweep, SignalChannel } from '../../rta/dsp/signals';
import { impulseResponse, peakIndex, peakToNoise } from '../dsp/deconvolve';
import workletUrl from './recorder.worklet.ts?worker&url';

/** Recording starts this long before the sweep plays */
const LEAD_S = 0.25;
/** The sweep starts this far ahead, so the start message reaches the worklet before recording begins */
const START_MARGIN_S = LEAD_S + 0.1;
/** Recording goes on this long after the sweep, for the room's decay */
const TAIL_S = 2.5;
/** Older measurements go when a new one would pass this many */
export const MAX_MEASUREMENTS = 8;
/** A peak at or above this, in full scale, means the input clipped */
const CLIP_LEVEL = 0.99;

export interface IMeasureSettings {
  seconds: number;
  channel: SignalChannel;
  /** The sweep's peak in dBFS */
  level: number;
}

export interface IMeasurement {
  id: number;
  name: string;
  color: string;
  visible: boolean;
  createdAt: number;
  channel: SignalChannel;
  sampleRate: number;
  /** The impulse response; index `zero` is when recording started */
  ir: Float64Array;
  zero: number;
  peak: number;
  /**
   * From the moment the sweep was due to play to the peak, in ms. It adds the
   * device's own output and input delay to the sound's travel time, so
   * compare it between measurements rather than read it alone.
   */
  delayMs: number;
  peakToNoise: number;
  clipped: boolean;
}

export type MeasurePhase = 'idle' | 'measuring' | 'processing';

export interface IMeasureState {
  phase: MeasurePhase;
  /** From 0 to 1 while measuring */
  progress: number;
  error: string | null;
  measurements: IMeasurement[];
}

const CHANNEL_NAMES: Record<SignalChannel, string> = {
  left: 'Left',
  right: 'Right',
  both: 'Both',
};

/**
 * Plays a log sweep and records the mic at the same time, then works out the
 * impulse response. It gets the mic from the engine each time the mic starts,
 * like the SPL meter. Measurements stay in memory until the page reloads.
 */
export class SweepMeasurer {
  private input: { context: AudioContext; source: AudioNode } | null = null;
  private loaded = new WeakSet<AudioContext>();
  private listeners = new Set<() => void>();
  private nextId = 1;
  private state: IMeasureState = {
    phase: 'idle',
    progress: 0,
    error: null,
    measurements: [],
  };
  private removeTap: () => void;

  constructor(private engine: RtaEngine) {
    this.removeTap = engine.addInputTap((context, source) => {
      this.input = { context, source };
      return () => {
        if (this.input?.source === source) this.input = null;
      };
    });
  }

  getState = (): IMeasureState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<IMeasureState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  update(id: number, patch: Partial<Pick<IMeasurement, 'name' | 'visible'>>) {
    this.set({
      measurements: this.state.measurements.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
  }

  remove(id: number): void {
    this.set({
      measurements: this.state.measurements.filter((m) => m.id !== id),
    });
  }

  dispose(): void {
    this.removeTap();
  }

  async measure(settings: IMeasureSettings): Promise<void> {
    if (this.state.phase !== 'idle') return;
    const input = this.input;
    if (!input) {
      this.set({ error: 'Start the mic first.' });
      return;
    }
    const { context, source } = input;
    this.engine.stopSignal();
    this.set({ phase: 'measuring', progress: 0, error: null });

    try {
      if (!this.loaded.has(context)) {
        await context.audioWorklet.addModule(workletUrl);
        this.loaded.add(context);
      }
      const rate = context.sampleRate;
      const gain = 10 ** (settings.level / 20);
      const played = generateSweep(settings.seconds, rate).map((v) => v * gain);
      const seconds = LEAD_S + played.length / rate + TAIL_S;
      const recording = await this.record(
        context,
        source,
        settings,
        played,
        seconds,
      );

      this.set({ phase: 'processing', progress: 1 });
      // Let the page show "processing" before the transform holds the thread
      await new Promise((resolve) => setTimeout(resolve, 50));

      const { ir, zero } = impulseResponse(recording, played, rate);
      // Past the sweep's own length, the response has no high frequencies left
      const kept = ir.slice(
        0,
        zero + Math.round((seconds - settings.seconds) * rate),
      );
      const peak = peakIndex(kept);
      let loudest = 0;
      for (const v of recording) loudest = Math.max(loudest, Math.abs(v));

      const id = this.nextId++;
      const measurement: IMeasurement = {
        id,
        name: `${CHANNEL_NAMES[settings.channel]} ${id}`,
        color: CATEGORICAL_COLORS[(id - 1) % CATEGORICAL_COLORS.length],
        visible: true,
        createdAt: Date.now(),
        channel: settings.channel,
        sampleRate: rate,
        ir: kept,
        zero,
        peak,
        delayMs: ((peak - zero) / rate - LEAD_S) * 1000,
        peakToNoise: peakToNoise(kept, peak),
        clipped: loudest >= CLIP_LEVEL,
      };
      this.set({
        measurements: [...this.state.measurements, measurement].slice(
          -MAX_MEASUREMENTS,
        ),
      });
    } catch (error) {
      this.set({
        error:
          error instanceof Error
            ? error.message
            : 'The measurement failed. Try again.',
      });
    } finally {
      this.set({ phase: 'idle', progress: 0 });
    }
  }

  /** Plays the sweep and returns `seconds` of the mic from just before it */
  private record(
    context: AudioContext,
    source: AudioNode,
    { channel }: IMeasureSettings,
    played: Float32Array<ArrayBuffer>,
    seconds: number,
  ): Promise<Float32Array> {
    const rate = context.sampleRate;
    const total = Math.round(seconds * rate);
    const node = new AudioWorkletNode(context, 'sweep-recorder', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    // A worklet whose output goes nowhere may not run
    const sink = context.createGain();
    sink.gain.value = 0;
    node.connect(sink);
    sink.connect(context.destination);
    source.connect(node);

    const buffer = context.createBuffer(2, played.length, rate);
    if (channel !== 'right') buffer.copyToChannel(played, 0);
    if (channel !== 'left') buffer.copyToChannel(played, 1);
    const player = context.createBufferSource();
    player.buffer = buffer;
    player.connect(context.destination);

    return new Promise<Float32Array>((resolve, reject) => {
      const chunks: Float32Array[] = [];
      const started = performance.now();
      const timer = window.setInterval(() => {
        const progress = (performance.now() - started) / 1000 / seconds;
        this.set({ progress: Math.min(1, progress) });
        // The mic stopped or the browser suspended audio
        if (progress > 1.5)
          finish(
            new Error(
              'The recording stopped. Keep the mic on while measuring.',
            ),
          );
      }, 100);

      let finished = false;
      const finish = (error?: Error) => {
        if (finished) return;
        finished = true;
        window.clearInterval(timer);
        node.port.onmessage = null;
        try {
          source.disconnect(node);
        } catch {
          // Already gone with the mic
        }
        node.disconnect();
        sink.disconnect();
        player.stop();
        if (error) {
          reject(error);
          return;
        }
        const recording = new Float32Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          recording.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(recording);
      };

      node.port.onmessage = (
        event: MessageEvent<Float32Array | number | null>,
      ) => {
        if (event.data === null) finish();
        else if (typeof event.data === 'number') {
          chunks.push(new Float32Array(event.data));
        } else chunks.push(event.data);
      };
      // Start on whole frames, far enough ahead for the message to arrive
      const play = Math.ceil((context.currentTime + START_MARGIN_S) * rate);
      const lead = Math.round(LEAD_S * rate);
      node.port.postMessage({ from: play - lead, count: total });
      player.start(play / rate);
    });
  }
}
