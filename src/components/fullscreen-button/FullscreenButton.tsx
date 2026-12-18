import { faCompress, faExpand } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Tooltip } from 'antd';
import { supported, toggleFullscreen, useFullscreen } from './fullscreen';

/**
 * Puts the whole app in fullscreen and back, for a meter on a spare screen.
 * Hidden where the browser has no Fullscreen API, such as Safari on iPhone.
 */
const FullscreenButton: React.FC = () => {
  const fullscreen = useFullscreen();
  if (!supported) return null;

  const label = fullscreen ? 'Exit fullscreen' : 'Fullscreen';
  return (
    <Tooltip title={`${label} (Esc to exit)`} placement="bottomRight">
      <Button
        type="text"
        aria-label={label}
        aria-pressed={fullscreen}
        icon={
          fullscreen ? (
            <FontAwesomeIcon
              icon={faCompress}
              style={{ color: '#fff', fontSize: 18 }}
            />
          ) : (
            <FontAwesomeIcon
              icon={faExpand}
              style={{ color: '#fff', fontSize: 18 }}
            />
          )
        }
        onClick={() => void toggleFullscreen()}
      />
    </Tooltip>
  );
};

export default FullscreenButton;
