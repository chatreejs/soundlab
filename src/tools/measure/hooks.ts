import { useSelector } from 'react-redux';

import type { RootState } from '@config';
import type { IMeasureState } from './slice';

export const useMeasureSettings = (): IMeasureState =>
  useSelector((state: RootState) => state.measure);
