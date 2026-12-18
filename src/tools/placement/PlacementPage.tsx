import {
  faCouch,
  faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Col,
  Flex,
  InputNumber,
  Row,
  Slider,
  Table,
  Typography,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { Link } from 'react-router-dom';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { frequencyTooltip, onLogX } from '../manual/chartHelpers';
import { MEASURE_PATH } from '../measure/paths';
import SeatChart from '../room/components/SeatChart';
import { useRoomState } from '../room/hooks';
import { ROOM_PATH } from '../room/paths';
import { IRoomState, setRoom } from '../room/slice';
import ToolHeader from '../rta/components/ToolHeader';
import { useAppDispatch } from '../rta/hooks';
import TopView from './components/TopView';
import {
  BOUNDARY_NAMES,
  boundaryResponse,
  EAR_HEIGHT,
  IPlacement,
  IReflection,
  reflections,
  stackedDips,
  suggestPlacement,
  triangle,
} from './dsp/placement';

const { Paragraph, Text } = Typography;

/** The chart's range, where speaker boundary interference matters */
const LOW = 20;
const HIGH = 500;
const TICKS = [20, 30, 50, 100, 200, 300, 500];
const FREQUENCIES = Array.from(
  { length: Math.round(Math.log2(HIGH / LOW) * 48) + 1 },
  (_, i) => LOW * 2 ** (i / 48),
);
/** The other curves move the speakers this far, in meters */
const MOVE = 0.25;
/** Closer than this to the wall, the first dip is above most woofers' bass */
const NEAR_WALL = 0.3;

const SIZES: { key: 'length' | 'width' | 'height'; label: string }[] = [
  { key: 'length', label: 'Length' },
  { key: 'width', label: 'Width' },
  { key: 'height', label: 'Height' },
];

const meters = (value?: number) => `${value?.toFixed(2)} m`;

/**
 * Where to put the seat and the speakers in a rectangular room, before
 * measuring: the 38 % seat, the equilateral triangle, the bass dips from the
 * walls near each speaker, and the length modes at the seat
 */
const PlacementPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useRoomState();
  const { length, width, height } = room;
  const size = { length, width, height };
  const placement: IPlacement = {
    seat: room.seat,
    distance: room.speakerDistance,
    spacing: room.speakerSpacing,
    height: room.speakerHeight,
  };
  const set = (patch: Partial<IRoomState>) => dispatch(setRoom(patch));
  const shape = triangle(size, placement);
  const list = reflections(size, placement);
  const stacked = stackedDips(list);

  const suggest = () => {
    const best = suggestPlacement(size, room.speakerHeight);
    const round = (value: number) => Math.round(value * 100) / 100;
    set({
      seat: round(best.seat),
      speakerDistance: round(best.distance),
      speakerSpacing: round(best.spacing),
    });
  };

  const at = (distance: number) => ({ ...placement, distance });
  const curves = [
    {
      name: `Now, ${meters(placement.distance)}`,
      distance: placement.distance,
      dash: 'Solid',
    },
    {
      name: `${MOVE * 100} cm closer`,
      distance: placement.distance - MOVE,
      dash: 'ShortDash',
    },
    {
      name: `${MOVE * 100} cm further`,
      distance: placement.distance + MOVE,
      dash: 'ShortDot',
    },
  ].filter((c) => c.distance > 0.05 && c.distance < placement.seat);
  const options: Highcharts.Options = {
    chart: { height: 320, animation: false },
    exporting: { enabled: false },
    xAxis: {
      min: Math.log10(LOW),
      max: Math.log10(HIGH),
      tickPositions: TICKS.map(Math.log10),
      labels: {
        formatter() {
          return String(Math.round(10 ** Number(this.value)));
        },
      },
      title: { text: 'Frequency (Hz)' },
      gridLineWidth: 1,
      crosshair: true,
    },
    yAxis: {
      title: { text: 'Level at the seat (dB)' },
      tickInterval: 6,
      softMin: -18,
      softMax: 12,
      plotLines: [{ value: 0, color: 'var(--sl-text-tertiary)', width: 1 }],
    },
    tooltip: frequencyTooltip,
    legend: { enabled: true },
    plotOptions: { series: { animation: false } },
    series: curves.map((c, i) => ({
      type: 'line' as const,
      name: c.name,
      color: CATEGORICAL_COLORS[i],
      dashStyle: c.dash as Highcharts.DashStyleValue,
      lineWidth: i === 0 ? 2.5 : 1.5,
      zIndex: curves.length - i,
      data: onLogX(boundaryResponse(size, at(c.distance), FREQUENCIES)),
    })),
  };

  const sliders: {
    key: keyof IRoomState;
    label: string;
    min: number;
    max: number;
    note: string;
  }[] = [
    {
      key: 'seat',
      label: 'Seat from the front wall',
      min: 0.5,
      max: length,
      note: `${Math.round((room.seat / length) * 100)} % of the length`,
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
      min: 0.5,
      max: width - 0.1,
      note: `${meters(shape.sideGap)} from each side wall`,
    },
  ];

  return (
    <>
      <ToolHeader
        icon={<FontAwesomeIcon icon={faCouch} />}
        name="Speaker placement"
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Flex vertical gap="middle">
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
                      <Text strong>{meters(room[key])}</Text>
                    </Flex>
                    <Slider
                      min={min}
                      max={max}
                      step={0.01}
                      value={room[key]}
                      tooltip={{ formatter: (value) => meters(value) }}
                      onChange={(value) => set({ [key]: value })}
                      style={{ margin: '4px 0' }}
                    />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {note}
                    </Text>
                  </div>
                ))}
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Woofer height
                  </Text>
                  <InputNumber<number>
                    min={0.1}
                    max={height - 0.1}
                    step={0.05}
                    value={room.speakerHeight}
                    suffix="m"
                    style={{ width: '100%' }}
                    onChange={(value) => value && set({ speakerHeight: value })}
                  />
                </div>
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
                  Suggest puts the seat at 38 % of the length and the speakers
                  in an equilateral triangle with it: 60° at the seat, each
                  speaker as far from you as from the other. Turn them in to
                  point at your ears, {EAR_HEIGHT} m up when seated.
                </Text>
              </Flex>
            </Card>
          </Flex>
        </Col>
        <Col xs={24} lg={15}>
          <Flex vertical gap="middle">
            <Card size="small" title="From above">
              <TopView room={size} placement={placement} />
            </Card>
            <Card size="small" title="Bass dips from nearby walls">
              <HighchartsReact highcharts={Highcharts} options={options} />
              <Paragraph type="secondary" style={{ fontSize: 13 }}>
                Bass leaves a speaker in every direction, so some of it bounces
                off the wall behind the speaker and comes back late. Where it is
                half a wavelength late, it cancels the direct sound and that
                note dips. This is speaker boundary interference (SBIR). The
                chart adds the front wall, both side walls, the floor and the
                ceiling for the left speaker, and leaves out the room modes,
                which the chart below covers.
              </Paragraph>
              <Table<IReflection>
                size="small"
                rowKey="boundary"
                pagination={false}
                dataSource={list}
                columns={[
                  {
                    title: 'Surface',
                    render: (_, r) => BOUNDARY_NAMES[r.boundary],
                  },
                  { title: 'Distance', render: (_, r) => meters(r.distance) },
                  {
                    title: 'First dip',
                    render: (_, r) => `${Math.round(r.firstDip)} Hz`,
                  },
                ]}
              />
              <Paragraph style={{ margin: '12px 0 0' }}>
                {stacked.length ? (
                  <>
                    <Text strong>Dips land together:</Text>{' '}
                    {stacked
                      .map(
                        ([a, b]) =>
                          `${BOUNDARY_NAMES[a.boundary].toLowerCase()} and ${BOUNDARY_NAMES[b.boundary].toLowerCase()}`,
                      )
                      .join('; ')}
                    . Change one of the distances so the dips spread out and
                    each one is shallower.
                  </>
                ) : (
                  <>
                    <Text strong>The dips are spread out,</Text> so none of them
                    is made deeper by another.
                  </>
                )}{' '}
                {placement.distance < NEAR_WALL
                  ? 'The speakers are close to the front wall, which pushes its dip up and lifts the bass. Use the bass or boundary switch on the speakers, if they have one.'
                  : 'Moving the speakers closer to the front wall moves its dip up and out of the bass; moving them further moves it down, where bass traps behind the speakers are the only fix.'}
              </Paragraph>
            </Card>
            <SeatChart />
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              The room&apos;s size is shared with{' '}
              <Link to={ROOM_PATH}>Room modes</Link>. Once the speakers are in
              place, check the result with{' '}
              <Link to={MEASURE_PATH}>Measure</Link>.
            </Paragraph>
          </Flex>
        </Col>
      </Row>
    </>
  );
};

export default PlacementPage;
