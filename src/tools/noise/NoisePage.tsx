import {
  faCirclePause,
  faCirclePlay,
  faMicrophoneSlash,
  faRotateRight,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Alert,
  Button,
  Card,
  Col,
  Flex,
  Row,
  Segmented,
  Statistic,
  Table,
  Typography,
} from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { useEngineStatus, useFrameListener } from '../rta/audio/engineContext';
import MicBar from '../rta/components/MicBar';
import ToolHeader from '../rta/components/ToolHeader';
import { useDisplayUnit } from '../rta/hooks';
import { MIC_PATH } from '../mic/paths';
import NoiseChart, { RatingKind } from './components/NoiseChart';
import { aWeightedTotal, NoiseLog } from './dsp/noiseLog';
import {
  IRating,
  ncRating,
  nrRating,
  RATING_LABELS,
  ROOM_TARGETS,
} from './dsp/noiseRating';

const { Paragraph, Text } = Typography;

/** How often the readouts refresh while measuring */
const REFRESH_MS = 500;
/** Frames per second from the engine */
const FRAME_RATE = 20;

const ratingText = (kind: RatingKind, rating: IRating | null): string => {
  if (!rating) return '–';
  const name = kind.toUpperCase();
  if (rating.beyond === 'below') return `< ${name}-${rating.value}`;
  if (rating.beyond === 'above') return `> ${name}-${rating.value}`;
  return `${name}-${rating.value}`;
};

const setBy = (rating: IRating | null) =>
  rating ? `set by ${RATING_LABELS[rating.band]} Hz` : ' ';

/** Background noise in octave bands, rated against the NC and NR curves */
const NoisePage: React.FC = () => {
  const status = useEngineStatus();
  const { offset, unit, calibrated } = useDisplayUnit();
  const log = useRef(new NoiseLog());
  const [running, setRunning] = useState(false);
  const [kind, setKind] = useState<RatingKind>('nc');
  const [snapshot, setSnapshot] = useState(() => ({
    levels: log.current.levels(),
    frames: 0,
  }));
  const micOn = status.mic === 'running';

  useFrameListener((frame) => {
    if (running) log.current.add(frame.instant);
  });

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () =>
        setSnapshot({
          levels: log.current.levels(),
          frames: log.current.count,
        }),
      REFRESH_MS,
    );
    return () => window.clearInterval(timer);
  }, [running]);

  // Stop when the mic stops, so the average doesn't count silence
  useEffect(() => {
    if (!micOn) setRunning(false);
  }, [micOn]);

  const levels = useMemo(
    () => snapshot.levels.map((l) => (l === null ? null : l + offset)),
    [snapshot.levels, offset],
  );
  const nc = calibrated ? ncRating(levels) : null;
  const nr = calibrated ? nrRating(levels) : null;
  const dba = calibrated ? aWeightedTotal(levels) : null;
  const seconds = snapshot.frames / FRAME_RATE;
  const shown = kind === 'nc' ? nc : nr;

  const reset = () => {
    log.current.reset();
    setSnapshot({ levels: log.current.levels(), frames: 0 });
  };

  return (
    <>
      <ToolHeader
        icon={<FontAwesomeIcon icon={faMicrophoneSlash} />}
        name="Noise rating"
      />
      <Flex vertical gap="middle">
        <MicBar />
        {!calibrated && (
          <Alert
            type="warning"
            showIcon
            message="Calibrate the mic first"
            description={
              <>
                NC and NR compare levels in dB SPL, so a rating needs a
                calibrated mic. Calibrate on the{' '}
                <Link to={MIC_PATH}>Calibrate Mic</Link> page; until then the
                chart shows dBFS.
              </>
            }
          />
        )}
        {status.signal && (
          <Alert
            type="warning"
            showIcon
            message="The signal generator is playing. Stop it to measure the room's own noise."
          />
        )}
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={16}>
            <Card
              size="small"
              title="Background noise"
              extra={
                <Segmented<RatingKind>
                  size="small"
                  value={kind}
                  options={[
                    { value: 'nc', label: 'NC curves' },
                    { value: 'nr', label: 'NR curves' },
                  ]}
                  onChange={setKind}
                />
              }
            >
              <Flex
                gap="small"
                wrap
                align="center"
                style={{ marginBottom: 12 }}
              >
                <Button
                  type={running ? 'default' : 'primary'}
                  icon={
                    running ? (
                      <FontAwesomeIcon icon={faCirclePause} />
                    ) : (
                      <FontAwesomeIcon icon={faCirclePlay} />
                    )
                  }
                  disabled={!micOn}
                  onClick={() => setRunning((r) => !r)}
                >
                  {running ? 'Pause' : snapshot.frames ? 'Continue' : 'Measure'}
                </Button>
                <Button
                  icon={<FontAwesomeIcon icon={faRotateRight} />}
                  disabled={!snapshot.frames}
                  onClick={reset}
                >
                  Reset
                </Button>
                <Text type="secondary">
                  {micOn
                    ? `Averaged over ${seconds.toFixed(0)} s`
                    : 'Start the mic to measure'}
                </Text>
              </Flex>
              <Row gutter={[16, 16]} style={{ marginBottom: 8 }}>
                <Col xs={12} md={8}>
                  <Statistic title="NC" value={ratingText('nc', nc)} />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {setBy(nc)}
                  </Text>
                </Col>
                <Col xs={12} md={8}>
                  <Statistic title="NR" value={ratingText('nr', nr)} />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {setBy(nr)}
                  </Text>
                </Col>
                <Col xs={12} md={8}>
                  <Statistic
                    title="A-weighted"
                    value={dba === null ? '–' : `${dba.toFixed(1)} dB(A)`}
                  />
                </Col>
              </Row>
              <NoiseChart
                levels={levels}
                kind={kind}
                showCurves={calibrated}
                rating={shown && !shown.beyond ? shown.value : null}
                unit={unit}
              />
              <Paragraph
                type="secondary"
                style={{ fontSize: 13, marginBottom: 0 }}
              >
                Measure for 30 s or more with everything that normally runs
                switched on, such as air conditioning and computers, and the
                speakers silent. The rating is the highest curve any band
                touches. The band that sets it is the one to fix first: low
                bands are usually air conditioning or traffic, high bands fans
                and hiss.
              </Paragraph>
            </Card>
          </Col>
          <Col xs={24} xl={8}>
            <Flex vertical gap="middle">
              <Card size="small" title="What to aim for">
                <Table
                  size="small"
                  rowKey="room"
                  pagination={false}
                  dataSource={ROOM_TARGETS}
                  columns={[
                    { title: 'Room', dataIndex: 'room' },
                    {
                      title: 'Up to',
                      render: (_, row) => {
                        const target = kind === 'nc' ? row.nc : row.nr;
                        const meets =
                          shown !== null &&
                          (shown.beyond === 'below' || shown.value <= target);
                        return (
                          <Text type={meets ? 'success' : undefined}>
                            {kind.toUpperCase()}-{target}
                            {meets ? ' ✓' : ''}
                          </Text>
                        );
                      },
                    },
                  ]}
                />
              </Card>
              <Card size="small" title="NC or NR">
                <Paragraph>
                  <Text strong>NC</Text> (Noise Criterion) comes from the US and
                  ANSI S12.2. <Text strong>NR</Text> (Noise Rating) is the
                  European one from ISO R1996. Both are families of curves that
                  allow more noise in the bass, where the ear is less sensitive.
                  NR-n is n dB at 1 kHz, and NC-n is close to it.
                </Paragraph>
                <Paragraph style={{ marginBottom: 0 }}>
                  A mic can&apos;t hear noise quieter than its own hiss. Phone
                  and laptop mics stop around NC-25 to NC-30, and their bass
                  readings are low, so a quiet room can look quieter or louder
                  than it is. A measurement mic reads lower.
                </Paragraph>
              </Card>
            </Flex>
          </Col>
        </Row>
      </Flex>
    </>
  );
};

export default NoisePage;
