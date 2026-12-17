import { useEffect, useState } from 'react';

import { useRtaState } from '../hooks';
import { EngineContext } from './engineContext';
import { RtaEngine } from './RtaEngine';
import { watchTaps } from './tapGuard';

/**
 * Owns the one engine every tool shares, and keeps it in step with the saved
 * settings. The mic and the signal generator keep going when the user switches tools.
 */
const EngineProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { analyzer, signal } = useRtaState();
  const [engine] = useState(
    () => new RtaEngine(analyzer.fftSize, analyzer.averaging),
  );

  useEffect(() => () => engine.dispose(), [engine]);
  useEffect(watchTaps, []);
  useEffect(
    () => engine.setFftSize(analyzer.fftSize),
    [engine, analyzer.fftSize],
  );
  useEffect(
    () => engine.setAveraging(analyzer.averaging),
    [engine, analyzer.averaging],
  );
  useEffect(() => engine.updateSignal(signal), [engine, signal]);

  return (
    <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>
  );
};

export default EngineProvider;
