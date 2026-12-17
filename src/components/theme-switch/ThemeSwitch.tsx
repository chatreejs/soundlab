import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { Switch, Tooltip } from 'antd';

import { setThemeMode, useThemeMode } from '@config';

/** Switches between the light and dark theme. The choice is saved. */
const ThemeSwitch: React.FC = () => {
  const dark = useThemeMode() === 'dark';
  return (
    <Tooltip title={dark ? 'Light theme' : 'Dark theme'}>
      <Switch
        checked={dark}
        onChange={(checked) => setThemeMode(checked ? 'dark' : 'light')}
        checkedChildren={<MoonOutlined />}
        unCheckedChildren={<SunOutlined />}
        aria-label="Dark theme"
      />
    </Tooltip>
  );
};

export default ThemeSwitch;
