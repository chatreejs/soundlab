import {
  AimOutlined,
  CameraOutlined,
  ControlOutlined,
  FundOutlined,
  LineChartOutlined,
} from '@ant-design/icons';
import { Outlet } from 'react-router-dom';

import ToolHeader, { IToolPage } from './components/ToolHeader';
import { rtaPath } from './paths';

const PAGES: IToolPage[] = [
  { key: rtaPath(), label: 'Analyzer', icon: <FundOutlined /> },
  { key: rtaPath('target'), label: 'Target', icon: <LineChartOutlined /> },
  { key: rtaPath('snapshots'), label: 'Snapshots', icon: <CameraOutlined /> },
  { key: rtaPath('calibration'), label: 'Calibration', icon: <AimOutlined /> },
];

/** Monitor calibration's header and page tabs */
const RtaLayout: React.FC = () => (
  <>
    <ToolHeader
      icon={<ControlOutlined />}
      name="Monitor calibration"
      pages={PAGES}
    />
    <Outlet />
  </>
);

export default RtaLayout;
