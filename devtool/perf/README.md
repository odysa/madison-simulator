# Profiling Madverse

Use the profiler to check frame pacing, shader compilation and uploads as campus scenery streams in. Normal production builds, hosted releases and the standalone HTML omit the profiler, its styles and its logging endpoints.

## Start the game

From the repository root, run `npm ci` once and then `npm run dev`. Open [the Terrace with the HUD](http://localhost:5173/?start=terrace&perf=1) or use the local URL Vite prints. Press **Play solo**.

To profile a compiled build instead, run these commands and open the preview URL, normally [localhost:4173](http://localhost:4173/?perf=1).

```sh
npx vite build --mode perf
npx vite preview --mode perf
```

Run `npm run build` again before packaging or publishing. A profiling build includes the diagnostic code.

## Inspect a frame

**Shift+P** cycles through full, compact and hidden. Plain **P** opens Photo Mode. The profiler is idle while hidden unless a capture or local logging is active. Shader counts only cover periods when profiling was active.

- The graph covers the most recent 120 rendered frames. Its guides mark 16.7 and 33.3 ms. Frame time measures the gap between draws. CPU phase timings measure work submitted in a frame.
- **Details** shows rendering passes, streaming queues, the ray-tracing scene and shader counts. GPU timing depends on browser support. ANGLE Metal uses one timer per frame. Per-pass timings appear on supported drivers. Delayed GPU samples are matched to their original frames. Unavailable results remain `null`.
- **Inspect view** estimates which scene groups contribute the most visible triangles. **Copy JSON** copies a snapshot. Check your device and location details before sharing it.
- Press **M** while the HUD is visible for a map of recent outdoor spikes and previously saved local samples. A badge shows the largest frame interval and the number of events in that cluster. **Hide** toggles the overlay.

## Capture a route

Leave the server running and use another terminal. The analyzer starts a fresh solo session for each destination. Its default server is `http://localhost:5173/`. Override it with `--url` or `URL`. Choose a Chromium executable with `--chrome` or `CHROME`.

```sh
node devtool/perf/analyze.mjs --spots terrace,lakeshore --duration 5 --walk 2
node devtool/perf/analyze.mjs --url http://localhost:4173/ --spots lakeshore --mode bike --quality high --rt on --duration 5 --walk 4
node devtool/perf/analyze.mjs --spots bascom --json --frames --out /tmp/madverse-profile.json
node devtool/perf/analyze.mjs --help
```

The default warmup is 1.5 seconds and the default capture is 3.5 seconds. The analyzer waits for at least two rendered frames on slow devices and reports the actual duration. `--walk` holds **W** in the chosen travel mode. `--pan` holds **E**. Use `--hud` to include the cost of drawing the overlay.

Check the final effective quality, ray-tracing state, device and GPU sample count before comparing runs. Software rendering and adaptive quality can change the result substantially. Upload sizes are estimates and spike labels are diagnostic hints.

## Save local spikes

Disk logging is off by default. On a local dev server or perf preview, open [a session with recording enabled](http://localhost:5173/?perflog=1) to save qualifying spikes. Add `&perf=1` to show the HUD. Reload without `perflog=1` to stop recording. The local plugin accepts writes only from the same loopback origin. See [log contents and retention](logs/README.md).

```sh
node devtool/perf/analyze.mjs --logs
node devtool/perf/analyze.mjs --logs --json
```

## Browser API

After startup, use `window.__madversePerf` from the developer console. A capture also works with the HUD hidden.

```js
const perf = window.__madversePerf;
perf.startCapture('Terrace ride');
// Ride through the test area before running the next line.
const result = perf.stopCapture({includeFrames: true, inspect: true});
```

Use `snapshot()` for recent statistics, `inspectView(8)` for a one-time geometry estimate, and `setMode('full')`, `setMode('compact')` or `setMode('off')` for the display. `sessionLog()` returns a local session summary. `flushLog()` only sends pending entries when recording was enabled.

## Verify the profiler

Run `node tests/perf-probe.mjs` for deterministic checks.

## Film preset for recording

Start `npm run dev` and open [Film at the Terrace](http://localhost:5173/?quality=film&perf=1&start=terrace&rt=off). Alternatively select **Settings → Graphics → Film · 30 FPS**. Film is available in every build. Settings saves your selection across visits. Direct links override the saved preset for that visit only. Automatic remains the default. Standalone and Pages builds exclude the performance HUD and telemetry tools.

For a compiled performance build, keep its output separate from normal releases.

```sh
npx vite build --mode perf --outDir dist-perf
npx vite preview --mode perf --outDir dist-perf --host 127.0.0.1 --port 4178 --strictPort
```

Open [the local performance build](http://127.0.0.1:4178/?quality=film&perf=1&renderer=webgpu&rt=off). Use **Shift+P** to cycle the profiler. Its header reports the actual canvas size, sample count, TAA, HDR and ray tracing. Look for 30 FPS with a 33.33 ms frame budget. Let shaders and models warm up and rehearse the full camera move before recording.

- A 16:9 window renders a 3840×2160 canvas by default. Other shapes preserve their aspect ratio inside that rectangle, rotated for portrait. Display scaling does not change the budget. Window capture records the displayed pixels, so use a 4K viewport for a full 4K screen grab or capture the game canvas directly for a clean image without HTML controls.
- Film keeps the High lighting path, warms paired avatars and extends fine geometry for buildings, foliage, ground, street props, vehicles and people. Supported desktop hardware uses 4× MSAA, temporal AA and half-float highlights. Compact and software renderers keep High's existing limits. WebKit retains its WebGPU MSAA safeguard.
- The live game caps draws at 30 FPS while input and physics keep ticking. It skips missed deadlines without forcing catch-up draws. Photo mode keeps its own accumulation. Film does not automatically reduce resolution to meet the target. If performance drops, try `rt=off`, then `filmHeight=1440` or `filmHeight=1080`. Ray tracing still follows the ordinary setting or explicit URL override.

### Check a recording PC

With desktop Chrome installed, run this from the repository root on the RTX 5070. Repeat for each camera route and compare both renderers as needed.

```sh
node devtool/perf/film-benchmark.mjs --renderer webgpu --height 2160 --rt off --start terrace --seconds 20
node devtool/perf/film-benchmark.mjs --renderer webgl2 --height 2160 --rt off --start terrace --seconds 20
```

The script starts a temporary local dev server, warms the selected viewpoint, then measures equal live and canvas-capture windows. It checks the actual renderer, target dimensions, AA, HDR and requested ray mode. Compare submitted and delivered FPS, median and P95 intervals in milliseconds and gaps above 50 ms. GPU time is the profiler's moving average when available. `--out path` saves a HUD screenshot. Set `CHROME` to select a Chrome binary or `HEADED=1` to use a visible window. Keep the window foregrounded. The test reads and closes video frames from `captureStream()` without encoding or saving a movie. Repeat with the intended recorder to include its encoder cost. GPU model and driver should be recorded separately if Chrome redacts them.

Run `node tests/film-pacing.mjs` and `node tests/film-models.mjs` for deterministic checks. After building standalone, Pages and performance, run `PERF_BUILD=dist-perf node tests/film-build.mjs` to verify selector, URL and save handling. Add `FILM_RENDER=1` to check live High → Film → High transitions on both renderers in desktop and compact phone emulation.
