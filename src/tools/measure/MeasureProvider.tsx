import { useEffect, useState } from 'react';

import { useEngine } from '../rta/audio/engineContext';
import { MeasureContext } from './audio/measureContext';
import { SweepMeasurer } from './audio/SweepMeasurer';

/**
 * Owns the sweep measurer for the whole app, so measurements survive a visit
 * to another tool
 */
const MeasureProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const engine = useEngine();
  const [measurer] = useState(() => new SweepMeasurer(engine));
  useEffect(() => () => measurer.dispose(), [measurer]);
  return (
    <MeasureContext.Provider value={measurer}>
      {children}
    </MeasureContext.Provider>
  );
};

export default MeasureProvider;
