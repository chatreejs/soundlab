import type { IRoomSize } from '../../room/dsp/roomModes';
import { IBassMap, mapColor } from '../dsp/modal';
import {
  deskArea,
  IDesk,
  IPlacement,
  positions,
  SEAT_SHARE,
  SPEAKERS,
  surfaceReflections,
} from '../dsp/placement';
import { BOUNDARY_COLORS, meters } from '../hooks';

/** The view draws in centimeters, so the text sizes are whole numbers */
const CM = 100;
const SPEAKER = { width: 22, depth: 26 };
const SEAT_RADIUS = 20;
interface ITopViewProps {
  room: IRoomSize;
  placement: IPlacement;
  desk: IDesk | null;
  /** Bass unevenness at ear height, which the view draws under everything else */
  map?: IBassMap | null;
}

/**
 * The room from above with the front wall at the top: the desk, the speakers
 * turned toward the seat, the listening triangle, the main distances, and
 * where each speaker's sound bounces off the walls
 */
const TopView: React.FC<ITopViewProps> = ({ room, placement, desk, map }) => {
  const width = room.width * CM;
  const length = room.length * CM;
  const font = Math.max(room.width, room.length) * 3.2;
  // Room for labels moved outside the walls when a gap is too small for them
  const pad = font * 4.2;
  const spots = positions(room, placement);
  // Screen positions in cm, across and then down
  const at = ([x, y]: number[]): [number, number] => [y * CM, x * CM];
  const seat = at(spots.ears);
  const speakers = [at(spots.left), at(spots.right)];
  const line = 'var(--sl-text-tertiary)';
  const text = { fill: 'var(--sl-text-secondary)', fontSize: font };
  const walls = SPEAKERS.flatMap((speaker) =>
    surfaceReflections(room, spots[speaker], spots.ears, desk, placement.side)
      .filter((r) => ['front', 'left', 'right'].includes(r.boundary))
      .map((r) => ({ ...r, speaker })),
  );
  const tick = font * 1.4;
  /** About how wide a label is, in cm */
  const labelWidth = (label: string) => label.length * font * 0.55;
  const frontLabel = meters(placement.distance);
  const leftLabel = meters(spots.left[1]);
  const rightLabel = meters(room.width - spots.right[1]);
  const frontGap = speakers[0][1] - SPEAKER.depth / 2;
  const leftGap = speakers[0][0] - SPEAKER.width / 2;
  const rightGap = width - speakers[1][0] - SPEAKER.width / 2;

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${length + 2 * pad}`}
      style={{ width: '100%', maxHeight: 460, display: 'block' }}
      role="img"
      aria-label="Top view of the room with the desk, the speakers and the seat"
    >
      <rect
        width={width}
        height={length}
        fill="var(--sl-fill)"
        stroke="var(--sl-border-strong)"
        strokeWidth={font / 3}
      />
      {map?.xs.map((x, i) =>
        map.ys.map((y, j) => {
          const w = width / map.ys.length;
          const h = length / map.xs.length;
          return (
            <rect
              key={`${i}-${j}`}
              x={y * CM - w / 2}
              y={x * CM - h / 2}
              width={w + 0.5}
              height={h + 0.5}
              fill={mapColor(map.values[i][j])}
              fillOpacity={0.45}
            />
          );
        }),
      )}
      <text x={width / 2} y={-font * 0.8} textAnchor="middle" {...text}>
        Front wall
      </text>
      <text x={width / 2} y={length + font * 1.6} textAnchor="middle" {...text}>
        Back wall
      </text>

      {/* 38 % of the length */}
      <line
        x1={0}
        x2={width}
        y1={length * SEAT_SHARE}
        y2={length * SEAT_SHARE}
        stroke={line}
        strokeDasharray={`${font / 2} ${font / 2}`}
        strokeWidth={font / 10}
      />
      <text
        x={width - font / 3}
        y={length * SEAT_SHARE - font / 3}
        textAnchor="end"
        {...text}
      >
        38 %
      </text>

      {desk &&
        (() => {
          const [x0, x1, y0, y1] = deskArea(desk, placement.side);
          return (
            <rect
              x={y0 * CM}
              y={x0 * CM}
              width={(y1 - y0) * CM}
              height={(x1 - x0) * CM}
              rx={2}
              fill="var(--sl-fill-strong)"
              stroke="var(--sl-border-strong)"
              strokeWidth={font / 8}
            />
          );
        })()}

      {/* The listening triangle */}
      <polygon
        points={[speakers[0], seat, speakers[1]]
          .map((p) => p.join(','))
          .join(' ')}
        fill="none"
        stroke="var(--soundlab-primary)"
        strokeOpacity={0.6}
        strokeDasharray={`${font / 2} ${font / 3}`}
        strokeWidth={font / 8}
      />

      {/* Distance from the front wall to the speakers */}
      <line
        x1={speakers[0][0]}
        x2={speakers[0][0]}
        y1={0}
        y2={speakers[0][1] - SPEAKER.depth / 2}
        stroke={line}
        strokeWidth={font / 10}
      />
      {frontGap > font * 1.6 ? (
        <text
          x={speakers[0][0] - font / 3}
          y={frontGap / 2 + font / 3}
          textAnchor="end"
          {...text}
        >
          {frontLabel}
        </text>
      ) : (
        // The label doesn't fit beside the line, so it goes above the front wall
        <text
          x={speakers[0][0]}
          y={-font * 0.4}
          textAnchor={
            speakers[0][0] < labelWidth(frontLabel) ? 'start' : 'middle'
          }
          {...text}
        >
          {frontLabel}
        </text>
      )}

      {/* Each speaker to its side wall */}
      <line
        x1={0}
        x2={speakers[0][0] - SPEAKER.width / 2}
        y1={speakers[0][1]}
        y2={speakers[0][1]}
        stroke={line}
        strokeWidth={font / 10}
      />
      {leftGap > labelWidth(leftLabel) + font / 2 ? (
        <text
          x={speakers[0][0] / 2}
          y={speakers[0][1] + font * 1.3}
          textAnchor="middle"
          {...text}
        >
          {leftLabel}
        </text>
      ) : (
        // The label doesn't fit inside the room, so it goes outside the left wall
        <text
          x={-font * 0.6}
          y={speakers[0][1] + font / 3}
          textAnchor="end"
          {...text}
        >
          {leftLabel}
        </text>
      )}
      <line
        x1={speakers[1][0] + SPEAKER.width / 2}
        x2={width}
        y1={speakers[1][1]}
        y2={speakers[1][1]}
        stroke={line}
        strokeWidth={font / 10}
      />
      {rightGap > labelWidth(rightLabel) + font / 2 ? (
        <text
          x={(speakers[1][0] + width) / 2}
          y={speakers[1][1] + font * 1.3}
          textAnchor="middle"
          {...text}
        >
          {rightLabel}
        </text>
      ) : (
        <text
          x={width + font * 0.6}
          y={speakers[1][1] + font / 3}
          textAnchor="start"
          {...text}
        >
          {rightLabel}
        </text>
      )}

      {/* Speaker spacing */}
      <text
        x={(speakers[0][0] + speakers[1][0]) / 2}
        y={speakers[0][1] + font * 1.5}
        textAnchor="middle"
        {...text}
      >
        {meters(placement.spacing)}
      </text>

      {/* Front wall to the seat */}
      <line
        x1={seat[0]}
        x2={seat[0]}
        y1={0}
        y2={seat[1] - SEAT_RADIUS}
        stroke={line}
        strokeWidth={font / 10}
        strokeDasharray={`${font / 4} ${font / 4}`}
      />
      <text
        x={seat[0] - SEAT_RADIUS - font / 3}
        y={seat[1] - font / 2}
        textAnchor="end"
        {...text}
      >
        {meters(placement.seat)}
      </text>

      {/* Mirror points on the walls, where an absorber helps most */}
      {walls.map((r) => {
        const [px, py] = at(r.point);
        const alongWall = r.boundary === 'front';
        return (
          <line
            key={`${r.speaker}-${r.boundary}`}
            x1={alongWall ? px - tick : px}
            x2={alongWall ? px + tick : px}
            y1={alongWall ? py : py - tick}
            y2={alongWall ? py : py + tick}
            stroke={BOUNDARY_COLORS[r.boundary]}
            strokeWidth={font / 2.2}
            strokeLinecap="round"
          />
        );
      })}

      {speakers.map(([x, y], i) => {
        // Turned to face the seat
        const angle = (Math.atan2(seat[0] - x, seat[1] - y) * 180) / Math.PI;
        return (
          <rect
            key={i}
            x={x - SPEAKER.width / 2}
            y={y - SPEAKER.depth / 2}
            width={SPEAKER.width}
            height={SPEAKER.depth}
            rx={3}
            fill="var(--soundlab-primary)"
            transform={`rotate(${-angle} ${x} ${y})`}
          />
        );
      })}
      <circle cx={seat[0]} cy={seat[1]} r={SEAT_RADIUS} fill="var(--sl-text)" />
    </svg>
  );
};

export default TopView;
