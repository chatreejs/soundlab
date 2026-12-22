import { Card, Col, Flex, Row, Statistic, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { frequencyTooltip } from '../../manual/chartHelpers';
import { schroederFrequency } from '../../room/dsp/roomModes';
import {
  logFrequencies,
  modalResponse,
  normalize,
  unevenness,
} from '../dsp/modal';
import { centered, positions } from '../dsp/placement';
import type { IPlacementModel } from '../hooks';

const { Paragraph, Text } = Typography;

const LOW = 20;
const HIGH = 200;
const TICKS = [20, 30, 50, 100, 200];
const FREQUENCIES = logFrequencies(LOW, HIGH, 160);
/** A seat closer than this to the middle of the width counts as centered */
const CENTERED_WITHIN = 0.05;
/** The card judges unevenness over this band, where rooms cause the most trouble */
const BAND: [number, number] = [30, 150];

const inBand = (levels: number[]) =>
  levels.filter(
    (_, i) => FREQUENCIES[i] >= BAND[0] && FREQUENCIES[i] <= BAND[1],
  );

/**
 * The bass at the seat from both speakers, from the room's modes, compared
 * with the same setup moved to the middle of the width
 */
const BassCard: React.FC<{ model: IPlacementModel }> = ({ model }) => {
  const { size, placement, rt60 } = model;
  const offCenter =
    Math.abs(placement.side - size.width / 2) >= CENTERED_WITHIN;

  const curves = useMemo(() => {
    const at = (p: typeof placement) => {
      const spots = positions(size, p);
      return modalResponse(
        size,
        rt60,
        [spots.left, spots.right],
        spots.ears,
        FREQUENCIES,
      );
    };
    const now = at(placement);
    const middle = offCenter ? at(centered(size, placement)) : null;
    return {
      now: normalize(now),
      middle: middle && normalize(middle),
      spreadNow: unevenness(inBand(now)),
      spreadMiddle: middle && unevenness(inBand(middle)),
    };
  }, [size, placement, rt60, offCenter]);

  const schroeder = schroederFrequency(
    rt60,
    size.length * size.width * size.height,
  );

  const options: Highcharts.Options = {
    chart: { height: 300, animation: false },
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
      plotBands: [
        {
          from: Math.log10(LOW),
          to: Math.log10(Math.min(HIGH, Math.max(LOW, schroeder))),
          color: 'var(--sl-range-overtones)',
          label: {
            text: 'Room modes rule',
            style: { color: 'var(--sl-text-secondary)', fontSize: '11px' },
            y: 14,
          },
          zIndex: 2,
        },
      ],
    },
    yAxis: {
      title: { text: 'Level at the seat (dB)' },
      tickInterval: 6,
      softMin: -18,
      softMax: 12,
      plotLines: [{ value: 0, color: 'var(--sl-text-tertiary)', width: 1 }],
    },
    tooltip: frequencyTooltip,
    legend: { enabled: !!curves.middle },
    plotOptions: { series: { animation: false, marker: { enabled: false } } },
    series: [
      {
        type: 'line',
        name: 'Where it is now',
        color: CATEGORICAL_COLORS[0],
        lineWidth: 2.5,
        zIndex: 3,
        data: curves.now.map((db, i) => [Math.log10(FREQUENCIES[i]), db]),
      },
      ...(curves.middle
        ? [
            {
              type: 'line' as const,
              name: 'Moved to the middle',
              color: CATEGORICAL_COLORS[1],
              dashStyle: 'ShortDash' as const,
              lineWidth: 1.5,
              zIndex: 2,
              data: curves.middle.map((db, i) => [
                Math.log10(FREQUENCIES[i]),
                db,
              ]),
            },
          ]
        : []),
    ],
  };

  const better =
    curves.spreadMiddle !== null &&
    curves.spreadMiddle < curves.spreadNow - 0.5;

  return (
    <Card size="small" title="Bass at the seat">
      <Flex vertical gap="small">
        <Row gutter={16}>
          <Col span={12}>
            <Statistic
              title={`Unevenness ${BAND[0]}–${BAND[1]} Hz, now`}
              value={curves.spreadNow.toFixed(1)}
              suffix="dB"
            />
          </Col>
          {curves.spreadMiddle !== null && (
            <Col span={12}>
              <Statistic
                title="In the middle of the width"
                value={curves.spreadMiddle.toFixed(1)}
                suffix="dB"
              />
            </Col>
          )}
        </Row>
        <HighchartsReact highcharts={Highcharts} options={options} />
        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
          A model of the room&apos;s modes with both speakers playing the same
          bass, damped by the reverb time ({rt60} s). Lower unevenness is
          smoother bass; under 3 dB is very good, over 6 dB means some notes
          boom and others go missing. It assumes hard, flat walls and speakers
          with flat bass, so trust the shape more than the exact numbers.
        </Paragraph>
        {curves.spreadMiddle !== null && (
          <Text>
            {better
              ? `Moving the desk to the middle of the wall would make the bass smoother here. If it has to stay off to the side, the evenness map on the top view shows other spots for the seat.`
              : `Here the off-center spot is about as good as the middle, or better, for the bass. What it costs is balance: the near and far side walls reflect differently, so treat the near wall's mirror points.`}
          </Text>
        )}
      </Flex>
    </Card>
  );
};

export default BassCard;
