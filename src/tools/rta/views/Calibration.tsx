import { AimOutlined, ClearOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Flex,
  Form,
  InputNumber,
  Row,
  Segmented,
  Space,
  Statistic,
  Steps,
  Typography,
} from 'antd';
import { useState } from 'react';

import { formatDateTime, formatDb, formatSignedDb } from '@utils';
import { useEngineStatus, useFrameValue } from '../audio/engineContext';
import MicBar from '../components/MicBar';
import MicLevelCheck from '../components/MicLevelCheck';
import SignalGenerator from '../components/SignalGenerator';
import type { AveragingMode } from '../dsp/spectrum';
import { Weighting, WEIGHTINGS, weightedLevel } from '../dsp/weighting';
import { useAppDispatch, useRtaState } from '../hooks';
import { AVERAGING_OPTIONS } from '../options';
import { calibrate, setAnalyzer } from '../slice';
import WeightingHelp from '../components/WeightingHelp';

const { Paragraph, Text, Title } = Typography;

/** Sets the SPL offset against a reference meter, or by hand */
const Calibration: React.FC = () => {
  const dispatch = useAppDispatch();
  const { calibration, analyzer } = useRtaState();
  const { mic } = useEngineStatus();
  const [weighting, setWeighting] = useState<Weighting>(calibration.weighting);
  const [reference, setReference] = useState<number>(calibration.reference);
  const [manual, setManual] = useState<number | null>(calibration.offset);

  const measured = useFrameValue(
    (frame) => weightedLevel(frame.power, weighting),
    250,
  );
  const live =
    mic === 'running' && measured !== null && Number.isFinite(measured)
      ? measured
      : null;
  const proposed =
    live === null ? null : Math.round((reference - live) * 10) / 10;

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <MicBar />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card size="small" title="Calibrate against a sound level meter">
            <Paragraph type="secondary">
              Calibrating teaches the app how loud the room really is. Until
              then it shows <Text strong>dBFS</Text>: how full the mic’s
              recording is, where 0 is the maximum and everything else is
              negative. Afterwards it shows <Text strong>dB SPL</Text>, the
              loudness a sound level meter reads. It takes about 5 minutes.
            </Paragraph>
            <Steps
              direction="vertical"
              size="small"
              current={-1}
              items={[
                {
                  title: 'Put the mic and the meter where you sit',
                  description: (
                    <>
                      Place the mic where your head is when you listen, at ear
                      height, facing the speakers. Hold the sound level meter
                      right next to it. On the meter, choose{' '}
                      <Text strong>C</Text> weighting and{' '}
                      <Text strong>Slow</Text>.
                    </>
                  ),
                },
                {
                  title: 'Set the computer’s mic volume to about 75%',
                  description: (
                    <>
                      <div>
                        <Text strong>Mac:</Text> System Settings › Sound › Input
                        › Input volume
                      </div>
                      <div>
                        <Text strong>Windows:</Text> Settings › System › Sound ›
                        your mic › Volume
                      </div>
                      <div>Step 5 tells you if it needs changing.</div>
                    </>
                  ),
                },
                {
                  title: 'Play the test noise quietly',
                  description: (
                    <>
                      Turn the speaker or audio interface volume down first. In
                      the <Text strong>Signal generator</Text> box, pick{' '}
                      <Text strong>Pink</Text> and{' '}
                      <Text strong>500 Hz – 2 kHz</Text>, both speakers, leave
                      Level at <Text strong>−20 dBFS</Text>, and press Play.
                      Then press <Text strong>Start mic</Text> at the top.
                    </>
                  ),
                },
                {
                  title: 'Turn the speakers up until the meter reads 79 dB',
                  description: (
                    <>
                      <Paragraph style={{ marginBottom: 4 }}>
                        Turn the speaker volume up slowly. Anything from 75 to
                        85 dB is fine: loud, like someone talking loudly next to
                        you, but never painful.
                      </Paragraph>
                      <Paragraph style={{ marginBottom: 4 }}>
                        To get close, use the Level slider: it changes the
                        loudness dB for dB. If the meter reads{' '}
                        <Text strong>76</Text> and you want{' '}
                        <Text strong>79</Text>, that is 3 dB more, so move the
                        slider from −20 to −17. Stay at −12 or below.
                      </Paragraph>
                      <Text type="secondary">
                        How big is a dB? 1 dB: hard to hear. 3 dB: a small step.
                        6 dB: clearly louder. 10 dB: about twice as loud.
                      </Text>
                    </>
                  ),
                },
                {
                  title: 'Check the mic level',
                  description: (
                    <>
                      <Paragraph style={{ marginBottom: 8 }}>
                        On the input meter at the top, the{' '}
                        <Text strong>RMS</Text> number should be between −50 and
                        −20 dBFS, and the <Text strong>CLIP</Text> light must
                        stay off. Change only the computer’s mic volume here,
                        not the speakers.
                      </Paragraph>
                      <MicLevelCheck />
                    </>
                  ),
                },
                {
                  title: 'Type in what the meter reads, then press Calibrate',
                  description: (
                    <>
                      Wait about 5 seconds for both numbers to settle. Type the
                      sound level meter’s number into{' '}
                      <Text strong>Meter reading</Text> below and press{' '}
                      <Text strong>Calibrate</Text>. If you later change the
                      mic, the mic volume or the input gain, calibrate again.
                    </>
                  ),
                },
              ]}
            />
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 8 }}
              message="No sound level meter?"
              description="A phone sound meter app works, but it can be several dB off. Or skip calibration: the shape of the curve and left-against-right comparisons work without it. Only the dB SPL number stays unknown."
            />
            <Divider style={{ margin: '8px 0 16px' }} />
            <Form layout="vertical">
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label={
                      <>
                        Meter weighting <WeightingHelp />
                      </>
                    }
                  >
                    <Segmented<Weighting>
                      options={WEIGHTINGS}
                      value={weighting}
                      onChange={setWeighting}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label="Averaging">
                    <Segmented<AveragingMode>
                      options={AVERAGING_OPTIONS}
                      value={analyzer.averaging}
                      onChange={(value) =>
                        dispatch(setAnalyzer({ averaging: value }))
                      }
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label="Meter reading">
                    <InputNumber<number>
                      value={reference}
                      min={30}
                      max={130}
                      step={0.1}
                      addonAfter={`dB(${weighting}) SPL`}
                      onChange={(value) =>
                        value !== null && setReference(value)
                      }
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Statistic
                    title={`Mic reads, ${weighting}-weighted`}
                    value={live === null ? '–' : formatDb(live)}
                    suffix="dBFS"
                  />
                </Col>
              </Row>
              <Flex wrap gap="small" align="center">
                <Button
                  type="primary"
                  icon={<AimOutlined />}
                  disabled={proposed === null}
                  onClick={() =>
                    dispatch(
                      calibrate({ offset: proposed, weighting, reference }),
                    )
                  }
                >
                  Calibrate
                </Button>
                <Text type="secondary">
                  {proposed === null
                    ? 'Start the mic to calibrate.'
                    : `Offset ${formatSignedDb(proposed)} dB: the mic will read ${reference} dB SPL now.`}
                </Text>
              </Flex>
            </Form>
            <Divider orientation="left" plain>
              Current calibration
            </Divider>
            <Flex wrap gap="middle" align="end">
              <Statistic
                title="Offset"
                value={
                  calibration.offset === null
                    ? 'None'
                    : formatSignedDb(calibration.offset)
                }
                suffix={calibration.offset === null ? undefined : 'dB'}
              />
              <Space.Compact>
                <InputNumber<number>
                  value={manual}
                  step={0.1}
                  placeholder="Offset"
                  addonAfter="dB"
                  onChange={setManual}
                  style={{ width: 150 }}
                />
                <Button
                  disabled={manual === null}
                  onClick={() =>
                    dispatch(
                      calibrate({
                        offset: manual,
                        weighting: calibration.weighting,
                        reference: calibration.reference,
                      }),
                    )
                  }
                >
                  Set by hand
                </Button>
              </Space.Compact>
              <Button
                icon={<ClearOutlined />}
                disabled={calibration.offset === null}
                onClick={() => {
                  setManual(null);
                  dispatch(
                    calibrate({
                      offset: null,
                      weighting: calibration.weighting,
                      reference: calibration.reference,
                    }),
                  );
                }}
              >
                Clear
              </Button>
            </Flex>
            {calibration.date && (
              <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                Calibrated {formatDateTime(calibration.date)} against a{' '}
                {calibration.weighting}-weighted reading of{' '}
                {calibration.reference} dB.
              </Text>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <SignalGenerator />
            <Card size="small" title="Measuring with a generic mic">
              <Title level={5}>Before you start</Title>
              <Paragraph>
                The app asks the browser to turn off echo cancellation, noise
                suppression and automatic gain. Also turn off the system’s own
                processing: on a Mac, set the Control Center mic mode to{' '}
                <Text strong>Standard</Text>; on Windows, turn off audio
                enhancements for the input. Keep the input gain fixed after
                calibrating.
              </Paragraph>
              <Title level={5}>What to trust</Title>
              <Paragraph>
                Laptop and phone mics roll off in the deep bass (often below
                80–100 Hz) and can peak in the treble. The curve is most
                reliable from about 100 Hz to 5 kHz. Comparisons stay valid
                everywhere: left against right, and before against after an EQ
                change, as long as the mic does not move.
              </Paragraph>
              <Title level={5}>Level matching</Title>
              <Paragraph>
                Play 500 Hz – 2 kHz noise on the left speaker only and set its
                level (for example 79 dB C at the listening position for
                near-field monitors), then play the right speaker and match it
                within 0.5 dB.
              </Paragraph>
              <Title level={5}>Frequency response</Title>
              <Paragraph style={{ marginBottom: 0 }}>
                Play full-range noise on one speaker, set averaging to ∞, and
                slowly move the mic around a 30 cm area at your head position
                for 15–20 seconds. That spatial average hides narrow room
                effects that no EQ can fix. Capture a snapshot for each speaker,
                adjust the monitors’ room controls or EQ, and capture again to
                compare.
              </Paragraph>
            </Card>
          </Space>
        </Col>
      </Row>
    </Space>
  );
};

export default Calibration;
