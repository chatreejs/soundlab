import { Navigate, Route, Routes } from 'react-router-dom';

import { SOUNDCHECK_PATH } from './paths';
import SoundCheckPage from './SoundCheckPage';

/** Mounted at `/sound-check/*` */
const SoundCheckRoutes: React.FC = () => (
  <Routes>
    <Route index element={<SoundCheckPage />} />
    <Route path="*" element={<Navigate to={SOUNDCHECK_PATH} />} />
  </Routes>
);

export default SoundCheckRoutes;
