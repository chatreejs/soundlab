import { Segmented, Statistic } from 'antd';

import { useEngineStatus, useFrameValue } from '../rta/audio/engineContext';
import { Weighting, WEIGHTINGS, weightedLevel } from '../rta/dsp/weighting';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../rta/hooks';
import { setAnalyzer } from '../rta/slice';
import { formatDb } from '@utils';
import WeightingHelp from '../rta/components/WeightingHelp';

/** The weighted sound level, in dB SPL once calibrated */
const SoundLevel: React.FC = () => {
  const dispatch = useAppDispatch();
  const { meterWeighting } = useRtaState().analyzer;
  const { offset, unit } = useDisplayUnit();
  const running = useEngineStatus().mic === 'running';
  const level = useFrameValue(
    (frame) => weightedLevel(frame.power, meterWeighting) + offset,
  );

  return (
    <div style={{ textAlign: 'center' }}>
      <Statistic
        title={
          <>
            Sound level, {meterWeighting} <WeightingHelp />
          </>
        }
        value={running ? formatDb(level) : '–'}
        suffix={unit}
        valueStyle={{ fontVariantNumeric: 'tabular-nums' }}
      />
      <Segmented<Weighting>
        size="small"
        options={WEIGHTINGS}
        value={meterWeighting}
        onChange={(value) => dispatch(setAnalyzer({ meterWeighting: value }))}
        style={{ marginTop: 4 }}
      />
    </div>
  );
};

export default SoundLevel;
