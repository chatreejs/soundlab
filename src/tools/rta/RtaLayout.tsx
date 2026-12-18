import {
  faCamera,
  faChartArea,
  faChartLine,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Outlet } from 'react-router-dom';

import ToolHeader, { IToolPage } from './components/ToolHeader';
import { rtaPath } from './paths';

const PAGES: IToolPage[] = [
  {
    key: rtaPath(),
    label: 'Analyzer',
    icon: <FontAwesomeIcon icon={faChartArea} />,
  },
  {
    key: rtaPath('target'),
    label: 'Target',
    icon: <FontAwesomeIcon icon={faChartLine} />,
  },
  {
    key: rtaPath('snapshots'),
    label: 'Snapshots',
    icon: <FontAwesomeIcon icon={faCamera} />,
  },
];

/** Monitor calibration's header and page tabs */
const RtaLayout: React.FC = () => (
  <>
    <ToolHeader
      icon={<FontAwesomeIcon icon={faSliders} />}
      name="Calibrate Speaker"
      pages={PAGES}
    />
    <Outlet />
  </>
);

export default RtaLayout;
