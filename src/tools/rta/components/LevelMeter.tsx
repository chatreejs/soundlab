import { Flex, Tooltip, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import styled, { css } from 'styled-components';

import { formatDb } from '@utils';

import { useEngineStatus, useFrameListener } from '../audio/engineContext';

const { Text } = Typography;

/** The meter spans this many dB below full scale */
const METER_MIN = -60;
/**
 * As on a mixer's meter, the top 36 dB take 80 % of the bar, because levels
 * are set there. The scale below −36 dB is compressed.
 */
const SCALE: [db: number, at: number][] = [
  [METER_MIN, 0],
  [-36, 20],
  [0, 100],
];
const MAJOR_TICKS = [0, -6, -12, -18, -24, -30, -36, -48, -60];
const MINOR_TICKS = [-3, -9, -15, -21, -27, -33, -42, -54];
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
const position = (db: number): number => {
  if (!(db > METER_MIN)) return 0;
  if (db >= 0) return 100;
  const i = SCALE.findIndex(([edge]) => db < edge);
  const [db0, at0] = SCALE[i - 1];
  const [db1, at1] = SCALE[i];
  return at0 + ((db - db0) / (db1 - db0)) * (at1 - at0);
};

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
  border: 1px solid var(--sl-meter-border);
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

/** The scale beside a vertical bar, and the gap that centers the bar */
const SCALE_WIDTH = 40;

const Scale = styled.div<IOrientation>`
  position: relative;
  flex-shrink: 0;
  font-size: 11px;
  color: var(--sl-text-tertiary);
  font-variant-numeric: tabular-nums;
  ${({ $vertical }) =>
    $vertical
      ? css`
          width: ${SCALE_WIDTH}px;
          height: 100%;
        `
      : css`
          height: 20px;
        `}
`;

/** A tick mark: a dash beside a vertical bar, a stroke under a horizontal one */
const Mark = styled.div<IOrientation & { $major: boolean }>`
  position: absolute;
  background: currentColor;
  opacity: ${({ $major }) => ($major ? 0.9 : 0.6)};
  ${({ $vertical, $major }) =>
    $vertical
      ? css`
          left: 3px;
          width: ${$major ? 6 : 3}px;
          height: 1px;
          transform: translateY(50%);
        `
      : css`
          top: 2px;
          width: 1px;
          height: ${$major ? 5 : 3}px;
        `}
`;

const Label = styled.span<IOrientation>`
  position: absolute;
  white-space: nowrap;
  line-height: 1;
  ${({ $vertical }) =>
    $vertical
      ? css`
          left: 13px;
          transform: translateY(50%);
        `
      : css`
          top: 8px;
          transform: translateX(-50%);
          &:first-of-type {
            transform: translateX(-100%);
          }
          &:last-of-type {
            transform: none;
          }
        `}
`;

const Readout = styled.div<{ $center?: boolean }>`
  min-width: 92px;
  line-height: 1.2;
  text-align: ${({ $center }) => ($center ? 'center' : 'left')};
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

  const at = (db: number) => ({
    [vertical ? 'bottom' : 'left']: `${position(db)}%`,
  });
  const scale = (
    <Scale $vertical={vertical} aria-hidden>
      {MINOR_TICKS.map((db) => (
        <Mark key={db} $vertical={vertical} $major={false} style={at(db)} />
      ))}
      {MAJOR_TICKS.map((db) => (
        <Mark key={db} $vertical={vertical} $major style={at(db)} />
      ))}
      {MAJOR_TICKS.map((db) => (
        <Label key={db} $vertical={vertical} style={at(db)}>
          {formatDb(db, 0)}
        </Label>
      ))}
    </Scale>
  );

  const readouts = (
    <>
      <Readout $center={vertical}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          RMS
        </Text>
        <div>
          <Value ref={rmsText}>–</Value> <Text type="secondary">dBFS</Text>
        </div>
      </Readout>
      <Readout $center={vertical}>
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
          ? 'The input reached full scale. Turn down the signal or the mic gain, then click to clear.'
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
        {/* A gap as wide as the scale keeps the bar in the middle */}
        <Flex style={{ flex: 1, minHeight: 120 }}>
          <div style={{ width: SCALE_WIDTH, flexShrink: 0 }} />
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
