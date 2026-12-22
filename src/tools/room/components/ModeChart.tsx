import { Card } from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import {
  IRoomMode,
  KIND_GAIN_DB,
  ModeKind,
  orderLabel,
} from '../dsp/roomModes';
import { bassAxis } from './chart';

const KINDS: { kind: ModeKind; name: string; color: string }[] = [
  { kind: 'axial', name: 'Axial', color: CATEGORICAL_COLORS[0] },
  { kind: 'tangential', name: 'Tangential', color: CATEGORICAL_COLORS[1] },
  { kind: 'oblique', name: 'Oblique', color: CATEGORICAL_COLORS[2] },
];

/** The bars start here, so a −6 dB oblique mode still shows */
const FLOOR_DB = -12;

interface IModeChartProps {
  modes: IRoomMode[];
  schroeder: number;
}

/** Every mode as a bar at its frequency, taller for the stronger kinds */
const ModeChart: React.FC<IModeChartProps> = ({ modes, schroeder }) => {
  const options = useMemo<Highcharts.Options>(
    () => ({
      // The Room modes charts keep the card's background instead of the black plot
      chart: {
        height: 300,
        animation: false,
        plotBackgroundColor: 'transparent',
      },
      exporting: { enabled: false },
      xAxis: bassAxis({
        plotLines:
          schroeder < 300
            ? [
                {
                  value: Math.log10(schroeder),
                  color: 'var(--sl-text-tertiary)',
                  dashStyle: 'Dash',
                  width: 1,
                  zIndex: 3,
                  label: {
                    text: 'Schroeder',
                    rotation: 0,
                    style: { color: 'var(--sl-text-secondary)' },
                  },
                },
              ]
            : [],
      }),
      yAxis: {
        min: FLOOR_DB,
        max: 0,
        tickInterval: 3,
        title: { text: 'Relative strength (dB)' },
      },
      tooltip: {
        shared: false,
        headerFormat: '',
        pointFormatter() {
          const mode = (this.options as { custom?: IRoomMode }).custom!;
          return `<b>${mode.frequency.toFixed(1)} Hz</b><br/>${this.series.name} ${orderLabel(mode)}`;
        },
      },
      plotOptions: {
        column: {
          threshold: FLOOR_DB,
          pointWidth: 3,
          grouping: false,
          borderWidth: 0,
          animation: false,
        },
      },
      series: KINDS.map(({ kind, name, color }) => ({
        type: 'column' as const,
        name,
        color,
        data: modes
          .filter((mode) => mode.kind === kind)
          .map((mode) => ({
            x: Math.log10(mode.frequency),
            y: KIND_GAIN_DB[kind],
            custom: mode,
          })),
      })),
    }),
    [modes, schroeder],
  );

  return (
    <Card size="small" title="Modes up to 300 Hz">
      <HighchartsReact highcharts={Highcharts} options={options} />
    </Card>
  );
};

export default ModeChart;
