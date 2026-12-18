import { Flex, Tag, Typography } from 'antd';
import styled from 'styled-components';

import { formatDb } from '@utils';

import { useEngineStatus, useFrameValue } from '../../rta/audio/engineContext';
import {
  GOOD_RMS_MAX,
  GOOD_RMS_MIN,
  LevelAdvice,
  levelAdvice,
} from '../../rta/levelAdvice';

const { Text } = Typography;

/** The bar's span in dBFS */
const LOW = -70;
const HIGH = 0;
/** Peaks above this are too close to clipping, as in `levelAdvice` */
const CLIP_ZONE = -3;
const TICKS = [-70, -60, -50, -40, -30, -20, -10, 0];

const at = (db: number): number =>
  Math.min(100, Math.max(0, ((db - LOW) / (HIGH - LOW)) * 100));

const Track = styled.div`
  position: relative;
  height: 22px;
  border-radius: 2px;
  border: 1px solid var(--sl-meter-border);
  overflow: hidden;
  background: var(--sl-fill-strong);
`;

const Zone = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
`;

const Fill = styled.div`
  position: absolute;
  top: 5px;
  bottom: 5px;
  left: 0;
  border-radius: 1px;
  transition: width 120ms linear;
`;

const PeakMark = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--sl-text);
`;

const Scale = styled.div`
  position: relative;
  height: 16px;
  font-size: 11px;
  color: var(--sl-text-tertiary);
  font-variant-numeric: tabular-nums;

  span {
    position: absolute;
    transform: translateX(-50%);
  }

  span:first-child {
    transform: none;
  }

  span:last-child {
    transform: translateX(-100%);
  }
`;

const GoodLabel = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--sl-zone-ok);
  pointer-events: none;
`;

interface IVerdict {
  label: string;
  color: string;
  tag: string;
  advice: string;
}

const verdict = (advice: LevelAdvice): IVerdict => {
  switch (advice.kind) {
    case 'clipping':
      return {
        label: 'Too loud',
        color: 'var(--sl-zone-over)',
        tag: 'error',
        advice:
          'The mic is overloaded. Turn the computer’s mic volume down a lot, about half, then click the CLIP light to clear it.',
      };
    case 'too-loud':
      return {
        label: 'Too loud',
        color: 'var(--sl-zone-near)',
        tag: 'warning',
        advice: `Turn the computer’s mic volume down by about ${advice.change} dB.`,
      };
    case 'too-quiet':
      return {
        label: 'Too quiet',
        color: 'var(--sl-zone-near)',
        tag: 'warning',
        advice: `Turn the computer’s mic volume up by about ${advice.change} dB. If it is already at maximum, go on.`,
      };
    case 'good':
      return {
        label: 'Good',
        color: 'var(--sl-zone-ok)',
        tag: 'success',
        advice: 'Leave the computer’s mic volume where it is from now on.',
      };
    case 'no-noise':
      return {
        label: 'No noise',
        color: 'var(--sl-text-tertiary)',
        tag: 'default',
        advice: 'Play the test noise in step 2 first.',
      };
  }
};

/**
 * The mic's RMS level on a bar with the good range marked, a verdict (Good,
 * Too quiet or Too loud) and what to do about it
 */
const MicLevelBar: React.FC = () => {
  const { mic, signal } = useEngineStatus();
  const input = useFrameValue(
    (frame) => ({
      rms: frame.rms,
      peak: frame.peak,
      clipping: frame.clipping,
    }),
    150,
  );
  const running = mic === 'running' && input !== null;
  const result = running
    ? verdict(levelAdvice(input.rms, input.peak, input.clipping, signal))
    : null;

  return (
    <Flex vertical gap={6}>
      <Flex align="center" gap="small" wrap>
        <Text strong>Mic level</Text>
        {result && (
          <Tag color={result.tag} style={{ marginInlineEnd: 0 }}>
            {result.label}
          </Tag>
        )}
        <Text
          style={{
            marginLeft: 'auto',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {running ? `${formatDb(input.rms, 0)} dBFS` : '–'}
        </Text>
      </Flex>
      <Track role="meter" aria-label="Mic level">
        <Zone
          style={{
            left: 0,
            width: `${at(GOOD_RMS_MIN)}%`,
            background: 'var(--sl-zone-near)',
            opacity: 0.15,
          }}
        />
        <Zone
          style={{
            left: `${at(GOOD_RMS_MIN)}%`,
            width: `${at(GOOD_RMS_MAX) - at(GOOD_RMS_MIN)}%`,
            background: 'var(--sl-zone-ok)',
            opacity: 0.25,
          }}
        />
        <Zone
          style={{
            left: `${at(GOOD_RMS_MAX)}%`,
            width: `${at(CLIP_ZONE) - at(GOOD_RMS_MAX)}%`,
            background: 'var(--sl-zone-near)',
            opacity: 0.15,
          }}
        />
        <Zone
          style={{
            left: `${at(CLIP_ZONE)}%`,
            right: 0,
            background: 'var(--sl-zone-over)',
            opacity: 0.3,
          }}
        />
        <GoodLabel
          style={{
            left: `${at(GOOD_RMS_MIN)}%`,
            width: `${at(GOOD_RMS_MAX) - at(GOOD_RMS_MIN)}%`,
          }}
        >
          GOOD
        </GoodLabel>
        {running && (
          <>
            <Fill
              style={{
                width: `${at(input.rms)}%`,
                background: result?.color,
              }}
            />
            {Number.isFinite(input.peak) && (
              <PeakMark style={{ left: `calc(${at(input.peak)}% - 1px)` }} />
            )}
          </>
        )}
      </Track>
      <Scale>
        {TICKS.map((db) => (
          <span key={db} style={{ left: `${at(db)}%` }}>
            {formatDb(db, 0)}
          </span>
        ))}
      </Scale>
      <Text type="secondary">
        {result ? result.advice : 'Start the mic in step 1.'}
      </Text>
    </Flex>
  );
};

export default MicLevelBar;
