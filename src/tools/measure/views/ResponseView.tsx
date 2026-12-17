import { Card, Empty, Flex, Segmented, Select, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';

import {
  frequencyAxis,
  frequencyTooltip,
  onLogX,
} from '../../manual/chartHelpers';
import { useAppDispatch } from '../../rta/hooks';
import { useMeasureState } from '../audio/measureContext';
import {
  frequencyResponse,
  Point,
  RESPONSE_WINDOWS,
  SMOOTHINGS,
  windowLowLimit,
} from '../dsp/response';
import { useMeasureSettings } from '../hooks';
import { setMeasure } from '../slice';
import { memoByResponse } from './measured';

const { Paragraph } = Typography;

const responseOf = memoByResponse<Point[]>();

/** The frequency response of every visible measurement */
const ResponseView: React.FC = () => {
  const dispatch = useAppDispatch();
  const { windowMs, smoothing } = useMeasureSettings();
  const { measurements } = useMeasureState();
  const visible = measurements.filter((m) => m.visible);
  const lowLimit = windowLowLimit(windowMs);

  const options = useMemo<Highcharts.Options>(
    () => ({
      chart: { height: 440, animation: false, zooming: { type: 'xy' } },
      exporting: { enabled: false },
      xAxis: frequencyAxis({
        plotBands:
          lowLimit > 20
            ? [
                {
                  from: Math.log10(20),
                  to: Math.log10(lowLimit),
                  color: 'var(--sl-tolerance)',
                  label: {
                    text: 'Too low for this window',
                    style: { color: 'var(--sl-text-tertiary)' },
                  },
                },
              ]
            : [],
      }),
      yAxis: { title: { text: 'Level (dB)' }, tickInterval: 6, minRange: 30 },
      tooltip: frequencyTooltip,
      legend: { enabled: false },
      plotOptions: { series: { animation: false } },
      series: visible.map((m) => ({
        type: 'line' as const,
        name: m.name,
        color: m.color,
        data: onLogX(
          responseOf(m, `${windowMs}/${smoothing}`, () =>
            frequencyResponse(m.ir, m.peak, m.sampleRate, windowMs, smoothing),
          ),
        ),
      })),
    }),
    [visible, windowMs, smoothing, lowLimit],
  );

  return (
    <Card
      size="small"
      title="Frequency response"
      extra={
        <Flex gap="small" wrap>
          <Segmented<number>
            size="small"
            value={windowMs}
            options={RESPONSE_WINDOWS}
            onChange={(value) => dispatch(setMeasure({ windowMs: value }))}
          />
          <Select<number>
            size="small"
            value={smoothing}
            style={{ width: 110 }}
            options={SMOOTHINGS.map((n) => ({
              value: n,
              label: n ? `1/${n} octave` : 'No smoothing',
            }))}
            onChange={(value) => dispatch(setMeasure({ smoothing: value }))}
          />
        </Flex>
      }
    >
      {visible.length ? (
        <HighchartsReact highcharts={Highcharts} options={options} />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Measure to see the frequency response here."
          style={{ padding: 48 }}
        />
      )}
      <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
        The room window keeps 500 ms of the room&apos;s sound, what you hear at
        the seat. A short window keeps only the sound that arrives before the
        first reflection, so it shows the speaker itself, but only above 1000 ÷
        window ms Hz: 200 Hz for 5 ms. Levels are relative: the same sweep level
        and mic volume give comparable curves.
      </Paragraph>
    </Card>
  );
};

export default ResponseView;
