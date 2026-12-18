import {
  faArrowsUpDown,
  faRotateRight,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Flex,
  InputNumber,
  Segmented,
  Select,
  Space,
  Switch,
  Tooltip,
  Typography,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useEffect, useMemo, useRef } from 'react';

import { Highcharts } from '@components';
import { SUCCESS_COLOR, WARNING_COLOR } from '@config';
import { useEngine, useFrameListener } from '../audio/engineContext';
import type { IFrame } from '../audio/RtaEngine';
import {
  bandPoints,
  bandTooltip,
  frequencyAxis,
  levelAxis,
  MONITOR_PLOT_MARGIN,
  rangePoints,
} from '../chartOptions';
import {
  LIVE_COLOR,
  PEAK_COLOR,
  snapshotColor,
  TARGET_COLOR,
  TOLERANCE_COLOR,
} from '../colors';
import { bandsFor, bandWidth, Resolution, RESOLUTIONS } from '../dsp/bands';
import type { AveragingMode } from '../dsp/spectrum';
import { Weighting, WEIGHTINGS } from '../dsp/weighting';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import { bandLevels, levelsToPower } from '../levels';
import { AVERAGING_OPTIONS } from '../options';
import { setAnalyzer } from '../slice';
import { targetView } from '../view';
import WeightingHelp from './WeightingHelp';

const { Text } = Typography;

const RANGES = [30, 40, 60, 80, 100, 120];

/** The deviation chart's fixed scale; larger deviations are cut off at the edge */
const DEVIATION_LIMIT = 15;

/** Columns stay readable up to 1/6 octave; finer resolutions draw a line */
const usesColumns = (resolution: Resolution) => resolution <= 6;

type ChartRef = HighchartsReact.RefObject | null;

const seriesOf = (ref: ChartRef, id: string) =>
  ref?.chart.get(id) as Highcharts.Series | undefined;

/** The RTA's grid lines, in the colors for its plot background */
const rtaGrid = (axis: Highcharts.XAxisOptions): Highcharts.XAxisOptions => ({
  ...axis,
  gridLineColor: 'var(--sl-rta-grid)',
  plotLines: axis.plotLines?.map((line) => ({
    ...line,
    color: 'var(--sl-rta-grid-minor)',
  })),
});

interface ISpectrumPanelProps {
  /**
   * The RTA monitor's layout. It has no target, deviation or snapshots, the
   * chart fills the panel's height, and the plot margins are fixed so
   * `Spectrogram` lines up with it.
   */
  monitor?: boolean;
  /**
   * In the monitor's layout, drawn under the chart at the chart's height, for
   * the spectrogram
   */
  below?: React.ReactNode;
}

/**
 * The live spectrum with peak hold, snapshots and the target, and under it
 * the deviation from the target. It builds the charts once per settings
 * change and sends them new data 20 times a second, outside React.
 */
const SpectrumPanel: React.FC<ISpectrumPanelProps> = ({
  monitor = false,
  below,
}) => {
  const engine = useEngine();
  const dispatch = useAppDispatch();
  const { analyzer, target: savedTarget, snapshots } = useRtaState();
  const target = useMemo(
    () => (monitor ? { ...savedTarget, enabled: false } : savedTarget),
    [monitor, savedTarget],
  );
  const { offset, unit } = useDisplayUnit();
  const { resolution, curveWeighting, peakHold, yMax, yRange } = analyzer;
  const bands = bandsFor(resolution);

  const spectrumRef = useRef<HighchartsReact.RefObject>(null);
  const chartBox = useRef<HTMLDivElement>(null);
  const deviationRef = useRef<HighchartsReact.RefObject>(null);
  const live = useRef<(number | null)[] | null>(null);
  const peak = useRef<{ key: string; values: (number | null)[] } | null>(null);
  const viewKey = `${resolution}|${curveWeighting}|${offset}`;

  const visibleSnapshots = useMemo(
    () =>
      snapshots
        .map((snapshot, index) => ({ snapshot, color: snapshotColor(index) }))
        .filter(({ snapshot }) => !monitor && snapshot.visible)
        .map(({ snapshot, color }) => ({
          id: snapshot.id,
          name: snapshot.name,
          color,
          levels: bandLevels(
            levelsToPower(snapshot.levels),
            resolution,
            curveWeighting,
            offset,
          ),
        })),
    [snapshots, monitor, resolution, curveWeighting, offset],
  );

  // Before the mic runs, an auto-level target aligns to the first snapshot
  const measuredFallback = visibleSnapshots[0]?.levels ?? null;

  const options = useMemo((): Highcharts.Options => {
    const current = live.current?.length === bands.length ? live.current : null;
    const view = targetView(bands, current ?? measuredFallback, target);
    const columns = usesColumns(resolution);
    const series: Highcharts.SeriesOptionsType[] = [];

    if (target.enabled) {
      series.push({
        id: 'tolerance',
        type: 'arearange',
        name: `Target ±${target.tolerance} dB`,
        data: view ? rangePoints(bands, view.tolerance) : [],
        color: TOLERANCE_COLOR,
        fillColor: TOLERANCE_COLOR,
        lineWidth: 0,
        enableMouseTracking: false,
        zIndex: 0,
      });
    }
    series.push({
      id: 'live',
      type: columns ? 'column' : 'line',
      name: 'Live',
      color: LIVE_COLOR,
      data: current ? bandPoints(bands, current) : [],
      zIndex: 1,
    });
    if (peakHold) {
      series.push({
        id: 'peak',
        type: 'line',
        name: 'Peak hold',
        color: PEAK_COLOR,
        lineWidth: 1.5,
        dashStyle: 'ShortDot',
        data: [],
        zIndex: 2,
      });
    }
    visibleSnapshots.forEach((snapshot) =>
      series.push({
        id: `snapshot-${snapshot.id}`,
        type: 'line',
        name: snapshot.name,
        color: snapshot.color,
        lineWidth: 2,
        data: bandPoints(bands, snapshot.levels),
        zIndex: 3,
      }),
    );
    if (target.enabled) {
      series.push({
        id: 'target',
        type: 'line',
        name: 'Target',
        color: TARGET_COLOR,
        dashStyle: 'Dash',
        lineWidth: 2,
        data: view ? bandPoints(bands, view.levels) : [],
        zIndex: 4,
      });
    }

    return {
      chart: monitor
        ? {
            // Leave the height unset so the chart takes its box's height
            animation: false,
            marginLeft: MONITOR_PLOT_MARGIN.left,
            marginRight: MONITOR_PLOT_MARGIN.right,
            plotBackgroundColor: 'var(--sl-rta-plot)',
          }
        : {
            height: 440,
            animation: false,
            plotBackgroundColor: 'var(--sl-rta-plot)',
          },
      plotOptions: {
        series: {
          animation: false,
          states: { inactive: { opacity: 1 }, hover: { lineWidthPlus: 0 } },
        },
        column: {
          grouping: false,
          pointRange: bandWidth(resolution),
          pointPadding: 0.04,
          groupPadding: 0,
          borderWidth: 0,
          borderRadius: 0,
          // Rounding each edge to a whole pixel makes the gaps between
          // narrow columns 1 or 2 px wide. Without the rounding, every gap is
          // the same width.
          crisp: false,
          threshold: null,
        },
      },
      // The monitor shows only the live curve and peak hold. It skips the
      // legend and gives that height to the plot. It has no chart menu,
      // since the app's fullscreen button shows the RTA on its own.
      legend: { enabled: !monitor },
      exporting: { enabled: !monitor },
      xAxis: monitor
        ? rtaGrid({ ...frequencyAxis(bands), title: { text: undefined } })
        : rtaGrid(frequencyAxis(bands)),
      // Let Highcharts pick the level step, so labels stay apart on a short chart
      yAxis: monitor
        ? {
            ...levelAxis(yMax, yRange, unit),
            tickInterval: undefined,
            tickPixelInterval: 36,
            gridLineColor: 'var(--sl-rta-grid)',
          }
        : {
            ...levelAxis(yMax, yRange, unit),
            gridLineColor: 'var(--sl-rta-grid)',
          },
      tooltip: bandTooltip(bands, unit),
      series,
    };
  }, [
    monitor,
    bands,
    resolution,
    peakHold,
    target,
    visibleSnapshots,
    measuredFallback,
    yMax,
    yRange,
    unit,
  ]);

  const deviationOptions = useMemo((): Highcharts.Options | null => {
    if (!target.enabled) return null;
    const current = live.current?.length === bands.length ? live.current : null;
    const view = targetView(bands, current ?? measuredFallback, target);
    const tol = target.tolerance;
    return {
      chart: { height: 200, animation: false },
      legend: { enabled: false },
      plotOptions: {
        series: { animation: false, states: { inactive: { opacity: 1 } } },
        column: {
          grouping: false,
          pointRange: bandWidth(resolution),
          pointPadding: 0.04,
          groupPadding: 0,
          borderWidth: 0,
          borderRadius: 0,
          // Rounding each edge to a whole pixel makes the gaps between
          // narrow columns 1 or 2 px wide. Without the rounding, every gap is
          // the same width.
          crisp: false,
        },
      },
      xAxis: { ...frequencyAxis(bands), title: { text: undefined } },
      yAxis: {
        // Keep the scale fixed. A soft scale would change with every frame.
        min: -DEVIATION_LIMIT,
        max: DEVIATION_LIMIT,
        startOnTick: false,
        endOnTick: false,
        tickInterval: 5,
        title: { text: 'Deviation (dB)' },
        plotBands: [{ from: -tol, to: tol, color: 'rgba(0, 184, 148, 0.08)' }],
        plotLines: [{ value: 0, color: TARGET_COLOR, width: 1, zIndex: 3 }],
      },
      tooltip: bandTooltip(bands, 'dB'),
      series: [
        {
          id: 'deviation',
          type: usesColumns(resolution) ? 'column' : 'area',
          name: 'Off target',
          data: view ? bandPoints(bands, view.deviation) : [],
          color: SUCCESS_COLOR,
          fillOpacity: 0.25,
          lineWidth: 1.5,
          threshold: 0,
          zones: [
            { value: -tol - 1e-9, color: WARNING_COLOR },
            { value: tol + 1e-9, color: SUCCESS_COLOR },
            { color: WARNING_COLOR },
          ],
        },
      ],
    };
  }, [bands, resolution, target, measuredFallback]);

  useFrameListener((frame: IFrame) => {
    const levels = bandLevels(frame.power, resolution, curveWeighting, offset);
    live.current = levels;
    const chart = spectrumRef.current?.chart;
    if (!chart) return;

    seriesOf(spectrumRef.current, 'live')?.setData(
      bandPoints(bands, levels),
      false,
      false,
      true,
    );

    if (peakHold) {
      if (peak.current?.key !== viewKey) {
        peak.current = { key: viewKey, values: [...levels] };
      } else {
        peak.current.values = peak.current.values.map((v, i) => {
          const level = levels[i];
          return level === null ? v : v === null ? level : Math.max(v, level);
        });
      }
      seriesOf(spectrumRef.current, 'peak')?.setData(
        bandPoints(bands, peak.current.values),
        false,
        false,
        true,
      );
    }

    const view = targetView(bands, levels, target);
    if (view) {
      seriesOf(spectrumRef.current, 'target')?.setData(
        bandPoints(bands, view.levels),
        false,
        false,
        true,
      );
      seriesOf(spectrumRef.current, 'tolerance')?.setData(
        rangePoints(bands, view.tolerance),
        false,
        false,
        true,
      );
      const deviation = deviationRef.current?.chart;
      seriesOf(deviationRef.current, 'deviation')?.setData(
        bandPoints(bands, view.deviation),
        false,
        false,
        true,
      );
      deviation?.redraw(false);
    }
    chart.redraw(false);
  });

  // Highcharts resizes only when the window does. This chart also has to
  // resize when its box does.
  useEffect(() => {
    const box = chartBox.current;
    if (!monitor || !box) return;
    // `reflow` keeps the first height when the box starts at zero, so set the
    // size directly
    const observer = new ResizeObserver(([entry]) => {
      const chart = spectrumRef.current?.chart;
      const { width, height } = entry.contentRect;
      if (chart && width && height) chart.setSize(width, height, false);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [monitor]);

  const resetPeak = () => {
    peak.current = null;
    engine.resetAverage();
  };

  /** Puts the top of the axis 5 to 15 dB above the loudest band */
  const fitAxis = () => {
    const values = [
      ...(live.current ?? []),
      ...visibleSnapshots.flatMap((s) => s.levels),
    ].filter((v): v is number => v !== null);
    if (!values.length) return;
    dispatch(
      setAnalyzer({ yMax: Math.ceil((Math.max(...values) + 5) / 10) * 10 }),
    );
  };

  return (
    <div
      style={
        monitor
          ? { display: 'flex', flexDirection: 'column', height: '100%' }
          : undefined
      }
    >
      <Flex wrap gap="small" align="center" style={{ marginBottom: 8 }}>
        <Space size={4}>
          <Text type="secondary">Bands</Text>
          <Segmented<Resolution>
            aria-label="Resolution in octaves"
            options={RESOLUTIONS.map((r) => ({ label: `1/${r}`, value: r }))}
            value={resolution}
            onChange={(value) => dispatch(setAnalyzer({ resolution: value }))}
          />
        </Space>
        <Space size={4}>
          <Text type="secondary">Avg.</Text>
          <Segmented<AveragingMode>
            aria-label="Averaging"
            options={AVERAGING_OPTIONS}
            value={analyzer.averaging}
            onChange={(value) => dispatch(setAnalyzer({ averaging: value }))}
          />
        </Space>
        <Space size={4}>
          <Switch
            size="small"
            checked={peakHold}
            onChange={(checked) => {
              peak.current = null;
              dispatch(setAnalyzer({ peakHold: checked }));
            }}
          />
          <Text>Peak hold</Text>
          <Tooltip title="Restart averaging and peak hold">
            <Button
              size="small"
              icon={<FontAwesomeIcon icon={faRotateRight} />}
              onClick={resetPeak}
            >
              Reset peak
            </Button>
          </Tooltip>
        </Space>
        <Space size={4}>
          <Text type="secondary">Weighting</Text>
          <WeightingHelp />
          <Select<Weighting>
            size="small"
            value={curveWeighting}
            options={WEIGHTINGS.map((w) => ({ label: w, value: w }))}
            onChange={(value) =>
              dispatch(setAnalyzer({ curveWeighting: value }))
            }
            style={{ width: 60 }}
          />
        </Space>
        <Space size={4} style={{ marginLeft: 'auto' }}>
          <Text type="secondary">Top</Text>
          <InputNumber
            size="small"
            step={5}
            value={yMax}
            onChange={(value) =>
              value !== null && dispatch(setAnalyzer({ yMax: value }))
            }
            style={{ width: 72 }}
          />
          <Select<number>
            size="small"
            value={yRange}
            options={RANGES.map((r) => ({ label: `${r} dB`, value: r }))}
            onChange={(value) => dispatch(setAnalyzer({ yRange: value }))}
            style={{ width: 84 }}
          />
          <Tooltip title="Fit the level axis to the curve">
            <Button
              size="small"
              icon={<FontAwesomeIcon icon={faArrowsUpDown} />}
              onClick={fitAxis}
              aria-label="Fit the level axis"
            />
          </Tooltip>
        </Space>
      </Flex>
      {monitor && (
        <div ref={chartBox} style={{ flex: 1, minHeight: 160 }}>
          <HighchartsReact
            ref={spectrumRef}
            highcharts={Highcharts}
            options={options}
            updateArgs={[true, true, false]}
            containerProps={{ style: { height: '100%' } }}
          />
        </div>
      )}
      {monitor && below && (
        <div style={{ flex: 1, minHeight: 160, marginTop: 8 }}>{below}</div>
      )}
      {!monitor && (
        <HighchartsReact
          ref={spectrumRef}
          highcharts={Highcharts}
          options={options}
          updateArgs={[true, true, false]}
        />
      )}
      {deviationOptions && (
        <HighchartsReact
          ref={deviationRef}
          highcharts={Highcharts}
          options={deviationOptions}
          updateArgs={[true, true, false]}
        />
      )}
    </div>
  );
};

export default SpectrumPanel;
