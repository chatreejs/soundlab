import { faDrum } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Alert, Card, Col, Flex, Row, Typography } from 'antd';

import { useEngineStatus } from '../rta/audio/engineContext';
import MicBar from '../rta/components/MicBar';
import ToolHeader from '../rta/components/ToolHeader';
import { useAppDispatch, useDisplayUnit } from '../rta/hooks';
import GainCard from './components/GainCard';
import InstrumentPicker from './components/InstrumentPicker';
import LevelCard from './components/LevelCard';
import RangeCard from './components/RangeCard';
import SheetCard from './components/SheetCard';
import { instrumentById, nextInstrument } from './dsp/instruments';
import { useLiveCheck, useSoundCheckState } from './hooks';
import {
  clearResults,
  removeResult,
  saveResult,
  selectInstrument,
} from './slice';

const { Paragraph, Text } = Typography;

/**
 * A rehearsal room sound check, one instrument at a time. For each one you set
 * its gain against a target zone, see where its sound sits in frequency, check
 * how loud it is, and save the result to a sheet.
 */
const SoundCheckPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const status = useEngineStatus();
  const { offset, calibrated } = useDisplayUnit();
  const { instrument: id, results } = useSoundCheckState();
  const instrument = instrumentById(id);
  const next = nextInstrument(instrument.id);
  const micOn = status.mic === 'running';
  const [live, resetLive] = useLiveCheck(instrument.id);

  const select = (value: string) => dispatch(selectInstrument(value));

  const save = () => {
    dispatch(
      saveResult({
        id: instrument.id,
        result: {
          peak: live.peakMax,
          rms: live.rmsMax,
          level:
            calibrated && live.levelMax !== null
              ? live.levelMax + offset
              : null,
          at: new Date().toISOString(),
        },
      }),
    );
    if (next) select(next.id);
  };

  return (
    <>
      <ToolHeader icon={<FontAwesomeIcon icon={faDrum} />} name="Sound check" />
      <Flex vertical gap="middle">
        <MicBar meter={false} />
        {status.signal && (
          <Alert
            type="warning"
            showIcon
            message="The signal generator is playing. Stop it, so the check hears only the instrument."
          />
        )}
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={7}>
            <Flex vertical gap="middle">
              <InstrumentPicker
                value={instrument.id}
                saved={results}
                onChange={select}
              />
              <Card size="small" title="How to check">
                <Paragraph>
                  Check one instrument at a time, with everyone else quiet. On
                  the mixer, set the channel&apos;s fader to 0 dB and its EQ
                  flat, then:
                </Paragraph>
                <ol style={{ paddingLeft: 20, margin: 0 }}>
                  <li>Play the loudest part of the set.</li>
                  <li>
                    Turn the gain until the loudest peaks land in the green
                    zone.
                  </li>
                  <li>Set the high-pass filter shown under the range guide.</li>
                  <li>Save, and go on to the next instrument.</li>
                  <li>
                    When every channel is set, play together and balance with
                    the faders, not the gain.
                  </li>
                </ol>
                <Paragraph type="secondary" style={{ margin: '12px 0 0' }}>
                  <Text type="secondary" strong>
                    Which input?
                  </Text>{' '}
                  Plug the instrument or its mic into your audio interface and
                  pick that input in the mic settings, and the gain meter reads
                  that channel. With the computer&apos;s own mic, the gain meter
                  only shows the room, so set the gain on the mixer&apos;s meter
                  against the same zone, and use this page for the range and the
                  level.
                </Paragraph>
              </Card>
            </Flex>
          </Col>
          <Col xs={24} xl={17}>
            <Flex vertical gap="middle">
              <GainCard
                instrument={instrument}
                live={live}
                micOn={micOn}
                saveLabel={next ? `Save and go to ${next.name}` : 'Save'}
                onSave={save}
                onReset={resetLive}
              />
              <RangeCard instrument={instrument} />
              <LevelCard instrument={instrument} live={live} />
            </Flex>
          </Col>
        </Row>
        <SheetCard
          results={results}
          onSelect={select}
          onRemove={(value) => dispatch(removeResult(value))}
          onClear={() => dispatch(clearResults())}
        />
      </Flex>
    </>
  );
};

export default SoundCheckPage;
