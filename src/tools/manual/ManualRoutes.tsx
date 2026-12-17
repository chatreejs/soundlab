import { Navigate, Route, Routes } from 'react-router-dom';

import Manual from './Manual';
import { MANUAL_PATH } from './paths';

/** Mounted at `/manual/*` */
const ManualRoutes: React.FC = () => (
  <Routes>
    <Route index element={<Manual />} />
    <Route path="*" element={<Navigate to={MANUAL_PATH} />} />
  </Routes>
);

export default ManualRoutes;
