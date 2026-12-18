import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { IRoomSize } from './dsp/roomModes';

export interface IRoomState extends IRoomSize {
  /** Reverb time in seconds, for the Schroeder frequency */
  rt60: number;
  /** The listening seat's distance from the front wall, in meters */
  seat: number;
  /** For Speaker placement, the woofers' distance from the front wall */
  speakerDistance: number;
  /** From one speaker to the other */
  speakerSpacing: number;
  /** The woofers' height above the floor */
  speakerHeight: number;
}

export const initialRoomState: IRoomState = {
  length: 5,
  width: 4,
  height: 2.7,
  rt60: 0.4,
  seat: 1.9,
  // The equilateral triangle that Speaker placement suggests for this room
  speakerDistance: 0.34,
  speakerSpacing: 1.8,
  speakerHeight: 1.2,
};

const roomSlice = createSlice({
  name: 'room',
  initialState: initialRoomState,
  reducers: {
    setRoom: (state, action: PayloadAction<Partial<IRoomState>>) => {
      Object.assign(state, action.payload);
      state.seat = Math.min(state.seat, state.length);
      state.speakerDistance = Math.min(state.speakerDistance, state.length);
      state.speakerSpacing = Math.min(state.speakerSpacing, state.width);
      state.speakerHeight = Math.min(state.speakerHeight, state.height);
    },
  },
});

export const { setRoom } = roomSlice.actions;
export default roomSlice.reducer;
