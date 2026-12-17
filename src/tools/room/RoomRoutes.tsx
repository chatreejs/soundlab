import { Navigate, Route, Routes } from 'react-router-dom';

import { ROOM_PATH } from './paths';
import RoomPage from './RoomPage';

/** Mounted at `/room-modes/*` */
const RoomRoutes: React.FC = () => (
  <Routes>
    <Route index element={<RoomPage />} />
    <Route path="*" element={<Navigate to={ROOM_PATH} />} />
  </Routes>
);

export default RoomRoutes;
