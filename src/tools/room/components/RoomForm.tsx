import { Card, Col, Flex, InputNumber, Row, Typography } from 'antd';

import { useAppDispatch } from '../../rta/hooks';
import { useRoomState } from '../hooks';
import { IRoomState, setRoom } from '../slice';

const { Text } = Typography;

const SIZES: { key: 'length' | 'width' | 'height'; label: string }[] = [
  { key: 'length', label: 'Length' },
  { key: 'width', label: 'Width' },
  { key: 'height', label: 'Height' },
];

interface IRoomFormProps {
  volume: number;
  schroeder: number;
}

/** The room's size and reverb time, and what follows from them */
const RoomForm: React.FC<IRoomFormProps> = ({ volume, schroeder }) => {
  const dispatch = useAppDispatch();
  const room = useRoomState();
  const set = (patch: Partial<IRoomState>) => dispatch(setRoom(patch));

  return (
    <Card size="small" title="Room">
      <Flex vertical gap="middle">
        <Text type="secondary" style={{ fontSize: 13 }}>
          Measure inside, wall to wall. The length runs from the wall behind the
          speakers to the wall behind you.
        </Text>
        <Row gutter={[8, 8]}>
          {SIZES.map(({ key, label }) => (
            <Col span={8} key={key}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {label}
              </Text>
              <InputNumber<number>
                min={1.5}
                max={30}
                step={0.1}
                value={room[key]}
                suffix="m"
                style={{ width: '100%' }}
                onChange={(value) => value && set({ [key]: value })}
              />
            </Col>
          ))}
        </Row>
        <div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Reverb time (RT60)
          </Text>
          <InputNumber<number>
            min={0.1}
            max={3}
            step={0.05}
            value={room.rt60}
            suffix="s"
            style={{ width: '100%' }}
            onChange={(value) => value && set({ rt60: value })}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>
            Measure it on the Measure tool&apos;s RT60 page, or keep 0.4 s for a
            furnished room.
          </Text>
        </div>
        <Row>
          <Col span={12}>
            <Text type="secondary">Volume</Text>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {volume.toFixed(1)} m³
            </div>
          </Col>
          <Col span={12}>
            <Text type="secondary">Schroeder frequency</Text>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {Math.round(schroeder)} Hz
            </div>
          </Col>
        </Row>
      </Flex>
    </Card>
  );
};

export default RoomForm;
