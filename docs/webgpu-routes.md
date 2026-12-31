# Comparing the campus renderers

Build both production entries together with the benchmark flag. This exposes the test handle only when the benchmark query is present in the WebGL build. Ordinary Vite development serves WebGL for both URLs.

```sh
VITE_RENDER_BENCH=1 npm run build:gpu
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
# In another terminal
URL=http://127.0.0.1:4173/ OUT=../renderer-samples node tests/webgpu-routes.mjs
```

Set SOFTWARE=1 to request Chromium SwiftShader on a CPU host. The benchmark requires matching viewport and drawing buffer sizes. Use a fixed quality setting if dynamic resolution or automatic supersampling would change the size. Only compare runs with the same effective quality and no fallback. For a subset, specify STOPS=terrace,bascom or add brats-sign for a storefront angle.

Keep the browser version, viewport, device and power settings fixed. The default run uses 1280 × 720, device scale 1, Auto quality, 30 warm-up frames and 300 measured intervals per stop. For a quick wiring check use `SMOKE=1` (400 × 240, one warm-up frame and three intervals). This small sample cannot establish performance or visual parity. Override `WIDTH`, `HEIGHT`, `FRAMES`, `WARMUP` and `QUALITY` as needed. Set `MODES=webgpu,webgl` to reverse order on a second run. Use different output folders for repeated runs.

Each requested mode starts a fresh Chromium process. The script clicks Play and uses the game's travel function to load the Terrace, Howard Temin Lakeshore Path, Bascom Hill, State Street near State Street Brats and Goodspeed Family Pier on Lake Mendota. Coordinates come from the game's place pins and the surveyed storefront in `tests/street-doors.mjs`. Starting from each resolved location, the script advances the camera 0.8 m and turns 22° right over a fixed number of submitted frames. This measures rendering during a short approach, not keyboard handling or the cost of walking between neighborhoods. Moving traffic, wind, streaming and shader warm-up can vary. Each PNG is taken after sampling.

## Reading routes.json

- Check each run's `requested`, `active`, `fallback`, `reason`, `software`, `adapter`, settings and drawing buffer before comparing. A WebGPU request that falls back to WebGL is a fallback test only. Never report its FPS as WebGPU. Check for errors and five completed routes per run.
- `navigationToGameMs` and `playToGameMs` end when the playable HUD has replaced the loading overlay. They include browser scheduling. `arrivalMs` measures later travel and priming separately. The first stop is already loaded.
- FPS is measured frame count divided by elapsed time between render starts. Frame intervals include simulation, scheduling and stalls. The hook counts actual game draws, so skipped animation callbacks do not inflate FPS. Percentiles use nearest rank. Raw intervals are retained. `over50ms` counts intervals strictly above 50 ms before rounding.
- `renderWallMs` measures the main thread's elapsed time inside the renderer, including driver waits. It excludes simulation outside that call. It is not a measure of CPU utilization. `gpuMs` is available only for completed WebGL elapsed queries without a disjoint event. Missing GPU timing is null. Check the sample count because the final queries can still be pending. The test never blocks to drain GPU queries.
- Calls and triangles come from the renderer counters for each submitted frame. Geometry and texture counts are end-of-route snapshots. `geometryBufferBytes` estimates the scene’s geometry upload size by counting the backing buffers of vertex, morph, index and instance attributes once, including shared and interleaved data. It includes scene objects outside the camera and entire backing buffers, excludes textures, render targets, separate overlay scenes and driver overhead, and cannot measure actual GPU residency. `heapBytes` estimates used JS heap where Chromium exposes it. It excludes GPU memory and is unsuitable for comparing VRAM use.
