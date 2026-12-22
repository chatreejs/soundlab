import { useEffect, useMemo, useRef, useState } from 'react';
import { Flex } from 'antd';
import styled from 'styled-components';

import { useFrameListener } from '../audio/engineContext';
import { MAJOR_TICKS, MONITOR_PLOT_MARGIN } from '../chartOptions';
import SpectrogramLegend from './SpectrogramLegend';
import { bandsFor, toDb } from '../dsp/bands';
import { baseWeightGains } from '../dsp/weighting';
import { useDisplayUnit, useRtaState } from '../hooks';
import {
  colorStep,
  colorTable,
  columnBands,
  densityOffset,
} from '../spectrogram';

/** One row per frame, so 200 rows at 20 frames a second hold about 10 seconds */
const ROWS = 200;
const SECONDS = ROWS / 20;
const COLORS = colorTable();

/** Fills the height its panel gives it */
const Plot = styled.div`
  position: relative;
  flex: 1;
  min-height: 120px;
  margin-left: ${MONITOR_PLOT_MARGIN.left}px;
  margin-right: ${MONITOR_PLOT_MARGIN.right}px;
  background: #000000;
`;

/** Positioned absolutely, so its 200 rows never make the panel taller */
const Canvas = styled.canvas`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

const Label = styled.span`
  position: absolute;
  font-size: 11px;
  color: var(--sl-text-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
`;

/**
 * A waterfall of the unaveraged spectrum. Frequency runs across on the same
 * scale as the RTA above it, and time runs up with the newest frame at the
 * bottom.
 * Color shows the level over the RTA's level range.
 */
const Spectrogram: React.FC = () => {
  const { analyzer } = useRtaState();
  const { offset } = useDisplayUnit();
  const { resolution, curveWeighting, yMax, yRange } = analyzer;
  const plotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);

  const bands = bandsFor(resolution);
  const minLog = Math.log10(bands[0].low);
  const maxLog = Math.log10(bands[bands.length - 1].high);
  const gains = useMemo(
    () => baseWeightGains(curveWeighting),
    [curveWeighting],
  );

  // One canvas pixel per screen pixel across, one row per frame down
  const columns = useMemo(
    () => (width ? columnBands(width, minLog, maxLog) : null),
    [width, minLog, maxLog],
  );

  useEffect(() => {
    const plot = plotRef.current;
    if (!plot) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(
        Math.round(entry.contentRect.width * (window.devicePixelRatio || 1)),
      ),
    );
    observer.observe(plot);
    return () => observer.disconnect();
  }, []);

  // A new width or frequency range starts a fresh history
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !width) return;
    canvas.width = width;
    canvas.height = ROWS;
    context.fillStyle = '#000000';
    context.fillRect(0, 0, width, ROWS);
  }, [width, minLog, maxLog]);

  useFrameListener((frame) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || canvas.width !== columns?.length) return;
    const shift = densityOffset(resolution) + offset;
    const row = context.createImageData(columns.length, 1);
    const pixels = row.data;
    columns.forEach((band, x) => {
      const step =
        band < 0
          ? 0
          : colorStep(
              toDb(frame.instant[band] * gains[band]) + shift,
              yMax,
              yRange,
            );
      pixels.set(COLORS.subarray(step * 4, step * 4 + 4), x * 4);
    });
    // Scroll the history up a row, then draw the newest frame at the bottom
    context.drawImage(
      canvas,
      0,
      1,
      canvas.width,
      ROWS - 1,
      0,
      0,
      canvas.width,
      ROWS - 1,
    );
    context.putImageData(row, 0, ROWS - 1);
  });

  const x = (f: number) => ((Math.log10(f) - minLog) / (maxLog - minLog)) * 100;
  const ticks = MAJOR_TICKS.filter(({ frequency }) => {
    const at = x(frequency);
    return at >= 0 && at <= 100;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Plot ref={plotRef}>
        <Canvas
          ref={canvasRef}
          role="img"
          aria-label="Spectrogram: frequency across, time up, newest at the bottom"
        />
        {[SECONDS, SECONDS / 2, 0].map((s, i) => (
          <Label
            key={s}
            style={{
              right: '100%',
              marginRight: 6,
              top: `${(i / 2) * 100}%`,
              transform: `translateY(${-i * 50}%)`,
            }}
          >
            {s === 0 ? 'now' : `−${s} s`}
          </Label>
        ))}
      </Plot>
      <div
        style={{
          position: 'relative',
          height: 18,
          marginLeft: MONITOR_PLOT_MARGIN.left,
          marginRight: MONITOR_PLOT_MARGIN.right,
        }}
      >
        {ticks.map(({ frequency, label }) => (
          <Label
            key={label}
            style={{
              left: `${x(frequency)}%`,
              top: 3,
              transform: 'translateX(-50%)',
            }}
          >
            {label}
          </Label>
        ))}
      </div>
      <Flex
        justify="flex-end"
        style={{
          marginTop: 6,
          marginLeft: MONITOR_PLOT_MARGIN.left,
          marginRight: MONITOR_PLOT_MARGIN.right,
        }}
      >
        <SpectrogramLegend />
      </Flex>
    </div>
  );
};

export default Spectrogram;
