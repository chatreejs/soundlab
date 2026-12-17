import {
  AimOutlined,
  ExperimentOutlined,
  FieldTimeOutlined,
  LineChartOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Col, Flex, Row } from 'antd';
import { Outlet } from 'react-router-dom';

import MicBar from '../rta/components/MicBar';
import ToolHeader, { IToolPage } from '../rta/components/ToolHeader';
import MeasurementList from './components/MeasurementList';
import SweepPanel from './components/SweepPanel';
import { measurePath } from './paths';

const PAGES: IToolPage[] = [
  { key: measurePath(), label: 'Response', icon: <LineChartOutlined /> },
  {
    key: measurePath('impulse'),
    label: 'Impulse',
    icon: <ThunderboltOutlined />,
  },
  { key: measurePath('rt60'), label: 'RT60', icon: <FieldTimeOutlined /> },
  { key: measurePath('delay'), label: 'Delay', icon: <AimOutlined /> },
];

/** The sweep and the measurements beside every page of the tool */
const MeasureLayout: React.FC = () => (
  <>
    <ToolHeader icon={<ExperimentOutlined />} name="Measure" pages={PAGES} />
    <Flex vertical gap="middle">
      <MicBar />
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={17}>
          <Outlet />
        </Col>
        <Col xs={24} xl={7}>
          <Flex vertical gap="middle">
            <SweepPanel />
            <MeasurementList />
          </Flex>
        </Col>
      </Row>
    </Flex>
  </>
);

export default MeasureLayout;
