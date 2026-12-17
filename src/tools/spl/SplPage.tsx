import { DashboardOutlined } from '@ant-design/icons';
import { Alert, Col, Flex, Row } from 'antd';
import { Link } from 'react-router-dom';

import MicBar from '../rta/components/MicBar';
import ToolHeader from '../rta/components/ToolHeader';
import { useDisplayUnit } from '../rta/hooks';
import { rtaPath } from '../rta/paths';
import { useSplStatus } from './audio/splContext';
import HistoryCharts from './components/HistoryCharts';
import MeterTile from './components/MeterTile';
import SplControls from './components/SplControls';
import { useSplState } from './hooks';

/**
 * The sound level meter: three big readouts, a clock with the log's controls,
 * then the Leq and level history with statistics.
 */
const SplPage: React.FC = () => {
  const { tiles } = useSplState();
  const { calibrated } = useDisplayUnit();
  const { error } = useSplStatus();

  return (
    <>
      <ToolHeader icon={<DashboardOutlined />} name="SPL meter" />
      <Flex vertical gap="middle">
        <MicBar meter={false} />
        {error && <Alert type="error" showIcon message={error} />}
        {!calibrated && (
          <Alert
            type="warning"
            showIcon
            message={
              <>
                Levels are in dBFS until you calibrate the mic, and the limit
                colors are off.{' '}
                <Link to={rtaPath('calibration')}>Calibrate</Link>
              </>
            }
          />
        )}
        <Row gutter={[16, 16]}>
          {tiles.map((_, index) => (
            <Col key={index} xs={24} md={12} xl={6}>
              <MeterTile index={index} />
            </Col>
          ))}
          <Col xs={24} md={12} xl={6}>
            <SplControls />
          </Col>
        </Row>
        <HistoryCharts />
      </Flex>
    </>
  );
};

export default SplPage;
