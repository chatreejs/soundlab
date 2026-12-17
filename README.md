# SoundLab

Audio measurement tools in the browser. Same stack as [finlab](../finlab): React 19, TypeScript, Vite, Ant Design 5, Redux Toolkit with `redux-persist`, and Highcharts. Audio stays on your machine and settings are kept in localStorage.

Both tools share one audio engine: the mic and the pink noise keep running when you switch between them.

## RTA monitor (`/rta`)

Live monitoring: the real-time analyzer (no target or snapshots), a spectrogram of the last 10 seconds under it on the same frequency scale, and on the right the sound level (Z/A/C) and a vertical input meter in dBFS with RMS, peak hold and a latching clip light. The spectrogram uses the RTA's level range for its colors. Its time detail depends on the FFT size: 8k is the sharpest.

## Monitor calibration (`/monitor-calibration`)

A real-time analyzer for calibrating monitor speakers with a microphone.

- **Analyzer**: live spectrum at 1/1, 1/3, 1/6, 1/12, 1/24 or 1/48 octave, with None/Fast/Slow/∞ averaging, peak hold and Z/A/C weighting. Readouts show the overall level (A/C/Z), averaging time, and how far the curve is from the target (RMS, bands within tolerance, worst band). A deviation chart under the spectrum shows each band green inside the tolerance and orange outside it.
- **Pink noise**: plays through left, right or both speakers, full range, 500 Hz–2 kHz (level matching) or 30–80 Hz (subwoofer), with a level in dBFS RMS.
- **Target**: Flat, Studio tilt or Room house curve presets, or a custom bass lift and treble slope, plus a frequency range and tolerance. The target follows the measured level (aligned over a frequency range) or sits at a fixed level.
- **Snapshots**: capture up to 7 averaged curves, show or hide them on the analyzer, compare them as absolute levels or relative to one of them, and export them as CSV or as a JSON backup.
- **Calibration**: a browser only sees dBFS. Play band-limited pink noise, enter what a reference SPL meter (or a phone SPL app) reads, and every level is shown in dB SPL from then on.

### How levels are computed

The mic feeds an `AnalyserNode` with smoothing off and echo cancellation, noise suppression and AGC off. Each frame's FFT bins are scaled for the Blackman window and integrated into 1/48-octave base bands (IEC 61260 base-10 bands, `dsp/bands.ts`, `dsp/spectrum.ts`). Bins that straddle a band edge are split by overlap, so pink noise reads flat at every resolution and FFT size. Coarser bands are power sums of base bands. Levels are dBFS (a full-scale sine reads 0 dBFS) plus the calibration offset. The tests check this end to end against an emulated analyser.

## Commands

```bash
bun install
bun run start        # dev server on localhost:3000/soundlab/
bun run build        # tsc + vite build → build/
bun run lint         # eslint + tsc
bun run test         # vitest (not `bun test`)
bun run format:write
```

The microphone needs a secure context: `localhost` works. To use a phone on your LAN, serve over HTTPS.

## Docker and deploy

```bash
docker build -t soundlab .
docker run --rm -p 8080:80 soundlab   # serves the app at /, so use a prefix-stripping proxy to try /soundlab/
```

The app lives at `/soundlab/` (Vite `base` and the router's `basename`), so it runs at https://beta.apps.chatree.dev/soundlab/ behind Traefik, which strips the prefix. The image builds with Bun and serves `build/` from nginx (`config/nginx/nginx.conf`). The app has no runtime config. Serve it over HTTPS, because browsers only allow the microphone on a secure origin.

`ci/Jenkinsfile` runs as a Jenkins multibranch pipeline, the same way as the passwords app. A pull request runs lint and tests, builds the image and scans it with Trivy. `main` also runs SonarQube, pushes `chatreejs/soundlab:<version>-<commit>` to Docker Hub, deploys it to dev and waits for Promote before deploying the same image to prod.

Highcharts is free for personal and non-commercial use. Other uses need a [license](https://shop.highcharts.com/).
