# Matched desktop test

[main · WebGL 2 · dfda8a2](https://github.com/odysa/madverse/commit/dfda8a278552b26d369bc18bf8d6f609ba171208) and [candong/staging · WebGPU · 3a2ed2e](https://github.com/odysa/madverse/commit/3a2ed2e0282b5280eb084a0f3e74ee72f9efe584) · [66 samples](desktop-parity.csv)

| High · RT | Views | main FPS ↑ | staging FPS ↑ | Change | main P95 ms ↓ | staging P95 ms ↓ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4K · off | 10 | 84.99 | 105.06 | +23.61% | 14.05 | 14.17 |
| 4K · on | 10 | 68.98 | 95.79 | +38.87% | 16.98 | 16.05 |
| 1080p · off | 13 | 119.97 | 120.01 | +0.04% | 10.02 | 10.05 |

On this Apple GPU, staging averaged more frames per second at 4K in nine views with ray tracing off, tied on the terrace and led in all ten with tracing on. At 1080p both builds ran near the display’s 120 Hz refresh rate.

**Frame pacing varied by view.** With tracing off at 4K, five views had longer P95 frame intervals on staging. The largest increase was on the lakeshore path, from 14.50 to 18.20 ms. With tracing on, three views had longer P95 intervals even though the average fell.

## What the numbers measure

Each view carries equal weight. The change compares the unrounded mean FPS values. P95 is the mean of the individual views’ 95th percentile frame intervals. Timing counts game frames on animation callbacks, including CPU and presentation effects. Geometry, materials, lighting and shadow filters differ between builds, so this comparison cannot isolate the graphics API.

One desktop Chrome session ran main first and staging second on an Apple GPU (Metal 3). Each setting has one timed window per view and build. Of 24,009 frames, all 8,247 with tracing enabled passed the trace checks. Paired views used matching reflection and indirect-light buffer dimensions. No mobile device was tested.

Both builds used full textures at native resolution, 4× MSAA, TAA, RGBA16F and bloom. Only the benchmark bypasses WebGL 2’s interactive 2× choice and 4K HDR memory threshold. It also removes the game’s frame limiter. Normal builds retain their own budgets.

## Reproduce

1. Install dependencies in both checkouts above. From each checkout run `node /path/to/staging/scripts/build-backend-benchmark.mjs` using the [same staging script](../scripts/build-backend-benchmark.mjs).
2. Serve both sets of built assets and static files from one HTTPS origin. Copy the main index as `qa-main.html` and the staging index as `qa-next.html`. Include `isolate.js` and [rt.html](../devtool/benchmark/rt.html) alongside them.
3. For 4K, run `rt.html?renderer=webgl2` and then `rt.html?renderer=webgpu`. Each runs ten views with tracing on and off. Each sample follows at least two seconds of warm-up and lasts five seconds.
4. For 1080p, append `&rt=off&capture=1` to each URL. Each of 13 views warms up for at least one second and runs for two seconds. The harness captures the live canvas after timing.
5. Click **Start** on each page and keep the tab in front. Verify camera, weather, season, buffer sizes and graphics settings in the exported rows. The harness checks for software adapters, crossed APIs, lost contexts and BVH rebuilds. Traffic, wind and water can move independently.
