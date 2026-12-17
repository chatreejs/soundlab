import { describe, expect, it } from 'vitest';

import { BASE_COUNT } from './dsp/bands';
import reducer, {
  addSnapshot,
  applyTargetPreset,
  calibrate,
  deleteSnapshot,
  importSnapshots,
  initialRtaState,
  MAX_SNAPSHOTS,
  moveSnapshot,
  NewSnapshot,
  setTarget,
} from './slice';

const snapshot = (name: string): NewSnapshot => ({
  name,
  levels: new Array<number>(BASE_COUNT).fill(-50),
  averaging: 'infinite',
  averages: 100,
  seconds: 10,
});

describe('rta slice', () => {
  it('turns the target preset into Custom when the shape changes', () => {
    let state = reducer(initialRtaState, applyTargetPreset('house'));
    expect(state.target).toMatchObject({ preset: 'house', bassGain: 6 });
    state = reducer(state, setTarget({ tolerance: 2 }));
    expect(state.target.preset).toBe('house');
    state = reducer(state, setTarget({ bassGain: 4 }));
    expect(state.target.preset).toBe('custom');
  });

  it('moves the level axis with the calibration offset', () => {
    let state = reducer(
      initialRtaState,
      calibrate({ offset: 104.2, weighting: 'C', reference: 75 }),
    );
    expect(state.calibration.offset).toBe(104.2);
    expect(state.calibration.date).not.toBeNull();
    expect(state.analyzer.yMax).toBe(90); // −10 + 104.2, to 10 dB
    state = reducer(
      state,
      calibrate({ offset: null, weighting: 'C', reference: 75 }),
    );
    expect(state.analyzer.yMax).toBe(-10);
    expect(state.calibration.date).toBeNull();
  });

  it('keeps at most MAX_SNAPSHOTS snapshots', () => {
    let state = initialRtaState;
    for (let i = 0; i < MAX_SNAPSHOTS + 2; i++) {
      state = reducer(state, addSnapshot(snapshot(`S${i}`)));
    }
    expect(state.snapshots).toHaveLength(MAX_SNAPSHOTS);
    expect(state.snapshots[0]).toMatchObject({ name: 'S0', visible: true });
  });

  it('reorders and deletes snapshots', () => {
    let state = reducer(initialRtaState, addSnapshot(snapshot('Left')));
    state = reducer(state, addSnapshot(snapshot('Right')));
    const [left, right] = state.snapshots;
    state = reducer(state, moveSnapshot({ id: right.id, by: -1 }));
    expect(state.snapshots.map((s) => s.name)).toEqual(['Right', 'Left']);
    state = reducer(state, moveSnapshot({ id: right.id, by: -1 }));
    expect(state.snapshots.map((s) => s.name)).toEqual(['Right', 'Left']);
    state = reducer(state, deleteSnapshot(left.id));
    expect(state.snapshots.map((s) => s.name)).toEqual(['Right']);
  });

  it('imports only well-formed snapshots, with new ids', () => {
    const state = reducer(
      initialRtaState,
      importSnapshots([
        { ...snapshot('Good'), id: 'old', createdAt: '2026-01-01T00:00:00Z' },
        { name: 'Short', levels: [1, 2, 3] },
        null,
      ]),
    );
    expect(state.snapshots).toHaveLength(1);
    expect(state.snapshots[0].id).not.toBe('old');
    expect(state.snapshots[0].createdAt).toBe('2026-01-01T00:00:00Z');
  });
});
