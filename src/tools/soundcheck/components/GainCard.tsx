import {
  faArrowDown,
  faArrowUp,
  faCircleCheck,
  faFloppyDisk,
  faRotateRight,
  faTriangleExclamation,
  faVolumeXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card, Col, Flex, Row, Statistic, Tag, Typography } from 'antd';
import styled from 'styled-components';

import { formatDb, formatSignedDb } from '@utils';

import { GainAdvice, gainAdvice } from '../dsp/gain';
import { GAIN_TARGETS, IInstrument, NOMINAL_RMS } from '../dsp/instruments';
import { ILiveCheck, WINDOW_S } from '../hooks';
import TargetMeter from './TargetMeter';

const { Paragraph, Text } = Typography;

const PROFILE_NAMES = {
  percussive: 'Short hits',
  sustained: 'Steady sound',
  voice: 'Voice',
} as const;

const Advice = styled.div<{ $color: string }>`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 600;
  color: ${({ $color }) => $color};
`;

interface IAdviceView {
  text: string;
  icon: typeof faCircleCheck;
  color: string;
}

const adviceView = (advice: GainAdvice, micOn: boolean): IAdviceView => {
  switch (advice.kind) {
    case 'clipping':
      return {
        text: `Clipping: turn the gain down at least ${advice.change} dB`,
        icon: faTriangleExclamation,
        color: 'var(--sl-zone-over)',
      };
    case 'too-hot':
      return {
        text: `Turn the gain down about ${advice.change} dB`,
        icon: faArrowDown,
        color: 'var(--sl-zone-near)',
      };
    case 'too-low':
      return {
        text: `Turn the gain up about ${advice.change} dB`,
        icon: faArrowUp,
        color: 'var(--sl-zone-near)',
      };
    case 'good':
      return {
        text: 'Gain is good',
        icon: faCircleCheck,
        color: 'var(--sl-zone-ok)',
      };
    default:
      return {
        text: micOn ? 'Play the instrument' : 'Start the mic to begin',
        icon: faVolumeXmark,
        color: 'var(--sl-text-secondary)',
      };
  }
};

interface IGainCardProps {
  instrument: IInstrument;
  live: ILiveCheck;
  micOn: boolean;
  /** Label of the save button, which also moves to the next instrument */
  saveLabel: string;
  onSave: () => void;
  onReset: () => void;
}

/** Where the instrument's peaks land against its target zone, and what to change */
const GainCard: React.FC<IGainCardProps> = ({
  instrument,
  live,
  micOn,
  saveLabel,
  onSave,
  onReset,
}) => {
  const target = GAIN_TARGETS[instrument.profile];
  const advice = gainAdvice(live.peakMax, target.peak, live.clipped);
  const view = adviceView(advice, micOn);
  const [min, max] = target.peak;
  const crest =
    live.peakMax !== null && live.rmsMax !== null
      ? live.peakMax - live.rmsMax
      : null;

  return (
    <Card
      size="small"
      title={`Gain: ${instrument.name}`}
      extra={<Tag>{PROFILE_NAMES[instrument.profile]}</Tag>}
    >
      <Flex vertical gap="middle">
        <Advice $color={view.color} role="status">
          <FontAwesomeIcon icon={view.icon} />
          {view.text}
        </Advice>
        <TargetMeter
          zone={target.peak}
          peakMax={live.peakMax}
          markerColor={view.color}
        />
        <Row gutter={[16, 8]}>
          <Col xs={12} md={6}>
            <Statistic
              title={`Loudest peak, ${WINDOW_S} s`}
              value={formatDb(live.peakMax)}
              suffix="dBFS"
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title="Peaks should land"
              value={`${formatDb(min, 0)} to ${formatDb(max, 0)}`}
              suffix="dBFS"
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title="RMS now"
              value={formatDb(live.rms)}
              suffix="dBFS"
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {live.rms === null
                ? ' '
                : `${formatSignedDb(live.rms - NOMINAL_RMS)} dB from ${NOMINAL_RMS} dBFS`}
            </Text>
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title="Peak above RMS"
              value={formatDb(crest)}
              suffix="dB"
            />
          </Col>
        </Row>
        <Paragraph style={{ marginBottom: 0 }}>{target.howTo}</Paragraph>
        <Flex gap="small" wrap>
          <Button
            type="primary"
            icon={<FontAwesomeIcon icon={faFloppyDisk} />}
            disabled={live.peakMax === null}
            onClick={onSave}
          >
            {saveLabel}
          </Button>
          <Button
            icon={<FontAwesomeIcon icon={faRotateRight} />}
            onClick={onReset}
          >
            Reset peak
          </Button>
        </Flex>
      </Flex>
    </Card>
  );
};

export default GainCard;
