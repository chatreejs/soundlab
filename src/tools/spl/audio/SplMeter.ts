import type { InputTap, RtaEngine } from '../../rta/audio/RtaEngine';
import { isTapQuiet } from '../../rta/audio/tapGuard';
import { FAST_S, SLOW_S, SPL_WEIGHTINGS } from '../dsp/levels';
import { ISplBlock, SplLog } from '../dsp/SplLog';
import { weightingFilter } from '../dsp/weightingFilter';
import type { ISplProcessorOptions } from './spl.worklet';
import workletUrl from './spl.worklet.ts?worker&url';

/** 20 messages a second */
const BLOCKS_PER_SECOND = 20;

export interface ISplStatus {
  error: string | null;
}

/**
 * The SPL meter. It runs beside the RTA on the same mic. Each time the mic
 * starts, it adds an audio worklet to the input and logs what the worklet
 * sends. It lives as long as the app, so it keeps logging on other pages.
 */
export class SplMeter {
  readonly log = new SplLog(48000);
  private listeners = new Set<() => void>();
  private status: ISplStatus = { error: null };
  private statusListeners = new Set<() => void>();
  private loaded = new WeakSet<AudioContext>();
  private removeTap: () => void;

  constructor(engine: RtaEngine) {
    this.removeTap = engine.addInputTap(this.attach);
  }

  /** Called on every block, 20 times a second, and on reset */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getStatus = (): ISplStatus => this.status;

  subscribeStatus = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  reset(): void {
    this.log.reset();
    this.notify(true);
  }

  dispose(): void {
    this.removeTap();
  }

  private attach: InputTap = (context, source) => {
    let stopped = false;
    let node: AudioWorkletNode | null = null;
    // A worklet whose output goes nowhere may not run, so the meter connects
    // it to the speakers through a gain of 0
    const sink = context.createGain();
    sink.gain.value = 0;
    sink.connect(context.destination);

    const rate = context.sampleRate;
    this.log.samplesPerSecond = rate;
    const options: ISplProcessorOptions = {
      filters: SPL_WEIGHTINGS.map((weighting) =>
        weightingFilter(weighting, rate),
      ),
      blockSize: Math.round(rate / BLOCKS_PER_SECOND),
      fastCoefficient: 1 - Math.exp(-1 / (FAST_S * rate)),
      slowCoefficient: 1 - Math.exp(-1 / (SLOW_S * rate)),
    };

    const start = async () => {
      try {
        if (!this.loaded.has(context)) {
          await context.audioWorklet.addModule(workletUrl);
          this.loaded.add(context);
        }
        if (stopped) return;
        node = new AudioWorkletNode(context, 'spl-meter', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          processorOptions: options,
        });
        node.port.onmessage = (event: MessageEvent<ISplBlock>) => {
          this.log.addBlock(event.data, Date.now());
          this.notify(false);
        };
        source.connect(node);
        node.connect(sink);
        this.setStatus({ error: null });
      } catch {
        this.setStatus({
          error:
            'This browser could not start the sound level meter. Try a current Chrome, Edge, Firefox or Safari.',
        });
      }
    };
    void start();

    return () => {
      stopped = true;
      if (node) {
        node.port.onmessage = null;
        node.disconnect();
      }
      sink.disconnect();
      this.log.endSegment();
      this.notify(true);
    };
  };

  /**
   * Tells listeners about new data. Like the RTA's frames, it skips updates
   * while a tap may be in progress, unless the mic stopped or the log was
   * reset. The log keeps every block either way.
   */
  private notify(force: boolean): void {
    if (!force && isTapQuiet(performance.now())) return;
    this.listeners.forEach((listener) => listener());
  }

  private setStatus(status: ISplStatus): void {
    this.status = status;
    this.statusListeners.forEach((listener) => listener());
  }
}
