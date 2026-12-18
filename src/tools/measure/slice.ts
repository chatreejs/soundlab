import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { SignalChannel } from '../rta/dsp/signals';
import type { AlignBand } from './dsp/alignment';

export type ImpulseScale = 'linear' | 'db';
/** The waterfall's frequency range */
export type WaterfallRange = 'bass' | 'low' | 'full';
/** A studio reference curve on the frequency response, from the RTA's target presets */
export type ReferenceCurve = 'off' | 'flat' | 'studio' | 'house';

export interface IMeasureState {
  /** The sweep */
  seconds: number;
  channel: SignalChannel;
  level: number;
  /** The frequency response */
  windowMs: number;
  smoothing: number;
  reference: ReferenceCurve;
  /** ± dB around the reference */
  tolerance: number;
  /** The impulse view */
  scale: ImpulseScale;
  spanMs: number;
  /** The delay page compares the full range or the bass */
  alignBand: AlignBand;
  /** The waterfall */
  waterfallRange: WaterfallRange;
  waterfallSpanMs: number;
}

export const initialMeasureState: IMeasureState = {
  seconds: 5,
  channel: 'left',
  level: -18,
  windowMs: 500,
  smoothing: 6,
  reference: 'studio',
  tolerance: 3,
  scale: 'db',
  spanMs: 500,
  alignBand: 'full',
  waterfallRange: 'bass',
  waterfallSpanMs: 300,
};

const measureSlice = createSlice({
  name: 'measure',
  initialState: initialMeasureState,
  reducers: {
    setMeasure: (state, action: PayloadAction<Partial<IMeasureState>>) => {
      Object.assign(state, action.payload);
    },
  },
});

export const { setMeasure } = measureSlice.actions;
export default measureSlice.reducer;
