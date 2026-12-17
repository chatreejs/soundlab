import { createContext, useContext, useSyncExternalStore } from 'react';

import type { IMeasureState, SweepMeasurer } from './SweepMeasurer';

export const MeasureContext = createContext<SweepMeasurer | null>(null);

export const useMeasurer = (): SweepMeasurer => {
  const measurer = useContext(MeasureContext);
  if (!measurer) throw new Error('useMeasurer needs a MeasureProvider');
  return measurer;
};

export const useMeasureState = (): IMeasureState => {
  const measurer = useMeasurer();
  return useSyncExternalStore(measurer.subscribe, measurer.getState);
};
