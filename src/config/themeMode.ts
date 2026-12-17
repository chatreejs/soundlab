import { useSyncExternalStore } from 'react';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'soundlab-theme';
const listeners = new Set<() => void>();

const hasDocument = typeof document !== 'undefined';

/** The saved choice, or the system's setting on a first visit */
const initialMode = (): ThemeMode => {
  if (!hasDocument) return 'light';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

let mode = initialMode();

/**
 * Switches the CSS variables in index.css with `data-theme`, and Highcharts'
 * adaptive theme with its class on the body. A class on the root element
 * would not override that theme's own `prefers-color-scheme` rule.
 */
const apply = () => {
  if (!hasDocument) return;
  document.documentElement.dataset.theme = mode;
  document.body.classList.toggle('highcharts-dark', mode === 'dark');
  document.body.classList.toggle('highcharts-light', mode === 'light');
};
apply();

export const getThemeMode = (): ThemeMode => mode;

export const setThemeMode = (next: ThemeMode): void => {
  mode = next;
  localStorage.setItem(STORAGE_KEY, next);
  apply();
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useThemeMode = (): ThemeMode =>
  useSyncExternalStore(subscribe, getThemeMode);
