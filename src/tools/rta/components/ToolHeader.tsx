import { Grid, Menu, Segmented, Tag } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import styled from 'styled-components';

import { useEngineStatus } from '../audio/engineContext';

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 20px;
  margin: -8px 0 24px;
  min-height: 46px;
  border-bottom: 1px solid var(--sl-border);
`;

const ToolName = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--soundlab-primary);
`;

const SubNav = styled(Menu)`
  flex: 1;
  min-width: 0;
  border-bottom: none;
  background: transparent;
`;

export interface IToolPage {
  key: string;
  label: string;
  icon: React.ReactNode;
}

interface IToolHeaderProps {
  icon: React.ReactNode;
  name: string;
  pages?: IToolPage[];
}

/** Shows what is running, since the mic and the signal keep playing when you switch tools */
const RunningTags: React.FC = () => {
  const { mic, signal } = useEngineStatus();
  return (
    <div style={{ marginLeft: 'auto' }}>
      {mic === 'running' && <Tag color="blue">Mic on</Tag>}
      {signal && <Tag color="orange">Signal playing</Tag>}
    </div>
  );
};

/**
 * A tool's name, its page tabs if it has several, and what is running. On a
 * phone the tabs would not fit beside the name, so they get a row of their own.
 */
const ToolHeader: React.FC<IToolHeaderProps> = ({ icon, name, pages }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const narrow = Grid.useBreakpoint().md === false;
  const current = location.pathname.replace(/\/$/, '');

  if (narrow) {
    return (
      <Header style={{ paddingBottom: pages ? 12 : 0 }}>
        <ToolName>
          {icon}
          {name}
        </ToolName>
        <RunningTags />
        {pages && (
          <Segmented
            block
            size="small"
            value={current}
            options={pages.map(({ key, label }) => ({
              value: key,
              label: <span style={{ fontSize: 13 }}>{label}</span>,
            }))}
            onChange={(key) => void navigate(key)}
            style={{ width: '100%' }}
          />
        )}
      </Header>
    );
  }

  return (
    <Header>
      <ToolName>
        {icon}
        {name}
      </ToolName>
      {pages && (
        <SubNav
          mode="horizontal"
          selectedKeys={[current]}
          items={pages.map(({ key, label, icon }) => ({ key, label, icon }))}
          onClick={({ key }) => void navigate(key)}
        />
      )}
      <RunningTags />
    </Header>
  );
};

export default ToolHeader;
