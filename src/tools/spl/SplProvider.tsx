import { useEffect, useState } from 'react';

import { useEngine } from '../rta/audio/engineContext';
import { SplContext } from './audio/splContext';
import { SplMeter } from './audio/SplMeter';

/**
 * Owns the SPL meter for the whole app, inside the `EngineProvider`, so the
 * log keeps running while the user is on another tool.
 */
const SplProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const engine = useEngine();
  const [meter] = useState(() => new SplMeter(engine));
  useEffect(() => () => meter.dispose(), [meter]);
  return <SplContext.Provider value={meter}>{children}</SplContext.Provider>;
};

export default SplProvider;
