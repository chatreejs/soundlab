import { faFlask } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Alert,
  Button,
  Card,
  Flex,
  Progress,
  Radio,
  Segmented,
  Slider,
  Typography,
} from 'antd';

import { useEngineStatus } from '../../rta/audio/engineContext';
import type { SignalChannel } from '../../rta/dsp/signals';
import { useAppDispatch } from '../../rta/hooks';
import { useMeasurer, useMeasureState } from '../audio/measureContext';
import { useMeasureSettings } from '../hooks';
import { setMeasure } from '../slice';

const { Text } = Typography;

const SWEEP_SECONDS = [3, 5, 10];
const MIN_LEVEL = -40;
const MAX_LEVEL = -6;

/** The sweep's settings and the button that measures */
const SweepPanel: React.FC = () => {
  const dispatch = useAppDispatch();
  const measurer = useMeasurer();
  const settings = useMeasureSettings();
  const { phase, progress, error } = useMeasureState();
  const micOn = useEngineStatus().mic === 'running';
  const busy = phase !== 'idle';

  return (
    <Card size="small" title="Sweep">
      <Flex vertical gap="middle">
        <Radio.Group
          block
          optionType="button"
          value={settings.channel}
          disabled={busy}
          options={[
            { label: 'Left', value: 'left' },
            { label: 'Both', value: 'both' },
            { label: 'Right', value: 'right' },
          ]}
          onChange={(e) =>
            dispatch(setMeasure({ channel: e.target.value as SignalChannel }))
          }
        />
        <Flex align="center" gap="small">
          <Text type="secondary" style={{ flex: 1 }}>
            Length
          </Text>
          <Segmented<number>
            size="small"
            value={settings.seconds}
            disabled={busy}
            options={SWEEP_SECONDS.map((s) => ({ value: s, label: `${s} s` }))}
            onChange={(seconds) => dispatch(setMeasure({ seconds }))}
          />
        </Flex>
        <div>
          <Text type="secondary">Level {settings.level} dBFS peak</Text>
          <Slider
            min={MIN_LEVEL}
            max={MAX_LEVEL}
            value={settings.level}
            disabled={busy}
            tooltip={{ formatter: (value) => `${value} dBFS` }}
            onChange={(level) => dispatch(setMeasure({ level }))}
          />
        </div>
        {busy ? (
          <div>
            <Text>
              {phase === 'measuring'
                ? 'Measuring. Keep the room quiet.'
                : 'Working out the response…'}
            </Text>
            <Progress
              percent={Math.round(progress * 100)}
              status="active"
              showInfo={false}
            />
          </div>
        ) : (
          <Button
            type="primary"
            icon={<FontAwesomeIcon icon={faFlask} />}
            disabled={!micOn}
            onClick={() => void measurer.measure(settings)}
          >
            {micOn ? 'Measure' : 'Start the mic to measure'}
          </Button>
        )}
        {error && <Alert type="error" showIcon message={error} />}
        <Text type="secondary" style={{ fontSize: 12 }}>
          Put the mic where your head goes, keep the room quiet, and turn the
          speakers to a normal listening level. A longer sweep rises further
          above room noise. Play through the speakers, not headphones, so the
          mic hears the sweep.
        </Text>
      </Flex>
    </Card>
  );
};

export default SweepPanel;
