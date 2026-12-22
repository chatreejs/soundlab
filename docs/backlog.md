# Backlog

Tools to add, most useful first. Each one lists what it helps with, what it does, and what it can reuse.

## 1. Distortion (THD)

**Section:** Acoustic measurement, as a page in Measure

**Helps with:** knowing how loud the speakers or the sub can play before they strain.

**Does:**

- The log sweep puts each harmonic in its own place in time before the main impulse response (Farina's method). Cuts out the 2nd to 5th harmonics and shows each one, and the total, in percent against frequency.
- Measures at two or three levels, to show distortion rising with volume.

**Reuses:** `generateSweep`, `dsp/deconvolve.ts`, the sweep recording in `SweepMeasurer`.

## 2. Stereo scope

**Section:** Live monitoring

**Helps with:** catching a speaker wired backwards, or stereo that is too wide or too narrow, while music plays.

**Does:**

- A goniometer (left against right, turned 45°) and a correlation meter from +1 to −1.
- Needs a two-channel input, such as a stereo audio interface or a loopback from the computer's output. Says so when the input is mono.

**Reuses:** the engine's mic input, with a second channel.

## 3. Absorption calculator

**Section:** Acoustic measurement

**Helps with:** choosing panels and bass traps, and how many, to bring the reverb time down to the studio range.

**Does:**

- Pick materials and thicknesses for panels, bass traps and room surfaces, from a table of absorption coefficients per octave.
- Predicts RT60 per octave with Sabine's formula and compares it with the studio range from `studioReverbTime`, and with a measured RT60 if there is one.

**Reuses:** the `room` slice (size, RT60), `dsp/reference.ts` (studio reverb time).
