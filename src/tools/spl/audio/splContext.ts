import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { SplLog } from '../dsp/SplLog';
import type { ISplStatus, SplMeter } from './SplMeter';

export const SplContext = createContext<SplMeter | null>(null);

export const useSplMeter = (): SplMeter => {
  const meter = useContext(SplContext);
  if (!meter) throw new Error('useSplMeter needs an SplProvider');
  return meter;
};

export const useSplStatus = (): ISplStatus => {
  const meter = useSplMeter();
  return useSyncExternalStore(meter.subscribeStatus, meter.getStatus);
};

/**
 * Re-renders at most every `intervalMs` while the log changes, and right away
 * after a reset or when the mic starts or stops. Read the log while rendering.
 */
export const useSplLog = (intervalMs = 125): SplLog => {
  const meter = useSplMeter();
  const [, setTick] = useState(0);
  useEffect(() => {
    let last = 0;
    let running = meter.log.running;
    let generation = meter.log.generation;
    return meter.subscribe(() => {
      const now = performance.now();
      const { log } = meter;
      const changed = log.running !== running || log.generation !== generation;
      if (!changed && now - last < intervalMs) return;
      last = now;
      running = log.running;
      generation = log.generation;
      setTick((tick) => tick + 1);
    });
  }, [meter, intervalMs]);
  return meter.log;
};

/** Calls `listener` on every update without re-rendering. For charts. */
export const useSplListener = (listener: (log: SplLog) => void): void => {
  const meter = useSplMeter();
  const callback = useRef(listener);
  useEffect(() => {
    callback.current = listener;
  });
  useEffect(() => meter.subscribe(() => callback.current(meter.log)), [meter]);
};
