import { Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';

const { Text } = Typography;

interface IManualChartProps {
  options: Highcharts.Options;
  caption: React.ReactNode;
  height?: number;
}

/** An example chart with a caption under it */
const ManualChart: React.FC<IManualChartProps> = ({
  options,
  caption,
  height = 280,
}) => {
  const merged = useMemo<Highcharts.Options>(
    () => ({
      ...options,
      chart: { height, animation: false, ...options.chart },
      exporting: { enabled: false },
      plotOptions: {
        series: {
          animation: false,
          marker: { enabled: false },
          states: { inactive: { opacity: 1 } },
        },
        ...options.plotOptions,
      },
      tooltip: { valueDecimals: 1, ...options.tooltip },
    }),
    [options, height],
  );
  return (
    <figure style={{ margin: '12px 0 20px' }}>
      <HighchartsReact highcharts={Highcharts} options={merged} />
      <figcaption>
        <Text type="secondary" style={{ fontSize: 13 }}>
          {caption}
        </Text>
      </figcaption>
    </figure>
  );
};

export default ManualChart;
