# CLAUDE.md

SoundLab: audio measurement tools in one React 19 + TypeScript + Vite app, with the same tooling and structure as `../finlab` (Bun, ESLint, Prettier, commitlint and husky, Vitest, antd 5, Highcharts, Redux Toolkit + redux-persist). All text is in English.

## Commands

Use Bun only. `bun run start`, `bun run build`, `bun run lint`, `bun run test`. Always run `bun run test` and never `bun test`. Tests live next to the code as `src/**/*.test.ts`.

## Structure

- **Shell**: `src/App.tsx` (header, side menu built from `TOOLS` in `src/tools/registry.tsx`), `src/AppRoutes.tsx`, `src/views/home`. Shared code: `@components`, `@config` (store, theme, `CATEGORICAL_COLORS`), `@utils`.
- **Store**: persisted under `soundlab-store`, one key per tool. `Store.ts` imports a tool's slice file directly, not its index.

## Tools

- **RTA monitor** (`src/tools/monitor`, `/rta`): one page that fills the window height on `lg` screens (`useHeightToBottom` in `Monitor.tsx`; stacked at fixed heights below), built from RTA components: `SpectrumPanel monitor` (no target/snapshots, fixed plot margins `MONITOR_PLOT_MARGIN`), `Spectrogram` (canvas waterfall of `frame.instant`, lined up with those margins, black → blue → green → red → white scale; helpers in `rta/spectrogram.ts`, legend in `SpectrogramLegend`), and `LevelMeter vertical`.
- **Monitor calibration** (`src/tools/rta`, `/monitor-calibration`, `CALIBRATION_TOOL_PATH`): analyzer, target, snapshots, calibration. Both tools use `ToolHeader`.

## RTA code (`src/tools/rta`)

- `dsp/` is pure and tested: `bands.ts` (1/48-octave base bands from 17.8 Hz to 22.4 kHz; snapshots saved during a brief 1/96 base convert back with `toBaseLevels` in `levels.ts`, on import and in the store's version 3 migration; every coarser resolution is a whole number of base bands; `aggregate` power-sums them), `spectrum.ts` (`buildBinMap` overlap-weights FFT bins into base bands; `BIN_POWER_SCALE` corrects for the analyser's Blackman window so a full-scale sine is 0 dBFS; `PowerAverager`), `weighting.ts` (IEC 61672 A/C), `target.ts`, `pinkNoise.ts`. `meter.ts` (broadband RMS and sample peak in dBFS from the time buffer). `analyser.test-util.ts` emulates `AnalyserNode` for tests.
- `audio/RtaEngine.ts` runs outside React: mic → AnalyserNode, a rAF loop that averages base band powers, frames to listeners every 50 ms (averaged band powers, the unaveraged `instant` powers, plus broadband `rms`/`peak` and a `clipping` flag for `LevelMeter` in `MicBar`), and pink noise playback. `EngineProvider` (in `AppRoutes`) owns one engine for every tool and syncs FFT size, averaging and noise level from the store. Hooks in `audio/engineContext.ts`: `useEngineStatus`, `useFrameListener` (no re-render, for charts), `useFrameValue` (throttled re-render, for readouts).
- `SpectrumPanel` builds chart options on settings changes and pushes live data with `series.setData(..., updatePoints)` per frame. Charts plot log10(frequency) on a linear axis (`chartOptions.ts`).
- Levels are dBFS internally. `useDisplayUnit` adds `calibration.offset` (null = uncalibrated). Snapshots store dBFS per base band (`levels`, null for silence), at most `MAX_SNAPSHOTS` (7); snapshot colors are `CATEGORICAL_COLORS` from index 1 in list order, the live curve takes index 0.
- `targetView` (`view.ts`) aligns the target to the measurement (auto) or a fixed 1 kHz level, and returns tolerance, deviation and summary.

## Build and deploy

`Dockerfile` is a two-stage build (`oven/bun` → `nginx-unprivileged`) with `config/nginx/nginx.conf`. `ci/Jenkinsfile` is copied from `../passwords` with Bun instead of yarn and an added test step. Keep the Bun version the same in `.tool-versions`, `package.json` (`packageManager`), the Dockerfile and the Jenkinsfile.
