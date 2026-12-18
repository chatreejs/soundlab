import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Switch, Tooltip } from 'antd';

import { setThemeMode, useThemeMode } from '@config';

/** Switches between the light and dark theme, and saves the choice */
const ThemeSwitch: React.FC = () => {
  const dark = useThemeMode() === 'dark';
  return (
    <Tooltip title={dark ? 'Light theme' : 'Dark theme'}>
      <Switch
        checked={dark}
        onChange={(checked) => setThemeMode(checked ? 'dark' : 'light')}
        checkedChildren={<FontAwesomeIcon icon={faMoon} />}
        unCheckedChildren={<FontAwesomeIcon icon={faSun} />}
        aria-label="Dark theme"
      />
    </Tooltip>
  );
};

export default ThemeSwitch;
