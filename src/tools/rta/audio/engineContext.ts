import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { IEngineStatus, IFrame, RtaEngine } from './RtaEngine';

export const EngineContext = createContext<RtaEngine | null>(null);

export const useEngine = (): RtaEngine => {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error('useEngine needs an EngineProvider');
  return engine;
};

export const useEngineStatus = (): IEngineStatus => {
  const engine = useEngine();
  return useSyncExternalStore(engine.subscribeStatus, engine.getStatus);
};

/**
 * Calls `onFrame` with every new frame, 20 times a second, without
 * re-rendering. For charts that update themselves.
 */
export const useFrameListener = (onFrame: (frame: IFrame) => void): void => {
  const engine = useEngine();
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });
  useEffect(
    () => engine.subscribe((frame) => callback.current(frame)),
    [engine],
  );
};

/**
 * Re-renders with a value derived from the latest frame, at most every
 * `intervalMs`. For text readouts, which need no more than a few updates a
 * second.
 */
export const useFrameValue = <T>(
  select: (frame: IFrame) => T,
  intervalMs = 250,
): T | null => {
  const engine = useEngine();
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  });
  const [value, setValue] = useState<T | null>(() => {
    const frame = engine.getFrame();
    return frame ? select(frame) : null;
  });
  useEffect(() => {
    let last = 0;
    return engine.subscribe((frame) => {
      const now = performance.now();
      if (now - last < intervalMs) return;
      last = now;
      setValue(selectRef.current(frame));
    });
  }, [engine, intervalMs]);
  return value;
};
