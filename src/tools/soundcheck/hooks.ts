import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';

import type { RootState } from '@config';

import { useEngineStatus, useFrameListener } from '../rta/audio/engineContext';
import { useSplListener } from '../spl/audio/splContext';
import { weightingIndex } from '../spl/dsp/levels';
import { RecentMax } from './dsp/gain';
import type { ISoundCheckState } from './slice';

export const useSoundCheckState = (): ISoundCheckState =>
  useSelector((state: RootState) => state.soundcheck);

/** How far back the loudest peak and level look */
export const WINDOW_S = 10;
/** How often the readouts refresh */
const REFRESH_MS = 250;
const A = weightingIndex('A');

/** Live input levels in dBFS, and the loudest of each over the last `WINDOW_S` */
export interface ILiveCheck {
  peakMax: number | null;
  rms: number | null;
  rmsMax: number | null;
  /** The input reached full scale within the window */
  clipped: boolean;
  /** Slow A level from the SPL meter, in dBFS */
  level: number | null;
  levelMax: number | null;
}

const EMPTY: ILiveCheck = {
  peakMax: null,
  rms: null,
  rmsMax: null,
  clipped: false,
  level: null,
  levelMax: null,
};

/**
 * Follows the input for the instrument being checked. Changing `resetKey`,
 * such as picking another instrument, starts the window over, and so does
 * stopping the mic.
 */
export const useLiveCheck = (resetKey: string): [ILiveCheck, () => void] => {
  const micOn = useEngineStatus().mic === 'running';
  const windowMs = WINDOW_S * 1000;
  const peaks = useRef(new RecentMax(windowMs));
  const rmsValues = useRef(new RecentMax(windowMs));
  const clips = useRef(new RecentMax(windowMs));
  const levels = useRef(new RecentMax(windowMs));
  const latest = useRef({
    rms: null as number | null,
    level: null as number | null,
  });
  const lastRefresh = useRef(0);
  const [live, setLive] = useState<ILiveCheck>(EMPTY);

  const reset = useCallback(() => {
    [peaks, rmsValues, clips, levels].forEach((r) => r.current.reset());
    latest.current = { rms: null, level: null };
    setLive(EMPTY);
  }, []);

  useFrameListener((frame) => {
    const now = performance.now();
    peaks.current.add(frame.peak, now);
    rmsValues.current.add(frame.rms, now);
    clips.current.add(frame.clipping ? 1 : null, now);
    latest.current.rms = Number.isFinite(frame.rms) ? frame.rms : null;
    if (now - lastRefresh.current < REFRESH_MS) return;
    lastRefresh.current = now;
    setLive({
      peakMax: peaks.current.max(now),
      rms: latest.current.rms,
      rmsMax: rmsValues.current.max(now),
      clipped: clips.current.max(now) !== null,
      level: latest.current.level,
      levelMax: levels.current.max(now),
    });
  });

  useSplListener((log) => {
    const level = log.value('slow', A);
    latest.current.level =
      level !== null && Number.isFinite(level) ? level : null;
    levels.current.add(level, performance.now());
  });

  // Start over for another instrument, and when the mic starts or stops
  useEffect(() => {
    reset();
  }, [reset, resetKey, micOn]);

  return [live, reset];
};
