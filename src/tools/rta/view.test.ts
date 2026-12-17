import { describe, expect, it } from 'vitest';

import { bandsFor } from './dsp/bands';
import { DEFAULT_TARGET } from './dsp/target';
import { targetView } from './view';

const bands = bandsFor(1);

describe('targetView', () => {
  it('is empty when the target is off or has nothing to align to', () => {
    expect(
      targetView(bands, [70], { ...DEFAULT_TARGET, enabled: false }),
    ).toBeNull();
    expect(targetView(bands, null, DEFAULT_TARGET)).toBeNull();
    expect(
      targetView(
        bands,
        bands.map(() => null),
        DEFAULT_TARGET,
      ),
    ).toBeNull();
  });

  it('draws a fixed-level target without a measurement', () => {
    const view = targetView(bands, null, { ...DEFAULT_TARGET, level: 75 });
    expect(view?.levels[5]).toBe(75); // 1 kHz
    expect(view?.tolerance[5]).toEqual([72, 78]);
    expect(view?.summary).toBeNull();
  });

  it('aligns to the measurement and reports the deviation', () => {
    // Octaves 31.5 … 16k; 500, 1k and 2k sit in the alignment range
    const measured = [60, 66, 70, 70, 70, 72, 74, 70, 70, null];
    const view = targetView(bands, measured, DEFAULT_TARGET)!;
    expect(view.levels[5]).toBe(72);
    // 31.5 Hz is below the 40 Hz floor and 16 kHz has no level
    expect(view.deviation[0]).toBeNull();
    expect(view.deviation[1]).toBe(-6);
    expect(view.summary).toMatchObject({ worst: -6, within: 7, total: 8 });
  });
});
