# Local ray tracing on both rendering backends

> Historical results from before the WebGPU coverage and temporal pass migration. Use the [matched desktop comparison](desktop-parity.md) for the current High preset tests.

[main dfda8a2](https://github.com/odysa/madverse/commit/dfda8a278552b26d369bc18bf8d6f609ba171208) and [staging 78e55fd](https://github.com/odysa/madverse/commit/78e55fda8ed64a252fcbb1f7502c9057a9aea0cf) · [40 measurements](desktop-rays.csv)

## What changed

The WebGPU path now uses the same RayWorld worker, static triangle selection, motion updates and quality budgets as WebGL 2. Enable it under Settings → Ray tracing or use `?renderer=webgpu&rt=on`. Both backends accept `rt=off` and `rt=auto`. Auto selects tracing for Balanced or High on hardware with full textures. A camera jump invalidates distant geometry. Disabling tracing stops the worker and releases the ray targets.

1. The worker builds a local BVH. WebGPU uploads its static prefix once per generation and refits the moving tail for nearby people, traffic and boats.
2. A reduced-resolution pass records normals, depth and reflectivity for nearby glass, enamel, vehicles, water and kayak surfaces. The water pass reuses wave slopes and wake data.
3. WGSL traces reflected rays against triangles in world space. A separate compute pass reconstructs visible positions from the main depth, samples one indirect bounce and tests short-range contact shadows.
4. Reproject diffuse history, reject mismatched depths and spatially filter. Multiply the diffuse response and blend local reflections into the HDR image before precipitation, bloom and output. The kayak uses its own projection.

Static geometry is limited to 86,000 selected triangles within 54 m on High. Missing or distant surfaces keep the conventional reflection. The two backends use different material shaders, reconstruction and antialiasing.

## Desktop Chrome, High, 3840 × 2160

| RT | main FPS | staging FPS | Difference | main P95 ms | staging P95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| OFF | 92.98 | 119.80 | +28.85% | 12.74 | 9.25 |
| ON | 71.19 | 117.48 | +65.01% | 16.66 | 9.92 |

Turning on tracing changed mean FPS by −23.43% on main and −1.94% on staging. The comparison includes the whole build. Main used 4× MSAA and staging used spatial AA. A 120 Hz display limited some views.

| Camera | main off | staging off | main on | staging on | On vs on |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01-terrace | 120.00 | 119.60 | 82.86 | 120.00 | +44.82% |
| 02-lakeshore | 88.50 | 120.00 | 60.21 | 120.00 | +99.30% |
| 03-bascom | 83.27 | 120.00 | 76.09 | 120.00 | +57.71% |
| 04-state | 78.37 | 120.00 | 57.44 | 120.00 | +108.91% |
| 05-mendota | 118.15 | 120.00 | 80.60 | 119.80 | +48.64% |
| 06-night | 72.72 | 118.41 | 57.59 | 96.00 | +66.70% |
| 07-windows | 69.35 | 120.00 | 58.82 | 118.98 | +102.28% |
| 08-rain | 119.99 | 120.00 | 85.58 | 120.00 | +40.22% |
| 09-snow | 106.57 | 120.00 | 89.68 | 120.00 | +33.81% |
| 10-pond | 72.87 | 120.00 | 63.07 | 120.00 | +90.26% |

Each build ran in one continuous game session. We measured main on, main off, staging off and staging on. Every condition used the same ten stationary views, camera poses, weather, season, lighting, full textures and bloom. Each window began after the requested state was reached and a two-second warm-up completed. We measured five seconds once per view. The benchmark removes the game interval gate and keeps browser animation-frame scheduling. FPS is the arithmetic mean across views. P95 is the mean of the ten per-view 95th percentile frame intervals. Initial shader compilation, acceleration structure setup and continuous travel are outside this measurement.

Each window required the expected renderer, foreground visibility, pose, resolution, quality and a stable BVH generation. With tracing on, verify a nonempty field and an advancing ray pass counter. With tracing off, verify inactive tracing and no counter increase. The CSV also records secondary target sizes and moving geometry counts.

## GPU timestamps on WebGPU

All 9,447 RT-on frames in the main comparison advanced the ray counter. Both renderers used 1155 × 650 for reflections and 372 × 209 for diffuse light. State Street at night had the largest staging change from off to on, dropping from 118.41 to 96.00 FPS. The other nine views reached at least 118 FPS with tracing on.

In a separate run, select staging WebGPU, RT on and GPU timestamps. The optional profiler takes a sample roughly every 30 frames. The table gives per-camera median pass durations in milliseconds from [all 197 samples](webgpu-ray-timing.csv). Timestamp increments were about 0.066 ms. A rounded zero can represent work below the timer resolution. Pass timestamps may include synchronization and overlapping GPU work. Adding them does not measure the incremental frame cost of turning on RT.

| View | Receivers | Reflection | Indirect and contact | Filter | Composite |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01-terrace | 3.08 | 0.66 | 0.66 | 0.00 | 3.90 |
| 02-lakeshore | 0.07 | 0.66 | 0.98 | 0.00 | 4.06 |
| 03-bascom | 0.07 | 0.13 | 0.59 | 0.00 | 3.90 |
| 04-state | 2.42 | 1.18 | 1.18 | 0.00 | 4.98 |
| 05-mendota | 0.07 | 0.46 | 0.52 | 0.00 | 4.13 |
| 06-night | 4.72 | 1.11 | 1.11 | 0.00 | 6.23 |
| 07-windows | 3.57 | 0.92 | 0.98 | 0.00 | 5.70 |
| 08-rain | 3.18 | 0.59 | 0.59 | 0.00 | 4.42 |
| 09-snow | 1.67 | 0.26 | 0.98 | 0.00 | 4.98 |
| 10-pond | 0.07 | 0.52 | 1.21 | 0.00 | 4.98 |

## Reproduction and checks

Build each revision with `node scripts/build-backend-benchmark.mjs`. Serve the two benchmark entries as `qa-main.html` and `qa-next.html` next to [the test page](../devtool/benchmark/rt.html), retaining both sets of hashed assets, game data and `isolate.js`. Select both renderers and both RT settings. Keep the tab visible throughout. The QA controls are excluded from normal builds.

With `CHROME` pointing to a WebGPU-capable Chromium, run `node tests/native-ray-kernel.mjs`, `node tests/native-ray-receivers.mjs` and `node tests/native-rays.mjs`. These cover triangle hits, alpha cutouts, receiver masks, actual GPU readback, moving buffer updates, RT selection, release and travel. The 1080p visual checks used SwiftShader separately from desktop measurements. Physical mobile devices were not tested.
