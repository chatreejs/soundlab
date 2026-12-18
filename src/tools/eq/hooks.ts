import { useSelector } from 'react-redux';

import type { RootState } from '@config';
import type { IEqState } from './slice';

export const useEqSettings = (): IEqState =>
  useSelector((state: RootState) => state.eq);
