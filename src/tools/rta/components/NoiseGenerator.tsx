import { PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { Button, Card, Radio, Select, Slider, Space, Typography } from 'antd';

import { useEngine, useEngineStatus } from '../audio/engineContext';
import { NOISE_BANDS, NoiseBand } from '../dsp/pinkNoise';
import { useAppDispatch, useRtaState } from '../hooks';
import type { INoiseSettings, NoiseChannel } from '../interfaces';
import { MAX_NOISE_LEVEL, MIN_NOISE_LEVEL } from '../options';
import { setNoise } from '../slice';

const { Text } = Typography;

/** Plays pink noise through the left, right or both speakers */
const NoiseGenerator: React.FC = () => {
  const engine = useEngine();
  const { noise: playing } = useEngineStatus();
  const dispatch = useAppDispatch();
  const { noise } = useRtaState();

  /** Saves a change, and restarts the noise when its routing changes */
  const change = (patch: Partial<INoiseSettings>) => {
    dispatch(setNoise(patch));
    if (playing) void engine.startNoise({ ...noise, ...patch });
  };

  return (
    <Card
      size="small"
      title="Pink noise"
      extra={
        playing ? (
          <Button
            danger
            size="small"
            icon={<PauseCircleOutlined />}
            onClick={() => engine.stopNoise()}
          >
            Stop
          </Button>
        ) : (
          <Button
            type="primary"
            size="small"
            icon={<PlayCircleOutlined />}
            onClick={() => void engine.startNoise(noise)}
          >
            Play
          </Button>
        )
      }
    >
      <Space direction="vertical" style={{ width: '100%' }}>
        <Radio.Group
          block
          optionType="button"
          value={noise.channel}
          options={[
            { label: 'Left', value: 'left' },
            { label: 'Both', value: 'both' },
            { label: 'Right', value: 'right' },
          ]}
          onChange={(e) => change({ channel: e.target.value as NoiseChannel })}
        />
        <Select<NoiseBand>
          value={noise.band}
          style={{ width: '100%' }}
          options={Object.entries(NOISE_BANDS).map(([value, band]) => ({
            label: band.name,
            value: value as NoiseBand,
          }))}
          onChange={(band) => change({ band })}
        />
        <Text type="secondary" style={{ fontSize: 13 }}>
          {NOISE_BANDS[noise.band].description}
        </Text>
        <div>
          <Text type="secondary">Level {noise.level} dBFS RMS</Text>
          <Slider
            min={MIN_NOISE_LEVEL}
            max={MAX_NOISE_LEVEL}
            value={noise.level}
            tooltip={{ formatter: (value) => `${value} dBFS` }}
            onChange={(level) => dispatch(setNoise({ level }))}
          />
        </div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Turn the amplifier or interface down before you press Play, then bring
          it up slowly.
        </Text>
      </Space>
    </Card>
  );
};

export default NoiseGenerator;
