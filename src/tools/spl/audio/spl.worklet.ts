/**
 * The SPL meter's audio worklet. It runs the mic's samples through the A and C
 * weighting filters and, for Z, A and C, keeps the sum of squares, the Fast
 * and Slow exponential averages and the sample peak. After each block of
 * samples it sends those to the page.
 */

// The AudioWorklet scope, which TypeScript's DOM types leave out
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new (options: {
    processorOptions: ISplProcessorOptions;
  }) => AudioWorkletProcessor,
): void;

export interface ISplProcessorOptions {
  /** Filter sections per weighting, in Z, A, C order, each [b0, b1, b2, a1, a2] */
  filters: number[][][];
  /** Samples per message */
  blockSize: number;
  /** 1 - e^(-1 / (τ · sample rate)) for Fast and Slow */
  fastCoefficient: number;
  slowCoefficient: number;
}

const WEIGHTINGS = 3;

class SplProcessor extends AudioWorkletProcessor {
  private readonly filters: Float64Array[];
  private readonly state: Float64Array[];
  private readonly options: ISplProcessorOptions;
  private count = 0;
  private sum = new Float64Array(WEIGHTINGS);
  private fast = new Float64Array(WEIGHTINGS);
  private slow = new Float64Array(WEIGHTINGS);
  private fastMax = new Float64Array(WEIGHTINGS);
  private slowMax = new Float64Array(WEIGHTINGS);
  private peak = new Float64Array(WEIGHTINGS);

  constructor({
    processorOptions,
  }: {
    processorOptions: ISplProcessorOptions;
  }) {
    super();
    this.options = processorOptions;
    this.filters = processorOptions.filters.map((sections) =>
      Float64Array.from(sections.flat()),
    );
    this.state = this.filters.map(
      (coefficients) => new Float64Array((coefficients.length / 5) * 2),
    );
  }

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    if (!input) return true;
    const { blockSize, fastCoefficient, slowCoefficient } = this.options;

    for (const sample of input) {
      for (let w = 0; w < WEIGHTINGS; w++) {
        // Transposed direct form II, one section after another
        let y = sample;
        const c = this.filters[w];
        const z = this.state[w];
        for (let s = 0, k = 0; s < c.length; s += 5, k += 2) {
          const out = c[s] * y + z[k];
          z[k] = c[s + 1] * y - c[s + 3] * out + z[k + 1];
          z[k + 1] = c[s + 2] * y - c[s + 4] * out;
          y = out;
        }
        const square = y * y;
        this.sum[w] += square;
        this.fast[w] += fastCoefficient * (square - this.fast[w]);
        this.slow[w] += slowCoefficient * (square - this.slow[w]);
        if (this.fast[w] > this.fastMax[w]) this.fastMax[w] = this.fast[w];
        if (this.slow[w] > this.slowMax[w]) this.slowMax[w] = this.slow[w];
        const magnitude = Math.abs(y);
        if (magnitude > this.peak[w]) this.peak[w] = magnitude;
      }

      if (++this.count >= blockSize) this.send();
    }
    return true;
  }

  private send(): void {
    this.port.postMessage({
      n: this.count,
      sum: Array.from(this.sum),
      fast: Array.from(this.fast),
      slow: Array.from(this.slow),
      fastMax: Array.from(this.fastMax),
      slowMax: Array.from(this.slowMax),
      peak: Array.from(this.peak),
    });
    this.count = 0;
    this.sum.fill(0);
    this.fastMax.fill(0);
    this.slowMax.fill(0);
    this.peak.fill(0);
  }
}

registerProcessor('spl-meter', SplProcessor);
