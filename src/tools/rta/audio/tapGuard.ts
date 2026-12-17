/**
 * iOS Safari decides whether a tap is a click or only a hover by watching the
 * page for content that appears right after the touch. The live displays
 * change many times a second, so with the mic on Safari often took the first
 * tap as a hover and needed a second tap. The engine holds back frames for a
 * moment around each touch, so nothing on the page changes while Safari
 * watches.
 */

/** Long enough for a tap. A longer touch is a scroll or a press, and the displays keep updating. */
const AFTER_START_MS = 300;
/** Safari sends the click after the finger lifts, and may watch a little longer */
const AFTER_END_MS = 400;

let quietUntil = 0;

const hold = (ms: number) => () => {
  quietUntil = performance.now() + ms;
};

/** True while a tap may be in progress, given a time from performance.now() */
export const isTapQuiet = (now: number): boolean => now < quietUntil;

/** Listens for touches on the whole page. Returns a function that stops listening. */
export const watchTaps = (): (() => void) => {
  const options = { capture: true, passive: true };
  const onStart = hold(AFTER_START_MS);
  const onEnd = hold(AFTER_END_MS);
  window.addEventListener('touchstart', onStart, options);
  window.addEventListener('touchend', onEnd, options);
  window.addEventListener('touchcancel', onEnd, options);
  return () => {
    window.removeEventListener('touchstart', onStart, options);
    window.removeEventListener('touchend', onEnd, options);
    window.removeEventListener('touchcancel', onEnd, options);
  };
};
