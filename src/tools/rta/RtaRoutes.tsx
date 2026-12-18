import { Navigate, Route, Routes } from 'react-router-dom';

import { CALIBRATION_TOOL_PATH } from './paths';
import RtaLayout from './RtaLayout';
import Analyzer from './views/Analyzer';
import { MIC_PATH } from '../mic/paths';
import Snapshots from './views/Snapshots';
import Target from './views/Target';

/** Mounted at `/monitor-calibration/*` */
const RtaRoutes: React.FC = () => (
  <Routes>
    <Route element={<RtaLayout />}>
      <Route index element={<Analyzer />} />
      <Route path="target" element={<Target />} />
      <Route path="snapshots" element={<Snapshots />} />
      <Route path="calibration" element={<Navigate to={MIC_PATH} />} />
      <Route path="*" element={<Navigate to={CALIBRATION_TOOL_PATH} />} />
    </Route>
  </Routes>
);

export default RtaRoutes;
