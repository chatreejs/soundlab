import { Navigate, Route, Routes } from 'react-router-dom';

import { MANUAL_PATH, ManualRoutes } from './tools/manual';
import { MONITOR_PATH, MonitorRoutes } from './tools/monitor';
import { CALIBRATION_TOOL_PATH, EngineProvider, RtaRoutes } from './tools/rta';
import { SPL_PATH, SplProvider, SplRoutes } from './tools/spl';
import Home from './views/home/Home';

/**
 * One audio engine for every tool, so the mic stays on when switching, and
 * one SPL meter, so its log keeps running
 */
const AppRoutes: React.FC = () => (
  <EngineProvider>
    <SplProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path={`${MONITOR_PATH}/*`} element={<MonitorRoutes />} />
        <Route path={`${CALIBRATION_TOOL_PATH}/*`} element={<RtaRoutes />} />
        <Route path={`${SPL_PATH}/*`} element={<SplRoutes />} />
        <Route path={`${MANUAL_PATH}/*`} element={<ManualRoutes />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </SplProvider>
  </EngineProvider>
);

export default AppRoutes;
