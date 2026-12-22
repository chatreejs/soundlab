import { Card, Flex, Slider, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { useAppDispatch } from '../../rta/hooks';
import { modePressure, SPEED_OF_SOUND } from '../dsp/roomModes';
import { useRoomState } from '../hooks';
import { setRoom } from '../slice';

const { Text } = Typography;

/** The length modes drawn along the room */
const ORDERS = [1, 2, 3, 4];
const STEPS = 200;

/** Below this level, a mode is nearly silent at the seat */
const NULL_DB = -20;

const seatLevel = (pressure: number): string => {
  const db = 20 * Math.log10(pressure);
  return db < NULL_DB ? 'null' : `${db.toFixed(0)} dB`;
};

/**
 * The first length modes' pressure from the front wall to the back wall, and
 * how loud each one is at the seat
 */
const SeatChart: React.FC = () => {
  const dispatch = useAppDispatch();
  const { length, seat } = useRoomState();

  const options = useMemo<Highcharts.Options>(
    () => ({
      // The Room modes charts keep the card's background instead of the black plot
      chart: {
        height: 260,
        animation: false,
        plotBackgroundColor: 'transparent',
      },
      exporting: { enabled: false },
      xAxis: {
        min: 0,
        max: length,
        title: { text: 'Distance from the front wall (m)' },
        gridLineWidth: 1,
        plotLines: [
          {
            value: seat,
            color: 'var(--sl-text)',
            width: 2,
            zIndex: 5,
            label: {
              text: 'Seat',
              rotation: 0,
              style: { color: 'var(--sl-text)' },
            },
          },
        ],
      },
      yAxis: { min: 0, max: 1, title: { text: 'Pressure' } },
      tooltip: { valueDecimals: 2, headerFormat: '{point.x:.2f} m<br/>' },
      plotOptions: { series: { animation: false } },
      series: ORDERS.map((n, i) => ({
        type: 'line' as const,
        name: `${((n * SPEED_OF_SOUND) / (2 * length)).toFixed(0)} Hz (${n},0,0)`,
        color: CATEGORICAL_COLORS[i],
        data: Array.from({ length: STEPS + 1 }, (_, step) => {
          const x = (step / STEPS) * length;
          return [x, modePressure(n, x, length)];
        }),
      })),
      legend: { enabled: true },
    }),
    [length, seat],
  );

  return (
    <Card size="small" title="Where you sit in the length modes">
      <Flex vertical gap="small">
        <Text type="secondary" style={{ fontSize: 13 }}>
          Each mode is loudest at the walls. Where its line touches zero, it
          cancels and that note goes missing.
        </Text>
        <div>
          <Text type="secondary">
            Seat {seat.toFixed(2)} m from the front wall,{' '}
            {Math.round((seat / length) * 100)} % of the length
          </Text>
          <Slider
            min={0}
            max={length}
            step={0.05}
            value={seat}
            tooltip={{ formatter: (value) => `${value?.toFixed(2)} m` }}
            onChange={(value) => dispatch(setRoom({ seat: value }))}
          />
        </div>
        <HighchartsReact highcharts={Highcharts} options={options} />
        <Flex gap="middle" wrap>
          {ORDERS.map((n, i) => (
            <Text key={n}>
              <span style={{ color: CATEGORICAL_COLORS[i] }}>●</span>{' '}
              {((n * SPEED_OF_SOUND) / (2 * length)).toFixed(0)} Hz:{' '}
              <b>{seatLevel(modePressure(n, seat, length))}</b>
            </Text>
          ))}
        </Flex>
      </Flex>
    </Card>
  );
};

export default SeatChart;
