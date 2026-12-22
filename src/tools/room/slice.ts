import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { IRoomSize } from './dsp/roomModes';

export interface IRoomState extends IRoomSize {
  /** Reverb time in seconds, for the Schroeder frequency */
  rt60: number;
  /** The listening seat's distance from the front wall, in meters */
  seat: number;
  /**
   * The seat's distance from the left wall, facing the front. The speakers
   * and the desk stay centered on it, so a desk in a corner moves them all.
   */
  seatSide: number;
  /** For Speaker placement, the woofers' distance from the front wall */
  speakerDistance: number;
  /** From one speaker to the other */
  speakerSpacing: number;
  /** The woofers' height above the floor */
  speakerHeight: number;
  /** How far the speakers lean back to point up, in degrees, as on a wedge or angled stand */
  speakerTilt: number;
  /** A desk in front of the seat, with its size and its back edge's gap to the front wall */
  desk: boolean;
  deskHeight: number;
  deskDepth: number;
  deskWidth: number;
  deskGap: number;
}

export const initialRoomState: IRoomState = {
  length: 5,
  width: 4,
  height: 2.7,
  rt60: 0.4,
  seat: 1.9,
  seatSide: 2,
  // The equilateral triangle that Speaker placement suggests for this room
  speakerDistance: 0.34,
  speakerSpacing: 1.8,
  speakerHeight: 1.2,
  speakerTilt: 0,
  desk: false,
  deskHeight: 0.75,
  deskDepth: 0.7,
  deskWidth: 1.4,
  deskGap: 0,
};

const roomSlice = createSlice({
  name: 'room',
  initialState: initialRoomState,
  reducers: {
    setRoom: (state, action: PayloadAction<Partial<IRoomState>>) => {
      Object.assign(state, action.payload);
      state.seat = Math.min(state.seat, state.length);
      state.seatSide = Math.min(state.seatSide, state.width);
      state.speakerDistance = Math.min(state.speakerDistance, state.length);
      state.speakerSpacing = Math.min(state.speakerSpacing, state.width);
      state.speakerHeight = Math.min(state.speakerHeight, state.height);
      state.speakerTilt = Math.max(0, Math.min(45, state.speakerTilt));
      state.deskHeight = Math.min(state.deskHeight, state.height);
      state.deskWidth = Math.min(state.deskWidth, state.width);
      state.deskDepth = Math.min(state.deskDepth, state.length);
      state.deskGap = Math.min(state.deskGap, state.length - state.deskDepth);
    },
  },
});

export const { setRoom } = roomSlice.actions;
export default roomSlice.reducer;
