import { Navigate, Route, Routes } from 'react-router-dom';

import EqPage from './EqPage';
import { EQ_PATH } from './paths';

/** Mounted at `/eq-suggestions/*` */
const EqRoutes: React.FC = () => (
  <Routes>
    <Route index element={<EqPage />} />
    <Route path="*" element={<Navigate to={EQ_PATH} />} />
  </Routes>
);

export default EqRoutes;
