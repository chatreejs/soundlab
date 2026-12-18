import { Navigate, Route, Routes } from 'react-router-dom';

import { PLACEMENT_PATH } from './paths';
import PlacementPage from './PlacementPage';

/** Mounted at `/speaker-placement/*` */
const PlacementRoutes: React.FC = () => (
  <Routes>
    <Route index element={<PlacementPage />} />
    <Route path="*" element={<Navigate to={PLACEMENT_PATH} />} />
  </Routes>
);

export default PlacementRoutes;
