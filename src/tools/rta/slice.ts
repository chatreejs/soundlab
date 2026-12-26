import { createSlice, nanoid, PayloadAction } from '@reduxjs/toolkit';

import { toBaseLevels } from './levels';
import { DEFAULT_SIGNAL } from './dsp/signals';
import { DEFAULT_TARGET, ITargetCurve, TARGET_PRESETS } from './dsp/target';
import type {
  IAnalyzerSettings,
  ICalibration,
  ISignalSettings,
  IRtaState,
  ISnapshot,
} from './interfaces';

/** Snapshots share the categorical colors with the live curve */
export const MAX_SNAPSHOTS = 7;

export const initialRtaState: IRtaState = {
  analyzer: {
    resolution: 3,
    averaging: 'slow',
    fftSize: 32768,
    curveWeighting: 'Z',
    meterWeighting: 'C',
    peakHold: false,
    yMax: -10,
    yRange: 80,
    deviceId: null,
    inputChannel: 1,
  },
  signal: DEFAULT_SIGNAL,
  calibration: { offset: null, weighting: 'C', reference: 75, date: null },
  target: DEFAULT_TARGET,
  snapshots: [],
};

/** Rounds to 10 dB, so the level axis keeps round numbers */
const round10 = (value: number): number => Math.round(value / 10) * 10;

const SHAPE_KEYS: (keyof ITargetCurve)[] = [
  'bassGain',
  'bassCorner',
  'tilt',
  'tiltStart',
];

export type NewSnapshot = Omit<ISnapshot, 'id' | 'createdAt' | 'visible'>;

const isSnapshot = (value: unknown): value is NewSnapshot => {
  const s = value as Partial<ISnapshot> | null;
  return (
    !!s &&
    typeof s.name === 'string' &&
    Array.isArray(s.levels) &&
    toBaseLevels(s.levels) !== null &&
    s.levels.every((v) => v === null || typeof v === 'number')
  );
};

const rtaSlice = createSlice({
  name: 'rta',
  initialState: initialRtaState,
  reducers: {
    setAnalyzer(state, action: PayloadAction<Partial<IAnalyzerSettings>>) {
      Object.assign(state.analyzer, action.payload);
    },
    setSignal(state, action: PayloadAction<Partial<ISignalSettings>>) {
      Object.assign(state.signal, action.payload);
    },
    /** Changing the shape by hand turns the preset into Custom */
    setTarget(state, action: PayloadAction<Partial<ITargetCurve>>) {
      const reshaped = SHAPE_KEYS.some((key) => key in action.payload);
      Object.assign(state.target, action.payload);
      if (reshaped && !action.payload.preset) state.target.preset = 'custom';
    },
    applyTargetPreset(
      state,
      action: PayloadAction<keyof typeof TARGET_PRESETS>,
    ) {
      const { bassGain, bassCorner, tilt, tiltStart } =
        TARGET_PRESETS[action.payload];
      Object.assign(state.target, {
        preset: action.payload,
        bassGain,
        bassCorner,
        tilt,
        tiltStart,
      });
    },
    resetTarget(state) {
      state.target = { ...DEFAULT_TARGET, enabled: state.target.enabled };
    },
    /**
     * Sets the SPL offset. The level axis moves by the change, so the curve
     * stays where it was on screen.
     */
    calibrate(
      state,
      action: PayloadAction<
        Pick<ICalibration, 'offset' | 'weighting' | 'reference'>
      >,
    ) {
      const before = state.calibration.offset ?? 0;
      const after = action.payload.offset ?? 0;
      state.analyzer.yMax = round10(state.analyzer.yMax + after - before);
      state.calibration = {
        ...action.payload,
        date: action.payload.offset === null ? null : new Date().toISOString(),
      };
    },
    addSnapshot: {
      reducer(state, action: PayloadAction<ISnapshot>) {
        if (state.snapshots.length < MAX_SNAPSHOTS) {
          state.snapshots.push(action.payload);
        }
      },
      prepare: (snapshot: NewSnapshot) => ({
        payload: {
          ...snapshot,
          id: nanoid(),
          createdAt: new Date().toISOString(),
          visible: true,
        },
      }),
    },
    updateSnapshot(
      state,
      action: PayloadAction<
        { id: string } & Partial<Pick<ISnapshot, 'name' | 'visible'>>
      >,
    ) {
      const snapshot = state.snapshots.find((s) => s.id === action.payload.id);
      if (snapshot) Object.assign(snapshot, action.payload);
    },
    deleteSnapshot(state, action: PayloadAction<string>) {
      state.snapshots = state.snapshots.filter((s) => s.id !== action.payload);
    },
    moveSnapshot(state, action: PayloadAction<{ id: string; by: -1 | 1 }>) {
      const from = state.snapshots.findIndex((s) => s.id === action.payload.id);
      const to = from + action.payload.by;
      if (from < 0 || to < 0 || to >= state.snapshots.length) return;
      const [moved] = state.snapshots.splice(from, 1);
      state.snapshots.splice(to, 0, moved);
    },
    /** Adds valid snapshots from a backup file while there is room */
    importSnapshots: {
      reducer(state, action: PayloadAction<ISnapshot[]>) {
        const room = MAX_SNAPSHOTS - state.snapshots.length;
        state.snapshots.push(...action.payload.slice(0, Math.max(0, room)));
      },
      prepare: (items: unknown[]) => ({
        payload: items.filter(isSnapshot).map((s): ISnapshot => ({
          name: s.name,
          levels: toBaseLevels(s.levels)!,
          averaging: s.averaging ?? 'infinite',
          averages: Number(s.averages) || 0,
          seconds: Number(s.seconds) || 0,
          id: nanoid(),
          createdAt:
            typeof (s as Partial<ISnapshot>).createdAt === 'string'
              ? (s as ISnapshot).createdAt
              : new Date().toISOString(),
          visible: true,
        })),
      }),
    },
    clearSnapshots(state) {
      state.snapshots = [];
    },
  },
});

export const {
  setAnalyzer,
  setSignal,
  setTarget,
  applyTargetPreset,
  resetTarget,
  calibrate,
  addSnapshot,
  updateSnapshot,
  deleteSnapshot,
  moveSnapshot,
  importSnapshots,
  clearSnapshots,
} = rtaSlice.actions;

export default rtaSlice.reducer;
