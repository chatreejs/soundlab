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

export const supported = Boolean(
  doc.fullscreenEnabled || doc.webkitFullscreenEnabled,
);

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

/** Whether the app is in fullscreen. The component re-renders when that changes. */
export const useFullscreen = (): boolean =>
  useSyncExternalStore(subscribe, isFullscreen);

export const toggleFullscreen = async (): Promise<void> => {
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
