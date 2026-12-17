import { Typography } from 'antd';
import { Link } from 'react-router-dom';

import { CATEGORICAL_COLORS } from '@config';

import { MEASURE_PATH } from '../../measure/paths';
import { ROOM_PATH } from '../../room/paths';
import { decayExample, impulseExample, lengthModes } from '../data';
import { Formula, Frac, Sqrt, Where } from '../Formula';
import ManualChart from '../ManualChart';
import Section from '../Section';
import { ROOM_SECTIONS } from './info';

const { Paragraph, Text } = Typography;

const decay = decayExample();

const sub = (base: React.ReactNode, index: React.ReactNode) => (
  <>
    <i>{base}</i>
    <sub>{index}</sub>
  </>
);

const Rooms: React.FC = () => (
  <>
    <Section {...ROOM_SECTIONS[0]}>
      <Paragraph>
        Sound bounces back and forth between a room&apos;s walls. When a whole
        number of half wavelengths fits between two of them, the reflections
        line up into a standing wave: a note that booms near the walls and
        vanishes at some spots in between. These notes are the room&apos;s
        modes, and in a small room they sit in the bass.
      </Paragraph>
      <Paragraph>
        Between two walls <i>L</i> meters apart, the modes are:
      </Paragraph>
      <Formula>
        <i>f</i> =
        <Frac
          n={
            <>
              <i>n</i> · <i>c</i>
            </>
          }
          d={
            <>
              2 · <i>L</i>
            </>
          }
        />
      </Formula>
      <Where
        items={[
          [<i key="n">n</i>, 'is 1, 2, 3 and so on.'],
          [<i key="c">c</i>, 'is the speed of sound, 343 m/s.'],
        ]}
      />
      <Paragraph>
        A 5 m room has length modes at 34, 69, 103 Hz and on up. These are the
        axial modes, and the strongest. Modes that bounce around four surfaces
        (tangential) or all six (oblique) are weaker. All of them follow one
        formula:
      </Paragraph>
      <Formula>
        <i>f</i> =
        <Frac n={<i>c</i>} d="2" /> ·{' '}
        <Sqrt>
          (<i>n</i>
          <sub>x</sub> / <i>L</i>)² + (<i>n</i>
          <sub>y</sub> / <i>W</i>)² + (<i>n</i>
          <sub>z</sub> / <i>H</i>)²
        </Sqrt>
      </Formula>
      <ManualChart
        height={240}
        caption="The first three length modes of a 5 m room, from the front wall to the back. Each is loudest at the walls. 34 Hz vanishes halfway down the room, so a seat there loses that note."
        options={{
          xAxis: {
            title: { text: 'Distance from the front wall (m)' },
            gridLineWidth: 1,
          },
          yAxis: { title: { text: 'Pressure' }, min: 0, max: 1 },
          tooltip: { headerFormat: '{point.x:.2f} m<br/>', valueDecimals: 2 },
          legend: { enabled: true },
          series: lengthModes().map(({ name, data }, i) => ({
            type: 'line',
            name,
            color: CATEGORICAL_COLORS[i],
            data,
          })),
        }}
      />
      <Paragraph>
        Higher up, modes crowd so close together that they blend, and the room
        stops having favorite notes. The frequency where that happens is the
        Schroeder frequency:
      </Paragraph>
      <Formula>
        {sub('f', 'S')} = 2000 ·{' '}
        <Sqrt>
          {sub('T', '60')} / <i>V</i>
        </Sqrt>
      </Formula>
      <Where
        items={[
          [sub('T', '60'), 'is the reverb time in seconds.'],
          [<i key="v">V</i>, 'is the room volume in cubic meters.'],
        ]}
      />
      <Paragraph>
        A 54 m³ room with 0.4 s of reverb has a Schroeder frequency of 172 Hz.
        Below it, fix the bass mode by mode: move the seat, add bass traps, or
        cut a peak with EQ. A null can&apos;t be boosted away, because the extra
        power cancels too. The <Link to={ROOM_PATH}>Room modes</Link> tool works
        all of this out from your room&apos;s size.
      </Paragraph>
    </Section>

    <Section {...ROOM_SECTIONS[1]}>
      <Paragraph>
        Clap once in a room and listen: first the sound straight from your
        hands, then echoes off the nearest walls, then a fading wash of reverb.
        A recording of that after a perfect, instant click is the impulse
        response. It holds everything about the speaker and the room: its
        spectrum is the frequency response, and its fade is the reverb time.
      </Paragraph>
      <Paragraph>
        A click loud enough to rise far above room noise would be painful, so
        the <Link to={MEASURE_PATH}>Measure</Link> tool plays a sweep instead.
        It spreads the energy over several seconds, then takes it back out by
        dividing the spectrum of the recording by the spectrum of the sweep:
      </Paragraph>
      <Formula>
        <i>H</i>(<i>f</i>) =
        <Frac
          n={
            <>
              <i>Y</i>(<i>f</i>)
            </>
          }
          d={
            <>
              <i>X</i>(<i>f</i>)
            </>
          }
        />
        &nbsp;&nbsp;&nbsp;&nbsp; <i>h</i>(<i>t</i>) = inverse FFT of <i>H</i>(
        <i>f</i>)
      </Formula>
      <Where
        items={[
          [
            <span key="x">
              <i>X</i>(<i>f</i>)
            </span>,
            'is the spectrum of the sweep the app played.',
          ],
          [
            <span key="y">
              <i>Y</i>(<i>f</i>)
            </span>,
            'is the spectrum of what the mic recorded.',
          ],
        ]}
      />
      <Paragraph>
        Each spike after the first is a reflection. How much later it comes
        tells how much further it traveled:
      </Paragraph>
      <Formula>
        Δ<i>d</i> = <i>c</i> · Δ<i>t</i>
      </Formula>
      <ManualChart
        height={260}
        caption="A made-up impulse response. The direct sound at 0 ms, a reflection 4 ms later (1.4 m further away, 6 dB down), another at 9 ms, then the room's decay."
        options={{
          xAxis: { title: { text: 'Time (ms)' }, gridLineWidth: 1 },
          yAxis: {
            title: { text: 'Level (dB)' },
            min: -80,
            max: 0,
            tickInterval: 20,
          },
          tooltip: { headerFormat: '{point.x} ms<br/>', valueSuffix: ' dB' },
          legend: { enabled: false },
          series: [
            {
              type: 'line',
              name: 'Level',
              color: CATEGORICAL_COLORS[0],
              lineWidth: 1,
              data: impulseExample(),
            },
          ],
        }}
      />
      <Paragraph>
        To get a frequency response, the app takes a window of the impulse
        response and runs an FFT on it. A long window takes in the room, which
        is what you hear at the seat. A short one ends before the first
        reflection, so it shows the speaker alone, but only above 1000 ÷ the
        window in ms: a 5 ms window can&apos;t see below 200 Hz.
      </Paragraph>
    </Section>

    <Section {...ROOM_SECTIONS[2]}>
      <Paragraph>
        Reverb time, RT60, is how long a sound takes to fade by 60 dB after it
        stops, roughly from loud to silence. A bigger room rings longer, and
        soft surfaces shorten it. Sabine&apos;s formula estimates it:
      </Paragraph>
      <Formula>
        {sub('T', '60')} =
        <Frac
          n={
            <>
              0.161 · <i>V</i>
            </>
          }
          d={<i>A</i>}
        />
        &nbsp;&nbsp;&nbsp;&nbsp; <i>A</i> = Σ <i>S</i> · <i>α</i>
      </Formula>
      <Where
        items={[
          [<i key="v">V</i>, 'is the room volume in cubic meters.'],
          [
            <i key="a">A</i>,
            'is the absorption: each surface area S times how much of the sound it soaks up, α, from 0 for bare concrete to near 1 for thick foam.',
          ],
        ]}
      />
      <Paragraph>
        For a 54 m³ room with 22 m² of absorption, that is 0.161 × 54 ÷ 22 ≈ 0.4
        s. The Measure tool reads it from the impulse response instead. It adds
        up the energy left from each moment to the end, Schroeder&apos;s
        backward integral, which turns the jagged decay into a smooth curve:
      </Paragraph>
      <Formula>
        <i>E</i>(<i>t</i>) = 10 · log<sub>10</sub>
        <Frac
          n={
            <>
              Σ<sub>τ ≥ t</sub> <i>h</i>(τ)²
            </>
          }
          d={
            <>
              Σ<sub>τ ≥ 0</sub> <i>h</i>(τ)²
            </>
          }
        />
      </Formula>
      <Paragraph>
        Real rooms rarely fade a whole 60 dB above the noise, so the app fits a
        straight line to part of the curve and stretches it to 60 dB. T20 uses
        −5 to −25 dB, T30 −5 to −35 dB, and EDT (early decay time) 0 to −10 dB,
        the part the ear notices most.
      </Paragraph>
      <ManualChart
        height={260}
        caption={`The decay curve of noise that fades with a reverb time of 0.5 s. T30 reads it as ${decay.t30?.toFixed(2)} s.`}
        options={{
          xAxis: { title: { text: 'Time (s)' }, gridLineWidth: 1 },
          yAxis: {
            title: { text: 'Decay (dB)' },
            min: -60,
            max: 0,
            tickInterval: 10,
            plotLines: [-5, -25, -35].map((value) => ({
              value,
              color: 'var(--sl-text-tertiary)',
              dashStyle: 'Dash',
              width: 1,
            })),
          },
          tooltip: { headerFormat: '{point.x:.2f} s<br/>', valueSuffix: ' dB' },
          legend: { enabled: false },
          series: [
            {
              type: 'line',
              name: 'Decay',
              color: CATEGORICAL_COLORS[0],
              data: decay.edc,
            },
          ],
        }}
      />
      <Paragraph>
        <Text strong>What to aim for.</Text> A treated studio control room is
        about 0.2 to 0.3 s and a furnished living room 0.4 to 0.6 s. If the bass
        bands ring much longer than the rest, bass traps are the fix; curtains
        and foam only shorten the mids and treble.
      </Paragraph>
    </Section>
  </>
);

export default Rooms;
