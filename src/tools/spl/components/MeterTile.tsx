import { Card, Flex, Segmented, Select } from 'antd';
import styled from 'styled-components';

import { formatDb } from '@utils';

import { useAppDispatch, useDisplayUnit } from '../../rta/hooks';
import { Weighting, WEIGHTINGS } from '../../rta/dsp/weighting';
import { useSplLog } from '../audio/splContext';
import {
  METRIC_LABELS,
  metricName,
  SplMetric,
  weightingIndex,
} from '../dsp/levels';
import { formatClock } from '../format';
import { useSplState } from '../hooks';
import { setTile } from '../slice';
import { NEAR_LIMIT_DB, ZONE_COLORS, zoneColor } from '../zones';

const Tile = styled(Card)`
  height: 100%;

  .ant-card-body {
    display: flex;
    gap: 14px;
    height: 100%;
    padding: 12px 14px;
  }
`;

const Track = styled.div`
  position: relative;
  flex-shrink: 0;
  width: 16px;
  border-radius: 2px;
  border: 1px solid var(--sl-meter-border);
  overflow: hidden;
  background: var(--sl-fill-strong);
`;

/** The zone colors, faint for the empty part of the bar and full for the level */
const Zones = styled.div`
  position: absolute;
  inset: 0;
  transition: clip-path 120ms linear;
`;

/** A line every 2 dB and a stronger one every 10 dB, in the card's color */
const Grid = styled.div`
  position: absolute;
  inset: 0;
`;

const Name = styled.div`
  font-size: 15px;
  font-weight: 500;
  color: var(--sl-text-secondary);
`;

const Value = styled.div`
  font-size: 52px;
  font-weight: 600;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  @media (max-width: 575px) {
    font-size: 44px;
  }
`;

const Detail = styled.div`
  font-size: 13px;
  color: var(--sl-text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const METRIC_OPTIONS = (Object.keys(METRIC_LABELS) as SplMetric[]).map(
  (metric) => ({ value: metric, label: METRIC_LABELS[metric] }),
);

/** The bar's span below and above the limit, in dB */
const BAR_BELOW_LIMIT = 60;
const BAR_ABOVE_LIMIT = 10;
/** The bar's span for uncalibrated dBFS */
const BAR_DBFS = [-90, 0] as const;
/**
 * Where an uncalibrated bar turns yellow and red, in dBFS, as on the input
 * meter. A limit in dB SPL says nothing about dBFS.
 */
const DBFS_NEAR = -18;
const DBFS_OVER = -6;
const GRID_DB = 2;
const MAJOR_GRID_DB = 10;

/** A vertical gradient with hard edges where the zones change */
const zoneGradient = (near: number, over: number): string =>
  `linear-gradient(to top,
    ${ZONE_COLORS.ok} 0% ${near}%,
    ${ZONE_COLORS.near} ${near}% ${over}%,
    ${ZONE_COLORS.over} ${over}% 100%)`;

/** Horizontal lines `step` percent apart, counted from the bottom */
const lines = (step: number, width: number): string =>
  `repeating-linear-gradient(to top,
    transparent 0 calc(${step}% - ${width}px),
    var(--sl-surface) calc(${step}% - ${width}px) ${step}%)`;

interface IMeterTileProps {
  index: number;
}

/**
 * One big level readout: the metric and weighting the user picked, its
 * highest value since the reset and a bar. The number turns yellow near the
 * limit and red above it.
 */
const MeterTile: React.FC<IMeterTileProps> = ({ index }) => {
  const dispatch = useAppDispatch();
  const { tiles, limit } = useSplState();
  const { weighting, metric } = tiles[index];
  const { offset, unit, calibrated } = useDisplayUnit();
  const log = useSplLog();

  const w = weightingIndex(weighting);
  const raw = log.value(metric, w);
  const level = raw === null || !Number.isFinite(raw) ? null : raw + offset;
  const max = log.max(metric, w);
  const color = zoneColor(level, limit, calibrated);

  const [low, high] = calibrated
    ? [limit - BAR_BELOW_LIMIT, limit + BAR_ABOVE_LIMIT]
    : BAR_DBFS;
  const span = high - low;
  const at = (db: number) =>
    Math.min(100, Math.max(0, ((db - low) / span) * 100));
  const fill = level === null ? 0 : at(level);
  const zones = calibrated
    ? zoneGradient(at(limit - NEAR_LIMIT_DB), at(limit))
    : zoneGradient(at(DBFS_NEAR), at(DBFS_OVER));
  // Both spans are whole 10 dB steps, so a strong line falls on the limit
  // (or on 0 dBFS)
  const grid = `${lines((MAJOR_GRID_DB / span) * 100, 2)}, ${lines(
    (GRID_DB / span) * 100,
    1,
  )}`;

  return (
    <Tile size="small">
      <Track role="meter" aria-label={metricName(metric, weighting)}>
        <Zones style={{ background: zones, opacity: 0.2 }} />
        <Zones
          style={{ background: zones, clipPath: `inset(${100 - fill}% 0 0 0)` }}
        />
        <Grid style={{ background: grid }} />
      </Track>
      <Flex vertical gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Name>
          {metricName(metric, weighting)}, {unit}
        </Name>
        <Value style={{ color }}>{formatDb(level)}</Value>
        <Detail>
          {max && Number.isFinite(max.value)
            ? `Max ${formatDb(max.value + offset)} at ${formatClock(max.t)}`
            : 'Max –'}
        </Detail>
        <Flex gap="small" wrap style={{ marginTop: 6 }}>
          <Segmented<Weighting>
            size="small"
            options={WEIGHTINGS}
            value={weighting}
            onChange={(value) =>
              dispatch(setTile({ index, tile: { weighting: value } }))
            }
          />
          <Select<SplMetric>
            size="small"
            value={metric}
            options={METRIC_OPTIONS}
            onChange={(value) =>
              dispatch(setTile({ index, tile: { metric: value } }))
            }
            popupMatchSelectWidth={false}
            style={{ minWidth: 130 }}
          />
        </Flex>
      </Flex>
    </Tile>
  );
};

export default MeterTile;
