import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { IRoomSize } from './dsp/roomModes';

export interface IRoomState extends IRoomSize {
  /** Reverb time in seconds, for the Schroeder frequency */
  rt60: number;
  /** The listening seat's distance from the front wall, in meters */
  seat: number;
}

export const initialRoomState: IRoomState = {
  length: 5,
  width: 4,
  height: 2.7,
  rt60: 0.4,
  seat: 1.9,
};

const roomSlice = createSlice({
  name: 'room',
  initialState: initialRoomState,
  reducers: {
    setRoom: (state, action: PayloadAction<Partial<IRoomState>>) => {
      Object.assign(state, action.payload);
      state.seat = Math.min(state.seat, state.length);
    },
  },
});

export const { setRoom } = roomSlice.actions;
export default roomSlice.reducer;
