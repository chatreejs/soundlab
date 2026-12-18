import { faCompress, faExpand } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Tooltip } from 'antd';
import { useSyncExternalStore } from 'react';

/** Safari on iPad still names the Fullscreen API with a webkit prefix */
interface IWebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface IWebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const doc = document as IWebkitDocument;

const supported = Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);

const isFullscreen = (): boolean =>
  Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);

const subscribe = (onChange: () => void): (() => void) => {
  document.addEventListener('fullscreenchange', onChange);
  document.addEventListener('webkitfullscreenchange', onChange);
  return () => {
    document.removeEventListener('fullscreenchange', onChange);
    document.removeEventListener('webkitfullscreenchange', onChange);
  };
};

const toggle = async (): Promise<void> => {
  try {
    if (isFullscreen()) {
      await (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
    } else {
      const root = document.documentElement as IWebkitElement;
      await (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.());
    }
  } catch {
    // The browser refused, for example without a user gesture. Nothing to do.
  }
};

/**
 * Puts the whole app in fullscreen and back, for a meter on a spare screen.
 * Hidden where the browser has no Fullscreen API, such as Safari on iPhone.
 */
const FullscreenButton: React.FC = () => {
  const fullscreen = useSyncExternalStore(subscribe, isFullscreen);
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
        onClick={() => void toggle()}
      />
    </Tooltip>
  );
};

export default FullscreenButton;
