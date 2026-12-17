import { describe, expect, it } from 'vitest';

import { BASE_COUNT, bandsFor } from '../../rta/dsp/bands';
import { aWeightedTotal, NoiseLog } from './noiseLog';

const octave1k = bandsFor(1).find((b) => b.label === '1k')!;

/** Base band powers with `power` spread over the 1 kHz octave */
const frame = (power: number) => {
  const base = new Float64Array(BASE_COUNT);
  for (let k = octave1k.start; k < octave1k.start + octave1k.count; k++) {
    base[k] = power / octave1k.count;
  }
  return base;
};

describe('NoiseLog', () => {
  it('sums each octave and averages energy over frames', () => {
    const log = new NoiseLog();
    log.add(frame(1e-6)); // -60 dB
    log.add(frame(3e-6));
    const levels = log.levels();
    expect(levels[5]).toBeCloseTo(10 * Math.log10(2e-6), 9);
    expect(levels[0]).toBeNull();
    expect(log.count).toBe(2);
    log.reset();
    expect(log.levels()[5]).toBeNull();
  });
});

describe('aWeightedTotal', () => {
  it('passes 1 kHz unchanged and cuts the bass', () => {
    const levels = [null, null, null, null, null, 40, null, null, null];
    expect(aWeightedTotal(levels)).toBeCloseTo(40, 1);
    const bass = [null, null, 40, null, null, null, null, null, null];
    expect(aWeightedTotal(bass)).toBeCloseTo(40 - 16.1, 0);
  });
});
