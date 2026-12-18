import { Navigate, Route, Routes } from 'react-router-dom';

import { MANUAL_PATH, ManualRoutes } from './tools/manual';
import { MEASURE_PATH, MeasureProvider, MeasureRoutes } from './tools/measure';
import { MIC_PATH, MicRoutes } from './tools/mic';
import { MONITOR_PATH, MonitorRoutes } from './tools/monitor';
import { CALIBRATION_TOOL_PATH, EngineProvider, RtaRoutes } from './tools/rta';
import { NOISE_PATH, NoiseRoutes } from './tools/noise';
import { ROOM_PATH, RoomRoutes } from './tools/room';
import { SPL_PATH, SplProvider, SplRoutes } from './tools/spl';
import Home from './views/home/Home';

/**
 * One audio engine for every tool, so the mic stays on when switching, one
 * SPL meter, so its log keeps running, and one sweep measurer, so its
 * measurements stay
 */
const AppRoutes: React.FC = () => (
  <EngineProvider>
    <SplProvider>
      <MeasureProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path={`${MONITOR_PATH}/*`} element={<MonitorRoutes />} />
          <Route path={`${CALIBRATION_TOOL_PATH}/*`} element={<RtaRoutes />} />
          <Route path={`${SPL_PATH}/*`} element={<SplRoutes />} />
          <Route path={`${MIC_PATH}/*`} element={<MicRoutes />} />
          <Route path={`${MEASURE_PATH}/*`} element={<MeasureRoutes />} />
          <Route path={`${ROOM_PATH}/*`} element={<RoomRoutes />} />
          <Route path={`${NOISE_PATH}/*`} element={<NoiseRoutes />} />
          <Route path={`${MANUAL_PATH}/*`} element={<ManualRoutes />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </MeasureProvider>
    </SplProvider>
  </EngineProvider>
);

export default AppRoutes;
