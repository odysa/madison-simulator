# Desktop WebGL 2 and WebGPU comparison

> Historical results from before the WebGPU coverage and temporal pass migration. Use the [matched desktop comparison](desktop-parity.md) for the current High preset tests.

[Ray tracing on and off at 4K](webgpu-rays.md) · [Previous material tests](material-review.md) · [20 measured windows](material-recheck.csv)

[Earlier main vs staging](main-comparison.md) compares the default renderers after merging the Rust worker changes. [All 80 measurements](main-comparison.csv)

[Earlier same-build results and visual checks](campus-quality.md) include night, shop interiors, rain, snow and the garden pond.

## Earlier five-view baseline

Run `node scripts/build-backend-benchmark.mjs` from the project root. Serve `dist-benchmark` on localhost or HTTPS. Open `compare.html?renderer=webgl2` and `compare.html?renderer=webgpu` one at a time. Select **Play solo**, then **Run five views**. Keep the tab in front. Repeat in reverse order. Use a fresh page for each run.

Both links load the same production game with QA hooks for target size, the morning clock, the render interval and the camera route. These hooks are excluded from normal builds. The harness rejects another graphics API at context creation, checks the active renderer and primary target, and discards software, hidden or incomplete runs. Each view warms up for two seconds. The next five seconds use changes to the game's frame counter divided by elapsed wall time. P95 describes intervals between rendered frames as observed by the browser. The display refresh limit and GPU backpressure still apply.

The route covers the Terrace, Lakeshore, Bascom, State Street and Lake Mendota. It measures stationary outdoor gameplay on High with ray tracing off. It does not exercise activities or compare identical anti-aliasing workloads. WebGPU uses single-sample rendering and a spatial resolve. WebGL 2 chooses MSAA according to its pixel budget and supports temporal reconstruction.

For regression tests set `CHROME` to a WebGPU-capable Chromium executable. Run `node tests/gpu-runtime.mjs`, `node tests/native-motorcycle.mjs` and `node tests/native-activities.mjs`. The activity comparison uses controlled backgrounds. The motorcycle test exercises the full campus.

### Desktop Chrome results · 2026-12-31

[All 80 sample windows](webgpu-isolated.csv) passed the context, target, foreground and frame checks. Each row below averages five views across two runs with reversed backend order. Intervals are the median of per-window P95 values in milliseconds (WebGL 2 / WebGPU).

| Branch | Resolution | WebGL 2 FPS | WebGPU FPS | Change | P95 intervals |
| --- | --- | ---: | ---: | ---: | ---: |
| Staging | 1080p | 119.99 | 120.00 | ~0% | 9.30 / 9.30 |
| Staging | 4K | 98.24 | 119.83 | +22.0% | 12.10 / 9.30 |
| V22 | 1080p | 120.00 | 113.03 | −5.8% | 9.60 / 10.30 |
| V22 | 4K | 92.61 | 107.80 | +16.4% | 12.80 / 11.55 |

| 4K | WebGL 2 FPS | WebGPU FPS | Change |
| --- | ---: | ---: | ---: |
| Staging · run 1 | 102.57 | 119.69 | +16.7% |
| Staging · run 2 | 93.91 | 119.97 | +27.7% |
| V22 · run 1 | 92.88 | 108.14 | +16.4% |
| V22 · run 2 | 92.33 | 107.46 | +16.4% |

Staging ran WebGPU first in run 1. V22 ran WebGL 2 first. A title-screen start failed the frame-counter check before producing any samples and was restarted. The first V22 page footer incorrectly displayed six seconds. The loop measured five seconds in both runs. The CSV lists actual durations.

Each backend pair used one QA bundle. Run 2 used staging [5aa5e9b](https://github.com/odysa/madverse/commit/5aa5e9b80aa7943027e890ba2c2c2988958a50d8) and V22 [e18ad3d](https://github.com/odysa/madverse/commit/e18ad3d3afdd2980ee5f362133dfaa8f5a086798). Run 1 preceded cleanup of unused packed depth and lighting code in staging and a label correction in V22. Staging QA bundles were index-BCBuvmAW.js and index-Bjw0V-CO.js. V22 used a temporary copy of the shipped player with matching timing, resolution and camera hooks (qa-9e11c89a83b3.js and qa-e1815fe0afa4.js). Both staging WebGL 2 runs used 2× MSAA at 1080p and 4× at 4K. V22 used 4× and no MSAA respectively. WebGPU used one sample throughout.

V22 WebGPU recorded 144 intervals above 25 ms at 4K, concentrated on the Terrace and Mendota views, versus zero for V22 WebGL 2. Staging recorded one such interval on WebGPU and zero on WebGL 2. A single desktop and two samples per view do not establish a universal speedup. The ~120 Hz ceiling, different AA costs and visual differences limit attribution.

## Historical results

The following measurements predate backend isolation. They cannot establish current performance.

### Matched build comparison after the visual fixes

[Main 1904a8b](https://github.com/odysa/madverse/tree/1904a8bc629971a73d87abf019e283b874e0745c) used WebGL 2. [candong/staging c12cb13](https://github.com/odysa/madverse/tree/c12cb1364b07964a8426d7d3d26b56c21fae6b73) used native WebGPU with the tree wells, path and lettering fixes. One desktop Chrome session on 2026-12-31 gave the following equal-weight means.

| Internal resolution | Views | Main FPS | candong/staging FPS | Median per-view P95, main / staging |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 | 10 | 119.97 | 120.04 | 10.20 / 9.30 ms |
| 3840 × 2160 | 5 | 103.25 | 119.78 | 11.70 / 9.30 ms |

At 1080p both builds reached the browser's roughly 120 Hz ceiling. At 4K, staging averaged **16.0% more rendered frames per second**. Differences varied by view. Only one frame interval exceeded 25 ms. None exceeded 50 ms. Each figure comes from a single stationary window. At 1080p the small pacing differences varied between runs. These figures do not establish GPU execution time, CPU submission cost or visual parity.

The same High preset used two WebGL color samples at 1080p and four at 4K, versus one WebGPU sample with postprocess antialiasing. Geometry, shader behavior and renderer counters also differ. The measured gain applies to these builds and this device.

In temporary QA builds, fix both internal targets at the requested dimensions and bypass the game interval gate. Run main first, then staging. For each build use the ten walking poses at 1080p followed by the first five at 4K. Set clear fall morning with bloom enabled and ray tracing off. Pause the loop during arrival. Resume for two seconds of warm-up, then count game frames over at least five wall-clock seconds in the foreground. At each window boundary verify the backend, preset, canvas and primary target. Check game-frame deltas against animation callbacks with frame changes and native submissions where available. All paired eye coordinates matched to the recorded precision. The [30 measurement windows](webgpu-final.csv) include target sizes, pose, eye, frame counts, elapsed milliseconds, mean calls and mean triangles.

The separate imagery review used full-size local Chromium software rendering for repeatable 1920 × 1080 canvas readback. Software timing was excluded. Ten pairs matched camera position and quaternion, vertical field of view, lighting, season and animation time. The review found and corrected green tree wells at the Terrace, a missing shoulder field on Howard Temin Path and incorrect lettering atlas UVs at State Street. In the Terrace pass capture, forcing a fresh load versus visiting three other views first changed 0.879% of displayed pixels around the lake. Treat reflection history and streaming as additional variables.

### 1080p

| Camera | Main FPS | candong/staging FPS | P95 ms, main / staging | FPS change |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 119.99 | 120.32 | 10.2 / 9.3 | +0.3% |
| Lakeshore Path | 120.00 | 119.99 | 10.2 / 9.3 | 0.0% |
| Bascom Hill | 120.00 | 120.10 | 10.0 / 9.3 | +0.1% |
| State Street | 120.00 | 120.00 | 10.2 / 9.3 | 0.0% |
| Lake Mendota | 120.00 | 119.99 | 10.2 / 9.3 | 0.0% |
| Hagenah | 120.05 | 119.90 | 10.3 / 9.3 | -0.1% |
| Red Gym | 120.00 | 120.10 | 10.3 / 9.2 | +0.1% |
| Carillon | 120.00 | 120.00 | 10.2 / 9.3 | 0.0% |
| Garden | 120.04 | 120.02 | 10.2 / 9.3 | 0.0% |
| Backlit canopy | 119.60 | 119.98 | 10.3 / 9.3 | +0.3% |

### 4K

| Camera | Main FPS | candong/staging FPS | P95 ms, main / staging | FPS change |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 120.00 | 119.20 | 10.2 / 9.3 | -0.7% |
| Lakeshore Path | 100.39 | 119.99 | 11.7 / 9.3 | +19.5% |
| Bascom Hill | 88.98 | 119.90 | 13.0 / 9.1 | +34.7% |
| State Street | 86.86 | 120.00 | 13.3 / 9.3 | +38.2% |
| Lake Mendota | 120.00 | 119.80 | 8.7 / 9.3 | -0.2% |

## Earlier branch comparison at 1080p

On 2026-12-31, we tested [main 1904a8b](https://github.com/odysa/madverse/tree/1904a8bc629971a73d87abf019e283b874e0745c) on WebGL 2 against [staging 065e17e](https://github.com/odysa/madverse/tree/065e17ef0916b7708b54fb5ddb22b5d5ba735584) on native WebGPU. Both averaged **120 FPS** on this desktop, at the browser callback ceiling. The median of the ten per-view P95 intervals was **8.8 ms on main and 9.3 ms on staging**. Neither sweep had a frame interval above 25 ms. With one window per view, the small pacing difference needs repeat measurements.

The [20 raw windows](webgpu-builds.csv) include the requested walking pose (X, Z, yaw, pitch), realized camera position rounded to two decimal places, frame intervals in milliseconds, average renderer counters and color-sample count. The first five views follow #398. The others cover the Hagenah fountain, Red Gym, the Carillon, gardens and a backlit canopy from the tree transition regression.

We built temporary QA copies of both production clients. Each fixed the internal target to 1920 × 1080, bypassed the render interval check, paused the normal loop during relocation, and exposed the game object for observation. Play solo in a 16:9 viewport with High, clear fall morning, walking mode and ray tracing off. Call the existing arrival routine for each pose, restart the live loop, allow two seconds to warm up and sample five seconds of foreground frames. Verify the canvas, primary target, quality and backend throughout the sweep. The checks at the start and end of each window included matching the counter increase to frame changes, plus native submissions on WebGPU. WebGL 2 ran first. Color targets used two samples on main and one on staging. This test includes scene and rendering changes across branches. It does not isolate a backend speedup.

## Integration build at 4K

Using [staging f6e1201](https://github.com/odysa/madverse/tree/f6e12012d9917dc2f81187f3dcea711297f6775f), including [main 1904a8b](https://github.com/odysa/madverse/tree/1904a8bc629971a73d87abf019e283b874e0745c), we measured both backends at five stationary cameras. The equal-weight mean went from **99.89 to 119.90 FPS (+20.0%)**. State Street had the largest difference (+54%). The Terrace reached the callback ceiling on both paths.

| View | WebGL 2 FPS | WebGPU FPS | WebGL 2 P95 (ms) | WebGPU P95 (ms) | Calls per frame, GL / GPU | Triangles per frame, GL / GPU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Memorial Union Terrace | 120.00 | 120.00 | 9.3 | 9.1 | 139 / 135 | 452,360 / 518,057 |
| Lakeshore Path | 99.12 | 119.92 | 11.8 | 9.3 | 335 / 317 | 816,198 / 781,388 |
| Bascom Hill | 86.21 | 120.08 | 13.3 | 9.3 | 301 / 295 | 563,215 / 543,939 |
| State Street | 77.93 | 120.00 | 14.6 | 9.3 | 341 / 342 | 685,927 / 855,519 |
| Lake Mendota | 116.20 | 119.50 | 9.6 | 9.3 | 335 / 305 | 457,726 / 459,153 |

On the same desktop in Chrome, we used High, full 3840 × 2160 internal color targets, the clear morning preset, no ray tracing and no game interval limit. WebGL 2 ran first. Each view had a two-second warm-up and one six-second foreground sample per path. An invalid startup attempt was discarded before the completed sweep. The [ten windows](webgpu-staging.csv) record rendered frames, elapsed wall time, frame intervals and renderer counters. No valid window saw a frame interval above 50 ms. That leaves no basis to estimate a reduction in long stalls.

The High preset here uses four WebGL samples versus a single-sample WebGPU color target. Scene counters differ, notably on State Street. The counters come from each renderer's own bookkeeping and may cover different passes. These comparisons describe two complete implementations. They cannot isolate API cost, establish equivalent image quality or measure CPU submission time. They also do not establish the hardware matrix requested in [#398](https://github.com/odysa/madverse/issues/398).

To repeat, run `npm run build:lab`, then `npm run preview:lab`. Open `route.html?renderer=webgl2`, choose **Play solo**, then **Run five views**. Keep the page visible through completion. Repeat with `renderer=webgpu`. The [route](../devtool/lab/route.html) checks dimensions, backend, quality, foreground state, game frame counts and WebGPU submissions. The deployed lab uses local build identifier `d7adef7` for the source mirrored at `f6e1201`.

## Earlier V22 candidate

On one desktop, the V22 candidate sustained about 120 application frames per second on WebGPU at both tested viewpoints through 6144 × 3456 with the game's minimum frame interval removed. WebGL 2 averaged 79 FPS at 4K and 30 FPS at 6K under the same pacing rule. The existing pacing rule substantially changes the visitor experience. At 4K both paths averaged about 61 FPS with it enabled.

This supports offering WebGPU for high-resolution play while retaining WebGL 2. An opt-in renderer lets more people test visual consistency and performance before changing the default. The measurements cover the V22 candidate before integration with the latest main branch. The five-view integration sample above uses different cameras and sampling settings. Keep the results separate.

### Candidate results

Each cell gives FPS at the tree view followed by FPS at the lakeside view. The ratio divides the arithmetic mean of the two WebGPU readings by the mean of the two WebGL 2 readings. [All 28 measurement windows](webgpu-benchmark.csv) include actual counts, elapsed time, callback rate, median and 95th-percentile frame intervals, and the number of intervals above 25 ms.

| Minimum interval | Main color target | WebGL 2 | WebGPU | FPS ratio |
| --- | --- | ---: | ---: | ---: |
| 9 ms | 3840 × 2160 | 61.00 / 60.79 | 61.08 / 61.16 | 1.00× |
| 9 ms | 5120 × 2880 | 47.05 / 49.12 | 61.17 / 60.58 | 1.27× |
| 9 ms | 6144 × 3456 | 33.08 / 34.27 | 60.79 / 60.62 | 1.80× |
| Removed | 1920 × 1080 | 119.92 / 118.75 | 120.04 / 119.99 | 1.01× |
| Removed | 3840 × 2160 | 79.25 / 79.12 | 119.98 / 120.00 | 1.52× |
| Removed | 5120 × 2880 | 43.15 / 45.65 | 120.00 / 120.00 | 2.70× |
| Removed | 6144 × 3456 | 29.59 / 29.45 | 120.00 / 120.09 | 4.07× |

At 6K without the minimum interval, WebGL 2 had a P95 frame interval of 38.9 ms in both views. WebGPU measured 9.9 ms in both. The small gain at 1080p is within the range where browser pacing dominates. Removing the gate also lowered mean WebGL throughput in the two largest modes in this run. Treat pacing and renderer selection as separate decisions.

### Candidate method

- Desktop Chrome, 2026-12-31. The connected browser delivered about 120 animation callbacks per second under light load. At 8.33 ms per callback, a 9 ms minimum interval can skip alternate callbacks. Removing the game gate leaves browser timing and the renderer's in-flight limit intact.
- Candidate source [624997f](https://github.com/odysa/madverse/tree/624997f93525e5bd55096137b7b0689207739514/lakewalk). Lab bundle SHA-256 starts with `395bf08922b8`. The second build, `4b80bd5f1bea`, changes only the active minimum interval from 9 ms to 0 ms. Both paths retain software idle pacing.
- Camera in walk mode, final color view, sunny at 09:00, bloom enabled. High preset (quality 2), primary scale 1.0, ray tracing off. Checked the requested renderer, software fallback flag, canvas size and primary color texture dimensions at both ends of each measurement. Each 16:9 render surface was scaled down for display. The dimensions describe internal rendering, independent of panel resolution.
- Tree pose `-201.5,200.9,86,2,walk` and lakeside pose `85.5,76.8,31,-13,walk` in X, Z, yaw, pitch and mode order. Wait two seconds after each arrival. Measure at least six seconds in the foreground. Divide the increase in the game's render counter by actual elapsed seconds. Sample on animation callbacks and record intervals between changes of the counter. Count every interval, including long ones.
- Normal gate order was WebGL 2 followed by WebGPU. With the gate removed, WebGPU ran first. Each pass used increasing resolution and the tree view first. There was one window per combination. No multi-device or statistical confidence claim follows from this sample.

### Repeating the two candidate views on the integration branch

Run `npm run build:lab` and `npm run preview:lab`. Open `lighting-lab.html?renderer=webgpu&quality=high&rt=off&resolution=4k&uncapped=1` on the preview origin. Use `renderer=webgl2` for the comparison. Omit `uncapped=1` for the normal gate. Select `5k` or `6k` only on hardware that supports the target. For 1080p adjust the viewport and verify the actual internal target. High can supersample beyond the CSS viewport. See the [lab controls](../devtool/lab/README.md).

Use a 16:9 viewport, start a solo outdoor session and run the same two poses. Use `madison.lights({hour:9,weather:'sunny',bloom:true})`, then await `madison.go(pose,{view:0,freeze:false})`. Verify `madison.stats()` reports the intended backend, pacing, canvas, render target and live animation. Sample its frame counter over wall time. Check for fallback and frame counter resets after each run. Record the commit, GPU, browser version and viewport alongside new data. Keep candidate and integration results separate.

## Limits

These are application rendering rates. They do not measure GPU-only execution time or validate presentation of every frame. WebGPU reached the browser callback ceiling, so the test cannot identify its maximum throughput. The device model and power state were not recorded.

The two renderers have different lighting, shadow, material and post-processing paths. The same preset can produce different images. At high pixel counts the candidate WebGL path disables multisampling above 4.45 million pixels. The CSV reports zero for disabled WebGL MSAA and one for a single-sample WebGPU texture. The water, sky, pavement and foliage deserve side-by-side checks. Moving cameras, streaming, rain, interiors, mirrors and phones need separate measurements.
