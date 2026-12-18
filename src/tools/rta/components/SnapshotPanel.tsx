import { faCamera } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Checkbox,
  Empty,
  Flex,
  Input,
  Space,
  Typography,
} from 'antd';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { useEngine, useEngineStatus } from '../audio/engineContext';
import { snapshotColor } from '../colors';
import { useAppDispatch, useRtaState } from '../hooks';
import { powerToLevels } from '../levels';
import { rtaPath } from '../paths';
import Swatch from './Swatch';
import { addSnapshot, MAX_SNAPSHOTS, updateSnapshot } from '../slice';

const { Text } = Typography;

/** Captures the averaged curve, and shows or hides saved ones */
const SnapshotPanel: React.FC = () => {
  const engine = useEngine();
  const { mic } = useEngineStatus();
  const dispatch = useAppDispatch();
  const { snapshots, analyzer } = useRtaState();
  const [name, setName] = useState('');
  const full = snapshots.length >= MAX_SNAPSHOTS;
  const placeholder = `Snapshot ${snapshots.length + 1}`;

  const capture = () => {
    const frame = engine.getFrame();
    if (!frame) return;
    dispatch(
      addSnapshot({
        name: name.trim() || placeholder,
        levels: powerToLevels(frame.power),
        averaging: analyzer.averaging,
        averages: frame.averages,
        seconds: Math.round(frame.seconds * 10) / 10,
      }),
    );
    setName('');
  };

  return (
    <Card
      size="small"
      title="Snapshots"
      extra={<Link to={rtaPath('snapshots')}>Manage</Link>}
    >
      <Space direction="vertical" style={{ width: '100%' }}>
        <Space.Compact style={{ width: '100%' }}>
          <Input
            placeholder={placeholder}
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onPressEnter={capture}
            disabled={full}
          />
          <Button
            type="primary"
            icon={<FontAwesomeIcon icon={faCamera} />}
            disabled={mic !== 'running' || full}
            onClick={capture}
          >
            Capture
          </Button>
        </Space.Compact>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {full
            ? `You have ${MAX_SNAPSHOTS} snapshots, the most there can be. Delete one to capture another.`
            : 'Set averaging to ∞ and wait 10–20 seconds for the curve to settle, then capture.'}
        </Text>
        {snapshots.length ? (
          <Flex vertical gap={4}>
            {snapshots.map((snapshot, i) => (
              <Checkbox
                key={snapshot.id}
                checked={snapshot.visible}
                onChange={(e) =>
                  dispatch(
                    updateSnapshot({
                      id: snapshot.id,
                      visible: e.target.checked,
                    }),
                  )
                }
              >
                <Space size={6}>
                  <Swatch color={snapshotColor(i)} />
                  {snapshot.name}
                </Space>
              </Checkbox>
            ))}
          </Flex>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No snapshots yet"
            style={{ margin: '8px 0' }}
          />
        )}
      </Space>
    </Card>
  );
};

export default SnapshotPanel;
