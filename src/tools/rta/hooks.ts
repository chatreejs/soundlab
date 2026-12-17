import { useDispatch, useSelector } from 'react-redux';

import type { AppDispatch, RootState } from '@config';
import type { IRtaState } from './interfaces';

export const useRtaState = (): IRtaState =>
  useSelector((state: RootState) => state.rta);

export const useAppDispatch = (): AppDispatch => useDispatch<AppDispatch>();

export interface IDisplayUnit {
  /** Added to dBFS for display */
  offset: number;
  unit: 'dB SPL' | 'dBFS';
  calibrated: boolean;
}

/** dB SPL once calibrated, dBFS before */
export const useDisplayUnit = (): IDisplayUnit => {
  const offset = useSelector(
    (state: RootState) => state.rta.calibration.offset,
  );
  return offset === null
    ? { offset: 0, unit: 'dBFS', calibrated: false }
    : { offset, unit: 'dB SPL', calibrated: true };
};
