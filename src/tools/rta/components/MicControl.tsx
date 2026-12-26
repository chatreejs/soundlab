import {
  faGear,
  faMicrophone,
  faMicrophoneSlash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Badge,
  Button,
  Drawer,
  Flex,
  Grid,
  Popover,
  Select,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

import { formatSignedDb } from '@utils';
import { MIC_PATH } from '../../mic/paths';
import { useEngine, useEngineStatus } from '../audio/engineContext';
import { isSingleChannel, listInputs } from '../audio/RtaEngine';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import { FFT_SIZES, FftSize, InputChannel } from '../interfaces';
import { setAnalyzer } from '../slice';

const { Text } = Typography;

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

/** The mic's input and FFT size, its sample rate and the calibration */
const MicSettings: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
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

  // A running mic reports its own channel count. Some browsers don't list the
  // system default as a device, so its count is unknown until the mic starts.
  const singleChannel = running
    ? status.inputChannel === null
    : isSingleChannel(
        inputs.find(
          (input) => input.deviceId === (analyzer.deviceId ?? 'default'),
        ),
      );

  const sampleRate = status.sampleRate;
  const binWidth = (size: FftSize) =>
    sampleRate ? ` · ${(sampleRate / size).toFixed(1)} Hz` : '';

  return (
    <Flex vertical gap="middle" style={{ width: '100%' }}>
      <Field>
        <Text type="secondary">Input</Text>
        <Select<string>
          value={analyzer.deviceId ?? 'default'}
          popupMatchSelectWidth={false}
          options={[
            { label: 'System default', value: 'default' },
            ...inputs
              .filter((input) => input.deviceId && input.deviceId !== 'default')
              .map((input, i) => ({
                label: input.label || `Microphone ${i + 1}`,
                value: input.deviceId,
              })),
          ]}
          onChange={(value) => {
            const deviceId = value === 'default' ? null : value;
            // Most mics have only one channel, so go back to Input 1
            dispatch(setAnalyzer({ deviceId, inputChannel: 1 }));
            if (running) void engine.start(deviceId, 1);
          }}
        />
      </Field>
      {!singleChannel && (
        <Field>
          <Text type="secondary">Channel</Text>
          <Select<InputChannel>
            value={analyzer.inputChannel}
            options={[
              { label: 'Input 1', value: 1 },
              { label: 'Input 2', value: 2 },
            ]}
            onChange={(inputChannel) => {
              dispatch(setAnalyzer({ inputChannel }));
              if (running) void engine.start(analyzer.deviceId, inputChannel);
            }}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>
            On an audio interface, the input the mic is plugged into. Calibrate
            again after changing the input or channel.
          </Text>
        </Field>
      )}
      <Field>
        <Text type="secondary">FFT size</Text>
        <Select<FftSize>
          value={analyzer.fftSize}
          options={FFT_SIZES.map((size) => ({
            label: `${size / 1024}k${binWidth(size)}`,
            value: size,
          }))}
          onChange={(value) => dispatch(setAnalyzer({ fftSize: value }))}
        />
      </Field>
      <Flex wrap gap={4}>
        {running && sampleRate && (
          <Tag>{(sampleRate / 1000).toFixed(1)} kHz</Tag>
        )}
        {calibrated ? (
          <Tag color="green">
            Calibrated {formatSignedDb(calibration.offset)} dB
          </Tag>
        ) : (
          <Tag color="gold">Uncalibrated: levels in dBFS</Tag>
        )}
      </Flex>
      <Link to={MIC_PATH} onClick={onNavigate}>
        {calibrated ? 'Recalibrate the mic' : 'Calibrate the mic'}
      </Link>
      {status.mic === 'error' && status.error && (
        <Text type="danger">{status.error}</Text>
      )}
    </Flex>
  );
};

const WHITE = { color: '#fff', fontSize: 18 };

/**
 * The header's mic controls. One button starts and stops the mic. The other
 * opens the input, FFT size and calibration settings, in a popover on wide
 * screens and a bottom drawer on phones.
 */
const MicControl: React.FC = () => {
  const engine = useEngine();
  const status = useEngineStatus();
  const { analyzer } = useRtaState();
  const narrow = Grid.useBreakpoint().md === false;
  const [open, setOpen] = useState(false);
  const running = status.mic === 'running';

  const toggle = running ? (
    <Button
      danger
      type="primary"
      icon={<FontAwesomeIcon icon={faMicrophone} />}
      aria-label="Stop mic"
      onClick={() => engine.stop()}
    >
      {!narrow && 'Mic on'}
    </Button>
  ) : (
    <Button
      type="primary"
      icon={<FontAwesomeIcon icon={faMicrophoneSlash} />}
      aria-label="Start mic"
      loading={status.mic === 'starting'}
      onClick={() =>
        void engine.start(analyzer.deviceId, analyzer.inputChannel)
      }
    >
      {!narrow && 'Start mic'}
    </Button>
  );

  const settings = <MicSettings onNavigate={() => setOpen(false)} />;
  const gear = (
    <Badge dot={status.mic === 'error'} offset={[-6, 6]}>
      <Button
        type="text"
        aria-label="Mic settings"
        icon={<FontAwesomeIcon icon={faGear} style={WHITE} />}
        onClick={narrow ? () => setOpen(true) : undefined}
      />
    </Badge>
  );

  return (
    <Flex align="center" gap={4}>
      <Tooltip title={running ? 'Stop the mic' : undefined}>{toggle}</Tooltip>
      {narrow ? (
        <>
          {gear}
          <Drawer
            title="Mic settings"
            placement="bottom"
            height="auto"
            open={open}
            onClose={() => setOpen(false)}
          >
            {settings}
          </Drawer>
        </>
      ) : (
        <Popover
          title="Mic settings"
          trigger="click"
          placement="bottomRight"
          open={open}
          onOpenChange={setOpen}
          content={<div style={{ width: 300 }}>{settings}</div>}
        >
          {gear}
        </Popover>
      )}
    </Flex>
  );
};

export default MicControl;
