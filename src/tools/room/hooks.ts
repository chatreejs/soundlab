import { useSelector } from 'react-redux';

import type { RootState } from '@config';
import type { IRoomState } from './slice';

export const useRoomState = (): IRoomState =>
  useSelector((state: RootState) => state.room);
