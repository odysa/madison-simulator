# Main vs staging on desktop Chrome

> Historical results from before the WebGPU coverage and temporal pass migration. Use the [matched desktop comparison](desktop-parity.md) for the current High preset tests.

[main dfda8a2](https://github.com/odysa/madverse/commit/dfda8a278552b26d369bc18bf8d6f609ba171208) runs WebGL 2. [candong/staging 99f6c6f](https://github.com/odysa/madverse/commit/99f6c6f82d21a211bdef9d29e78576c7fc08633b) runs native WebGPU. The merge includes both parent histories. [Raw measurements](main-comparison.csv) · [Previous same-build backend test](campus-quality.md)

| Target | Main FPS | Staging FPS | FPS change | P95 ms, main / staging |
| --- | ---: | ---: | ---: | ---: |
| 1080p | 119.99 | 119.33 | -0.55% | 9.17 / 9.12 |
| 4K | 98.66 | 119.86 | +21.48% | 11.97 / 9.24 |

Both approached the 120 Hz ceiling at 1080p. At 4K, the first pass gained 18.06% and the reversed pass gained 25.11%. The 1080p shop and rain views recorded two and one frame intervals over 50 ms respectively on the first staging run. All intervals were retained. Neither view repeated these stalls on the second staging run.

## 4K per view

| View | Main FPS | Staging FPS | Change | Main P95 ms | Staging P95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01-terrace | 120.05 | 119.06 | -0.83% | 9.20 | 9.20 |
| 02-lakeshore | 101.48 | 119.70 | +17.95% | 11.45 | 9.25 |
| 03-bascom | 93.13 | 119.98 | +28.83% | 12.30 | 9.30 |
| 04-state | 87.40 | 119.80 | +37.08% | 13.25 | 9.30 |
| 05-mendota | 119.53 | 119.95 | +0.35% | 9.05 | 9.10 |
| 06-night | 79.03 | 120.01 | +51.84% | 14.70 | 9.25 |
| 07-windows | 69.87 | 120.04 | +71.82% | 16.35 | 9.20 |
| 08-rain | 120.06 | 120.05 | -0.01% | 9.10 | 9.25 |
| 09-snow | 115.63 | 120.00 | +3.78% | 9.85 | 9.25 |
| 10-pond | 80.46 | 120.00 | +49.15% | 14.45 | 9.30 |

## How to reproduce

1. Check out the pinned commits in separate directories. Use the staging benchmark script, its lab instrument helper and its two benchmark page files in both build directories. Keep the game modules from their respective commits.
2. Run `node scripts/build-backend-benchmark.mjs` in each directory and serve the outputs on localhost or HTTPS. Use `compare.html?renderer=webgl2` on main and `compare.html?renderer=webgpu` on staging.
3. Select **Both routes**, **1080p + 4K**, **Play solo**, then **Run ten views**. Use a fresh page each time. Keep the tab visible. Run main, staging, staging, main on the same computer.

The QA build fixes the target size and camera, removes the game’s frame pacing delay and controls time, season and weather. High, scale 1, bloom on, ray tracing off. Each view warms up for two seconds and measures for five seconds. FPS uses observed game frames over wall time. The table equally weights windows and averages their P95 frame intervals. Every window matched camera, presets, target and backend. No cross-API requests were detected. The main build also probes a second WebGL 2 context.

Main requested 2× MSAA at 1080p and 4× at 4K. WebGPU used one sample with a spatial resolve. Materials, geometry and post-processing vary. The results measure the complete configurations. They cannot isolate API overhead, predict uncapped throughput, or measure the benefit of ray acceleration or terrain prefetch.

## Visual and regression checks

- Captured 13 new pairs with local Chromium software rendering, separate from the desktop timings. Verified position, rotation, 64° field of view, 1920 × 1080 targets, conditions and distinct image hashes.
- The State Street sky averaged RGB (10.0, 12.1, 24.0) on main and (3.4, 10.6, 27.6) on staging in a 110 × 80 crop at (900, 0). Daytime lettering is darker on staging.
- Captured one native Terrace frame. Refreshing both shadow and reflection caches produced 536 draws, including 316 for sun shadows and 85 for the shore reflection. This forced refresh is separate from the performance runs.
- Passed production and lab builds, runtime isolation and recovery, climate, tree transitions, ray shaders and six moving reflection scenes. The full terrain test matched 1,060 nonempty meshes byte for byte and checked 546 empty results plus 1,658 CPU cases. Physical mobile devices were outside this run.
