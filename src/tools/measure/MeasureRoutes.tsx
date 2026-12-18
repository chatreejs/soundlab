import { Navigate, Route, Routes } from 'react-router-dom';

import MeasureLayout from './MeasureLayout';
import { MEASURE_PATH } from './paths';
import DelayView from './views/DelayView';
import ImpulseView from './views/ImpulseView';
import ResponseView from './views/ResponseView';
import Rt60View from './views/Rt60View';
import WaterfallView from './views/WaterfallView';

/** Mounted at `/measure/*` */
const MeasureRoutes: React.FC = () => (
  <Routes>
    <Route element={<MeasureLayout />}>
      <Route index element={<ResponseView />} />
      <Route path="impulse" element={<ImpulseView />} />
      <Route path="rt60" element={<Rt60View />} />
      <Route path="waterfall" element={<WaterfallView />} />
      <Route path="delay" element={<DelayView />} />
      <Route path="*" element={<Navigate to={MEASURE_PATH} />} />
    </Route>
  </Routes>
);

export default MeasureRoutes;
