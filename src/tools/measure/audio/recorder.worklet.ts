/**
 * Records the mic for the sweep measurement. The page posts how many samples
 * it wants; the worklet sends them back in chunks, then null when it is done.
 */

// The AudioWorklet scope, which TypeScript's DOM types leave out
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new () => AudioWorkletProcessor,
): void;

/** Samples per message */
const CHUNK = 8192;

class SweepRecorder extends AudioWorkletProcessor {
  private remaining = 0;
  private chunk = new Float32Array(CHUNK);
  private filled = 0;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<number>) => {
      this.remaining = event.data;
      this.filled = 0;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    // The first channel; a stereo mic is the same on both
    const input = inputs[0]?.[0];
    if (!input || this.remaining <= 0) return true;
    for (let i = 0; i < input.length && this.remaining > 0; i++) {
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
