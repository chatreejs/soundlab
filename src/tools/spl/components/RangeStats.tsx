import { Flex, Statistic } from 'antd';

import { formatDb } from '@utils';

import { useDisplayUnit } from '../../rta/hooks';
import { useSplLog } from '../audio/splContext';
import { weightingIndex } from '../dsp/levels';
import { formatDuration } from '../format';
import { useSplState } from '../hooks';

/** Max, L10, L50, L90 and Leq over the charts' time range */
const RangeStats: React.FC = () => {
  const { history } = useSplState();
  const { offset } = useDisplayUnit();
  const log = useSplLog(1000);
  const last = log.seconds.at(-1);
  const from =
    history.range && last ? last.t - history.range * 1000 : -Infinity;
  const stats = log.stats(weightingIndex(history.weighting), from);
  const w = history.weighting;
  const show = (value: number | undefined) =>
    formatDb(value === undefined ? undefined : value + offset);

  const items = [
    {
      title: `L${w}Fmax`,
      value: show(stats?.max),
      tip: 'The highest Fast level',
    },
    {
      title: `L${w}10`,
      value: show(stats?.l10),
      tip: 'Exceeded 10 % of the time',
    },
    {
      title: `L${w}50`,
      value: show(stats?.l50),
      tip: 'Exceeded half the time',
    },
    {
      title: `L${w}90`,
      value: show(stats?.l90),
      tip: 'Exceeded 90 % of the time: the background',
    },
    {
      title: `L${w}eq`,
      value: show(stats?.leq),
      tip: 'The average energy over the range',
    },
    {
      title: 'Logged',
      value: stats ? formatDuration(stats.seconds) : '–',
      tip: 'Time with the mic on in the range',
    },
  ];

  return (
    <Flex wrap gap="large" style={{ rowGap: 8 }}>
      {items.map((item) => (
        <div key={item.title} title={item.tip}>
          <Statistic
            title={item.title}
            value={item.value}
            valueStyle={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}
          />
        </div>
      ))}
    </Flex>
  );
};

export default RangeStats;
