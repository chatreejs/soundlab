import { useSelector } from 'react-redux';

import type { RootState } from '@config';
import type { ISplState } from './slice';

export const useSplState = (): ISplState =>
  useSelector((state: RootState) => state.spl);
