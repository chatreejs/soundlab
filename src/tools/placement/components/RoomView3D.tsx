import { Flex, Segmented, Typography } from 'antd';
import { useMemo, useRef, useState } from 'react';
import styled from 'styled-components';

import type { IRoomSize } from '../../room/dsp/roomModes';
import {
  aim,
  BOUNDARY_NAMES,
  deskArea,
  IDesk,
  IPlacement,
  positions,
  Speaker,
  SPEAKERS,
  surfaceReflections,
  Vec,
} from '../dsp/placement';
import {
  BOX_FACES,
  boxCorners,
  cameraPosition,
  clampPitch,
  drawOrder,
  facesCamera,
  IDrawable,
  ICamera,
  projector,
  VIEWS,
} from '../dsp/projection';
import { BOUNDARY_COLORS } from '../hooks';

const { Text } = Typography;

/** Speaker cabinet size in meters: wide, deep, tall */
const CABINET: Vec = [0.2, 0.25, 0.32];
/** The woofer sits this far below the cabinet's center */
const WOOFER_DROP = 0.06;
const CHAIR = 0.45;
const HEAD_RADIUS = 0.1;
/** Floor grid spacing, in meters */
const GRID = 0.5;
/** Degrees of turn per pixel dragged */
const DRAG_SPEED = 0.4;

type PathChoice = Speaker | 'both' | 'none';

const Canvas = styled.svg`
  width: 100%;
  height: 420px;
  display: block;
  cursor: grab;
  touch-action: none;
  user-select: none;
  &:active {
    cursor: grabbing;
  }
`;

const Swatch = styled.span<{ $color: string }>`
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  background: ${({ $color }) => $color};
`;

interface ISolid {
  points: Vec[];
  fill: string;
  stroke: string;
  opacity: number;
}

const mean = (points: Vec[]): Vec =>
  [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length,
  ) as Vec;

/**
 * A box's faces that the camera sees. The box can lean back `tilt` radians,
 * its top moving away from +x, and then turn `turn` radians about its
 * vertical center line, so +x ends up facing that way.
 */
const boxSolids = (
  min: Vec,
  max: Vec,
  eye: Vec,
  fill: string,
  opacity: number,
  turn = 0,
  tilt = 0,
): ISolid[] => {
  const middle = mean([min, max]);
  // Turns a direction. It leans back first, then turns.
  const orient = ([dx, dy, dz]: Vec): Vec => {
    const fx = dx * Math.cos(tilt) - dz * Math.sin(tilt);
    const fz = dx * Math.sin(tilt) + dz * Math.cos(tilt);
    return [
      fx * Math.cos(turn) - dy * Math.sin(turn),
      fx * Math.sin(turn) + dy * Math.cos(turn),
      fz,
    ];
  };
  const corners = boxCorners(min, max).map((p) => {
    const d = orient([p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]]);
    return [middle[0] + d[0], middle[1] + d[1], middle[2] + d[2]] as Vec;
  });
  return BOX_FACES.flatMap(({ corners: index, normal }) => {
    const points = index.map((i) => corners[i]);
    return facesCamera(mean(points), orient(normal), eye)
      ? [{ points, fill, stroke: 'var(--sl-border-strong)', opacity }]
      : [];
  });
};

interface IRoomView3DProps {
  room: IRoomSize;
  placement: IPlacement;
  desk: IDesk | null;
  /** How far the speakers lean back, in degrees */
  tilt: number;
}

/**
 * The room in 3D, to turn by dragging: the desk, the speakers turned toward
 * the seat, and each speaker's first reflections. A dot marks the spot on
 * each surface where the sound bounces toward your ears, which is where an
 * absorber helps most.
 */
const RoomView3D: React.FC<IRoomView3DProps> = ({
  room,
  placement,
  desk,
  tilt,
}) => {
  const [camera, setCamera] = useState<ICamera>(VIEWS.behind);
  const [paths, setPaths] = useState<PathChoice>('left');
  const drag = useRef<{ x: number; y: number; camera: ICamera } | null>(null);

  const scene = useMemo(() => {
    const project = projector(room, camera);
    const eye = cameraPosition(room, camera);
    const spots = positions(room, placement);
    const roomCorners = boxCorners(
      [0, 0, 0],
      [room.length, room.width, room.height],
    );
    const flat = roomCorners.map(project);
    const xs = flat.map((p) => p.x);
    const ys = flat.map((p) => p.y);
    const pad = Math.hypot(room.length, room.width) * 0.08;
    const viewBox = [
      Math.min(...xs) - pad,
      Math.min(...ys) - pad,
      Math.max(...xs) - Math.min(...xs) + 2 * pad,
      Math.max(...ys) - Math.min(...ys) + 2 * pad,
    ];

    // The walls the camera looks through stay open, and the view draws the far ones
    const walls = BOX_FACES.map(({ corners, normal }, i) => {
      const points = corners.map((c) => roomCorners[c]);
      // Seen from inside, so a far wall's normal points away from the camera
      const far = !facesCamera(mean(points), normal, eye);
      return { points, far, index: i };
    });
    const label = (i: number) =>
      ['Front wall', 'Back wall', 'Left wall', 'Right wall', '', ''][i];

    // Each object is a list of faces. drawOrder sorts the objects as wholes.
    const objects: { kind: IDrawable['kind']; center: Vec; faces: ISolid[] }[] =
      [];
    const cameraAboveDesk = desk !== null && eye[2] > desk.height;
    if (desk) {
      const [x0, x1, y0, y1] = deskArea(desk, placement.side);
      const top = boxSolids(
        [x0, y0, desk.height - 0.03],
        [x1, y1, desk.height],
        eye,
        'var(--sl-fill-strong)',
        0.95,
      );
      const body = boxSolids(
        [x0, y0, 0],
        [x1, y1, desk.height - 0.03],
        eye,
        'var(--sl-fill-strong)',
        0.35,
      );
      objects.push({
        kind: 'desk',
        center: [(x0 + x1) / 2, (y0 + y1) / 2, desk.height / 2],
        // The top covers the body from above, the body covers the top from below
        faces: cameraAboveDesk ? [...body, ...top] : [...top, ...body],
      });
    }
    for (const speaker of SPEAKERS) {
      const [x, y, z] = spots[speaker];
      const turn = Math.atan2(spots.ears[1] - y, spots.ears[0] - x);
      const c: Vec = [x, y, z + WOOFER_DROP];
      objects.push({
        kind: 'speaker',
        center: c,
        faces: boxSolids(
          [c[0] - CABINET[1] / 2, c[1] - CABINET[0] / 2, c[2] - CABINET[2] / 2],
          [c[0] + CABINET[1] / 2, c[1] + CABINET[0] / 2, c[2] + CABINET[2] / 2],
          eye,
          'var(--soundlab-primary)',
          1,
          turn,
          (tilt * Math.PI) / 180,
        ),
      });
    }
    // Each speaker's axis, from its tweeter to above or below the ears
    const axes = SPEAKERS.map((speaker) => {
      const pointing = aim(room, placement, tilt, speaker);
      const end: Vec = [spots.ears[0], spots.ears[1], pointing.axisHeight];
      return [pointing.tweeter, end] as [Vec, Vec];
    });
    const [sx, sy] = [placement.seat + 0.15, placement.side];
    objects.push({
      kind: 'other',
      center: [sx, sy, CHAIR / 2],
      faces: boxSolids(
        [sx - CHAIR / 2, sy - CHAIR / 2, 0],
        [sx + CHAIR / 2, sy + CHAIR / 2, CHAIR],
        eye,
        'var(--sl-text-tertiary)',
        0.6,
      ),
    });
    const solids = drawOrder(
      objects.map((o) => ({ kind: o.kind, depth: project(o.center).depth })),
      cameraAboveDesk,
    ).flatMap((i) => objects[i].faces);

    const shown = paths === 'both' ? SPEAKERS : paths === 'none' ? [] : [paths];
    const bounces = shown.flatMap((speaker) =>
      surfaceReflections(
        room,
        spots[speaker],
        spots.ears,
        desk,
        placement.side,
      ).map((r) => ({ ...r, speaker, from: spots[speaker] })),
    );

    const grid: [Vec, Vec][] = [];
    for (let x = GRID; x < room.length; x += GRID) {
      grid.push([
        [x, 0, 0],
        [x, room.width, 0],
      ]);
    }
    for (let y = GRID; y < room.width; y += GRID) {
      grid.push([
        [0, y, 0],
        [room.length, y, 0],
      ]);
    }

    const head = project(spots.ears);
    return {
      project,
      viewBox,
      walls,
      label,
      solids,
      axes,
      bounces,
      grid,
      spots,
      head: { ...head, r: HEAD_RADIUS * head.scale },
      unit: Math.hypot(room.length, room.width, room.height) / 400,
      floorVisible: walls[4].far,
    };
  }, [room, placement, desk, tilt, camera, paths]);

  const { project, unit } = scene;
  const pts = (points: Vec[]) =>
    points
      .map((p) => {
        const q = project(p);
        return `${q.x},${q.y}`;
      })
      .join(' ');

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, camera };
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const start = drag.current;
    if (!start) return;
    setCamera({
      yaw: start.camera.yaw - (e.clientX - start.x) * DRAG_SPEED,
      pitch: clampPitch(
        start.camera.pitch + (e.clientY - start.y) * DRAG_SPEED,
      ),
    });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const legend = Array.from(new Set(scene.bounces.map((b) => b.boundary)));

  return (
    <Flex vertical gap="small">
      <Flex gap="small" wrap justify="space-between">
        <Segmented
          size="small"
          options={[
            { value: 'behind', label: 'Behind' },
            { value: 'above', label: 'Above' },
            { value: 'side', label: 'Side' },
          ]}
          value={
            (Object.keys(VIEWS) as (keyof typeof VIEWS)[]).find(
              (key) =>
                VIEWS[key].yaw === camera.yaw &&
                VIEWS[key].pitch === camera.pitch,
            ) ?? ''
          }
          onChange={(key) => setCamera(VIEWS[key as keyof typeof VIEWS])}
        />
        <Segmented<PathChoice>
          size="small"
          options={[
            { value: 'left', label: 'Left paths' },
            { value: 'right', label: 'Right paths' },
            { value: 'both', label: 'Both' },
            { value: 'none', label: 'None' },
          ]}
          value={paths}
          onChange={setPaths}
        />
      </Flex>
      <Canvas
        viewBox={scene.viewBox.join(' ')}
        role="img"
        aria-label="3D view of the room with the desk, the speakers, the seat and the reflection paths. Drag to turn it."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {scene.walls
          .filter((w) => w.far)
          .map((w) => (
            <polygon
              key={w.index}
              points={pts(w.points)}
              fill="var(--sl-fill)"
              fillOpacity={w.index >= 4 ? 0.9 : 0.6}
              stroke="var(--sl-border-strong)"
              strokeWidth={unit * 2}
            />
          ))}
        {scene.floorVisible &&
          scene.grid.map(([a, b], i) => (
            <polyline
              key={i}
              points={pts([a, b])}
              stroke="var(--sl-grid)"
              strokeWidth={unit}
              fill="none"
            />
          ))}
        {scene.walls
          .filter((w) => w.far && scene.label(w.index))
          .map((w) => {
            const c = project(mean(w.points));
            return (
              <text
                key={w.index}
                x={c.x}
                y={c.y}
                textAnchor="middle"
                fill="var(--sl-text-tertiary)"
                fontSize={unit * 11}
              >
                {scene.label(w.index)}
              </text>
            );
          })}

        {scene.solids.map((s, i) => (
          <polygon
            key={i}
            points={pts(s.points)}
            fill={s.fill}
            fillOpacity={s.opacity}
            stroke={s.stroke}
            strokeWidth={unit}
          />
        ))}
        <circle
          cx={scene.head.x}
          cy={scene.head.y}
          r={scene.head.r}
          fill="var(--sl-text)"
        />

        {/* Direct sound to the ears */}
        {SPEAKERS.map((s) => (
          <polyline
            key={s}
            points={pts([scene.spots[s], scene.spots.ears])}
            stroke="var(--soundlab-primary)"
            strokeOpacity={0.7}
            strokeWidth={unit * 1.5}
            fill="none"
          />
        ))}

        {/* Where each speaker points */}
        {scene.axes.map((line, i) => (
          <polyline
            key={i}
            points={pts(line)}
            stroke="var(--sl-zone-near)"
            strokeWidth={unit * 2.5}
            strokeDasharray={`${unit * 3} ${unit * 3}`}
            fill="none"
          />
        ))}

        {scene.bounces.map((b) => (
          <g key={`${b.speaker}-${b.boundary}`}>
            <polyline
              points={pts([b.from, b.point, scene.spots.ears])}
              stroke={BOUNDARY_COLORS[b.boundary]}
              strokeWidth={unit * 2.5}
              strokeOpacity={0.85}
              fill="none"
            />
            <circle
              cx={project(b.point).x}
              cy={project(b.point).y}
              r={unit * 7}
              fill={BOUNDARY_COLORS[b.boundary]}
              stroke="var(--sl-surface)"
              strokeWidth={unit * 1.5}
            />
          </g>
        ))}
      </Canvas>
      <Flex gap="middle" wrap>
        {legend.map((boundary) => (
          <Text key={boundary} type="secondary" style={{ fontSize: 12 }}>
            <Swatch $color={BOUNDARY_COLORS[boundary]} />
            {BOUNDARY_NAMES[boundary]}
          </Text>
        ))}
        <Text type="secondary" style={{ fontSize: 12 }}>
          Drag to turn the room. Each dot is a mirror point: the spot where that
          surface sends sound to your ears. The short dashes show where each
          speaker points.
        </Text>
      </Flex>
    </Flex>
  );
};

export default RoomView3D;
