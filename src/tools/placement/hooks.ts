import { useMemo } from 'react';

import { CATEGORICAL_COLORS } from '@config';

import type { IRoomSize } from '../room/dsp/roomModes';
import { useRoomState } from '../room/hooks';
import type { Boundary, IDesk, IPlacement } from './dsp/placement';

export interface IPlacementModel {
  size: IRoomSize;
  placement: IPlacement;
  /** Null when the setup has no desk */
  desk: IDesk | null;
  rt60: number;
  /** How far the speakers lean back, in degrees */
  tilt: number;
}

/**
 * The room, the setup and the desk from the store, in the shapes the dsp
 * takes. It keeps the same object until a setting changes, so the bass sums
 * that depend on it run only then.
 */
export const usePlacementModel = (): IPlacementModel => {
  const room = useRoomState();
  return useMemo(
    () => ({
      size: { length: room.length, width: room.width, height: room.height },
      placement: {
        seat: room.seat,
        side: room.seatSide,
        distance: room.speakerDistance,
        spacing: room.speakerSpacing,
        height: room.speakerHeight,
      },
      desk: room.desk
        ? {
            height: room.deskHeight,
            depth: room.deskDepth,
            width: room.deskWidth,
            gap: room.deskGap,
          }
        : null,
      rt60: room.rt60,
      tilt: room.speakerTilt,
    }),
    [room],
  );
};

/** One color per surface, the same in the 3D view, the top view and the table */
export const BOUNDARY_COLORS: Record<Boundary, string> = {
  front: CATEGORICAL_COLORS[0],
  left: CATEGORICAL_COLORS[1],
  right: CATEGORICAL_COLORS[2],
  floor: CATEGORICAL_COLORS[3],
  ceiling: CATEGORICAL_COLORS[4],
  desk: CATEGORICAL_COLORS[6],
};

export const meters = (value?: number | null): string =>
  value === undefined || value === null ? '–' : `${value.toFixed(2)} m`;
