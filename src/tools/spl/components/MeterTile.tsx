import { ConfigProvider, Flex, Segmented, Select, theme } from 'antd';
import styled from 'styled-components';

import { HEADER_COLOR } from '@config';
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
import { zoneColor } from '../zones';

const Tile = styled.div`
  display: flex;
  gap: 14px;
  height: 100%;
  padding: 12px 14px;
  border-radius: 8px;
  background: ${HEADER_COLOR};
  color: #fff;
`;

const Track = styled.div`
  position: relative;
  flex-shrink: 0;
  width: 14px;
  border-radius: 7px;
  overflow: hidden;
  background: #0b0e1c;
`;

const Fill = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  transition: height 120ms linear;
`;

const Name = styled.div`
  font-size: 15px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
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
  color: rgba(255, 255, 255, 0.65);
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
  const fill =
    level === null
      ? 0
      : Math.min(100, Math.max(0, ((level - low) / (high - low)) * 100));

  return (
    <Tile>
      <Track role="meter" aria-label={metricName(metric, weighting)}>
        <Fill style={{ height: `${fill}%`, background: color }} />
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
        <ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}>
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
        </ConfigProvider>
      </Flex>
    </Tile>
  );
};

export default MeterTile;
