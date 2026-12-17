import { Flex, Tooltip, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import styled, { css } from 'styled-components';

import { formatDb } from '@utils';

import { useEngineStatus, useFrameListener } from '../audio/engineContext';

const { Text } = Typography;

/** The meter spans this many dB below full scale */
const METER_MIN = -60;
const TICKS = [-60, -48, -36, -24, -18, -12, -6, 0];
/** Where the green zone ends and the red one starts */
const YELLOW_FROM = -18;
const RED_FROM = -6;
/** Peak hold waits, then falls at this rate */
const HOLD_MS = 1500;
const FALL_DB_PER_S = 20;
/** Numbers change slower than the bars so they can be read */
const TEXT_INTERVAL_MS = 250;
const TRACK_COLOR = '#1f2330';
const SEGMENT = `${100 / 40}%`;

/** How far along the meter a level sits, from 0 to 100 */
const position = (db: number): number =>
  Math.min(100, Math.max(0, ((db - METER_MIN) / -METER_MIN) * 100));

const zones = (direction: string) => `linear-gradient(${direction},
  #00b894 0%, #00b894 ${position(YELLOW_FROM)}%,
  #f2a600 ${position(YELLOW_FROM)}%, #f2a600 ${position(RED_FROM)}%,
  #ec4647 ${position(RED_FROM)}%, #ec4647 100%)`;

const segments = (direction: string) => `repeating-linear-gradient(${direction},
  transparent 0, transparent calc(${SEGMENT} - 1px),
  ${TRACK_COLOR} calc(${SEGMENT} - 1px), ${TRACK_COLOR} ${SEGMENT})`;

/** Uncovers a bar from its zero end up to a level */
const clipTo = (db: number, vertical: boolean): string => {
  const hidden = 100 - position(db);
  return vertical ? `inset(${hidden}% 0 0 0)` : `inset(0 ${hidden}% 0 0)`;
};

interface IOrientation {
  $vertical: boolean;
}

const Track = styled.div<IOrientation>`
  position: relative;
  overflow: hidden;
  border-radius: 3px;
  background: ${TRACK_COLOR};
  ${({ $vertical }) =>
    $vertical
      ? css`
          width: 28px;
          height: 100%;
        `
      : css`
          height: 18px;
        `}
`;

const Fill = styled.div<IOrientation & { $opacity: number }>`
  position: absolute;
  inset: 0;
  background: ${({ $vertical }) => zones($vertical ? 'to top' : 'to right')};
  opacity: ${({ $opacity }) => $opacity};
  clip-path: ${({ $vertical }) => clipTo(-Infinity, $vertical)};
  transition: clip-path 60ms linear;
`;

/** LED-style segments, with a thin dark gap every 1.5 dB */
const Segments = styled.div<IOrientation>`
  position: absolute;
  inset: 0;
  background: ${({ $vertical }) => segments($vertical ? 'to top' : 'to right')};
`;

// Hidden by its color, not by opacity or display. iOS Safari treats an element
// that turns visible right after a tap as a hover menu and drops the click.
const HoldMarker = styled.div<IOrientation>`
  position: absolute;
  background: transparent;
  ${({ $vertical }) =>
    $vertical
      ? css`
          left: 0;
          right: 0;
          height: 2px;
          margin-bottom: -1px;
          bottom: 0;
        `
      : css`
          top: 0;
          bottom: 0;
          width: 2px;
          margin-left: -1px;
          left: 0;
        `}
`;

const Scale = styled.div<IOrientation>`
  position: relative;
  font-size: 11px;
  color: var(--sl-text-tertiary);
  font-variant-numeric: tabular-nums;
  ${({ $vertical }) =>
    $vertical
      ? css`
          width: 44px;
          height: 100%;
        `
      : css`
          height: 16px;
        `}
`;

const Tick = styled.span<IOrientation>`
  position: absolute;
  white-space: nowrap;
  ${({ $vertical }) =>
    $vertical
      ? css`
          left: 6px;
          transform: translateY(50%);
          &:first-child {
            transform: none;
          }
          &:last-child {
            transform: translateY(100%);
          }
        `
      : css`
          top: 2px;
          transform: translateX(-50%);
          &:first-child {
            transform: none;
          }
          &:last-child {
            transform: translateX(-100%);
          }
        `}
`;

const Readout = styled.div`
  min-width: 92px;
  line-height: 1.2;
`;

const Value = styled.span`
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`;

const ClipLight = styled.button<{ $on: boolean }>`
  width: 52px;
  height: 36px;
  border-radius: 4px;
  border: 1px solid
    ${({ $on }) => ($on ? '#ec4647' : 'var(--sl-border-strong)')};
  background: ${({ $on }) => ($on ? '#ec4647' : 'var(--sl-fill)')};
  color: ${({ $on }) => ($on ? '#ffffff' : 'var(--sl-text-disabled)')};
  font-weight: 700;
  letter-spacing: 0.5px;
  cursor: ${({ $on }) => ($on ? 'pointer' : 'default')};
  box-shadow: ${({ $on }) => ($on ? '0 0 8px rgba(236, 70, 71, 0.6)' : 'none')};
`;

const formatLevel = (db: number): string =>
  db <= METER_MIN - 40 ? '−∞' : formatDb(db);

interface ILevelMeterProps {
  /** Stands the bar up, for a narrow column. It fills its parent's height. */
  vertical?: boolean;
}

/**
 * A broadband input meter in dBFS, like a mixer's. The solid bar is RMS
 * (fast, 125 ms), the pale bar is the sample peak, and the white line holds
 * the highest peak for 1.5 s. The clip light turns on when the input reaches
 * full scale and stays on until the user clicks it.
 */
const LevelMeter: React.FC<ILevelMeterProps> = ({ vertical = false }) => {
  const running = useEngineStatus().mic === 'running';
  const rmsFill = useRef<HTMLDivElement>(null);
  const peakFill = useRef<HTMLDivElement>(null);
  const holdMarker = useRef<HTMLDivElement>(null);
  const rmsText = useRef<HTMLSpanElement>(null);
  const peakText = useRef<HTMLSpanElement>(null);
  const hold = useRef({ db: -Infinity, at: 0, last: 0 });
  const lastText = useRef(0);
  const clipped = useRef(false);
  const [clip, setClip] = useState(false);

  const resetHold = () => {
    hold.current = { db: -Infinity, at: 0, last: 0 };
  };

  // Write bars and numbers straight to the DOM. Rendering this component 20
  // times a second would cost more than it needs to.
  const show = (rms: number, peak: number, now: number) => {
    const h = hold.current;
    if (peak >= h.db) {
      h.db = peak;
      h.at = now;
    } else if (now - h.at > HOLD_MS) {
      h.db = Math.max(peak, h.db - (FALL_DB_PER_S * (now - h.last)) / 1000);
    }
    h.last = now;

    if (rmsFill.current) rmsFill.current.style.clipPath = clipTo(rms, vertical);
    if (peakFill.current) {
      peakFill.current.style.clipPath = clipTo(peak, vertical);
    }
    if (holdMarker.current) {
      const style = holdMarker.current.style;
      style[vertical ? 'bottom' : 'left'] = `${position(h.db)}%`;
      style.background = h.db > METER_MIN ? '#ffffff' : 'transparent';
    }
    if (now - lastText.current >= TEXT_INTERVAL_MS) {
      lastText.current = now;
      if (rmsText.current) rmsText.current.textContent = formatLevel(rms);
      if (peakText.current) peakText.current.textContent = formatLevel(h.db);
    }
  };

  useFrameListener((frame) => {
    if (!running) return;
    show(frame.rms, frame.peak, performance.now());
    if (frame.clipping && !clipped.current) {
      clipped.current = true;
      setClip(true);
    }
  });

  // Empty the meter when the mic stops
  useEffect(() => {
    if (running) return;
    resetHold();
    lastText.current = 0;
    show(-Infinity, -Infinity, performance.now());
    // `show` only writes to refs; `vertical` is the one prop it reads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, vertical]);

  const clearClip = () => {
    clipped.current = false;
    setClip(false);
    resetHold();
  };

  const bar = (
    <Track
      $vertical={vertical}
      role="meter"
      aria-label="Input level, dBFS"
      aria-valuemin={METER_MIN}
      aria-valuemax={0}
    >
      <Fill $vertical={vertical} $opacity={0.18} style={{ clipPath: 'none' }} />
      <Fill ref={peakFill} $vertical={vertical} $opacity={0.45} />
      <Fill ref={rmsFill} $vertical={vertical} $opacity={1} />
      <Segments $vertical={vertical} />
      <HoldMarker ref={holdMarker} $vertical={vertical} />
    </Track>
  );

  const scale = (
    <Scale $vertical={vertical}>
      {TICKS.map((db) => (
        <Tick
          key={db}
          $vertical={vertical}
          style={{ [vertical ? 'bottom' : 'left']: `${position(db)}%` }}
        >
          {formatDb(db, 0)}
        </Tick>
      ))}
    </Scale>
  );

  const readouts = (
    <>
      <Readout>
        <Text type="secondary" style={{ fontSize: 12 }}>
          RMS
        </Text>
        <div>
          <Value ref={rmsText}>–</Value> <Text type="secondary">dBFS</Text>
        </div>
      </Readout>
      <Readout>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Peak hold
        </Text>
        <div>
          <Value ref={peakText}>–</Value> <Text type="secondary">dBFS</Text>
        </div>
      </Readout>
    </>
  );

  const clipLight = (
    <Tooltip
      title={
        clip
          ? 'The input reached full scale. Turn down the noise or the mic gain, then click to clear.'
          : 'Lights when the input reaches full scale, and stays on until clicked'
      }
    >
      <ClipLight
        type="button"
        $on={clip}
        aria-pressed={clip}
        aria-label={clip ? 'Clipped, click to clear' : 'No clipping'}
        onClick={clearClip}
      >
        CLIP
      </ClipLight>
    </Tooltip>
  );

  if (vertical) {
    return (
      <Flex vertical align="center" gap="middle" style={{ height: '100%' }}>
        {clipLight}
        <Flex style={{ flex: 1, minHeight: 120 }}>
          {bar}
          {scale}
        </Flex>
        <Flex vertical gap="small">
          {readouts}
        </Flex>
      </Flex>
    );
  }

  return (
    <Flex gap="middle" align="center" wrap>
      <div style={{ flex: '1 1 320px', minWidth: 240 }}>
        {bar}
        {scale}
      </div>
      {readouts}
      {clipLight}
    </Flex>
  );
};

export default LevelMeter;
