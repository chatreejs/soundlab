# Backlog

Tools to add, most useful first. Each one lists what it helps with, what it does, and what it can reuse.

## 1. EQ suggestions

**Section:** Room measurement

**Helps with:** fixing what Measure finds. Today the app shows a peak at 60 Hz; this tells you the filter to set.

**Does:**

- Takes a measured response from Measure, smoothed, and the studio reference from `dsp/reference.ts`.
- Finds the biggest peaks above the reference and fits parametric filters to them: frequency, gain and Q.
- Cuts only, by default. Boosting a dip from a room null wastes amplifier power and rarely works, so boosts are off unless you turn them on, and stay small.
- Shows the response before and after the filters on one chart.
- Exports the filters for Equalizer APO, miniDSP, REW and as plain text.

**Reuses:** Measure's responses, `TARGET_PRESETS` and `fitReference`, the frequency chart helpers.

## 2. Waterfall (spectral decay)

**Section:** Room measurement, as a page in Measure

**Helps with:** seeing which bass notes keep ringing after the sound stops, which decides between EQ and bass traps.

**Does:**

- Takes the FFT of the impulse response in sliding windows from 0 to about 300 ms and plots level against frequency and time.
- Room modes show as long ridges in the bass. Marks the modes from Room modes on the frequency axis.
- Lets you pick the measurement, the time span and the frequency range.

**Reuses:** Measure's impulse responses, `dsp/roomModes.ts`.

## 3. Speaker placement

**Section:** Room measurement

**Helps with:** finding where the speakers and the seat should go, before buying anything or measuring.

**Does:**

- From the room size, suggests the seat at 38 % of the room length and the speakers in an equilateral triangle with it.
- Predicts the bass dip caused by the wall behind each speaker (SBIR) from its distance to the wall, and shows how moving closer or further shifts it.
- Draws a top view of the room with the speakers, the seat and the distances.
- Shows the length-mode pressure at the seat, as Room modes does.

**Reuses:** the `room` slice (size), `dsp/roomModes.ts`.

## 4. Distortion (THD)

**Section:** Room measurement, as a page in Measure

**Helps with:** knowing how loud the speakers or the sub can play before they strain.

**Does:**

- The log sweep puts each harmonic in its own place in time before the main impulse response (Farina's method). Cuts out the 2nd to 5th harmonics and shows each one, and the total, in percent against frequency.
- Measures at two or three levels, to show distortion rising with volume.

**Reuses:** `generateSweep`, `dsp/deconvolve.ts`, the sweep recording in `SweepMeasurer`.

## 5. Stereo scope

**Section:** Live monitoring

**Helps with:** catching a speaker wired backwards, or stereo that is too wide or too narrow, while music plays.

**Does:**

- A goniometer (left against right, turned 45°) and a correlation meter from +1 to −1.
- Needs a two-channel input, such as a stereo audio interface or a loopback from the computer's output. Says so when the input is mono.

**Reuses:** the engine's mic input, with a second channel.

## 6. Absorption calculator

**Section:** Room measurement

**Helps with:** choosing panels and bass traps, and how many, to bring the reverb time down to the studio range.

**Does:**

- Pick materials and thicknesses for panels, bass traps and room surfaces, from a table of absorption coefficients per octave.
- Predicts RT60 per octave with Sabine's formula and compares it with the studio range from `studioReverbTime`, and with a measured RT60 if there is one.

**Reuses:** the `room` slice (size, RT60), `dsp/reference.ts` (studio reverb time).
