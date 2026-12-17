import { Card, Col, Row, Space } from 'antd';

import LiveStats from '../components/LiveStats';
import MicBar from '../components/MicBar';
import SignalGenerator from '../components/SignalGenerator';
import SnapshotPanel from '../components/SnapshotPanel';
import SpectrumPanel from '../components/SpectrumPanel';

const Analyzer: React.FC = () => (
  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
    <MicBar />
    <LiveStats />
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={18}>
        <Card size="small" title="Spectrum">
          <SpectrumPanel />
        </Card>
      </Col>
      <Col xs={24} xl={6}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <SignalGenerator />
          <SnapshotPanel />
        </Space>
      </Col>
    </Row>
  </Space>
);

export default Analyzer;
