import { AudioMutedOutlined, AudioOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Flex,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useEngine, useEngineStatus } from '../audio/engineContext';
import { listInputs } from '../audio/RtaEngine';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import { FFT_SIZES, FftSize } from '../interfaces';
import { rtaPath } from '../paths';
import { setAnalyzer } from '../slice';
import LevelMeter from './LevelMeter';
import { formatSignedDb } from '@utils';

const { Text } = Typography;

/** Starts and stops the microphone, picks the input and FFT size, and meters the input */
interface IMicBarProps {
  /** Shows the horizontal input meter. Off where the page has its own. */
  meter?: boolean;
}

const MicBar: React.FC<IMicBarProps> = ({ meter = true }) => {
  const engine = useEngine();
  const status = useEngineStatus();
  const dispatch = useAppDispatch();
  const { analyzer, calibration } = useRtaState();
  const { calibrated } = useDisplayUnit();
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const running = status.mic === 'running';

  const refreshInputs = useCallback(() => {
    void listInputs().then(setInputs);
  }, []);

  // Device names appear once the user allows the microphone
  useEffect(refreshInputs, [refreshInputs, status.mic]);
  useEffect(() => {
    navigator.mediaDevices?.addEventListener('devicechange', refreshInputs);
    return () =>
      navigator.mediaDevices?.removeEventListener(
        'devicechange',
        refreshInputs,
      );
  }, [refreshInputs]);

  const start = (deviceId: string | null) => void engine.start(deviceId);

  const sampleRate = status.sampleRate;
  const binWidth = (size: FftSize) =>
    sampleRate ? ` · ${(sampleRate / size).toFixed(1)} Hz` : '';

  return (
    <Card size="small">
      <Flex wrap gap="middle" align="center">
        {running ? (
          <Button
            danger
            icon={<AudioMutedOutlined />}
            onClick={() => engine.stop()}
          >
            Stop mic
          </Button>
        ) : (
          <Button
            type="primary"
            icon={<AudioOutlined />}
            loading={status.mic === 'starting'}
            onClick={() => start(analyzer.deviceId)}
          >
            Start mic
          </Button>
        )}
        <Space size={4}>
          <Text type="secondary">Input</Text>
          <Select<string>
            value={analyzer.deviceId ?? 'default'}
            style={{ width: 240 }}
            popupMatchSelectWidth={false}
            options={[
              { label: 'System default', value: 'default' },
              ...inputs
                .filter(
                  (input) => input.deviceId && input.deviceId !== 'default',
                )
                .map((input, i) => ({
                  label: input.label || `Microphone ${i + 1}`,
                  value: input.deviceId,
                })),
            ]}
            onChange={(value) => {
              const deviceId = value === 'default' ? null : value;
              dispatch(setAnalyzer({ deviceId }));
              if (running) start(deviceId);
            }}
          />
        </Space>
        <Space size={4}>
          <Text type="secondary">FFT</Text>
          <Select<FftSize>
            value={analyzer.fftSize}
            style={{ width: 150 }}
            options={FFT_SIZES.map((size) => ({
              label: `${size / 1024}k${binWidth(size)}`,
              value: size,
            }))}
            onChange={(value) => dispatch(setAnalyzer({ fftSize: value }))}
          />
        </Space>
        <Flex wrap gap={4} style={{ marginLeft: 'auto' }}>
          {running && sampleRate && (
            <Tag>{(sampleRate / 1000).toFixed(1)} kHz</Tag>
          )}
          {calibrated ? (
            <Tag color="green">
              Calibrated {formatSignedDb(calibration.offset)} dB
            </Tag>
          ) : (
            <Link to={rtaPath('calibration')}>
              <Tag color="gold">Uncalibrated: levels in dBFS</Tag>
            </Link>
          )}
        </Flex>
      </Flex>
      {meter && (
        <div style={{ marginTop: 12 }}>
          <LevelMeter />
        </div>
      )}
      {status.mic === 'error' && status.error && (
        <Alert
          type="error"
          showIcon
          message={status.error}
          style={{ marginTop: 12 }}
        />
      )}
    </Card>
  );
};

export default MicBar;
