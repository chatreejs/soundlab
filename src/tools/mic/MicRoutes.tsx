import { Navigate, Route, Routes } from 'react-router-dom';

import MicCalibrationPage from './MicCalibrationPage';
import { MIC_PATH } from './paths';

/** Mounted at `/mic-calibration/*` */
const MicRoutes: React.FC = () => (
  <Routes>
    <Route index element={<MicCalibrationPage />} />
    <Route path="*" element={<Navigate to={MIC_PATH} />} />
  </Routes>
);

export default MicRoutes;
