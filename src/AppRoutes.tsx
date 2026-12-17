import { Navigate, Route, Routes } from 'react-router-dom';

import { MONITOR_PATH, MonitorRoutes } from './tools/monitor';
import { CALIBRATION_TOOL_PATH, EngineProvider, RtaRoutes } from './tools/rta';
import Home from './views/home/Home';

/** One audio engine for every tool, so the mic stays on when switching */
const AppRoutes: React.FC = () => (
  <EngineProvider>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path={`${MONITOR_PATH}/*`} element={<MonitorRoutes />} />
      <Route path={`${CALIBRATION_TOOL_PATH}/*`} element={<RtaRoutes />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  </EngineProvider>
);

export default AppRoutes;
