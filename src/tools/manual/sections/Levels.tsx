import { Table, Typography } from 'antd';

import { CATEGORICAL_COLORS } from '@config';

import { additionCurve, pressureCurve, sineCurve } from '../data';
import { Formula, Frac, Sqrt, Where } from '../Formula';
import ManualChart from '../ManualChart';
import Section from '../Section';
import { LEVEL_SECTIONS } from './info';

const { Paragraph, Text } = Typography;

const EVERYDAY_LEVELS = [
  { level: '0', example: 'The quietest sound a young ear can hear' },
  { level: '30', example: 'A quiet bedroom at night' },
  { level: '60', example: 'Conversation at 1 m' },
  { level: '75–85', example: 'Mixing and monitoring level in a studio' },
  { level: '94', example: 'A sound calibrator (1 Pa)' },
  { level: '100', example: 'A loud club or concert' },
  { level: '120+', example: 'Uncomfortable, and harmful in seconds' },
];

const Levels: React.FC = () => (
  <>
    <Section {...LEVEL_SECTIONS[0]}>
      <Paragraph>
        Sound is a small, fast change in air pressure. A microphone turns that
        change into a voltage, and the computer turns the voltage into numbers.
        Pressure is measured in pascals (Pa). The quietest sound you can hear is
        about 0.00002 Pa, and a sound that hurts is about 20 Pa: a million times
        more. Numbers that far apart are hard to read, so sound is measured in
        decibels (dB), which count by multiplying instead of adding.
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>p</sub> = 20 · log<sub>10</sub>
        <Frac
          n={<i>p</i>}
          d={
            <>
              <i>p</i>
              <sub>0</sub>
            </>
          }
        />{' '}
        dB SPL
      </Formula>
      <Where
        items={[
          [
            <>
              <i>L</i>
              <sub>p</sub>
            </>,
            'is the sound pressure level, in dB SPL.',
          ],
          [
            <i key="p">p</i>,
            'is the RMS sound pressure in pascals (see RMS below).',
          ],
          [
            <>
              <i>p</i>
              <sub>0</sub>
            </>,
            'is 20 µPa, the quietest sound a young ear hears at 1 kHz. It reads 0 dB SPL.',
          ],
        ]}
      />
      <Paragraph>
        For example, 1 Pa gives 20 · log<sub>10</sub>(1 / 0.00002) = 94 dB SPL.
        That is why sound calibrators play 94 dB. A few rules help you read
        decibels:
      </Paragraph>
      <ul>
        <li>
          <Text strong>+6 dB</Text> doubles the pressure.
        </li>
        <li>
          <Text strong>+3 dB</Text> doubles the power, as with a second speaker
          playing the same sound.
        </li>
        <li>
          <Text strong>+10 dB</Text> sounds about twice as loud.
        </li>
        <li>
          <Text strong>1 dB</Text> is about the smallest change you notice when
          you switch between two sounds.
        </li>
      </ul>
      <ManualChart
        caption="Every tenfold step in pressure adds 20 dB. The pressure axis is logarithmic: each grid line is ten times the one before."
        options={{
          xAxis: {
            type: 'logarithmic',
            title: { text: 'Sound pressure (Pa)' },
            gridLineWidth: 1,
          },
          yAxis: { title: { text: 'dB SPL' }, tickInterval: 20 },
          tooltip: {
            headerFormat: '{point.x:.5f} Pa<br/>',
            pointFormat: '<b>{point.y:.1f} dB SPL</b>',
          },
          series: [
            {
              type: 'line',
              name: 'Level',
              color: CATEGORICAL_COLORS[0],
              data: pressureCurve(),
              showInLegend: false,
            },
          ],
        }}
      />
      <Table
        size="small"
        pagination={false}
        rowKey="level"
        dataSource={EVERYDAY_LEVELS}
        columns={[
          { title: 'dB SPL, roughly', dataIndex: 'level', width: 140 },
          { title: 'Example', dataIndex: 'example' },
        ]}
        style={{ marginBottom: 8 }}
      />
    </Section>

    <Section {...LEVEL_SECTIONS[1]}>
      <Paragraph>
        Decibels don&apos;t add like normal numbers. Two speakers at 80 dB each
        make 83 dB, not 160 dB. To add levels, turn each one back into power,
        add the powers, then turn the sum into decibels again:
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>total</sub> = 10 · log<sub>10</sub>( 10
        <sup>
          <i>L</i>
          <sub>1</sub>/10
        </sup>{' '}
        + 10
        <sup>
          <i>L</i>
          <sub>2</sub>/10
        </sup>{' '}
        + … )
      </Formula>
      <Paragraph>
        The quieter source matters less the further it is below the louder one.
        A source 10 dB quieter adds only 0.4 dB. That is why you match speaker
        levels one speaker at a time: with both on, you can&apos;t tell which
        one is too loud.
      </Paragraph>
      <ManualChart
        caption="How much a second source raises the total, by how much quieter it is than the first. Equal sources add 3 dB."
        options={{
          xAxis: {
            title: { text: 'Second source is quieter by (dB)' },
            gridLineWidth: 1,
          },
          yAxis: { title: { text: 'Increase (dB)' }, min: 0, max: 3.5 },
          tooltip: {
            headerFormat: '{point.x} dB quieter<br/>',
            pointFormat: 'Adds <b>{point.y:.2f} dB</b>',
          },
          series: [
            {
              type: 'line',
              name: 'Increase',
              color: CATEGORICAL_COLORS[1],
              data: additionCurve(),
              showInLegend: false,
            },
          ],
        }}
      />
    </Section>

    <Section {...LEVEL_SECTIONS[2]}>
      <Paragraph>
        A sound wave swings above and below zero, so its plain average is zero.
        To get one number for its strength, square every sample, average the
        squares, then take the square root. This is the root mean square, or
        RMS. It tracks the sound&apos;s energy, which is what loudness meters
        measure.
      </Paragraph>
      <Formula>
        <i>x</i>
        <sub>rms</sub> ={' '}
        <Sqrt>
          <Frac n="1" d={<i>N</i>} /> Σ <i>x</i>[<i>n</i>]<sup>2</sup>
        </Sqrt>
        &nbsp;&nbsp;&nbsp; <i>x</i>
        <sub>peak</sub> = max |<i>x</i>[<i>n</i>]| &nbsp;&nbsp;&nbsp; crest
        factor = 20 · log<sub>10</sub>
        <Frac
          n={
            <>
              <i>x</i>
              <sub>peak</sub>
            </>
          }
          d={
            <>
              <i>x</i>
              <sub>rms</sub>
            </>
          }
        />{' '}
        dB
      </Formula>
      <Where
        items={[
          [
            <>
              <i>x</i>[<i>n</i>]
            </>,
            'is sample number n of the recording.',
          ],
          [<i key="n">N</i>, 'is how many samples are averaged.'],
        ]}
      />
      <Paragraph>
        The peak is the largest single sample. The crest factor says how far the
        peaks stick out above the RMS. A sine wave&apos;s RMS is its peak ÷ √2,
        so its crest factor is 3 dB. Pink noise has about 10 to 12 dB, and music
        often more. Peaks are what clip, so a signal can clip while its RMS
        still looks moderate.
      </Paragraph>
      <ManualChart
        height={240}
        caption="A sine wave with a peak of 1. Its RMS is 0.707, 3 dB below the peak."
        options={{
          xAxis: { title: { text: 'Time (ms)' } },
          yAxis: {
            title: { text: 'Amplitude' },
            min: -1.1,
            max: 1.1,
            tickInterval: 0.5,
            plotLines: [
              {
                value: 1,
                color: CATEGORICAL_COLORS[7],
                dashStyle: 'Dash',
                width: 1.5,
                label: { text: 'Peak 1.0', align: 'right' },
              },
              {
                value: Math.SQRT1_2,
                color: CATEGORICAL_COLORS[2],
                dashStyle: 'Dash',
                width: 1.5,
                label: { text: 'RMS 0.707', align: 'right' },
              },
            ],
          },
          tooltip: { enabled: false },
          series: [
            {
              type: 'line',
              name: 'Sine',
              color: CATEGORICAL_COLORS[0],
              data: sineCurve(),
              showInLegend: false,
            },
          ],
        }}
      />
    </Section>

    <Section {...LEVEL_SECTIONS[3]}>
      <Paragraph>
        Inside the computer, sound is a list of numbers between −1 and +1. The
        computer can&apos;t know the pressure in the room: the same sound gives
        bigger numbers when you turn up the mic gain. So it measures against its
        own maximum, called full scale, in dBFS (decibels relative to full
        scale). Every real level is below full scale, so dBFS values are
        negative.
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>dBFS</sub> = 20 · log<sub>10</sub>( √2 · <i>x</i>
        <sub>rms</sub> ) &nbsp;&nbsp;&nbsp; <i>L</i>
        <sub>peak</sub> = 20 · log<sub>10</sub>( <i>x</i>
        <sub>peak</sub> )
      </Formula>
      <Paragraph>
        The √2 follows the AES17 standard: a sine wave that just reaches full
        scale reads 0 dBFS. Nothing can go above full scale. A louder signal
        gets its tops cut off, which is called clipping. It sounds harsh and
        ruins a measurement, so the input meter has a CLIP light. For measuring,
        keep the input&apos;s RMS between about −50 and −20 dBFS.
      </Paragraph>
    </Section>

    <Section {...LEVEL_SECTIONS[4]}>
      <Paragraph>
        To show real dB SPL, the app needs to know how many dB to add to its
        dBFS readings. That number is the calibration offset. It depends on your
        mic and on the gain setting, so you measure it once with a sound level
        meter, and again whenever you change the mic or its gain.
      </Paragraph>
      <Formula>
        <i>C</i> = <i>L</i>
        <sub>meter</sub> − <i>L</i>
        <sub>app</sub> &nbsp;&nbsp;&nbsp;&nbsp; <i>L</i>
        <sub>SPL</sub> = <i>L</i>
        <sub>dBFS</sub> + <i>C</i>
      </Formula>
      <Where
        items={[
          [<i key="c">C</i>, 'is the calibration offset, in dB.'],
          [
            <>
              <i>L</i>
              <sub>meter</sub>
            </>,
            'is what the sound level meter reads, in dB SPL.',
          ],
          [
            <>
              <i>L</i>
              <sub>app</sub>
            </>,
            'is what the app reads at the same moment, in dBFS, with the same weighting.',
          ],
        ]}
      />
      <Paragraph>
        For example, the meter reads 75.0 dB(C) and the app reads −31.6 dBFS
        (C). The offset is 75.0 − (−31.6) = 106.6 dB. Later the app reads −20.0
        dBFS, which is −20.0 + 106.6 = 86.6 dB SPL.
      </Paragraph>
      <Paragraph>A few things make the calibration accurate:</Paragraph>
      <ul>
        <li>
          Put the meter right next to the mic, so both hear the same sound.
        </li>
        <li>
          Use the same weighting on both, normally C. A and C read the same at 1
          kHz but differ in the bass.
        </li>
        <li>
          Use pink noise from 500 Hz to 2 kHz. Most mics, phone mics too, are
          most accurate in that range.
        </li>
        <li>
          Turn off the computer&apos;s own processing of the mic, and never
          change the mic gain afterwards.
        </li>
      </ul>
      <Paragraph>
        Without a meter, a phone sound meter app can do, but it may be several
        dB off. Or skip calibration: the shape of the curve and comparisons
        between speakers stay correct in dBFS. Only the absolute dB SPL number
        stays unknown.
      </Paragraph>
    </Section>
  </>
);

export default Levels;
