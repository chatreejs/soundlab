import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { Weighting } from '../rta/dsp/weighting';
import type { LeqMetric, SplMetric } from './dsp/levels';

export interface ISplTile {
  weighting: Weighting;
  metric: SplMetric;
}

export interface ISplHistory {
  weighting: Weighting;
  /** The rolling Leq the charts draw */
  leq: LeqMetric;
  /** Seconds of history on screen, or 0 for all of it */
  range: number;
}

export interface ISplState {
  tiles: ISplTile[];
  /** dB SPL. A level at or above it shows red, and within 3 dB of it yellow. */
  limit: number;
  history: ISplHistory;
}

export const initialSplState: ISplState = {
  tiles: [
    { weighting: 'A', metric: 'slow' },
    { weighting: 'A', metric: 'leq1' },
    { weighting: 'A', metric: 'leq10' },
  ],
  limit: 85,
  history: { weighting: 'A', leq: 'leq1', range: 900 },
};

const splSlice = createSlice({
  name: 'spl',
  initialState: initialSplState,
  reducers: {
    setTile: (
      state,
      action: PayloadAction<{ index: number; tile: Partial<ISplTile> }>,
    ) => {
      const { index, tile } = action.payload;
      state.tiles[index] = { ...state.tiles[index], ...tile };
    },
    setLimit: (state, action: PayloadAction<number>) => {
      state.limit = action.payload;
    },
    setHistory: (state, action: PayloadAction<Partial<ISplHistory>>) => {
      state.history = { ...state.history, ...action.payload };
    },
  },
});

export const { setTile, setLimit, setHistory } = splSlice.actions;
export default splSlice.reducer;
