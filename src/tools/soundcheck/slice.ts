import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/** What the sound check saved for one instrument */
export interface ISoundCheckResult {
  /** The loudest peak and RMS on the input in the 10 s before saving, in dBFS */
  peak: number | null;
  rms: number | null;
  /** The loudest Slow A level in those 10 s, in dB(A), or null before calibration */
  level: number | null;
  /** When it was saved, as ISO time */
  at: string;
}

export interface ISoundCheckState {
  /** The instrument being checked, by id */
  instrument: string;
  results: Record<string, ISoundCheckResult>;
}

export const initialSoundCheckState: ISoundCheckState = {
  instrument: 'kick',
  results: {},
};

const soundCheckSlice = createSlice({
  name: 'soundcheck',
  initialState: initialSoundCheckState,
  reducers: {
    selectInstrument: (state, action: PayloadAction<string>) => {
      state.instrument = action.payload;
    },
    saveResult: (
      state,
      action: PayloadAction<{ id: string; result: ISoundCheckResult }>,
    ) => {
      state.results[action.payload.id] = action.payload.result;
    },
    removeResult: (state, action: PayloadAction<string>) => {
      delete state.results[action.payload];
    },
    clearResults: (state) => {
      state.results = {};
    },
  },
});

export const { selectInstrument, saveResult, removeResult, clearResults } =
  soundCheckSlice.actions;
export default soundCheckSlice.reducer;
