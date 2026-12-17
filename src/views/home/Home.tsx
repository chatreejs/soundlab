import { ExperimentOutlined, RightOutlined } from '@ant-design/icons';
import { Card, Col, Row, Space, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';

import { TOOLS } from '../../tools';

const { Title, Text, Paragraph } = Typography;

const ToolIcon = styled.div<{ $muted?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  font-size: 22px;
  color: ${({ $muted }) =>
    $muted ? 'var(--sl-text-tertiary)' : 'var(--soundlab-primary)'};
  background: ${({ $muted }) => ($muted ? 'var(--sl-fill)' : 'var(--sl-accent-bg)')};
`;

const ToolCard = styled(Card)`
  height: 100%;
  cursor: pointer;
`;

const Home: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={2} style={{ marginBottom: 4 }}>
          SoundLab
        </Title>
        <Text type="secondary">
          Audio measurement tools. Your audio and data stay in this browser.
        </Text>
      </div>
      <Row gutter={[16, 16]}>
        {TOOLS.map((tool) => (
          <Col key={tool.key} xs={24} md={12} xl={8}>
            <ToolCard hoverable onClick={() => void navigate(tool.path)}>
              <Space align="start" size="middle">
                <ToolIcon>{tool.icon}</ToolIcon>
                <div>
                  <Title level={4} style={{ margin: 0 }}>
                    {tool.name} <RightOutlined style={{ fontSize: 14 }} />
                  </Title>
                  <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
                    {tool.description}
                  </Paragraph>
                </div>
              </Space>
            </ToolCard>
          </Col>
        ))}
        <Col xs={24} md={12} xl={8}>
          <Card style={{ height: '100%', borderStyle: 'dashed' }}>
            <Space align="start" size="middle">
              <ToolIcon $muted>
                <ExperimentOutlined />
              </ToolIcon>
              <div>
                <Title level={4} type="secondary" style={{ margin: 0 }}>
                  More tools coming
                </Title>
                <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
                  New audio tools will show up here.
                </Paragraph>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>
    </Space>
  );
};

export default Home;
