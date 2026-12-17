# CLAUDE.md

SoundLab: audio measurement tools in one React 19 + TypeScript + Vite app, with the same tooling and structure as `../finlab` (Bun, ESLint, Prettier, commitlint and husky, Vitest, antd 5, Highcharts, Redux Toolkit + redux-persist). All text is in English.

## Commands

Use Bun only. `bun run start`, `bun run build`, `bun run lint`, `bun run test`. Always run `bun run test` and never `bun test`. Tests live next to the code as `src/**/*.test.ts`.

## Structure

- **Shell**: `src/App.tsx` (header, side menu built from `TOOLS` in `src/tools/registry.tsx`), `src/AppRoutes.tsx`, `src/views/home`. Shared code: `@components`, `@config` (store, theme, `CATEGORICAL_COLORS`), `@utils`.
- **Store**: persisted under `soundlab-store`, one key per tool. `Store.ts` imports a tool's slice file directly, not its index.
- **Env badge**: `components/env-badge` shows LOCAL or BETA next to the logo, and nothing in production. Dev and prod run the same image, so it reads the hostname (`environment.ts`: localhost means local, `beta.*` means develop), not a build-time variable.
- **Theme**: light or dark, from the header's `ThemeSwitch`, saved in localStorage under `soundlab-theme` (`config/themeMode.ts`; the system setting on a first visit). It sets `data-theme` on `<html>` for the `--sl-*` CSS variables in `index.css`, and `highcharts-light`/`highcharts-dark` on `<body>` for Highcharts' adaptive theme. Use those variables (or antd tokens) for colors in components and chart options, never fixed light colors; a canvas can't read them.

## Tools

- **RTA monitor** (`src/tools/monitor`, `/rta`): one page that fills the window height on `lg` screens (`useHeightToBottom` in `Monitor.tsx`; stacked at fixed heights below), built from RTA components: `SpectrumPanel monitor` (no target/snapshots, fixed plot margins `MONITOR_PLOT_MARGIN`), `Spectrogram` (canvas waterfall of `frame.instant`, lined up with those margins, black → blue → green → red → white scale; helpers in `rta/spectrogram.ts`, legend in `SpectrogramLegend`), and `LevelMeter vertical`.
- **Monitor calibration** (`src/tools/rta`, `/monitor-calibration`, `CALIBRATION_TOOL_PATH`): analyzer, target, snapshots, calibration. Every tool uses `ToolHeader`, which shows the page tabs as a full-width `Segmented` below `md`.
- **SPL meter** (`src/tools/spl`, `/spl`): `SplProvider` (inside `EngineProvider` in `AppRoutes`) owns one `SplMeter` for the app's lifetime, so it logs on every page. `SplMeter` registers with `RtaEngine.addInputTap`, which hands it the mic's source each time the mic starts; it then loads `audio/spl.worklet.ts` (imported with `?worker&url`) and connects it through a silent gain to the destination, because an unconnected worklet may not run. The worklet runs the biquads from `dsp/weightingFilter.ts` for Z, A and C and posts sums of squares, Fast/Slow mean squares and peaks 20 times a second. `dsp/SplLog.ts` (pure, tested) keeps one record per second, cumulative energy for rolling Leq by time window (paused time is left out), the max of every metric and `stats` (L10 is the 90th percentile of the 1 s Leq values). `dsp/history.ts` builds chart series and groups seconds above `MAX_POINTS`. Levels are dBFS on the RTA's scale (`msToDb`: a full-scale sine is 0 dBFS); the page adds the calibration offset. Settings (tiles, limit, history) are the `spl` slice.
- **Manual** (`src/tools/manual`, `/manual`): one long page in three parts (`sections/Levels.tsx`, `Time.tsx`, `Frequency.tsx`; their ids and titles in `sections/info.ts` feed the `Anchor` table of contents). Formulas are plain HTML in `Formula.tsx` (`Formula`, `Frac`, `Sqrt`, `Where`), with no math library. Chart data comes from `data.ts` (tested), which reuses the app's own `weightingDb`, `bandsFor`, `targetShape` and SPL time constants, so keep the text in step when those change. Frequency charts plot log10(f) on a linear axis (`chartHelpers.ts`).
- **Taps on iOS**: `audio/tapGuard.ts` holds back RTA frames and SPL updates for a moment around each touch, because iOS Safari drops a click when content changes right after the tap. Don't hide live elements with `opacity` or `display` toggles either.

## RTA code (`src/tools/rta`)

- `dsp/` is pure and tested: `bands.ts` (1/48-octave base bands from 17.8 Hz to 22.4 kHz; snapshots saved during a brief 1/96 base convert back with `toBaseLevels` in `levels.ts`, on import and in the store's version 3 migration; every coarser resolution is a whole number of base bands; `aggregate` power-sums them), `spectrum.ts` (`buildBinMap` overlap-weights FFT bins into base bands; `BIN_POWER_SCALE` corrects for the analyser's Blackman window so a full-scale sine is 0 dBFS; `PowerAverager`), `weighting.ts` (IEC 61672 A/C), `target.ts`, `pinkNoise.ts`. `meter.ts` (broadband RMS and sample peak in dBFS from the time buffer). `analyser.test-util.ts` emulates `AnalyserNode` for tests.
- `audio/RtaEngine.ts` runs outside React: mic → AnalyserNode, a rAF loop that averages base band powers, frames to listeners every 50 ms (averaged band powers, the unaveraged `instant` powers, plus broadband `rms`/`peak` and a `clipping` flag for `LevelMeter` in `MicBar`), and pink noise playback. `EngineProvider` (in `AppRoutes`) owns one engine for every tool and syncs FFT size, averaging and noise level from the store. Hooks in `audio/engineContext.ts`: `useEngineStatus`, `useFrameListener` (no re-render, for charts), `useFrameValue` (throttled re-render, for readouts).
- `SpectrumPanel` builds chart options on settings changes and pushes live data with `series.setData(..., updatePoints)` per frame. Charts plot log10(frequency) on a linear axis (`chartOptions.ts`).
- Levels are dBFS internally. `useDisplayUnit` adds `calibration.offset` (null = uncalibrated). Snapshots store dBFS per base band (`levels`, null for silence), at most `MAX_SNAPSHOTS` (7); snapshot colors are `CATEGORICAL_COLORS` from index 1 in list order, the live curve takes index 0.
- `targetView` (`view.ts`) aligns the target to the measurement (auto) or a fixed 1 kHz level, and returns tolerance, deviation and summary.

## Build and deploy

`Dockerfile` is a two-stage build (`oven/bun` → `nginx-unprivileged`) with `config/nginx/nginx.conf`. `ci/Jenkinsfile` is copied from `../passwords` with Bun instead of yarn and an added test step. Keep the Bun version the same in `.tool-versions`, `package.json` (`packageManager`), the Dockerfile and the Jenkinsfile.
