import { Table, Typography } from 'antd';

import { CATEGORICAL_COLORS } from '@config';
import { formatDb } from '@utils';

import {
  allowedHours,
  burstResponse,
  exposureCurve,
  leqExample,
} from '../data';
import { Formula, Frac, Where } from '../Formula';
import ManualChart from '../ManualChart';
import Section from '../Section';
import { TIME_SECTIONS } from './info';

const { Paragraph, Text } = Typography;

const burst = burstResponse();
const evening = leqExample();
const peakOf = (points: [number, number][]) =>
  Math.max(...points.map(([, y]) => y));

const formatHours = (hours: number): string =>
  hours >= 1
    ? `${Number(hours.toFixed(1))} h`
    : hours >= 1 / 60
      ? `${Math.round(hours * 60)} min`
      : `${Math.round(hours * 3600)} s`;

const EXPOSURE_ROWS = [85, 88, 91, 94, 97, 100, 103, 106].map((level) => ({
  level,
  time: formatHours(allowedHours(level)),
}));

const Time: React.FC = () => (
  <>
    <Section {...TIME_SECTIONS[0]}>
      <Paragraph>
        Sound changes from moment to moment, and a meter&apos;s needle
        shouldn&apos;t jump with every wave. A sound level meter averages the
        squared pressure over a short, sliding stretch of time, where the latest
        sound counts most and older sound fades away. How fast it fades is the
        time constant τ.
      </Paragraph>
      <Formula>
        <i>y</i>[<i>n</i>] = <i>y</i>[<i>n</i> − 1] + <i>α</i> · ( <i>x</i>[
        <i>n</i>]<sup>2</sup> − <i>y</i>[<i>n</i> − 1] ) &nbsp;&nbsp;&nbsp;{' '}
        <i>α</i> = 1 − <i>e</i>
        <sup>
          −1 / (<i>τ</i> · <i>f</i>
          <sub>s</sub>)
        </sup>
      </Formula>
      <Where
        items={[
          [
            <>
              <i>y</i>[<i>n</i>]
            </>,
            'is the running average of the squared signal. Its level is 10 · log₁₀(y).',
          ],
          [
            <i key="t">τ</i>,
            'is the time constant: 0.125 s for Fast, 1 s for Slow.',
          ],
          [
            <>
              <i>f</i>
              <sub>s</sub>
            </>,
            'is the sample rate, such as 48,000 samples a second.',
          ],
        ]}
      />
      <Paragraph>
        Fast follows speech and drum hits. Slow is calmer and easier to read for
        steady sound, such as pink noise during calibration. Names follow a
        pattern: LAF is A-weighted Fast, LCS is C-weighted Slow. LAFmax is the
        highest Fast level. The peak is different: it is the single largest
        sample, with no averaging at all, so it reads higher than Fast.
      </Paragraph>
      <ManualChart
        caption={`A 0.5 s burst at 85 dB over 60 dB of background. Fast reaches ${formatDb(peakOf(burst.fast))} dB. Slow only gets to ${formatDb(peakOf(burst.slow))} dB before the burst ends, then falls back slowly.`}
        options={{
          xAxis: { title: { text: 'Time (s)' } },
          yAxis: { title: { text: 'dB' }, min: 55, max: 90 },
          tooltip: { shared: true, headerFormat: '{point.x:.2f} s<br/>' },
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'Actual level',
              color: 'var(--sl-text-tertiary)',
              dashStyle: 'Dash',
              lineWidth: 1,
              data: burst.level,
              step: 'left',
            },
            {
              type: 'line',
              name: 'Fast (τ = 0.125 s)',
              color: CATEGORICAL_COLORS[0],
              data: burst.fast,
            },
            {
              type: 'line',
              name: 'Slow (τ = 1 s)',
              color: CATEGORICAL_COLORS[1],
              data: burst.slow,
            },
          ],
        }}
      />
    </Section>

    <Section {...TIME_SECTIONS[1]}>
      <Paragraph>
        The equivalent continuous level, Leq, is one number for a whole stretch
        of time: the steady level that would carry the same total energy. It is
        what noise limits and hearing rules use. LAeq 10 min is the A-weighted
        Leq over the last 10 minutes.
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>eq</sub> = 10 · log<sub>10</sub>(
        <Frac n="1" d={<i>N</i>} /> Σ 10
        <sup>
          <i>L</i>
          <sub>i</sub> / 10
        </sup>{' '}
        )
      </Formula>
      <Where
        items={[
          [
            <>
              <i>L</i>
              <sub>i</sub>
            </>,
            'are levels measured over equal steps of time, such as every second.',
          ],
          [<i key="n">N</i>, 'is the number of steps.'],
        ]}
      />
      <Paragraph>
        Leq averages energy, not decibels, so loud moments count far more than
        quiet ones. Half an hour at 90 dB and half an hour at 60 dB give an Leq
        of 87 dB, not 75 dB. The quiet half hardly counts.
      </Paragraph>
      <ManualChart
        caption={`Ten minutes of a made-up evening. The Leq ends at ${formatDb(evening.stats.leq)} dB, while the plain average of the readings is only ${formatDb(evening.stats.mean)} dB.`}
        options={{
          xAxis: { title: { text: 'Minutes' } },
          yAxis: {
            title: { text: 'dB(A)' },
            min: 45,
            max: 100,
            plotLines: [
              {
                value: evening.stats.l10,
                color: CATEGORICAL_COLORS[7],
                dashStyle: 'ShortDash',
                width: 1,
                label: {
                  text: `L10 ${formatDb(evening.stats.l10)}`,
                  align: 'right',
                },
              },
              {
                value: evening.stats.l90,
                color: CATEGORICAL_COLORS[2],
                dashStyle: 'ShortDash',
                width: 1,
                label: {
                  text: `L90 ${formatDb(evening.stats.l90)}`,
                  align: 'right',
                },
              },
            ],
          },
          tooltip: { shared: true, headerFormat: 'Minute {point.x:.1f}<br/>' },
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'Level every 10 s',
              color: CATEGORICAL_COLORS[0],
              lineWidth: 1,
              data: evening.levels,
            },
            {
              type: 'line',
              name: 'Leq since the start',
              color: CATEGORICAL_COLORS[1],
              lineWidth: 2.5,
              data: evening.leq,
            },
          ],
        }}
      />
    </Section>

    <Section {...TIME_SECTIONS[2]}>
      <Paragraph>
        Sort all the readings from quiet to loud. L<sub>N</sub> is the level
        that was exceeded N percent of the time:
      </Paragraph>
      <ul>
        <li>
          <Text strong>L10</Text> is exceeded 10 % of the time. It shows the
          loud moments.
        </li>
        <li>
          <Text strong>L50</Text> is the middle reading, the median.
        </li>
        <li>
          <Text strong>L90</Text> is exceeded 90 % of the time. It shows the
          background noise that is nearly always there.
        </li>
      </ul>
      <Paragraph>
        In the chart above, L10 is {formatDb(evening.stats.l10)} dB, L50 is{' '}
        {formatDb(evening.stats.l50)} dB and L90 is{' '}
        {formatDb(evening.stats.l90)} dB. The SPL meter works these out from the
        1-second Leq values in the time range on screen.
      </Paragraph>
    </Section>

    <Section {...TIME_SECTIONS[3]}>
      <Paragraph>
        Loud sound damages hearing through its total energy: how loud and how
        long together. NIOSH, the US institute for safety at work, recommends no
        more than 85 dB(A) for 8 hours a day. Every 3 dB more doubles the
        energy, so the safe time halves.
      </Paragraph>
      <Formula>
        <i>T</i> =
        <Frac
          n="8 hours"
          d={
            <>
              2
              <sup>
                (<i>L</i> − 85) / 3
              </sup>
            </>
          }
        />
        &nbsp;&nbsp;&nbsp;&nbsp; dose = Σ
        <Frac
          n={
            <>
              <i>t</i>
              <sub>i</sub>
            </>
          }
          d={
            <>
              <i>T</i>
              <sub>i</sub>
            </>
          }
        />{' '}
        × 100 %
      </Formula>
      <Where
        items={[
          [<i key="l">L</i>, 'is the level in dB(A), as an Leq.'],
          [<i key="t">T</i>, 'is the time allowed per day at that level.'],
          [
            <>
              <i>t</i>
              <sub>i</sub>
            </>,
            'is the time actually spent at each level. A dose above 100 % is too much.',
          ],
        ]}
      />
      <Paragraph>
        For example, 2 hours at 91 dB(A) is already a full day&apos;s dose.
        Peaks matter too: never let LCpeak reach 140 dB. Other rules exist; US
        workplace law (OSHA) uses 90 dB(A) and a 5 dB step. This is guidance,
        not medical advice.
      </Paragraph>
      <ManualChart
        caption="Time allowed per day by NIOSH. The time axis is logarithmic: each step down is a halving."
        options={{
          xAxis: { title: { text: 'Level, dB(A) Leq' }, gridLineWidth: 1 },
          yAxis: {
            type: 'logarithmic',
            title: { text: 'Hours a day' },
          },
          tooltip: {
            headerFormat: '{point.x} dB(A)<br/>',
            pointFormatter() {
              return `<b>${formatHours(Number(this.y))}</b> a day`;
            },
          },
          series: [
            {
              type: 'line',
              name: 'Allowed time',
              color: CATEGORICAL_COLORS[7],
              data: exposureCurve(),
              showInLegend: false,
            },
          ],
        }}
      />
      <Table
        size="small"
        pagination={false}
        rowKey="level"
        dataSource={EXPOSURE_ROWS}
        columns={[
          { title: 'dB(A)', dataIndex: 'level', width: 140 },
          { title: 'Allowed per day', dataIndex: 'time' },
        ]}
      />
    </Section>
  </>
);

export default Time;
