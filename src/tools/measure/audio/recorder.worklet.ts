/**
 * Records the mic for the sweep measurement. The page posts the audio clock
 * frame to start at and how many samples it wants, so the recording lines up
 * with the sweep to the sample. The worklet sends the samples back in chunks,
 * then null when it is done. If the message came after the start frame, it
 * first sends how many samples it missed.
 */

// The AudioWorklet scope, which TypeScript's DOM types leave out
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
/** The frame of the first sample in the current block */
declare const currentFrame: number;
declare function registerProcessor(
  name: string,
  processor: new () => AudioWorkletProcessor,
): void;

/** Samples per message */
const CHUNK = 8192;

class SweepRecorder extends AudioWorkletProcessor {
  private from = 0;
  private remaining = 0;
  private started = false;
  private chunk = new Float32Array(CHUNK);
  private filled = 0;

  constructor() {
    super();
    this.port.onmessage = (
      event: MessageEvent<{ from: number; count: number }>,
    ) => {
      this.from = event.data.from;
      this.remaining = event.data.count;
      this.started = false;
      this.filled = 0;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    // The first channel; a stereo mic is the same on both
    const input = inputs[0]?.[0];
    if (!input || this.remaining <= 0) return true;
    const first = Math.max(0, this.from - currentFrame);
    if (first >= input.length) return true;
    if (!this.started) {
      this.started = true;
      const missed = Math.min(this.remaining, currentFrame + first - this.from);
      if (missed > 0) {
        this.port.postMessage(missed);
        this.remaining -= missed;
      }
    }
    for (let i = first; i < input.length && this.remaining > 0; i++) {
      this.chunk[this.filled++] = input[i];
      this.remaining--;
      if (this.filled === CHUNK || this.remaining === 0) {
        this.port.postMessage(this.chunk.slice(0, this.filled));
        this.filled = 0;
      }
    }
    if (this.remaining === 0) this.port.postMessage(null);
    return true;
  }
}

registerProcessor('sweep-recorder', SweepRecorder);
