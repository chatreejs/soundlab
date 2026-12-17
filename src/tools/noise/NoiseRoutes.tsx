import { Navigate, Route, Routes } from 'react-router-dom';

import NoisePage from './NoisePage';
import { NOISE_PATH } from './paths';

/** Mounted at `/noise-rating/*` */
const NoiseRoutes: React.FC = () => (
  <Routes>
    <Route index element={<NoisePage />} />
    <Route path="*" element={<Navigate to={NOISE_PATH} />} />
  </Routes>
);

export default NoiseRoutes;
