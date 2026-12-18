import { Card, Flex, Segmented, Typography } from 'antd';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

import { formatDb } from '@utils';

import { Weighting, WEIGHTINGS } from '../../rta/dsp/weighting';
import { useDisplayUnit } from '../../rta/hooks';
import { useSplLog, useSplStatus } from '../../spl/audio/splContext';
import { metricName, weightingIndex } from '../../spl/dsp/levels';
import { SPL_PATH } from '../../spl/paths';

const { Text } = Typography;

const Readout = styled.div`
  flex: 1;
  min-width: 120px;
`;

const Name = styled.div`
  font-size: 13px;
  color: var(--sl-text-secondary);
`;

const Value = styled.div`
  font-size: 44px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

interface ISplCheckProps {
  weighting: Weighting;
  onWeightingChange: (weighting: Weighting) => void;
}

/**
 * A small sound level meter, Slow and Fast with one weighting, to hold next to
 * the reference meter. After calibrating, the two should read the same.
 */
const SplCheck: React.FC<ISplCheckProps> = ({
  weighting,
  onWeightingChange,
}) => {
  const log = useSplLog(250);
  const { error } = useSplStatus();
  const { offset, unit, calibrated } = useDisplayUnit();
  const w = weightingIndex(weighting);

  const show = (value: number | null) =>
    value === null || !Number.isFinite(value) ? '–' : formatDb(value + offset);

  return (
    <Card
      size="small"
      title="SPL check"
      extra={
        <Segmented<Weighting>
          size="small"
          options={WEIGHTINGS}
          value={weighting}
          onChange={onWeightingChange}
        />
      }
    >
      <Flex wrap gap="middle">
        <Readout>
          <Name>
            {metricName('slow', weighting)}, {unit}
          </Name>
          <Value>{show(log.value('slow', w))}</Value>
        </Readout>
        <Readout>
          <Name>
            {metricName('fast', weighting)}, {unit}
          </Name>
          <Value style={{ color: 'var(--sl-text-secondary)' }}>
            {show(log.value('fast', w))}
          </Value>
        </Readout>
      </Flex>
      <Text type={error ? 'danger' : 'secondary'}>
        {error ??
          (!log.running
            ? 'Start the mic to see the level.'
            : calibrated
              ? 'Set your meter to the same weighting and Slow. The two should agree within about 1 dB.'
              : 'Shows dBFS until you calibrate.')}{' '}
        <Link to={SPL_PATH}>Open the SPL meter</Link>
      </Text>
    </Card>
  );
};

export default SplCheck;
