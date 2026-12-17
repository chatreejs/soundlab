import { Navigate, Route, Routes } from 'react-router-dom';

import { SPL_PATH } from './paths';
import SplPage from './SplPage';

/** Mounted at `/spl/*` */
const SplRoutes: React.FC = () => (
  <Routes>
    <Route index element={<SplPage />} />
    <Route path="*" element={<Navigate to={SPL_PATH} />} />
  </Routes>
);

export default SplRoutes;
