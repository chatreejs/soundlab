# SoundLab

Audio measurement tools in the browser, built with React 19, TypeScript, Vite, Ant Design 5, Redux Toolkit with `redux-persist`, and Highcharts. Audio never leaves your machine, and the app keeps its settings in localStorage.

The two tools share one audio engine, so the mic and the pink noise keep running when you switch between them.

## RTA monitor (`/rta`)

This page shows the real-time analyzer without a target or snapshots. Under it, a spectrogram shows the last 10 seconds on the same frequency scale. On the right are the sound level (Z, A or C weighted) and a vertical input meter in dBFS with RMS, peak hold and a clip light that stays on until you click it.

The spectrogram colors follow the RTA's level range. Its time detail depends on the FFT size, and 8k is the sharpest.

## Monitor calibration (`/monitor-calibration`)

A real-time analyzer for calibrating monitor speakers with a microphone. It has these parts.

- **Analyzer.** A live spectrum at 1/1, 1/3, 1/6, 1/12, 1/24 or 1/48 octave, with None, Fast, Slow or infinite averaging, peak hold and Z, A or C weighting. Readouts show the overall level, the averaging time and how far the curve is from the target, as RMS, bands within tolerance and the worst band. A deviation chart under the spectrum draws each band green inside the tolerance and orange outside it.
- **Pink noise.** Plays through the left, right or both speakers. It can be full range, 500 Hz to 2 kHz for level matching, or 30 to 80 Hz for a subwoofer, at a level in dBFS RMS.
- **Target.** Flat, Studio tilt and Room house presets, or a custom bass lift and treble slope, with a frequency range and a tolerance. The target either follows the measured level over a frequency range or sits at a fixed level.
- **Snapshots.** Capture up to 7 averaged curves and show or hide them on the analyzer. The compare chart draws them with the target, as absolute levels or relative to one snapshot. The table lists each snapshot's error against the target as MSE and RMS. Export the curves as CSV or as a JSON backup.
- **Calibration.** A browser only sees dBFS. Play band-limited pink noise and enter what a reference SPL meter or a phone SPL app reads. From then on the app shows every level in dB SPL. The page walks a beginner through the speaker volume and the mic level step by step.

### How levels are computed

The mic feeds an `AnalyserNode` with smoothing, echo cancellation, noise suppression and automatic gain off. The app scales each frame's FFT bins for the Blackman window and integrates them into 1/48-octave base bands (IEC 61260 base-10 bands, in `dsp/bands.ts` and `dsp/spectrum.ts`). A bin that straddles a band edge splits its power by overlap, so pink noise reads flat at every resolution and FFT size. Each coarser band is the power sum of its base bands. Levels are in dBFS, where a full-scale sine reads 0 dBFS, plus the calibration offset. The tests check this end to end against an emulated analyser.

## Commands

```bash
bun install
bun run start        # dev server on localhost:3000/soundlab/
bun run build        # tsc and vite build into build/
bun run lint         # eslint and tsc
bun run test         # vitest (not `bun test`)
bun run format:write
```

Browsers allow the microphone only on a secure origin. `localhost` counts as one. To use a phone on your LAN, serve the app over HTTPS.

## Docker and deploy

```bash
docker build -t soundlab .
docker run --rm -p 8080:80 soundlab
```

The image builds the app with Bun and serves `build/` from nginx (`config/nginx/nginx.conf`). The app has no runtime config.

Vite builds the app with base `/soundlab/`, and the router uses the same base. Dev runs it at https://beta.apps.chatree.dev/soundlab/ behind Traefik, which strips the `/soundlab` prefix before nginx. The container on its own serves the files at `/`, so the pages load only behind a proxy that strips the prefix.

`ci/Jenkinsfile` runs as a Jenkins multibranch pipeline. A pull request runs lint and tests, builds the image and scans it with Trivy. A build of `main` also runs SonarQube, pushes `chatreejs/soundlab:<version>-<commit>` to Docker Hub and deploys it to dev. It then waits for someone to click Promote and deploys the same image to prod.

Highcharts is free for personal and non-commercial use. Other uses need a [license](https://shop.highcharts.com/).
