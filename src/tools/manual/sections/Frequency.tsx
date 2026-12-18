import { Table, Typography } from 'antd';

import { CATEGORICAL_COLORS } from '@config';
import { formatDb, formatSignedDb } from '@utils';

import { TARGET_PRESETS } from '../../rta/dsp/target';
import { aWeighting, cWeighting } from '../../rta/dsp/weighting';
import {
  binsPerBand,
  combExample,
  noiseBands,
  phaseSum,
  sweepExample,
  OCTAVE_CENTERS,
  targetExample,
  weightingCurve,
} from '../data';
import { Formula, Frac, Sqrt, Where } from '../Formula';
import ManualChart from '../ManualChart';
import {
  frequencyAxis,
  frequencyLabel,
  frequencyTooltip,
  onLogX,
} from '../chartHelpers';
import Section from '../Section';
import { FREQUENCY_SECTIONS } from './info';

const { Paragraph, Text } = Typography;

/** One decimal with a sign, and 0.0 rather than −0.0 or +0.0 */
const gain = (db: number): string =>
  Math.abs(db) < 0.05 ? '0.0' : formatSignedDb(db);

const WEIGHTING_ROWS = OCTAVE_CENTERS.map((f) => ({
  f: frequencyLabel(f),
  a: gain(aWeighting(f)),
  c: gain(cWeighting(f)),
}));

const target = targetExample();
const house = TARGET_PRESETS.house;

const Frequency: React.FC = () => (
  <>
    <Section {...FREQUENCY_SECTIONS[0]}>
      <Paragraph>
        Frequency is how many times a second the air pressure swings back and
        forth, in hertz (Hz). Low frequencies are bass, high ones are treble.
        People hear from about 20 Hz to 20 kHz, less at the top as they get
        older. An octave is a doubling of frequency: 100 Hz to 200 Hz is one
        octave, and so is 5 kHz to 10 kHz. Hearing spans about ten octaves, so
        frequency charts use a log scale that gives every octave the same width.
      </Paragraph>
      <Formula>
        octaves = log<sub>2</sub>
        <Frac
          n={
            <>
              <i>f</i>
              <sub>2</sub>
            </>
          }
          d={
            <>
              <i>f</i>
              <sub>1</sub>
            </>
          }
        />
        &nbsp;&nbsp;&nbsp;&nbsp; <i>λ</i> =
        <Frac n={<i>c</i>} d={<i>f</i>} />
      </Formula>
      <Where
        items={[
          [
            <i key="l">λ</i>,
            'is the wavelength, the length of one wave in the air.',
          ],
          [<i key="c">c</i>, 'is the speed of sound, about 343 m/s.'],
        ]}
      />
      <Paragraph>
        A 50 Hz wave is 6.9 m long, as big as the room, while a 5 kHz wave is
        6.9 cm. That is why the bass in a room changes so much from seat to
        seat: long waves bounce between the walls and add up in some places and
        cancel in others. These are room modes.
      </Paragraph>
    </Section>

    <Section {...FREQUENCY_SECTIONS[1]}>
      <Paragraph>
        The ear doesn&apos;t hear all frequencies equally. At low volume, bass
        and the very top sound much quieter than the mids at the same level. A
        frequency weighting turns some frequencies down before the levels are
        added up, so the number is closer to what you hear:
      </Paragraph>
      <ul>
        <li>
          <Text strong>A</Text> follows the ear at low volume. It cuts the bass
          hard. Use it for noise, background levels and hearing safety.
        </li>
        <li>
          <Text strong>C</Text> is almost flat and cuts only the deepest bass
          and highest treble. Use it for loud sound and for setting monitor
          level, because it still counts the bass.
        </li>
        <li>
          <Text strong>Z</Text> is zero weighting: flat. Use it to see the real
          frequency curve.
        </li>
      </ul>
      <Paragraph>
        The IEC 61672 standard defines the curves with four corner frequencies:
        20.6 Hz, 107.7 Hz, 737.9 Hz and 12,194 Hz.
      </Paragraph>
      <Formula>
        <i>R</i>
        <sub>A</sub>(<i>f</i>) =
        <Frac
          n={
            <>
              12194<sup>2</sup> · <i>f</i>
              <sup>4</sup>
            </>
          }
          d={
            <>
              (<i>f</i>
              <sup>2</sup> + 20.6<sup>2</sup>) ·{' '}
              <Sqrt>
                (<i>f</i>
                <sup>2</sup> + 107.7<sup>2</sup>)(<i>f</i>
                <sup>2</sup> + 737.9<sup>2</sup>)
              </Sqrt>{' '}
              · (<i>f</i>
              <sup>2</sup> + 12194<sup>2</sup>)
            </>
          }
        />
        &nbsp;&nbsp; <i>A</i>(<i>f</i>) = 20 · log<sub>10</sub> <i>R</i>
        <sub>A</sub>(<i>f</i>) + 2.00 dB
      </Formula>
      <Formula>
        <i>R</i>
        <sub>C</sub>(<i>f</i>) =
        <Frac
          n={
            <>
              12194<sup>2</sup> · <i>f</i>
              <sup>2</sup>
            </>
          }
          d={
            <>
              (<i>f</i>
              <sup>2</sup> + 20.6<sup>2</sup>) · (<i>f</i>
              <sup>2</sup> + 12194<sup>2</sup>)
            </>
          }
        />
        &nbsp;&nbsp; <i>C</i>(<i>f</i>) = 20 · log<sub>10</sub> <i>R</i>
        <sub>C</sub>(<i>f</i>) + 0.06 dB
      </Formula>
      <Paragraph>
        The +2.00 and +0.06 make both curves exactly 0 dB at 1 kHz. To get a
        weighted level from a spectrum, add the weighting to each band, then add
        the bands up as power:
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>A</sub> = 10 · log<sub>10</sub> Σ 10
        <sup>
          (<i>L</i>
          <sub>band</sub> + <i>A</i>(<i>f</i>
          <sub>band</sub>)) / 10
        </sup>
      </Formula>
      <Paragraph>
        The analyzer does exactly this. The SPL meter instead runs every sample
        through a digital filter built from the same formulas, so its Fast and
        Slow levels react to the sound as it happens.
      </Paragraph>
      <ManualChart
        caption="The A, C and Z weightings. A takes 19 dB off at 100 Hz, C only 0.3 dB."
        options={{
          xAxis: frequencyAxis({
            min: Math.log10(10),
            tickPositions: [
              10,
              ...[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000],
            ].map(Math.log10),
          }),
          yAxis: {
            title: { text: 'Gain (dB)' },
            min: -70,
            max: 5,
            tickInterval: 10,
          },
          tooltip: frequencyTooltip,
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'A',
              color: CATEGORICAL_COLORS[0],
              data: onLogX(weightingCurve('A')),
            },
            {
              type: 'line',
              name: 'C',
              color: CATEGORICAL_COLORS[1],
              data: onLogX(weightingCurve('C')),
            },
            {
              type: 'line',
              name: 'Z',
              color: CATEGORICAL_COLORS[2],
              data: onLogX(weightingCurve('Z')),
            },
          ],
        }}
      />
      <Table
        size="small"
        pagination={false}
        rowKey="f"
        dataSource={WEIGHTING_ROWS}
        columns={[
          { title: 'Hz', dataIndex: 'f' },
          { title: 'A (dB)', dataIndex: 'a' },
          { title: 'C (dB)', dataIndex: 'c' },
        ]}
        scroll={{ x: true }}
      />
    </Section>

    <Section {...FREQUENCY_SECTIONS[2]}>
      <Paragraph>
        The real-time analyzer (RTA) shows how strong each frequency is. It
        works in two steps.
      </Paragraph>
      <Paragraph>
        <Text strong>1. The FFT.</Text> The Fast Fourier Transform takes a block
        of samples and splits it into many narrow frequency slices, called bins,
        all the same width:
      </Paragraph>
      <Formula>
        Δ<i>f</i> =
        <Frac
          n={
            <>
              <i>f</i>
              <sub>s</sub>
            </>
          }
          d={<i>N</i>}
        />
        &nbsp;&nbsp;&nbsp;&nbsp; block length =
        <Frac
          n={<i>N</i>}
          d={
            <>
              <i>f</i>
              <sub>s</sub>
            </>
          }
        />
      </Formula>
      <Where
        items={[
          [
            <i key="n">N</i>,
            'is the FFT size, the number of samples in a block.',
          ],
          [
            <>
              <i>f</i>
              <sub>s</sub>
            </>,
            'is the sample rate.',
          ],
        ]}
      />
      <Paragraph>
        At 48 kHz, an FFT of 32,768 samples gives bins 1.46 Hz wide, but each
        block covers 0.68 s of sound. A bigger FFT sees finer detail in the bass
        and reacts more slowly. Before the FFT, the block is faded in and out
        with a Blackman window, so the edges of the block don&apos;t smear
        energy across the spectrum.
      </Paragraph>
      <Paragraph>
        <Text strong>2. Fractional-octave bands.</Text> Bins are equal in hertz,
        but hearing works in octaves. So the bins are added up into bands that
        are each the same fraction of an octave wide: 1/1, 1/3 and so on up to
        1/48. Band centers follow the IEC 61260 standard:
      </Paragraph>
      <Formula>
        <i>G</i> = 10<sup>3/10</sup> &nbsp;&nbsp;&nbsp; <i>f</i>
        <sub>m</sub> = 1000 · <i>G</i>
        <sup>
          <i>x</i> / <i>b</i>
        </sup>{' '}
        &nbsp;&nbsp;&nbsp; <i>f</i>
        <sub>low</sub>, <i>f</i>
        <sub>high</sub> = <i>f</i>
        <sub>m</sub> · <i>G</i>
        <sup>
          ∓1 / (2<i>b</i>)
        </sup>
      </Formula>
      <Where
        items={[
          [
            <i key="b">b</i>,
            'is the bands per octave: 3 for third-octave bands.',
          ],
          [
            <i key="x">x</i>,
            'counts bands up or down from 1 kHz. For an even b the centers sit half a step off: G^((2x + 1) / (2b)).',
          ],
        ]}
      />
      <Paragraph>
        A third-octave band is about 23 % as wide as its center frequency: 23 Hz
        wide at 100 Hz, 2.3 kHz wide at 10 kHz. A band&apos;s level is the power
        sum of the bins inside it, and a bin on a band edge is shared by how
        much of it falls on each side. That is why pink noise reads flat at
        every resolution.
      </Paragraph>
      <ManualChart
        caption="FFT bins inside each third-octave band at 48 kHz. With 4,096 samples the lowest bands get less than one bin, so they can't show real detail. With 32,768 every band gets at least a few."
        options={{
          xAxis: frequencyAxis(),
          yAxis: {
            type: 'logarithmic',
            title: { text: 'Bins per band' },
            plotLines: [
              {
                value: 1,
                color: 'var(--sl-text-tertiary)',
                dashStyle: 'Dash',
                width: 1,
                label: { text: '1 bin', align: 'right' },
              },
            ],
          },
          tooltip: {
            shared: true,
            headerFormat: '',
            formatter() {
              const f = 10 ** Number(this.x);
              const lines = (this.points ?? []).map(
                (point) =>
                  `${point.series.name}: <b>${Number(point.y).toFixed(1)}</b>`,
              );
              return [
                `${frequencyLabel(Number(f.toPrecision(3)))} Hz`,
                ...lines,
              ].join('<br/>');
            },
          },
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'FFT 4,096',
              color: CATEGORICAL_COLORS[1],
              data: onLogX(binsPerBand(48000, 4096)),
            },
            {
              type: 'line',
              name: 'FFT 32,768',
              color: CATEGORICAL_COLORS[0],
              data: onLogX(binsPerBand(48000, 32768)),
            },
          ],
        }}
      />
      <Paragraph>
        <Text strong>Averaging.</Text> One FFT block jumps around a lot,
        especially with noise. The analyzer averages each band&apos;s power over
        time: Fast and Slow fade old blocks out like the meter does, and ∞ gives
        every block since Reset the same weight. With ∞, the curve settles more
        the longer you wait.
      </Paragraph>
    </Section>

    <Section {...FREQUENCY_SECTIONS[3]}>
      <Paragraph>
        Noise is a random signal that contains every frequency at once. Two
        kinds matter here:
      </Paragraph>
      <ul>
        <li>
          <Text strong>White noise</Text> has the same power in every hertz. The
          octave from 10 to 20 kHz is 10,000 Hz wide and the octave from 100 to
          200 Hz only 100 Hz wide, so white noise sounds very bright.
        </li>
        <li>
          <Text strong>Pink noise</Text> has the same power in every octave. Its
          power per hertz falls as frequency rises, by 3 dB per octave. It
          sounds balanced, like a steady waterfall.
        </li>
      </ul>
      <Formula>
        white: <i>S</i>(<i>f</i>) = <i>k</i> &nbsp;&nbsp;&nbsp;&nbsp; pink:{' '}
        <i>S</i>(<i>f</i>) =
        <Frac n={<i>k</i>} d={<i>f</i>} />
        &nbsp;&nbsp;&nbsp;&nbsp; power from <i>f</i>
        <sub>1</sub> to <i>f</i>
        <sub>2</sub> = <i>k</i> · ln
        <Frac
          n={
            <>
              <i>f</i>
              <sub>2</sub>
            </>
          }
          d={
            <>
              <i>f</i>
              <sub>1</sub>
            </>
          }
        />
      </Formula>
      <Where
        items={[
          [
            <>
              <i>S</i>(<i>f</i>)
            </>,
            'is the power per hertz at frequency f.',
          ],
          [<i key="k">k</i>, 'sets the overall level.'],
        ]}
      />
      <Paragraph>
        For pink noise, every octave has f₂ / f₁ = 2, so every octave carries
        the same power, k · ln 2. On the analyzer&apos;s bands, pink noise reads
        as a flat line, so any bump or dip you see comes from the speakers and
        the room. That is why it is the standard test signal for speakers.
      </Paragraph>
      <ManualChart
        caption="White and pink noise on third-octave bands, relative to the 1 kHz band. White noise rises 3 dB per octave; pink noise is flat."
        options={{
          xAxis: frequencyAxis(),
          yAxis: { title: { text: 'Band level (dB)' }, min: -20, max: 15 },
          tooltip: frequencyTooltip,
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'White noise',
              color: 'var(--sl-text-tertiary)',
              data: onLogX(noiseBands().white),
            },
            {
              type: 'line',
              name: 'Pink noise',
              color: CATEGORICAL_COLORS[4],
              lineWidth: 3,
              data: onLogX(noiseBands().pink),
            },
          ],
        }}
      />
      <Paragraph>
        The app makes pink noise by running random white noise through a set of
        simple low-pass filters (Paul Kellet&apos;s method), which tilt it by 3
        dB per octave to within 0.05 dB. It then scales the noise so its RMS
        sits at the level you set in dBFS. Band-limited noise helps with single
        jobs: 500 Hz to 2 kHz to match the level of two speakers without the
        room&apos;s bass getting in the way, and 30 to 80 Hz to set a subwoofer.
      </Paragraph>
    </Section>

    <Section {...FREQUENCY_SECTIONS[4]}>
      <Paragraph>
        Pink noise is the signal for levels and frequency response. The signal
        generator also plays a few others, each for one job.
      </Paragraph>
      <Paragraph>
        <Text strong>A sine tone</Text> is a single frequency, the simplest
        sound there is:
      </Paragraph>
      <Formula>
        <i>x</i>(<i>t</i>) = <i>A</i> · sin(2π · <i>f</i> · <i>t</i>)
      </Formula>
      <Where
        items={[
          [<i key="a">A</i>, 'is the peak. A tone at −20 dBFS has A = 0.1.'],
          [<i key="f">f</i>, 'is the frequency in hertz.'],
          [<i key="t">t</i>, 'is the time in seconds.'],
        ]}
      />
      <Paragraph>
        All of a tone&apos;s power sits at one frequency, so it sounds much
        louder there than noise at the same dBFS. That is why the generator
        starts tones at −30 dBFS. Glide one slowly through 40 to 120 Hz and walk
        around: a room mode makes some notes boom and others disappear. Higher
        up, a tone shows which panel, shelf or cable buzzes.
      </Paragraph>
      <Paragraph>
        A tone also sets a subwoofer. At the crossover frequency, say 80 Hz, the
        sub and the main speakers play the same note, and what you hear is their
        sum. Two equal waves add up depending on how far apart in time their
        peaks arrive, the phase difference φ:
      </Paragraph>
      <Formula>
        <i>L</i>
        <sub>sum</sub> = 20 · log<sub>10</sub>(2 · |cos(<i>φ</i> / 2)|)
      </Formula>
      <ManualChart
        caption="Two equal tones added, relative to one. In step (0°) they give +6 dB; half a cycle apart (180°) they cancel."
        options={{
          xAxis: {
            title: { text: 'Phase difference (degrees)' },
            tickPositions: [0, 45, 90, 135, 180, 225, 270, 315, 360],
            crosshair: true,
          },
          yAxis: {
            title: { text: 'Sum (dB)' },
            min: -30,
            max: 12,
            tickInterval: 6,
          },
          tooltip: {
            headerFormat: '{point.x}°<br/>',
            valueSuffix: ' dB',
          },
          series: [
            {
              type: 'line',
              name: 'Sum',
              color: CATEGORICAL_COLORS[0],
              data: phaseSum(),
            },
          ],
        }}
      />
      <Paragraph>
        So play 80 Hz on both, flip the sub&apos;s polarity switch or change its
        delay, and keep the setting where the SPL meter reads highest. That is
        where the two arrive together.
      </Paragraph>
      <Paragraph>
        <Text strong>A sweep</Text> is a tone whose frequency glides from 20 Hz
        to 20 kHz. It rises by the same factor every second, so it spends as
        long on each octave:
      </Paragraph>
      <Formula>
        <i>f</i>(<i>t</i>) = <i>f</i>
        <sub>1</sub> ·{' '}
        <span>
          (<i>f</i>
          <sub>2</sub> / <i>f</i>
          <sub>1</sub>)<sup>t / T</sup>
        </span>
      </Formula>
      <Where
        items={[
          [
            <span key="f">
              <i>f</i>
              <sub>1</sub>, <i>f</i>
              <sub>2</sub>
            </span>,
            'are where it starts and ends: 20 Hz and 20 kHz.',
          ],
          [<i key="t">T</i>, 'is the sweep time: 5, 10 or 20 seconds.'],
        ]}
      />
      <ManualChart
        height={240}
        caption="A 10-second sweep. On a log frequency scale it is a straight line: one octave a second."
        options={{
          legend: { enabled: false },
          xAxis: { title: { text: 'Time (s)' }, crosshair: true },
          yAxis: {
            type: 'logarithmic',
            title: { text: 'Frequency (Hz)' },
            min: 20,
            max: 20000,
            tickPositions: [20, 100, 1000, 10000].map(Math.log10),
            labels: {
              formatter() {
                return frequencyLabel(Math.round(Number(this.value)));
              },
            },
          },
          tooltip: {
            headerFormat: '{point.x:.1f} s<br/>',
            pointFormatter() {
              return `<b>${frequencyLabel(Math.round(this.y ?? 0))} Hz</b>`;
            },
          },
          series: [
            {
              type: 'line',
              name: 'Frequency',
              color: CATEGORICAL_COLORS[2],
              data: sweepExample(),
            },
          ],
        }}
      />
      <Paragraph>
        Listen through a sweep for buzzes. With the analyzer on ∞ averaging, a
        few sweeps also build up a rough frequency curve.
      </Paragraph>
      <Paragraph>
        <Text strong>Left/right check</Text> plays pink noise on the left, then
        the right, then both, and lights up which one it means to play. If what
        you hear doesn&apos;t match the light, the cables are swapped; if one
        side sounds quieter, the levels differ.
      </Paragraph>
      <Paragraph>
        <Text strong>Separate noise for each speaker.</Text> When both speakers
        play the same noise and the mic is a little off center, the far
        speaker&apos;s sound arrives late. At some frequencies its waves land
        half a cycle behind and cancel the near speaker&apos;s, the first of
        them at:
      </Paragraph>
      <Formula>
        <i>f</i>
        <sub>notch</sub> =
        <Frac
          n={<i>c</i>}
          d={
            <>
              2 · <i>d</i>
            </>
          }
        />
        , then 3×, 5×, 7× that
      </Formula>
      <Where
        items={[
          [<i key="c">c</i>, 'is the speed of sound, 343 m/s.'],
          [
            <i key="d">d</i>,
            'is how much further one speaker is from the mic, in meters.',
          ],
        ]}
      />
      <ManualChart
        caption={`Both speakers heard 10 cm apart in distance, relative to one. The same noise makes a comb of dips, the first at ${Math.round(combExample().firstNotch)} Hz; separate noise adds +3 dB everywhere.`}
        options={{
          xAxis: frequencyAxis(),
          yAxis: {
            title: { text: 'Sum (dB)' },
            min: -30,
            max: 12,
            tickInterval: 6,
          },
          tooltip: frequencyTooltip,
          legend: { enabled: true },
          series: [
            {
              type: 'line',
              name: 'Same noise',
              color: CATEGORICAL_COLORS[0],
              data: onLogX(combExample().same),
            },
            {
              type: 'line',
              name: 'Separate noise',
              color: CATEGORICAL_COLORS[4],
              lineWidth: 3,
              data: onLogX(combExample().separate),
            },
          ],
        }}
      />
      <Paragraph>
        The dips move when the mic moves, so they aren&apos;t the room or the
        speakers. Separate noise has no fixed timing between the two sides, so
        their powers just add. Use it when both speakers play together; when you
        measure one speaker at a time it makes no difference.
      </Paragraph>
    </Section>

    <Section {...FREQUENCY_SECTIONS[5]}>
      <Paragraph>
        A target curve is the response you want at the listening position. Flat
        is common for near-field mixing. Many rooms sound better with a little
        extra bass and a gentle treble slope, because a room&apos;s reflections
        add treble that a mic picks up but your ear partly ignores. The app
        builds a target from a bass shelf and a treble tilt:
      </Paragraph>
      <Formula>
        <i>T</i>(<i>f</i>) =
        <Frac
          n={<i>B</i>}
          d={
            <>
              1 + (<i>f</i> / <i>f</i>
              <sub>c</sub>)<sup>2</sup>
            </>
          }
        />
        + <i>s</i> · log<sub>2</sub>
        <Frac
          n={<i>f</i>}
          d={
            <>
              <i>f</i>
              <sub>t</sub>
            </>
          }
        />{' '}
        &nbsp;(the slope part only above <i>f</i>
        <sub>t</sub>)
      </Formula>
      <Where
        items={[
          [<i key="b">B</i>, 'is the bass lift in dB.'],
          [
            <>
              <i>f</i>
              <sub>c</sub>
            </>,
            'is where the lift is half gone, 100 Hz in the presets.',
          ],
          [<i key="s">s</i>, 'is the treble slope in dB per octave.'],
          [
            <>
              <i>f</i>
              <sub>t</sub>
            </>,
            'is where the slope starts, 1 kHz in the presets.',
          ],
        ]}
      />
      <Paragraph>
        In automatic level mode, the target moves up or down to sit on your
        measurement: it takes the average gap between the measurement and the
        target shape from 500 Hz to 2 kHz. Then each band&apos;s deviation is
        the measured level minus the target. The target error sums those up:
      </Paragraph>
      <Formula>
        <i>d</i>
        <sub>i</sub> = <i>M</i>
        <sub>i</sub> − <i>T</i>
        <sub>i</sub> &nbsp;&nbsp;&nbsp; MSE =
        <Frac n="1" d={<i>n</i>} /> Σ <i>d</i>
        <sub>i</sub>
        <sup>2</sup> &nbsp;&nbsp;&nbsp; RMS error = <Sqrt>MSE</Sqrt>
      </Formula>
      <Where
        items={[
          [
            <>
              <i>M</i>
              <sub>i</sub>, <i>T</i>
              <sub>i</sub>
            </>,
            'are the measured and target levels of band i.',
          ],
          [<i key="n">n</i>, 'is the number of bands in the target range.'],
        ]}
      />
      <Paragraph>
        The RMS error is like an average distance from the target, in dB, but
        large misses count extra. Under about 3 dB is good for a real room. The
        app also counts the bands within the tolerance, and names the worst one.
      </Paragraph>
      <ManualChart
        height={300}
        caption={`A made-up room against the room house curve (+${house.bassGain} dB bass, ${house.tilt} dB per octave of treble) with ±3 dB tolerance. A room mode adds a peak near 50 Hz and a dip near 120 Hz. RMS error: ${formatDb(target.rms)} dB.`}
        options={{
          xAxis: frequencyAxis(),
          yAxis: { title: { text: 'dB' }, min: 60, max: 90 },
          tooltip: frequencyTooltip,
          legend: { enabled: true },
          series: [
            {
              type: 'arearange',
              name: 'Tolerance ±3 dB',
              color: 'var(--sl-tolerance)',
              fillColor: 'var(--sl-tolerance)',
              lineWidth: 0,
              enableMouseTracking: false,
              data: onLogX(target.target).map(([x, y]) => [x, y - 3, y + 3]),
            },
            {
              type: 'line',
              name: 'Target',
              color: 'var(--sl-target)',
              dashStyle: 'Dash',
              data: onLogX(target.target),
            },
            {
              type: 'line',
              name: 'Measured',
              color: CATEGORICAL_COLORS[0],
              lineWidth: 2.5,
              data: onLogX(target.measured),
            },
          ],
        }}
      />
      <Paragraph>
        Room modes change with position, so measure at the listening seat and
        average a few spots near it. Cut peaks rather than boost dips: a dip
        from a cancellation stays a dip however much power you send into it.
      </Paragraph>
    </Section>

    <Section {...FREQUENCY_SECTIONS[6]}>
      <Paragraph>
        A measurement mic is made to be flat. Phone and laptop mics are not:
        many roll off below about 100 Hz and above about 10 kHz, and each model
        is different. So with a generic mic:
      </Paragraph>
      <ul>
        <li>
          Comparisons are reliable: left speaker against right, before and after
          a change, one seat against another.
        </li>
        <li>
          Absolute numbers are estimates, most of all in the deep bass and the
          top octave.
        </li>
        <li>
          The computer&apos;s voice processing (noise suppression, echo
          cancellation, automatic gain) ruins measurements. The app asks the
          browser to turn it off, but some systems add their own, which you turn
          off in the system settings.
        </li>
      </ul>
      <Paragraph>
        For exact work, use a measurement mic with a USB interface, and
        calibrate it against a sound level meter.
      </Paragraph>
    </Section>
  </>
);

export default Frequency;
