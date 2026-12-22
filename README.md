# SoundLab

Audio measurement tools in the browser, built with React 19, TypeScript, Vite, Ant Design 5, Redux Toolkit with `redux-persist`, and Highcharts. Audio never leaves your machine, and the app keeps its settings in localStorage.

The tools share one audio engine, so the mic and the signal generator keep running when you switch between them. The menu groups them as Live monitoring (RTA, SPL, Noise rating), Rehearsal room (Sound check), Acoustic measurement (Measure, EQ suggestions, Room modes, Speaker placement) and Calibration (Calibrate Mic, Calibrate Speaker), with the Manual last.

## RTA (`/rta`)

This page shows the real-time analyzer without a target or snapshots. Under it, a spectrogram shows the last 10 seconds on the same frequency scale. On the right are the sound level (Z, A or C weighted) and a vertical input meter in dBFS, with a mixer-style scale that gives the top 36 dB most of its length, RMS, peak hold and a clip light that stays on until you click it.

The spectrogram colors follow the RTA's level range. Its time detail depends on the FFT size, and 8k is the sharpest.

## SPL (`/spl`)

A sound level meter that logs while the mic is on, on any page. Three tiles each show one metric in Z, A or C weighting: Fast, Slow, peak, or a rolling Leq over 1, 5, 10, 15 or 60 minutes or since the reset. Each tile shows the metric's max and when it happened, and turns yellow within 3 dB of the limit and red above it. Under the tiles, one chart shows the rolling Leq against the limit and another shows each second's peak, Fast max and Leq. Below them are LFmax, L10, L50, L90 and Leq over the chosen time range. The log keeps a day, and CSV export writes every second for all three weightings.

An audio worklet filters every sample through digital A and C weighting filters (IEC 61672, in `spl/dsp/weightingFilter.ts`) and keeps Fast (125 ms) and Slow (1 s) exponential averages. Levels read in dB SPL once the mic is calibrated on the Calibrate Mic page.

## Measure (`/measure`)

Plays a log sine sweep from 20 Hz to 20 kHz on the left, right or both speakers while it records the mic, then divides the recording's spectrum by the sweep's to get the impulse response. Five pages show what follows from it:

- **Response.** The frequency response with a 500, 100 or 20 ms window, or a 5 ms gated window that shows the speaker without the room above 200 Hz, smoothed from none to 1 octave. A studio reference (flat, studio tilt or house curve, as on the RTA's target) with a ±1 to ±6 dB band sits on the first curve, and a table gives each measurement's share within the band and its RMS difference.
- **Impulse.** The impulse responses on one time scale, in dB or linear, so arrival times and reflections compare.
- **RT60.** EDT, T20 and T30 per octave from 63 Hz to 8 kHz, from Schroeder decay curves. A time needs the decay 10 dB clear of the noise below its fit, as ISO 3382 asks. The mid-band value can go to the room mode calculator. A shaded band shows the ITU-R BS.1116 / EBU Tech 3276 studio range for the room size set in Room modes.
- **Waterfall.** The spectral decay: the spectrum in 30 slices from the first sound to 100–500 ms later, for the bass, up to 1 kHz or the full range, with the axial modes from Room modes marked. A table lists the notes that take longest to fall 20 dB, the room mode each one matches, and whether it rings longer than the studio reverb time allows.
- **Delay.** Compares the speakers measured one at a time: when each arrives, how much further away it is, its level and its polarity, with the delay to set on each. Below 150 Hz compares only the bass, to line up a subwoofer with the mains.

Measurements stay until the page reloads, and each one downloads as a 32-bit float WAV that REW and other tools open. The delay shown includes the device's own audio delay, so it compares between measurements but isn't the distance alone.

## EQ suggestions (`/eq-suggestions`)

Takes a measurement from Measure (500 ms window, 1/12 octave smoothing), lines up a target curve (flat, studio tilt or house curve) by the 500 Hz–2 kHz level, and fits up to 10 peaking filters between two frequencies, 20–500 Hz by default. It adds one filter at the biggest error left, adjusts its frequency, gain and Q, then adjusts every filter again. It only cuts unless boosts are turned on, and boosts stay within 1 to 6 dB. A chart shows the response before and after with the EQ curve, and the filters export as Equalizer APO lines, miniDSP biquads at 44.1, 48 or 96 kHz, or plain text.

## Noise rating (`/noise-rating`)

Averages the room's background noise in octave bands from 31.5 Hz to 8 kHz and rates it against the NC (ANSI S12.2) and NR (ISO R1996) curves, with the band that sets the rating, an A-weighted total and the ratings studios, theaters and offices aim for. It needs a calibrated mic.

## Room modes (`/room-modes`)

From a rectangular room's length, width and height, lists the axial, tangential and oblique modes up to 300 Hz, marks axial modes within 5 % of each other, and gives the Schroeder frequency from the volume and reverb time. A chart shows the first four length modes from the front wall to the back with the seat on it, and how loud each one is at the seat.

## Speaker placement (`/speaker-placement`)

From the room size, suggests the seat at 38 % of the length and the speakers in an equilateral triangle with it, and draws the room from above. Sliders move the seat, the speakers' distance from the front wall and their spacing. A chart adds the reflections from the front wall, the side walls, the floor and the ceiling to one speaker's sound at the seat (speaker boundary interference), with the speakers 25 cm closer and further for comparison, and a table gives each surface's first dip and warns when two land within a third of an octave. The length-mode chart from Room modes is below. The room size is shared with Room modes.

## Manual (`/manual`)

A guide for people who aren't sound engineers. It covers decibels, adding levels, RMS and peak, dBFS, mic calibration, Fast and Slow, Leq, L10/L50/L90, hearing safety, frequency, A/C/Z weighting, the FFT and fractional-octave bands, pink noise, tones, sweeps and stereo noise, target curves, room modes, the impulse response and reverb time. Each topic has its formulas and an example chart. The charts are computed by the app's own measuring code, so they match what the app does.

## Calibrate Mic (`/mic-calibration`)

A browser only sees dBFS. Four short steps set the mic up: place the mic and a sound level meter at the seat and start the mic, play pink noise from 500 Hz to 2 kHz and turn the speakers up to about 79 dB, check the mic level, then type what the meter reads. From then on every tool shows levels in dB SPL. An SPL check beside the steps shows the mic's Slow and Fast level in Z, A or C, so you can compare it with the meter straight after. The offset can also be set by hand or cleared.

## Calibrate Speaker (`/monitor-calibration`)

A real-time analyzer for calibrating monitor speakers with a microphone. It has these parts.

- **Analyzer.** A live spectrum at 1/1, 1/3, 1/6, 1/12, 1/24 or 1/48 octave, with None, Fast, Slow or infinite averaging, peak hold and Z, A or C weighting. Readouts show the overall level, the averaging time and how far the curve is from the target, as RMS, bands within tolerance and the worst band. A deviation chart under the spectrum draws each band green inside the tolerance and orange outside it.
- **Signal generator.** Pick the signal from a dropdown. It plays through the left, right or both speakers, at a level in dBFS:
  - Pink noise, full range, 500 Hz to 2 kHz for level matching, 30 to 80 Hz for a subwoofer, or one octave or third around any band center.
  - White noise.
  - A sine tone from 20 Hz to 20 kHz, for rattles, room modes and the subwoofer crossover.
  - A log sweep from 20 Hz to 20 kHz over 5, 10 or 20 seconds.
  - Left/right check, pink noise that steps left, right and both, with a light that shows which side should be playing.
  - Noise can play as separate, uncorrelated noise on each speaker, so an off-center mic doesn't pick up a comb filter.
- **Target.** Flat, Studio tilt and Room house presets, or a custom bass lift and treble slope, with a frequency range and a tolerance. The target either follows the measured level over a frequency range or sits at a fixed level.
- **Snapshots.** Capture up to 7 averaged curves and show or hide them on the analyzer. The compare chart draws them with the target, as absolute levels or relative to one snapshot. The table lists each snapshot's error against the target as MSE and RMS. Export the curves as CSV or as a JSON backup.

### How levels are computed

The mic feeds an `AnalyserNode` with smoothing, echo cancellation, noise suppression and automatic gain off. The app scales each frame's FFT bins for the Blackman window and integrates them into 1/48-octave base bands (IEC 61260 base-10 bands, in `dsp/bands.ts` and `dsp/spectrum.ts`). A bin that straddles a band edge splits its power by overlap, so pink noise reads flat at every resolution and FFT size. Each coarser band is the power sum of its base bands. Levels are in dBFS, where a full-scale sine reads 0 dBFS, plus the calibration offset. The tests check this end to end against an emulated analyser.

## Commands

```bash
bun install
bun run start        # dev server on port 3000
bun run build        # tsc and vite build into build/
bun run lint         # eslint and tsc
bun run test         # vitest (not `bun test`)
bun run format:write
```

Browsers allow the microphone only on a secure origin. `localhost` counts as one. To use a phone on your LAN, serve the app over HTTPS.

## Docker

```bash
docker build -t soundlab .
docker run --rm -p 8080:80 soundlab
```

Highcharts is free for personal and non-commercial use. Other uses need a [license](https://shop.highcharts.com/).
