import type { IRoomSize } from '../../room/dsp/roomModes';
import { IPlacement, positions, SEAT_SHARE } from '../dsp/placement';

/** Drawn in centimeters, so the text sizes are whole numbers */
const CM = 100;
const SPEAKER = { width: 26, depth: 32 };
const SEAT_RADIUS = 20;

interface ITopViewProps {
  room: IRoomSize;
  placement: IPlacement;
}

const meters = (value: number) => `${value.toFixed(2)} m`;

/**
 * The room from above with the front wall at the top: the speakers turned
 * toward the seat, the listening triangle and the main distances
 */
const TopView: React.FC<ITopViewProps> = ({ room, placement }) => {
  const width = room.width * CM;
  const length = room.length * CM;
  const font = Math.max(room.width, room.length) * 3.2;
  const pad = font * 2.6;
  const { left, right, ears } = positions(room, placement);
  // Screen positions in cm, across and then down
  const at = ([x, y]: number[]): [number, number] => [y * CM, x * CM];
  const seat = at(ears);
  const speakers = [at(left), at(right)];
  const line = 'var(--sl-text-tertiary)';
  const text = { fill: 'var(--sl-text-secondary)', fontSize: font };

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${length + 2 * pad}`}
      style={{ width: '100%', maxHeight: 460, display: 'block' }}
      role="img"
      aria-label="Top view of the room with the speakers and the seat"
    >
      <rect
        width={width}
        height={length}
        fill="var(--sl-fill)"
        stroke="var(--sl-border-strong)"
        strokeWidth={font / 3}
      />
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
      <text
        x={speakers[0][0] - font / 3}
        y={Math.max(font, speakers[0][1] / 2 + font / 3)}
        textAnchor="end"
        {...text}
      >
        {meters(placement.distance)}
      </text>

      {/* Side wall to the left speaker */}
      <line
        x1={0}
        x2={speakers[0][0] - SPEAKER.width / 2}
        y1={speakers[0][1]}
        y2={speakers[0][1]}
        stroke={line}
        strokeWidth={font / 10}
      />
      <text
        x={speakers[0][0] / 2}
        y={speakers[0][1] + font * 1.3}
        textAnchor="middle"
        {...text}
      >
        {meters(left[1])}
      </text>

      {/* Speaker spacing */}
      <text
        x={width / 2}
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
