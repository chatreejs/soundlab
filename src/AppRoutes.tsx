import { Navigate, Route, Routes } from 'react-router-dom';

import { EQ_PATH, EqRoutes } from './tools/eq';
import { MANUAL_PATH, ManualRoutes } from './tools/manual';
import { MEASURE_PATH, MeasureProvider, MeasureRoutes } from './tools/measure';
import { MIC_PATH, MicRoutes } from './tools/mic';
import { MONITOR_PATH, MonitorRoutes } from './tools/monitor';
import { CALIBRATION_TOOL_PATH, RtaRoutes } from './tools/rta';
import { NOISE_PATH, NoiseRoutes } from './tools/noise';
import { PLACEMENT_PATH, PlacementRoutes } from './tools/placement';
import { ROOM_PATH, RoomRoutes } from './tools/room';
import { SOUNDCHECK_PATH, SoundCheckRoutes } from './tools/soundcheck';
import { SPL_PATH, SplProvider, SplRoutes } from './tools/spl';
import Home from './views/home/Home';

/**
 * One SPL meter for every tool, so its log keeps running, and one sweep
 * measurer, so its measurements last until the page reloads. The audio engine is in `App`, around
 * the header's mic controls.
 */
const AppRoutes: React.FC = () => (
  <SplProvider>
    <MeasureProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path={`${MONITOR_PATH}/*`} element={<MonitorRoutes />} />
        <Route path={`${CALIBRATION_TOOL_PATH}/*`} element={<RtaRoutes />} />
        <Route path={`${SPL_PATH}/*`} element={<SplRoutes />} />
        <Route path={`${MIC_PATH}/*`} element={<MicRoutes />} />
        <Route path={`${MEASURE_PATH}/*`} element={<MeasureRoutes />} />
        <Route path={`${EQ_PATH}/*`} element={<EqRoutes />} />
        <Route path={`${ROOM_PATH}/*`} element={<RoomRoutes />} />
        <Route path={`${PLACEMENT_PATH}/*`} element={<PlacementRoutes />} />
        <Route path={`${NOISE_PATH}/*`} element={<NoiseRoutes />} />
        <Route path={`${SOUNDCHECK_PATH}/*`} element={<SoundCheckRoutes />} />
        <Route path={`${MANUAL_PATH}/*`} element={<ManualRoutes />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </MeasureProvider>
  </SplProvider>
);

export default AppRoutes;
