import { Card, Flex, Segmented, Table, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useState } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { frequencyTooltip, onLogX } from '../../manual/chartHelpers';
import { logFrequencies } from '../dsp/modal';
import {
  asymmetry,
  Boundary,
  BOUNDARY_NAMES,
  boundaryResponse,
  IDesk,
  IReflection,
  reflections,
  Speaker,
  stackedDips,
} from '../dsp/placement';
import { BOUNDARY_COLORS, IPlacementModel, meters } from '../hooks';

const { Paragraph, Text } = Typography;

const LOW = 20;
const HIGH = 500;
const TICKS = [20, 30, 50, 100, 200, 300, 500];
const FREQUENCIES = logFrequencies(LOW, HIGH, 225);
/** The other curves move the speakers this far, in meters */
const MOVE = 0.25;
/** Closer than this to the wall, the first dip is above most woofers' bass */
const NEAR_WALL = 0.3;
/** Side gaps that differ by more than this make the stereo image lean */
const LOPSIDED = 0.3;

/** Where to put an absorber for a reflection, in words */
const absorberSpot = (r: IReflection, desk: IDesk | null): string => {
  const [x, y, z] = r.point.map((v) => v.toFixed(2));
  switch (r.boundary) {
    case 'left':
    case 'right':
      return `${x} m from the front wall, ${z} m up`;
    case 'front':
      return `${y} m from the left wall, ${z} m up`;
    case 'ceiling':
      return `${x} m from the front wall, ${y} m from the left`;
    case 'floor':
      return `A rug around ${x} m from the front wall, ${y} m from the left`;
    case 'desk':
      return `${(r.point[0] - (desk?.gap ?? 0)).toFixed(2)} m from the desk's back edge. Stands that raise and tilt the speakers, or the speakers at the desk's front edge, beat padding here.`;
  }
};

interface IRow {
  boundary: Boundary;
  left?: IReflection;
  right?: IReflection;
}

/** The walls, floor, ceiling and desk near each speaker, and the bass dips they cause */
const ReflectionsCard: React.FC<{ model: IPlacementModel }> = ({ model }) => {
  const { size, placement, desk } = model;
  const [speaker, setSpeaker] = useState<Speaker>('left');
  const lists = {
    left: reflections(size, placement, 'left', desk),
    right: reflections(size, placement, 'right', desk),
  };
  const list = lists[speaker];
  const stacked = stackedDips(list);
  const lopsided = asymmetry(size, placement);
  const rows: IRow[] = (
    ['front', 'left', 'right', 'floor', 'ceiling', 'desk'] as Boundary[]
  )
    .map((boundary) => ({
      boundary,
      left: lists.left.find((r) => r.boundary === boundary),
      right: lists.right.find((r) => r.boundary === boundary),
    }))
    .filter((row) => row.left ?? row.right);

  const curves = [
    { name: 'Now', distance: placement.distance, dash: 'Solid' },
    {
      name: `${MOVE * 100} cm closer to the front wall`,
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
    plotOptions: { series: { animation: false, marker: { enabled: false } } },
    series: curves.map((c, i) => ({
      type: 'line' as const,
      name: c.name,
      color: CATEGORICAL_COLORS[i],
      dashStyle: c.dash as Highcharts.DashStyleValue,
      lineWidth: i === 0 ? 2.5 : 1.5,
      zIndex: curves.length - i,
      data: onLogX(
        boundaryResponse(
          size,
          { ...placement, distance: c.distance },
          FREQUENCIES,
          null,
          speaker,
          desk,
        ),
      ),
    })),
  };

  const dip = (r?: IReflection) =>
    r ? `${Math.round(r.firstDip)} Hz (${meters(r.distance)})` : '–';

  return (
    <Card
      size="small"
      title="Reflections and bass dips"
      extra={
        <Segmented<Speaker>
          size="small"
          options={[
            { value: 'left', label: 'Left speaker' },
            { value: 'right', label: 'Right speaker' },
          ]}
          value={speaker}
          onChange={setSpeaker}
        />
      }
    >
      <Flex vertical gap="small">
        <HighchartsReact highcharts={Highcharts} options={options} />
        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
          Bass leaves a speaker in every direction, so some of it bounces off
          the nearby surfaces and comes back late. Where it is half a wavelength
          late, it cancels the direct sound and that note dips. This is speaker
          boundary interference (SBIR). The chart adds the first reflection from
          each surface for one speaker, without the room modes, which the bass
          chart above covers.
        </Paragraph>
        <Table<IRow>
          size="small"
          rowKey="boundary"
          pagination={false}
          dataSource={rows}
          scroll={{ x: 640 }}
          columns={[
            {
              title: 'Surface',
              render: (_, row) => (
                <Text style={{ whiteSpace: 'nowrap' }}>
                  <span style={{ color: BOUNDARY_COLORS[row.boundary] }}>
                    ●
                  </span>{' '}
                  {BOUNDARY_NAMES[row.boundary]}
                </Text>
              ),
            },
            { title: 'Left: first dip', render: (_, row) => dip(row.left) },
            { title: 'Right: first dip', render: (_, row) => dip(row.right) },
            {
              title: `Absorber spot (${speaker} speaker)`,
              width: '45%',
              render: (_, row) => {
                const r = row[speaker];
                return r ? absorberSpot(r, desk) : '–';
              },
            },
          ]}
        />
        <Paragraph style={{ margin: 0 }}>
          {stacked.length ? (
            <>
              <Text strong>Dips land together</Text> for the {speaker} speaker:{' '}
              {stacked
                .map(
                  ([a, b]) =>
                    `${BOUNDARY_NAMES[a.boundary].toLowerCase()} and ${BOUNDARY_NAMES[b.boundary].toLowerCase()}`,
                )
                .join('; ')}
              . Change one of the distances so the dips spread out and each one
              is shallower.
            </>
          ) : (
            <>
              <Text strong>
                The {speaker} speaker&apos;s dips are spread out
              </Text>
              , so none of them is made deeper by another.
            </>
          )}{' '}
          {placement.distance < NEAR_WALL
            ? 'The speakers are close to the front wall, which pushes its dip up and lifts the bass. Use the bass or boundary switch on the speakers, if they have one.'
            : 'Moving the speakers closer to the front wall moves its dip up and out of the bass. Moving them further moves it down, where bass traps behind the speakers are the only fix.'}
        </Paragraph>
        {lopsided > LOPSIDED && (
          <Paragraph style={{ margin: 0 }}>
            <Text strong>The setup is off to one side.</Text> One speaker is{' '}
            {lopsided.toFixed(2)} m closer to its side wall than the other, so
            its reflection comes back sooner and louder, and the stereo image
            leans toward it. An absorber at the near wall&apos;s mirror point
            evens this out; the 3D and top views mark it.
          </Paragraph>
        )}
      </Flex>
    </Card>
  );
};

export default ReflectionsCard;
