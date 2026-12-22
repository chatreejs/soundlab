import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Col,
  Divider,
  Flex,
  InputNumber,
  Row,
  Slider,
  Switch,
  Typography,
} from 'antd';

import { useRoomState } from '../../room/hooks';
import { IRoomState, setRoom } from '../../room/slice';
import { useAppDispatch } from '../../rta/hooks';
import { aim, EAR_HEIGHT, suggestPlacement, triangle } from '../dsp/placement';
import { meters, usePlacementModel } from '../hooks';
import AimNote from './AimNote';

const { Text } = Typography;

const SIZES: { key: 'length' | 'width' | 'height'; label: string }[] = [
  { key: 'length', label: 'Length' },
  { key: 'width', label: 'Width' },
  { key: 'height', label: 'Height' },
];

const DESK_SIZES: {
  key: 'deskHeight' | 'deskDepth' | 'deskWidth' | 'deskGap';
  label: string;
  min: number;
}[] = [
  { key: 'deskHeight', label: 'Desk height', min: 0.4 },
  { key: 'deskDepth', label: 'Depth', min: 0.3 },
  { key: 'deskWidth', label: 'Width', min: 0.5 },
  { key: 'deskGap', label: 'Gap to the wall', min: 0 },
];

/** Speakers on a desk sit about this far above it, to the woofer */
const ON_DESK = 0.25;
/** The speakers stay at least this far inside the side walls */
const WALL_MARGIN = 0.05;

const round = (value: number) => Math.round(value * 100) / 100;

/** The room's size, where the desk and seat are, and the speakers on it */
const PlacementForm: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useRoomState();
  const { size, placement } = usePlacementModel();
  const shape = triangle(size, placement);
  const pointing = aim(size, placement, room.speakerTilt);
  const nearest = Math.min(room.seatSide, room.width - room.seatSide);
  const maxSpacing = Math.max(0.3, 2 * (nearest - WALL_MARGIN));

  const set = (patch: Partial<IRoomState>) => {
    // Moving the seat toward a wall pulls the speakers in with it
    if (patch.seatSide !== undefined) {
      const next = { ...room, ...patch };
      const near = Math.min(next.seatSide, next.width - next.seatSide);
      const most = Math.max(0.3, 2 * (near - WALL_MARGIN));
      if (next.speakerSpacing > most) patch.speakerSpacing = round(most);
    }
    dispatch(setRoom(patch));
  };

  const suggest = () => {
    const best = suggestPlacement(size, room.speakerHeight, room.seatSide);
    set({
      seat: round(best.seat),
      speakerDistance: round(best.distance),
      speakerSpacing: round(best.spacing),
    });
  };

  const toggleDesk = (on: boolean) =>
    set({
      desk: on,
      ...(on && room.speakerHeight <= room.deskHeight
        ? { speakerHeight: round(room.deskHeight + ON_DESK) }
        : {}),
    });

  const sliders: {
    key: keyof IRoomState;
    label: string;
    min: number;
    max: number;
    note: React.ReactNode;
  }[] = [
    {
      key: 'seatSide',
      label: 'Seat from the left wall',
      min: 0.3,
      max: Math.max(0.31, room.width - 0.3),
      note: (
        <>
          {Math.abs(room.seatSide - room.width / 2) < 0.05
            ? 'In the middle of the width'
            : `${meters(room.width - room.seatSide)} from the right wall`}
          {' · '}
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: 'auto', fontSize: 12 }}
            onClick={() => set({ seatSide: round(room.width / 2) })}
          >
            Center it
          </Button>
        </>
      ),
    },
    {
      key: 'seat',
      label: 'Seat from the front wall',
      min: 0.5,
      max: room.length,
      note: `${Math.round((room.seat / room.length) * 100)} % of the length`,
    },
    {
      key: 'speakerDistance',
      label: 'Speakers from the front wall',
      min: 0.05,
      max: Math.max(0.1, room.seat - 0.3),
      note: 'Measured to the woofer',
    },
    {
      key: 'speakerSpacing',
      label: 'Between the speakers',
      min: 0.3,
      max: maxSpacing,
      note: `${meters(shape.leftGap)} to the left wall, ${meters(shape.rightGap)} to the right`,
    },
  ];

  return (
    <Card
      size="small"
      title="Room and positions"
      extra={
        <Button
          size="small"
          type="primary"
          icon={<FontAwesomeIcon icon={faWandMagicSparkles} />}
          onClick={suggest}
        >
          Suggest
        </Button>
      }
    >
      <Flex vertical gap="middle">
        <Text type="secondary" style={{ fontSize: 12 }}>
          The front wall is the one behind the speakers. If your desk faces a
          side wall, call that the front and swap the length and width.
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
        {sliders.map(({ key, label, min, max, note }) => (
          <div key={key}>
            <Flex justify="space-between">
              <Text type="secondary" style={{ fontSize: 12 }}>
                {label}
              </Text>
              <Text strong>{meters(room[key] as number)}</Text>
            </Flex>
            <Slider
              min={min}
              max={max}
              step={0.01}
              value={Math.min(max, room[key] as number)}
              tooltip={{ formatter: (value) => meters(value) }}
              onChange={(value) => set({ [key]: value })}
              style={{ margin: '4px 0' }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {note}
            </Text>
          </div>
        ))}
        <Row gutter={8}>
          <Col span={12}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Woofer height
            </Text>
            <InputNumber<number>
              min={0.1}
              max={room.height - 0.1}
              step={0.05}
              value={room.speakerHeight}
              suffix="m"
              style={{ width: '100%' }}
              onChange={(value) => value && set({ speakerHeight: value })}
            />
          </Col>
          <Col span={12}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Tilted up
            </Text>
            <InputNumber<number>
              min={0}
              max={45}
              step={1}
              value={room.speakerTilt}
              suffix="°"
              style={{ width: '100%' }}
              onChange={(value) =>
                value !== null && set({ speakerTilt: value })
              }
            />
          </Col>
        </Row>
        <AimNote
          aim={pointing}
          tilt={room.speakerTilt}
          desk={room.desk}
          onUseBest={() =>
            set({ speakerTilt: Math.round(Math.max(0, pointing.bestTilt)) })
          }
        />
        <Divider style={{ margin: 0 }} />
        <Flex justify="space-between" align="center">
          <Text>Speakers on a desk</Text>
          <Switch checked={room.desk} onChange={toggleDesk} />
        </Flex>
        {room.desk && (
          <Row gutter={[8, 8]}>
            {DESK_SIZES.map(({ key, label, min }) => (
              <Col span={12} key={key}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {label}
                </Text>
                <InputNumber<number>
                  min={min}
                  max={10}
                  step={0.05}
                  value={room[key]}
                  suffix="m"
                  style={{ width: '100%' }}
                  onChange={(value) => value !== null && set({ [key]: value })}
                />
              </Col>
            ))}
            <Col span={24}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                The desk stays centered on the seat. Its top reflects sound into
                your ears; the reflections table says how much.
              </Text>
            </Col>
          </Row>
        )}
        <Row>
          <Col span={12}>
            <Text type="secondary">Angle at the seat</Text>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {Math.round(shape.angle)}°
            </div>
          </Col>
          <Col span={12}>
            <Text type="secondary">Speaker to ears</Text>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {meters(shape.listening)}
            </div>
          </Col>
        </Row>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Suggest keeps the seat&apos;s place across the room, puts it at 38 %
          of the length and the speakers in an equilateral triangle with it: 60°
          at the seat, each speaker as far from you as from the other. Turn them
          in to point at your ears, {EAR_HEIGHT} m up when seated.
        </Text>
      </Flex>
    </Card>
  );
};

export default PlacementForm;
