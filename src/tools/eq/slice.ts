import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { ExportFormat } from './dsp/exports';

/** A target curve from the RTA's presets */
export type EqTarget = 'flat' | 'studio' | 'house';

export interface IEqState {
  target: EqTarget;
  /** Filters go only between these frequencies */
  low: number;
  high: number;
  maxFilters: number;
  /** Boosts are off unless this is on, and stay within `maxBoost` dB */
  boost: boolean;
  maxBoost: number;
  format: ExportFormat;
  /** The sample rate of miniDSP's biquads */
  sampleRate: number;
}

export const initialEqState: IEqState = {
  target: 'flat',
  low: 20,
  high: 500,
  maxFilters: 6,
  boost: false,
  maxBoost: 3,
  format: 'apo',
  sampleRate: 96000,
};

const eqSlice = createSlice({
  name: 'eq',
  initialState: initialEqState,
  reducers: {
    setEq: (state, action: PayloadAction<Partial<IEqState>>) => {
      Object.assign(state, action.payload);
    },
  },
});

export const { setEq } = eqSlice.actions;
export default eqSlice.reducer;
