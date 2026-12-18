import { faBars, faHouse } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  App as AntApp,
  Button,
  ConfigProvider,
  Drawer,
  Grid,
  Layout,
  Menu,
  MenuProps,
  Spin,
  theme,
} from 'antd';
import { useState } from 'react';
import { Provider } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import styled from 'styled-components';

import { EnvBadge, FullscreenButton, ThemeSwitch } from '@components';
import {
  HEADER_COLOR,
  persistor,
  PRIMARY_COLOR,
  store,
  useThemeMode,
} from '@config';
import AppRoutes from './AppRoutes';
import { SECTIONS, TOOLS, toolsIn } from './tools';
import { EngineProvider, MicControl } from './tools/rta';
import type { ISoundLabTool } from './tools';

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

type NavItem = NonNullable<MenuProps['items']>[number];

const toolItem = (tool: ISoundLabTool): NavItem => ({
  key: tool.path,
  label: tool.name,
  icon: tool.icon,
});

/**
 * Home, the tools under their section titles, then the tools in no section.
 * A collapsed menu has no room for titles, so it shows dividers instead.
 */
const navItems = (collapsed: boolean): NavItem[] => [
  { key: '/', label: 'Home', icon: <FontAwesomeIcon icon={faHouse} /> },
  ...SECTIONS.flatMap(({ key, name }): NavItem[] => {
    const children = toolsIn(key).map(toolItem);
    return collapsed
      ? [{ type: 'divider', key: `${key}-divider` }, ...children]
      : [{ type: 'group', key, label: name, children }];
  }),
  { type: 'divider', key: 'other-divider' },
  ...toolsIn(undefined).map(toolItem),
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
      items={navItems(collapsed && !narrow)}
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
            icon={
              <FontAwesomeIcon
                icon={faBars}
                style={{ color: '#fff', fontSize: 18 }}
              />
            }
            onClick={() => setDrawerOpen(true)}
          />
        )}
        <Brand to="/">
          Sound<span>Lab</span>
        </Brand>
        <EnvBadge />
        <div
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: narrow ? 4 : 12,
          }}
        >
          <MicControl />
          <ThemeSwitch />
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
          <Footer
            style={{ textAlign: 'center', color: 'var(--sl-text-tertiary)' }}
          >
            SoundLab · Levels from a generic mic are estimates. A calibrated
            meter is the reference.
          </Footer>
        </Layout>
      </Layout>
    </Layout>
  );
};

/** Dark surfaces in the header's navy, to match index.css */
const DARK_TOKENS = {
  colorBgLayout: '#0d0f1a',
  colorBgContainer: '#161a2b',
  colorBgElevated: '#1d2236',
  colorBorder: '#33395a',
  colorBorderSecondary: '#262b40',
};

const App: React.FC = () => {
  const dark = useThemeMode() === 'dark';
  return (
    <ConfigProvider
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: PRIMARY_COLOR,
          fontFamily: 'Outfit, sans-serif',
          borderRadius: 8,
          ...(dark ? DARK_TOKENS : {}),
        },
        components: {
          Layout: {
            headerBg: HEADER_COLOR,
            siderBg: HEADER_COLOR,
            triggerBg: '#0e1226',
            bodyBg: 'var(--sl-bg)',
            footerBg: 'var(--sl-bg)',
          },
          Menu: { darkItemBg: 'transparent', darkSubMenuItemBg: 'transparent' },
        },
      }}
    >
      <Provider store={store}>
        <PersistGate loading={<Spin fullscreen />} persistor={persistor}>
          <AntApp>
            {/* One audio engine for every tool and the header, so the mic
                stays on when switching */}
            <EngineProvider>
              <AppLayout />
            </EngineProvider>
          </AntApp>
        </PersistGate>
      </Provider>
    </ConfigProvider>
  );
};

export default App;
