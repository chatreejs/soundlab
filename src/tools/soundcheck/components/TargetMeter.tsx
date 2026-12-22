import { useEffect, useRef } from 'react';
import styled from 'styled-components';

import { formatDb } from '@utils';

import {
  useEngineStatus,
  useFrameListener,
} from '../../rta/audio/engineContext';

/** The meter spans this many dB below full scale, on a linear scale */
const METER_MIN = -48;
const TICKS = [0, -6, -12, -18, -24, -30, -36, -42, -48];

const position = (db: number | null): number => {
  if (db === null || !(db > METER_MIN)) return 0;
  return Math.min(100, ((db - METER_MIN) / -METER_MIN) * 100);
};

const Track = styled.div`
  position: relative;
  height: 28px;
  border-radius: 4px;
  border: 1px solid var(--sl-meter-border);
  background: var(--sl-fill);
  overflow: hidden;
`;

const Zone = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--sl-gain-zone);
  border-left: 2px solid var(--sl-zone-ok);
  border-right: 2px solid var(--sl-zone-ok);
`;

const Bar = styled.div`
  position: absolute;
  left: 0;
  top: 9px;
  bottom: 9px;
  width: 0;
  border-radius: 0 2px 2px 0;
  background: var(--soundlab-primary);
  transition: width 60ms linear;
`;

// The marker moves with `left` and turns transparent when empty. Hiding it
// with opacity or display would make iOS Safari drop a tap that comes right
// before it appears.
const Marker = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 3px;
  margin-left: -1.5px;
  background: transparent;
`;

const Scale = styled.div`
  position: relative;
  height: 18px;
  font-size: 11px;
  color: var(--sl-text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const Tick = styled.span`
  position: absolute;
  top: 3px;
  transform: translateX(-50%);
  /* 0 dB sits at the right edge and the lowest tick at the left one */
  &:first-child {
    transform: translateX(-100%);
  }
  &:last-child {
    transform: none;
  }
`;

interface ITargetMeterProps {
  zone: [number, number];
  /** The loudest peak of the last few seconds, in dBFS */
  peakMax: number | null;
  /** Its color, by how it sits against the zone */
  markerColor: string;
}

/**
 * A peak meter in dBFS with the instrument's target zone. The bar is the live
 * sample peak, and the marker holds the loudest one of the window.
 */
const TargetMeter: React.FC<ITargetMeterProps> = ({
  zone,
  peakMax,
  markerColor,
}) => {
  const running = useEngineStatus().mic === 'running';
  const bar = useRef<HTMLDivElement>(null);

  // Writes the bar's width to the DOM 20 times a second, without re-rendering
  useFrameListener((frame) => {
    if (bar.current && running) {
      bar.current.style.width = `${position(frame.peak)}%`;
    }
  });

  useEffect(() => {
    if (!running && bar.current) bar.current.style.width = '0';
  }, [running]);

  const marker = position(peakMax);
  return (
    <div>
      <Track
        role="meter"
        aria-label="Input peak, dBFS"
        aria-valuemin={METER_MIN}
        aria-valuemax={0}
        aria-valuenow={peakMax ?? undefined}
      >
        <Zone
          style={{
            left: `${position(zone[0])}%`,
            width: `${position(zone[1]) - position(zone[0])}%`,
          }}
        />
        <Bar ref={bar} />
        <Marker
          style={{
            left: `${marker}%`,
            background:
              peakMax !== null && marker > 0 ? markerColor : 'transparent',
          }}
        />
      </Track>
      <Scale aria-hidden>
        {TICKS.map((db) => (
          <Tick key={db} style={{ left: `${position(db)}%` }}>
            {formatDb(db, 0)}
          </Tick>
        ))}
      </Scale>
    </div>
  );
};

export default TargetMeter;
