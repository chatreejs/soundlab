import { Navigate, Route, Routes } from 'react-router-dom';

import Monitor from './Monitor';
import { MONITOR_PATH } from './paths';

/** Mounted at `/rta/*` */
const MonitorRoutes: React.FC = () => (
  <Routes>
    <Route index element={<Monitor />} />
    <Route path="*" element={<Navigate to={MONITOR_PATH} />} />
  </Routes>
);

export default MonitorRoutes;
