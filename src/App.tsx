import { HomeOutlined, MenuOutlined } from '@ant-design/icons';
import {
  App as AntApp,
  Button,
  ConfigProvider,
  Drawer,
  Grid,
  Layout,
  Menu,
  Spin,
} from 'antd';
import { useState } from 'react';
import { Provider } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import styled from 'styled-components';

import { FullscreenButton } from '@components';
import { HEADER_COLOR, persistor, PRIMARY_COLOR, store } from '@config';
import AppRoutes from './AppRoutes';
import { TOOLS } from './tools';

const { Header, Sider, Content, Footer } = Layout;

const HEADER_HEIGHT = 64;

const Brand = styled(Link)`
  color: #fff;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.2px;
  white-space: nowrap;

  &:hover {
    color: #fff;
  }

  span {
    color: #8fa6ff;
  }
`;

const SideNav = styled(Sider)`
  position: sticky !important;
  top: ${HEADER_HEIGHT}px;
  height: calc(100vh - ${HEADER_HEIGHT}px);
  overflow: auto;
  z-index: 10;
`;

const Main = styled(Content)`
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px;

  @media (max-width: 576px) {
    padding: 16px 12px;
  }
`;

const NAV_ITEMS = [
  { key: '/', label: 'Home', icon: <HomeOutlined /> },
  ...TOOLS.map((tool) => ({
    key: tool.path,
    label: tool.name,
    icon: tool.icon,
  })),
];

const AppLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTool = TOOLS.find(
    (tool) =>
      location.pathname === tool.path ||
      location.pathname.startsWith(`${tool.path}/`),
  );

  const screens = Grid.useBreakpoint();
  // Every breakpoint is undefined before the first measurement, so assume a wide screen
  const narrow = screens.lg === false;
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navMenu = (
    <Menu
      theme="dark"
      mode="inline"
      selectedKeys={[activeTool?.path ?? location.pathname]}
      items={NAV_ITEMS}
      onClick={({ key }) => {
        void navigate(key);
        setDrawerOpen(false);
      }}
      style={{ paddingTop: 8 }}
    />
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 11,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          height: HEADER_HEIGHT,
          paddingInline: narrow ? 12 : 24,
        }}
      >
        {narrow && (
          <Button
            type="text"
            aria-label="Open menu"
            icon={<MenuOutlined style={{ color: '#fff', fontSize: 18 }} />}
            onClick={() => setDrawerOpen(true)}
          />
        )}
        <Brand to="/">
          Sound<span>Lab</span>
        </Brand>
        <div style={{ marginLeft: 'auto' }}>
          <FullscreenButton />
        </div>
      </Header>
      <Layout>
        {narrow ? (
          <Drawer
            placement="left"
            width={240}
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            closable={false}
            styles={{ body: { padding: 0, background: HEADER_COLOR } }}
          >
            {navMenu}
          </Drawer>
        ) : (
          <SideNav
            width={220}
            collapsedWidth={72}
            collapsible
            collapsed={collapsed}
            onCollapse={setCollapsed}
          >
            {navMenu}
          </SideNav>
        )}
        <Layout>
          <Main>
            <AppRoutes />
          </Main>
          <Footer style={{ textAlign: 'center', color: '#8c8c8c' }}>
            SoundLab · Levels from a generic mic are estimates. A calibrated
            meter is the reference.
          </Footer>
        </Layout>
      </Layout>
    </Layout>
  );
};

const App: React.FC = () => (
  <ConfigProvider
    theme={{
      token: {
        colorPrimary: PRIMARY_COLOR,
        fontFamily: 'Outfit, sans-serif',
        borderRadius: 8,
      },
      components: {
        Layout: {
          headerBg: HEADER_COLOR,
          siderBg: HEADER_COLOR,
          triggerBg: '#0e1226',
          bodyBg: '#f5f7fa',
        },
        Menu: { darkItemBg: 'transparent', darkSubMenuItemBg: 'transparent' },
      },
    }}
  >
    <Provider store={store}>
      <PersistGate loading={<Spin fullscreen />} persistor={persistor}>
        <AntApp>
          <AppLayout />
        </AntApp>
      </PersistGate>
    </Provider>
  </ConfigProvider>
);

export default App;
