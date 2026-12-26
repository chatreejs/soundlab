import {
  faCheck,
  faCircleCheck,
  faCrosshairs,
  faMicrophone,
  faMinus,
  faPause,
  faPlay,
  faPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Alert,
  Button,
  Card,
  Col,
  Flex,
  Grid,
  Result,
  InputNumber,
  Row,
  Slider,
  Statistic,
  Steps,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import styled from 'styled-components';

import { formatDateTime, formatDb, formatSignedDb } from '@utils';
import { useEngine, useEngineStatus } from '../rta/audio/engineContext';
import MicBar from '../rta/components/MicBar';
import ToolHeader from '../rta/components/ToolHeader';
import { DEFAULT_SIGNAL } from '../rta/dsp/signals';
import type { Weighting } from '../rta/dsp/weighting';
import { useAppDispatch, useRtaState } from '../rta/hooks';
import { calibrate, setSignal } from '../rta/slice';
import { useSplLog } from '../spl/audio/splContext';
import MicLevelBar from './components/MicLevelBar';
import SplCheck from './components/SplCheck';
import {
  MAX_TEST_LEVEL,
  MIN_CALIBRATION_LEVEL,
  MIN_TEST_LEVEL,
  offsetFor,
  slowLevel,
  TARGET_SPL,
  TARGET_SPL_RANGE,
  TEST_NOISE,
} from './micLevel';

const { Paragraph, Text } = Typography;

const StepBody = styled.div`
  min-height: 150px;
`;

/** A step's instructions, one short sentence per line */
const Instructions = styled.ol`
  margin: 0 0 16px;
  padding-left: 22px;

  li + li {
    margin-top: 6px;
  }

  ul {
    margin: 4px 0 0;
    padding-left: 20px;
    list-style: disc;
  }
`;

/** Starts the mic, or says it is on */
const MicButton: React.FC = () => {
  const engine = useEngine();
  const { mic, deviceLabel, inputChannel } = useEngineStatus();
  const { analyzer } = useRtaState();
  if (mic === 'running') {
    return (
      <Text type="success">
        <FontAwesomeIcon icon={faCircleCheck} /> Mic is on:{' '}
        {deviceLabel ?? 'unknown mic'}
        {inputChannel !== null && `, input ${inputChannel}`}
      </Text>
    );
  }
  return (
    <Button
      type="primary"
      icon={<FontAwesomeIcon icon={faMicrophone} />}
      loading={mic === 'starting'}
      onClick={() =>
        void engine.start(analyzer.deviceId, analyzer.inputChannel)
      }
    >
      Start mic
    </Button>
  );
};

/** Plays the test noise, and changes its level dB for dB */
const TestNoise: React.FC = () => {
  const engine = useEngine();
  const dispatch = useAppDispatch();
  const { signal } = useRtaState();
  const { signal: playing } = useEngineStatus();

  const play = () => {
    dispatch(setSignal(TEST_NOISE));
    void engine.startSignal({ ...signal, ...TEST_NOISE });
  };

  const setLevel = (level: number) =>
    dispatch(
      setSignal({
        level: Math.min(MAX_TEST_LEVEL, Math.max(MIN_TEST_LEVEL, level)),
      }),
    );

  return (
    <Flex vertical gap="small" style={{ maxWidth: 420 }}>
      <div>
        {playing ? (
          <Button
            icon={<FontAwesomeIcon icon={faPause} />}
            onClick={() => engine.stopSignal()}
          >
            Stop noise
          </Button>
        ) : (
          <Button
            type="primary"
            icon={<FontAwesomeIcon icon={faPlay} />}
            onClick={play}
          >
            Play test noise
          </Button>
        )}
      </div>
      <Flex align="center" gap="small">
        <Text type="secondary">Level</Text>
        <Button
          size="small"
          aria-label="1 dB quieter"
          icon={<FontAwesomeIcon icon={faMinus} />}
          disabled={signal.level <= MIN_TEST_LEVEL}
          onClick={() => setLevel(signal.level - 1)}
        />
        <Slider
          min={MIN_TEST_LEVEL}
          max={MAX_TEST_LEVEL}
          step={1}
          value={signal.level}
          tooltip={{ formatter: (level) => `${level} dBFS` }}
          onChange={setLevel}
          style={{ flex: 1, margin: '0 6px' }}
        />
        <Button
          size="small"
          aria-label="1 dB louder"
          icon={<FontAwesomeIcon icon={faPlus} />}
          disabled={signal.level >= MAX_TEST_LEVEL}
          onClick={() => setLevel(signal.level + 1)}
        />
        <Text style={{ minWidth: 72, textAlign: 'right' }}>
          {formatDb(signal.level, 0)} dBFS
        </Text>
      </Flex>
    </Flex>
  );
};

/**
 * Mic calibration in four short steps, with a live SPL check beside it.
 * Calibrating sets the offset that turns the mic's dBFS into dB SPL for every
 * tool.
 */
const MicCalibrationPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const { calibration } = useRtaState();
  const log = useSplLog(250);
  const [step, setStep] = useState(0);
  const [weighting, setWeighting] = useState<Weighting>(calibration.weighting);
  const [reference, setReference] = useState<number>(calibration.reference);
  const [manual, setManual] = useState<number | null>(calibration.offset);
  const engine = useEngine();
  const [done, setDone] = useState(false);
  const [finished, setFinished] = useState(false);

  // Opening the page stops any signal and sets the generator to the test
  // noise. Leaving stops the noise and resets the generator to its default,
  // full-range pink noise. The mic stays on, as it does between other tools.
  useEffect(() => {
    engine.stopSignal();
    dispatch(setSignal(TEST_NOISE));
    return () => {
      engine.stopSignal();
      dispatch(setSignal(DEFAULT_SIGNAL));
    };
  }, [engine, dispatch]);
  // Below sm, four steps don't fit in a row, so they show as dots with titles
  const narrow = Grid.useBreakpoint().sm === false;

  const measured = slowLevel(log, weighting);
  const proposed = measured === null ? null : offsetFor(reference, measured);

  // A level this low usually means the input has no mic on it or the gain is
  // down. Calibrating to it would make every reading far too high.
  const tooQuiet = measured !== null && measured < MIN_CALIBRATION_LEVEL;

  const setOffset = (offset: number | null) =>
    dispatch(
      calibrate({
        offset,
        weighting: calibration.weighting,
        reference: calibration.reference,
      }),
    );

  const steps = [
    {
      title: 'Set up',
      content: (
        <>
          <Instructions>
            <li>
              Put the mic where your head is when you listen, at ear height,
              facing the speakers.
            </li>
            <li>Hold the sound level meter right next to the mic.</li>
            <li>
              Set the meter to <Text strong>{weighting}</Text> weighting and{' '}
              <Text strong>Slow</Text>.
            </li>
            <li>
              Set the computer’s mic volume to about 75 %. On an audio
              interface, use its gain knob instead, and turn on 48V if the mic
              needs it.
            </li>
            <li>
              Turn off the computer’s sound processing.
              <ul>
                <li>
                  Mac: set Control Center › Mic Mode to{' '}
                  <Text strong>Standard</Text>.
                </li>
                <li>Windows: turn off audio enhancements for the mic.</li>
              </ul>
            </li>
            <li>
              Press Start mic and check that it names the right mic. To change
              the mic or its input, open the gear at the top of the page.
            </li>
          </Instructions>
          <MicButton />
        </>
      ),
    },
    {
      title: 'Play noise',
      content: (
        <>
          <Instructions>
            <li>Turn the speaker volume down.</li>
            <li>
              Press Play test noise. It plays pink noise from 500 Hz to 2 kHz on
              both speakers.
            </li>
            <li>
              Turn the speakers up slowly until the meter reads about{' '}
              <Text strong>{TARGET_SPL} dB</Text>.
            </li>
            <li>
              Anything from {TARGET_SPL_RANGE[0]} to {TARGET_SPL_RANGE[1]} dB
              works. It should be loud, but never painful.
            </li>
            <li>
              To fine-tune, use the Level slider or the − and + buttons. They
              change the noise dB for dB.
            </li>
          </Instructions>
          <TestNoise />
        </>
      ),
    },
    {
      title: 'Mic level',
      content: (
        <>
          <Instructions>
            <li>Keep the test noise playing.</li>
            <li>
              Change only the computer’s mic volume here, not the speakers.
            </li>
            <li>Go on once the bar sits in the green range and says Good.</li>
          </Instructions>
          <MicLevelBar />
        </>
      ),
    },
    {
      title: 'Calibrate',
      content: (
        <>
          <Instructions>
            <li>Wait about 5 seconds for both readings to settle.</li>
            <li>Type what the meter reads into Meter reads.</li>
            <li>Press Calibrate.</li>
          </Instructions>
          <Flex wrap gap="middle" align="end">
            <Flex vertical>
              <Text type="secondary">Meter reads</Text>
              <InputNumber<number>
                value={reference}
                min={30}
                max={130}
                step={0.1}
                suffix={`dB(${weighting})`}
                onChange={(value) => value !== null && setReference(value)}
                style={{ width: 160 }}
              />
            </Flex>
            <Statistic
              title="Mic reads"
              value={measured === null ? '–' : formatDb(measured)}
              suffix="dBFS"
              valueStyle={{ fontSize: 22 }}
            />
            <Button
              type="primary"
              icon={<FontAwesomeIcon icon={faCrosshairs} />}
              disabled={proposed === null || tooQuiet}
              onClick={() => {
                dispatch(calibrate({ offset: proposed, weighting, reference }));
                setManual(proposed);
                setDone(true);
              }}
            >
              Calibrate
            </Button>
          </Flex>
          {tooQuiet && !done && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message="The mic signal is too quiet to calibrate"
              description="Play the test noise, check the mic and its input in the gear menu, and turn up the mic volume or the interface’s gain."
            />
          )}
          {done ? (
            <Alert
              type="success"
              showIcon
              style={{ marginTop: 12 }}
              message="Calibrated. The SPL check should now read the same as your meter."
              description="Compare the two, then press Finish."
            />
          ) : (
            <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
              {proposed === null
                ? 'Start the mic to calibrate.'
                : `Offset ${formatSignedDb(proposed)} dB`}
            </Text>
          )}
        </>
      ),
    },
  ];

  return (
    <>
      <ToolHeader
        icon={<FontAwesomeIcon icon={faMicrophone} />}
        name="Calibrate Mic"
      />
      <Flex vertical gap="middle">
        <MicBar />
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card
              size="small"
              title="Calibrate against a sound level meter"
              style={{ height: '100%' }}
            >
              {finished ? (
                <Result
                  status="success"
                  title="Mic calibrated"
                  subTitle={
                    <>
                      <div>
                        Offset {formatSignedDb(calibration.offset)} dB, against
                        a {calibration.weighting}-weighted reading of{' '}
                        {calibration.reference} dB. Every tool now shows levels
                        in dB SPL.
                      </div>
                      <div>
                        The test noise and the mic are off. Calibrate again if
                        you change the mic, the mic volume or the input gain.
                      </div>
                    </>
                  }
                  extra={
                    <Button
                      onClick={() => {
                        setFinished(false);
                        setDone(false);
                        setStep(0);
                      }}
                    >
                      Calibrate again
                    </Button>
                  }
                />
              ) : (
                <>
                  <Steps
                    size="small"
                    responsive={false}
                    type={narrow ? 'inline' : 'default'}
                    current={step}
                    onChange={(next) => {
                      setStep(next);
                      setDone(false);
                    }}
                    items={steps.map(({ title }) => ({ title }))}
                    style={{ marginBottom: 16 }}
                  />
                  <StepBody>{steps[step].content}</StepBody>
                  <Flex justify="space-between" style={{ marginTop: 16 }}>
                    <Button
                      disabled={step === 0}
                      onClick={() => setStep(step - 1)}
                    >
                      Back
                    </Button>
                    {step < steps.length - 1 ? (
                      <Button type="primary" onClick={() => setStep(step + 1)}>
                        Next
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        icon={<FontAwesomeIcon icon={faCheck} />}
                        disabled={!done}
                        onClick={() => {
                          engine.stopSignal();
                          engine.stop();
                          setFinished(true);
                        }}
                      >
                        Finish
                      </Button>
                    )}
                  </Flex>
                </>
              )}
            </Card>
          </Col>
          <Col xs={24} lg={10}>
            <Flex vertical gap="middle">
              <SplCheck
                weighting={weighting}
                onWeightingChange={setWeighting}
              />
              <Card size="small" title="Current calibration">
                <Flex wrap gap="middle" align="end">
                  <Statistic
                    title="Offset"
                    value={
                      calibration.offset === null
                        ? 'None'
                        : formatSignedDb(calibration.offset)
                    }
                    suffix={calibration.offset === null ? undefined : 'dB'}
                    valueStyle={{ fontSize: 22 }}
                  />
                  <InputNumber<number>
                    value={manual}
                    step={0.1}
                    placeholder="Offset"
                    suffix="dB"
                    onChange={setManual}
                    style={{ width: 140 }}
                  />
                  <Button
                    disabled={manual === null}
                    onClick={() => setOffset(manual)}
                  >
                    Set by hand
                  </Button>
                  <Button
                    disabled={calibration.offset === null}
                    onClick={() => {
                      setManual(null);
                      setOffset(null);
                    }}
                  >
                    Clear
                  </Button>
                </Flex>
                {calibration.date && (
                  <Text
                    type="secondary"
                    style={{ display: 'block', marginTop: 8 }}
                  >
                    Calibrated {formatDateTime(calibration.date)} against a{' '}
                    {calibration.weighting}-weighted reading of{' '}
                    {calibration.reference} dB.
                  </Text>
                )}
              </Card>
              <div>
                <Text type="secondary" strong>
                  No sound level meter?
                </Text>
                <Paragraph type="secondary" style={{ margin: '2px 0 12px' }}>
                  A phone sound meter app works, but it can be several dB off.
                  Or skip calibration: curve shapes and left against right work
                  without it. Only the dB SPL number stays unknown.
                </Paragraph>
                <Text type="secondary" strong>
                  How far to trust a generic mic
                </Text>
                <Paragraph type="secondary" style={{ margin: '2px 0 0' }}>
                  Laptop and phone mics lose the deep bass (often below 80 to
                  100 Hz) and can peak in the treble, so curves are most
                  reliable from about 100 Hz to 5 kHz. Comparisons work
                  everywhere, such as left against right or before and after an
                  EQ change, as long as the mic stays put.
                </Paragraph>
              </div>
            </Flex>
          </Col>
        </Row>
      </Flex>
    </>
  );
};

export default MicCalibrationPage;
