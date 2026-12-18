import {
  faCirclePause,
  faCirclePlay,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Checkbox,
  Flex,
  InputNumber,
  Radio,
  Segmented,
  Select,
  Slider,
  Space,
  theme,
  Typography,
} from 'antd';
import styled from 'styled-components';

import { useEngine, useEngineStatus } from '../audio/engineContext';
import { formatFrequency } from '../dsp/bands';
import {
  bandCenters,
  hzToSlider,
  ISignalSettings,
  isTone,
  LR_SIDES,
  MAX_TONE_START_LEVEL,
  NOISE_BAND_OPTIONS,
  NoiseBand,
  SignalChannel,
  SignalSide,
  SignalType,
  SIGNAL_TYPES,
  SINE_PRESETS,
  sliderToHz,
  SLIDER_STEPS,
  snapCenter,
  STEP_SECONDS,
  SWEEP_SECONDS,
} from '../dsp/signals';
import { useAppDispatch, useRtaState } from '../hooks';
import { MAX_SIGNAL_LEVEL, MIN_SIGNAL_LEVEL } from '../options';
import { setSignal } from '../slice';

const { Text } = Typography;

const DESCRIPTIONS: Record<SignalType, string> = {
  pink: 'Equal power in every octave, so it reads flat on the analyzer. The signal for levels and frequency response.',
  white:
    'Equal power in every hertz. It reads 3 dB higher per octave on the analyzer, so use pink for tuning; white is for checking the tweeters.',
  sine: 'One pure tone. Sweep it slowly by ear to find rattles and room modes, or play the crossover frequency to set a subwoofer.',
  sweep:
    'A tone that glides from 20 Hz to 20 kHz and starts again. Listen for buzzes, or set averaging to ∞ to build up a rough response.',
  lr: 'Pink noise that steps left, right, both. Check that what you hear matches the light below, and that both sides sound equally loud.',
};

const SIDE_NAMES: Record<SignalSide, string> = {
  left: 'Left',
  right: 'Right',
  both: 'Both',
};

const SideLight = styled.div<{ $on: boolean; $color: string }>`
  flex: 1;
  padding: 4px 0;
  text-align: center;
  border-radius: 4px;
  font-weight: 600;
  border: 1px solid
    ${({ $on, $color }) => ($on ? $color : 'var(--sl-border-strong)')};
  background: ${({ $on, $color }) => ($on ? $color : 'var(--sl-fill)')};
  color: ${({ $on }) => ($on ? '#ffffff' : 'var(--sl-text-disabled)')};
`;

/** The fields that change what plays, not only how loud */
const RESTART_KEYS: (keyof ISignalSettings)[] = [
  'type',
  'band',
  'bandCenter',
  'channel',
  'uncorrelated',
  'sweepSeconds',
  'stepSeconds',
];

/** Plays test signals through the left, right or both speakers */
const SignalGenerator: React.FC = () => {
  const engine = useEngine();
  const { signal: playing, side } = useEngineStatus();
  const dispatch = useAppDispatch();
  const { signal } = useRtaState();
  const { type } = signal;
  const { colorPrimary } = theme.useToken().token;

  /** Saves a change, and restarts the signal when what plays changes */
  const change = (patch: Partial<ISignalSettings>) => {
    dispatch(setSignal(patch));
    if (playing && RESTART_KEYS.some((key) => key in patch)) {
      void engine.startSignal({ ...signal, ...patch });
    }
  };

  const changeType = (next: SignalType) => {
    // A tone at a noise level can be far louder at its one frequency
    const quieter =
      isTone(next) && !isTone(type) && signal.level > MAX_TONE_START_LEVEL;
    change({ type: next, ...(quieter ? { level: MAX_TONE_START_LEVEL } : {}) });
  };

  const changeBand = (band: NoiseBand) =>
    change(
      band === 'octave' || band === 'third'
        ? { band, bandCenter: snapCenter(band, signal.bandCenter) }
        : { band },
    );

  const noisy = type === 'pink' || type === 'white';
  const banded = type === 'pink' || type === 'lr';
  const narrow = signal.band === 'octave' || signal.band === 'third';

  const channel = type !== 'lr' && (
    <Radio.Group
      block
      optionType="button"
      value={signal.channel}
      options={[
        { label: 'Left', value: 'left' },
        { label: 'Both', value: 'both' },
        { label: 'Right', value: 'right' },
      ]}
      onChange={(e) => change({ channel: e.target.value as SignalChannel })}
    />
  );

  const band = banded && (
    <>
      <Select<NoiseBand>
        value={signal.band}
        style={{ width: '100%' }}
        options={NOISE_BAND_OPTIONS.map(({ value, label }) => ({
          value,
          label,
        }))}
        onChange={changeBand}
      />
      {narrow && (
        <Select<number>
          value={snapCenter(
            signal.band as 'octave' | 'third',
            signal.bandCenter,
          )}
          style={{ width: '100%' }}
          options={bandCenters(signal.band as 'octave' | 'third').map((b) => ({
            value: b.center,
            label: `Centered on ${b.label} Hz`,
          }))}
          onChange={(bandCenter) => change({ bandCenter })}
        />
      )}
      {type === 'pink' && (
        <Text type="secondary" style={{ fontSize: 13 }}>
          {NOISE_BAND_OPTIONS.find((o) => o.value === signal.band)?.description}
        </Text>
      )}
    </>
  );

  const sine = type === 'sine' && (
    <div>
      <Flex align="center" gap="small">
        <Text type="secondary" style={{ flex: 1 }}>
          Frequency
        </Text>
        <InputNumber<number>
          size="small"
          min={20}
          max={20000}
          value={signal.frequency}
          suffix="Hz"
          style={{ width: 110 }}
          onChange={(frequency) => frequency && change({ frequency })}
        />
      </Flex>
      <Slider
        min={0}
        max={SLIDER_STEPS}
        value={hzToSlider(signal.frequency)}
        tooltip={{
          formatter: (x) => `${formatFrequency(sliderToHz(x ?? 0))} Hz`,
        }}
        onChange={(x) => change({ frequency: sliderToHz(x) })}
      />
      <Flex gap={4} wrap>
        {SINE_PRESETS.map((hz) => (
          <Button
            key={hz}
            size="small"
            type={signal.frequency === hz ? 'primary' : 'default'}
            onClick={() => change({ frequency: hz })}
          >
            {formatFrequency(hz)} Hz
          </Button>
        ))}
      </Flex>
    </div>
  );

  const seconds = (
    label: string,
    key: 'sweepSeconds' | 'stepSeconds',
    values: number[],
  ) => (
    <Flex align="center" gap="small">
      <Text type="secondary" style={{ flex: 1 }}>
        {label}
      </Text>
      <Segmented<number>
        size="small"
        value={signal[key]}
        options={values.map((v) => ({ value: v, label: `${v} s` }))}
        onChange={(value) => change({ [key]: value })}
      />
    </Flex>
  );

  return (
    <Card
      size="small"
      title="Signal generator"
      extra={
        playing ? (
          <Button
            danger
            size="small"
            icon={<FontAwesomeIcon icon={faCirclePause} />}
            onClick={() => engine.stopSignal()}
          >
            Stop
          </Button>
        ) : (
          <Button
            type="primary"
            size="small"
            icon={<FontAwesomeIcon icon={faCirclePlay} />}
            onClick={() => void engine.startSignal(signal)}
          >
            Play
          </Button>
        )
      }
    >
      <Space direction="vertical" style={{ width: '100%' }}>
        <Select<SignalType>
          options={SIGNAL_TYPES}
          value={type}
          onChange={changeType}
          style={{ width: '100%' }}
        />
        <Text type="secondary" style={{ fontSize: 13 }}>
          {DESCRIPTIONS[type]}
        </Text>
        {channel}
        {noisy && signal.channel === 'both' && (
          <Checkbox
            checked={signal.uncorrelated}
            onChange={(e) => change({ uncorrelated: e.target.checked })}
          >
            Separate noise for each speaker
          </Checkbox>
        )}
        {band}
        {sine}
        {type === 'sweep' &&
          seconds('Sweep time', 'sweepSeconds', SWEEP_SECONDS)}
        {type === 'lr' && (
          <>
            {seconds('Time on each side', 'stepSeconds', STEP_SECONDS)}
            <Flex gap="small" aria-live="polite">
              {LR_SIDES.map((s) => (
                <SideLight
                  key={s}
                  $on={playing && side === s}
                  $color={colorPrimary}
                >
                  {SIDE_NAMES[s]}
                </SideLight>
              ))}
            </Flex>
          </>
        )}
        <div>
          <Text type="secondary">
            Level {signal.level} dBFS{isTone(type) ? '' : ' RMS'}
          </Text>
          <Slider
            min={MIN_SIGNAL_LEVEL}
            max={MAX_SIGNAL_LEVEL}
            value={signal.level}
            tooltip={{ formatter: (value) => `${value} dBFS` }}
            onChange={(level) => dispatch(setSignal({ level }))}
          />
        </div>
        {isTone(type) ? (
          <Text type="danger" style={{ fontSize: 12 }}>
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              style={{ marginRight: 6 }}
            />
            A loud pure tone can damage a tweeter, and a loud low tone a woofer.
            Start quiet and turn up slowly.
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Turn the amplifier or interface down before you press Play, then
            bring it up slowly.
          </Text>
        )}
      </Space>
    </Card>
  );
};

export default SignalGenerator;
