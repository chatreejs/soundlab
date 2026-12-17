import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { CATEGORICAL_COLORS } from '@config';
import { Highcharts } from '@components';

import {
  NC_STEPS,
  ncCurve,
  ncCurveAt,
  nrCurve,
  RATING_LABELS,
} from '../dsp/noiseRating';

export type RatingKind = 'nc' | 'nr';

const NR_STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80];

const CURVE_COLOR = 'var(--sl-text-tertiary)';

interface INoiseChartProps {
  /** Octave levels in the display unit, from 31.5 Hz */
  levels: (number | null)[];
  kind: RatingKind;
  /** Draw the curves only once levels are in dB SPL */
  showCurves: boolean;
  /** The measured rating, drawn over the reference curves */
  rating: number | null;
  unit: string;
}

/** Octave levels as columns over the NC or NR curves */
const NoiseChart: React.FC<INoiseChartProps> = ({
  levels,
  kind,
  showCurves,
  rating,
  unit,
}) => {
  const options = useMemo<Highcharts.Options>(() => {
    const curves = showCurves
      ? (kind === 'nc' ? NC_STEPS : NR_STEPS).map((n) => {
          const data = kind === 'nc' ? ncCurve(n) : nrCurve(n);
          return {
            type: 'line' as const,
            name: `${kind.toUpperCase()}-${n}`,
            color: CURVE_COLOR,
            lineWidth: 1,
            dashStyle: 'ShortDash' as const,
            marker: { enabled: false },
            enableMouseTracking: false,
            data: data.map((y, i) =>
              i === data.length - 1
                ? {
                    y,
                    dataLabels: {
                      enabled: true,
                      format: `${n}`,
                      align: 'left' as const,
                      verticalAlign: 'middle' as const,
                      x: 4,
                      style: {
                        color: CURVE_COLOR,
                        fontWeight: 'normal',
                        textOutline: 'none',
                      },
                    },
                  }
                : y,
            ),
          };
        })
      : [];
    const measured =
      showCurves && rating !== null
        ? [
            {
              type: 'line' as const,
              name: `${kind.toUpperCase()}-${rating}`,
              color: CATEGORICAL_COLORS[1],
              lineWidth: 2,
              marker: { enabled: false },
              data: kind === 'nc' ? ncCurveAt(rating) : nrCurve(rating),
              zIndex: 3,
            },
          ]
        : [];
    return {
      chart: { height: 380, animation: false, marginRight: 36 },
      exporting: { enabled: false },
      xAxis: {
        categories: RATING_LABELS,
        title: { text: 'Octave band (Hz)' },
      },
      yAxis: {
        title: { text: `Level (${unit})` },
        ...(showCurves ? { min: 0, max: 90, tickInterval: 10 } : {}),
      },
      tooltip: { valueDecimals: 1, valueSuffix: ` ${unit}` },
      legend: { enabled: false },
      plotOptions: {
        series: { animation: false },
        column: { borderWidth: 0, groupPadding: 0.1 },
      },
      series: [
        {
          type: 'column',
          name: 'Background noise',
          color: CATEGORICAL_COLORS[0],
          data: levels,
          zIndex: 2,
        },
        ...curves,
        ...measured,
      ],
    };
  }, [levels, kind, showCurves, rating, unit]);

  return <HighchartsReact highcharts={Highcharts} options={options} />;
};

export default NoiseChart;
