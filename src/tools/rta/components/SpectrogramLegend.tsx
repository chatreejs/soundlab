import { Flex, Typography } from 'antd';
import styled from 'styled-components';

import { formatDb } from '@utils';

import { useDisplayUnit, useRtaState } from '../hooks';
import { COLOR_GRADIENT } from '../spectrogram';

const { Text } = Typography;

const Scale = styled.div`
  width: 120px;
  height: 10px;
  border-radius: 2px;
  background: ${COLOR_GRADIENT};

  @media (max-width: 575px) {
    width: 56px;
  }
`;

/** Left out on a phone, where the spectrogram is too narrow for it */
const Detail = styled.span`
  @media (max-width: 575px) {
    display: none;
  }
`;

/** The spectrogram's color scale over the RTA's level range, quiet to loud */
const SpectrogramLegend: React.FC = () => {
  const { resolution, yMax, yRange } = useRtaState().analyzer;
  const { unit } = useDisplayUnit();
  return (
    <Flex gap="small" align="center">
      <Text type="secondary" style={{ fontSize: 12 }}>
        {formatDb(yMax - yRange, 0)}
      </Text>
      <Scale />
      <Text type="secondary" style={{ fontSize: 12 }}>
        {formatDb(yMax, 0)} {unit}
        <Detail>, per 1/{resolution} oct</Detail>
      </Text>
    </Flex>
  );
};

export default SpectrogramLegend;
