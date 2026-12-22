import { Card, Flex, Table, Typography } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo, useRef, useState } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import { useFrameListener, useFrameValue } from '../../rta/audio/engineContext';
import {
  bandPoints,
  bandTooltip,
  frequencyAxis,
  levelAxis,
} from '../../rta/chartOptions';
import { bandsFor, formatFrequency } from '../../rta/dsp/bands';
import { useDisplayUnit } from '../../rta/hooks';
import { bandLevels } from '../../rta/levels';
import { FILTER_DB_PER_OCTAVE, filterCurve } from '../dsp/filters';
import { loudestIndex } from '../dsp/gain';
import { IInstrument, RangePart, rangePart } from '../dsp/instruments';

const { Paragraph, Text } = Typography;

const RESOLUTION = 6;
const BANDS = bandsFor(RESOLUTION);
const LEVEL_RANGE = 70;

const hz = (f: number) => `${formatFrequency(f)} Hz`;
const span = (low: number, high: number) =>
  `${formatFrequency(low)}–${formatFrequency(high)} Hz`;

const PART_TEXT: Record<RangePart, string> = {
  below:
    'below the high-pass point: rumble, handling noise or another instrument. Filter it out.',
  low: 'just below its lowest note, so probably another instrument or the room.',
  notes: 'among its notes, as expected.',
  overtones: 'in its overtones: the tone and attack of the sound.',
  above: 'above its overtones: hiss, or cymbals in the room.',
};

const x = (f: number) => Math.log10(f);

/**
 * Highcharts draws a band's label at the band's own zIndex. Grid lines are at
 * 1, so the bands go above them or the grid crosses their labels. The fills
 * are see-through and the series still draw on top.
 */
const BAND_Z = 2;

/** The filter curve's own scale, on the right */
const FILTER_MIN = -36;
const FILTER_MAX = 6;
const FILTER_COLOR = 'var(--sl-zone-near)';
/**
 * The filter axis needs an id of its own. On update, Highcharts looks an id up
 * among the axes before the series, and it drops a series that shares an
 * axis's id.
 */
const FILTER_AXIS = 'filter-axis';

/** A thin line at a filter's corner frequency, labelled on the side the filter cuts */
const cornerLine = (
  f: number,
  text: string,
  side: 'left' | 'right',
): Highcharts.XAxisPlotLinesOptions => ({
  value: x(f),
  color: FILTER_COLOR,
  width: 1,
  dashStyle: 'Dot',
  zIndex: 3,
  label: {
    text,
    rotation: 0,
    align: side === 'left' ? 'right' : 'left',
    x: side === 'left' ? -4 : 4,
    y: 48,
    style: { color: 'var(--sl-text-secondary)', fontSize: '11px' },
  },
});

interface IRangeCardProps {
  instrument: IInstrument;
}

/**
 * The live spectrum over the instrument's note range, overtone range and
 * high-pass point, with the frequency areas to listen for
 */
const RangeCard: React.FC<IRangeCardProps> = ({ instrument }) => {
  const { offset, unit, calibrated } = useDisplayUnit();
  const chartRef = useRef<HighchartsReact.RefObject>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const area = highlight === null ? null : instrument.areas[highlight];

  const options = useMemo<Highcharts.Options>(() => {
    const axis = frequencyAxis(BANDS);
    const [low, high] = instrument.notes;
    const labelStyle = { color: 'var(--sl-text-secondary)', fontSize: '11px' };
    return {
      chart: { height: 300, animation: false },
      exporting: { enabled: false },
      legend: { enabled: false },
      xAxis: {
        ...axis,
        plotBands: [
          {
            from: x(low),
            to: x(high),
            color: 'var(--sl-range-notes)',
            zIndex: BAND_Z,
            label: { text: 'Notes', style: labelStyle, y: 14 },
          },
          {
            from: x(high),
            to: x(instrument.overtones),
            color: 'var(--sl-range-overtones)',
            zIndex: BAND_Z,
            label: { text: 'Overtones', style: labelStyle, y: 14 },
          },
          ...(area
            ? [
                {
                  from: x(area.low),
                  to: x(area.high),
                  color: 'var(--sl-range-highlight)',
                  label: { text: area.name, style: labelStyle, y: 30 },
                  zIndex: BAND_Z,
                },
              ]
            : []),
        ],
        plotLines: [
          ...(axis.plotLines ?? []),
          cornerLine(
            instrument.highPass,
            `High-pass ${hz(instrument.highPass)}`,
            'left',
          ),
          ...(instrument.lowPass === null
            ? []
            : [
                cornerLine(
                  instrument.lowPass,
                  `Low-pass ${hz(instrument.lowPass)}`,
                  'right',
                ),
              ]),
        ],
      },
      yAxis: [
        levelAxis(calibrated ? 110 : 0, LEVEL_RANGE, unit),
        {
          id: FILTER_AXIS,
          opposite: true,
          min: FILTER_MIN,
          max: FILTER_MAX,
          tickInterval: 12,
          startOnTick: false,
          endOnTick: false,
          gridLineWidth: 0,
          title: { text: 'Filter (dB)' },
        },
      ],
      tooltip: bandTooltip(BANDS, unit),
      plotOptions: {
        series: { animation: false },
        column: {
          borderWidth: 0,
          groupPadding: 0,
          pointPadding: 0.08,
          threshold: -1000,
        },
      },
      series: [
        {
          id: 'live',
          type: 'column',
          name: 'Now',
          color: CATEGORICAL_COLORS[0],
          data: bandPoints(
            BANDS,
            BANDS.map(() => null),
          ),
          zIndex: 2,
        },
        {
          id: 'filter',
          type: 'line',
          name: 'Filter guide',
          yAxis: FILTER_AXIS,
          color: FILTER_COLOR,
          lineWidth: 2.5,
          marker: { enabled: false },
          enableMouseTracking: false,
          data: filterCurve(instrument, BANDS[0].low, BANDS.at(-1)!.high),
          zIndex: 4,
        },
      ],
    };
  }, [instrument, area, calibrated, unit]);

  useFrameListener((frame) => {
    const chart = chartRef.current?.chart;
    const series = chart?.get('live') as Highcharts.Series | undefined;
    if (!chart || !series) return;
    const levels = bandLevels(frame.power, RESOLUTION, 'Z', offset);
    series.setData(bandPoints(BANDS, levels), false, false, true);
    chart.redraw(false);
  });

  const loudest = useFrameValue((frame) => {
    const levels = bandLevels(frame.power, RESOLUTION, 'Z', 0);
    const i = loudestIndex(levels);
    return i === null || levels[i]! < -80 ? null : BANDS[i].center;
  }, 500);

  return (
    <Card size="small" title="Range guide">
      <Flex vertical gap="small">
        <HighchartsReact
          ref={chartRef}
          highcharts={Highcharts}
          options={options}
        />
        <Text>
          {loudest === null ? (
            <Text type="secondary">
              The loudest part of the sound shows here once the mic hears it.
            </Text>
          ) : (
            <>
              Loudest now: <Text strong>{hz(loudest)}</Text>,{' '}
              {PART_TEXT[rangePart(loudest, instrument)]}
            </>
          )}
        </Text>
        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
          Notes from {span(...instrument.notes)}, overtones up to{' '}
          {hz(instrument.overtones)}. The orange curve is the filter guide: set
          the channel&apos;s high-pass near {hz(instrument.highPass)}
          {instrument.lowPass === null
            ? ', and leave the top end open'
            : `, and a low-pass near ${hz(instrument.lowPass)} if the channel has one`}
          . It shows {FILTER_DB_PER_OCTAVE} dB/octave filters, on the scale at
          the right. Ask everyone else to stay quiet while you check one
          instrument, or the chart shows them too.
        </Paragraph>
        <Table
          size="small"
          rowKey="name"
          pagination={false}
          dataSource={instrument.areas}
          onRow={(_, i) => ({
            onMouseEnter: () => setHighlight(i ?? null),
            onMouseLeave: () => setHighlight(null),
            onClick: () => setHighlight(i ?? null),
          })}
          columns={[
            {
              title: 'Area',
              dataIndex: 'name',
              render: (name: string) => <Text strong>{name}</Text>,
            },
            {
              title: 'Frequency',
              render: (_, row) => (
                <span style={{ whiteSpace: 'nowrap' }}>
                  {span(row.low, row.high)}
                </span>
              ),
            },
            { title: 'Listen for', dataIndex: 'hint' },
          ]}
        />
      </Flex>
    </Card>
  );
};

export default RangeCard;
