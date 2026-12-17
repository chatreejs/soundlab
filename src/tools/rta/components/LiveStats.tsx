import { Col, Row, Segmented, Typography } from 'antd';
import { Link } from 'react-router-dom';

import { StatCard } from '@components';
import { formatDb, formatSeconds, formatSignedDb } from '@utils';
import { useEngineStatus, useFrameValue } from '../audio/engineContext';
import { bandsFor } from '../dsp/bands';
import { Weighting, WEIGHTINGS, weightedLevel } from '../dsp/weighting';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import { bandLevels } from '../levels';
import { AVERAGING_NAMES } from '../options';
import { rtaPath } from '../paths';
import { setAnalyzer } from '../slice';
import { targetView } from '../view';
import WeightingHelp from './WeightingHelp';

const { Text } = Typography;

/** The overall level, the averaging and how far the curve is off target */
const LiveStats: React.FC = () => {
  const dispatch = useAppDispatch();
  const { analyzer, target, calibration } = useRtaState();
  const { offset, unit, calibrated } = useDisplayUnit();
  const { mic } = useEngineStatus();
  const running = mic === 'running';
  const bands = bandsFor(analyzer.resolution);

  const stats = useFrameValue((frame) => {
    const levels = bandLevels(
      frame.power,
      analyzer.resolution,
      analyzer.curveWeighting,
      offset,
    );
    const summary = targetView(bands, levels, target)?.summary ?? null;
    return {
      level: weightedLevel(frame.power, analyzer.meterWeighting) + offset,
      averages: frame.averages,
      seconds: frame.seconds,
      summary,
      // Keep the band's name, not its index. This value can outlive a
      // resolution change by a few frames, and an index would then point into
      // the wrong band list.
      worstBand: summary ? (bands[summary.worstIndex]?.label ?? null) : null,
    };
  });
  const live = running ? stats : null;
  const summary = live?.summary;
  const worstBand = live?.worstBand;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={12} xl={6}>
        <StatCard
          title={
            <>
              Level, {analyzer.meterWeighting}-weighted <WeightingHelp />
            </>
          }
          value={
            <>
              {formatDb(live?.level)} <Text type="secondary">{unit}</Text>
            </>
          }
          extra={
            <Segmented<Weighting>
              size="small"
              options={WEIGHTINGS}
              value={analyzer.meterWeighting}
              onChange={(value) =>
                dispatch(setAnalyzer({ meterWeighting: value }))
              }
              style={{ display: 'flex', width: 'fit-content', marginTop: 4 }}
            />
          }
        />
      </Col>
      <Col xs={12} xl={6}>
        <StatCard
          title="Averaging"
          value={live ? formatSeconds(live.seconds) : '–'}
          description={`${AVERAGING_NAMES[analyzer.averaging]}${
            live ? ` · ${live.averages.toLocaleString()} frames` : ''
          }`}
        />
      </Col>
      <Col xs={12} xl={6}>
        <StatCard
          title="Off target (RMS)"
          value={
            target.enabled ? (
              <>
                {summary ? `±${formatDb(summary.rms)}` : '–'}{' '}
                <Text type="secondary">dB</Text>
              </>
            ) : (
              <Text type="secondary">Target off</Text>
            )
          }
          description={
            summary
              ? `${summary.within} of ${summary.total} bands within ±${target.tolerance} dB · worst ${formatSignedDb(summary.worst)} dB${worstBand ? ` at ${worstBand} Hz` : ''}`
              : target.enabled
                ? 'Start the mic to compare with the target'
                : undefined
          }
        />
      </Col>
      <Col xs={12} xl={6}>
        <StatCard
          title="Calibration"
          value={
            calibrated ? `${formatSignedDb(calibration.offset)} dB` : 'None'
          }
          description={
            <>
              {calibrated
                ? `Against a ${calibration.weighting}-weighted meter. `
                : 'Levels are in dBFS. '}
              <Link to={rtaPath('calibration')}>
                {calibrated ? 'Recalibrate' : 'Calibrate'}
              </Link>
            </>
          }
        />
      </Col>
    </Row>
  );
};

export default LiveStats;
