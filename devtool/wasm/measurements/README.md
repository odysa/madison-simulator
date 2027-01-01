# Browser performance of the Madverse Rust changes

[PR #439](https://github.com/odysa/madverse/pull/439) runs Rust compiled to WebAssembly on the main browser thread and in Web Workers. There is no desktop client or server change. The timed game commits are [main at 5f811ab](https://github.com/odysa/madverse/commit/5f811aba547727b214680a4b9aa2d5fd2398436f) and [the PR at 7ccea71](https://github.com/odysa/madverse/commit/7ccea71c3a07f9d3be878e9fcaf5d58f9454a4ac). The squash merge [16e9af2](https://github.com/odysa/madverse/commit/16e9af2ffa20b26129ee8e954641a3fae965ea0d) also includes concurrent work on main. The numbers here compare the two pinned builds. Later startup changes in #504 and #506 are outside this comparison.

## What changed in the browser

On this Linux host, the candidate needed less CPU time in each of the four paired rounds of combined turning, walking and cycling at both presets. **This is CPU update time. It cannot predict player FPS.** The test uses actual game input, collisions, streaming, scene updates, visibility and mesh packing. It suppresses GPU drawing and hand overlays and drains streaming work synchronously. It is deliberately more demanding on streaming than a typical frame. The [full render comparison](tables.md#full-renderer-main--pr) is separate.

Each row below represents 11,520 movement updates per side across Terrace, Lakeshore Path, Bascom Hill, State Street, Lake Mendota and University Avenue. The presets, travel, mesh and instance counts matched. A separate 192 forced relocations per side and preset are excluded. Times are in milliseconds. P95 is the time at or below which 95% of the observations fall.

| Reference → candidate | Mean CPU | P95 CPU | P99 CPU | Updates taking >50 ms elapsed |
| --- | ---: | ---: | ---: | ---: |
| Main → PR, Balanced | 9.08 → 5.35 (−41.1%) | 17.68 → 11.06 | 42.36 → 24.64 | 92 → 57 (−38.0%) |
| Main → PR, High | 12.50 → 7.89 (−36.9%) | 25.13 → 15.47 | 67.79 → 38.33 | 162 → 84 (−48.1%) |
| PR with WASM off → on, Balanced | 8.65 → 5.44 (−37.1%) | 16.46 → 9.98 | 39.82 → 21.73 | 100 → 55 (−45.0%) |
| PR with WASM off → on, High | 12.09 → 7.46 (−38.3%) | 23.54 → 14.71 | 75.19 → 34.60 | 159 → 83 (−47.8%) |

Main already uses WASM for some work. The first two rows include the whole PR, including JavaScript changes to object transforms, caching and allocation. The other rows isolate the effect of enabling the default Rust modules **on the same code revision**, including those already in main. Do not add these numbers together.

Each 46-job background sweep on the PR averaged 764 ms of district worker CPU, down from 1,557 ms (−50.9%). Mean elapsed time including messages fell from 1,702 to 927 ms (−45.5%). The same-build switch reduced mean worker CPU from 1,645 to 850 ms (−48.3%). The test sends jobs sequentially, checks the returned data and times 16 paired sweeps. In the game the work can overlap other tasks. This is not a prediction of how long it will take to enter the game.

## Drawing the full game

These measurements used Chromium's SwiftShader software adapter with Balanced at 384 × 216 and ray tracing off. The two rounds per build each included six camera turns at six locations, for 72 timed frames per build and backend. The comparison is between revisions **within each renderer**. No resolution or scene-detail setting changed between revisions. Each timed frame waited for its own completion, preventing normal frame pipelining. The numbers describe this shared Linux host. They do not establish an interactive frame rate or GPU time on a player's device.

| Renderer | Mean render-thread CPU, ms | P95 CPU, ms | Mean elapsed through completion, ms | Equal PNG pairs |
| --- | ---: | ---: | ---: | ---: |
| WebGL 2 | 68.16 → 69.64 (+2.2%) | 324.35 → 305.30 | 5,643 → 5,340 (−5.4%) | 6 of 12 |
| WebGPU | 58.80 → 45.17 (−23.2%) | 176.59 → 109.26 | 10,491 → 12,087 (+15.2%) | 12 of 12 |

WebGPU submission took less CPU on average, yet the time until completion was higher. WebGL 2 submission took more CPU on average. The render-thread target of a 30% reduction was not reached on either backend. Other local checks overlapped part of the WebGPU run. Timing from these two rounds is particularly sensitive to CPU contention and outliers. An earlier attempt timed out while loading the reference build. Both sides of the reported WebGPU pair were rerun with the longer startup timeout.

The [per-location captures](tables.md#screenshot-repeatability) cover one view per route in each round. WebGPU matched across all 995,328 compared pixels. WebGL 2 differed at 166 of 995,328 pixels, with a maximum channel difference of 9 on an 8-bit scale. Repeat captures of the same WebGL 2 revision also differed, at 54 of 497,664 pixels on the reference and 77 of 497,664 on the candidate. The strict comparison failed on the six differing images. This result does not establish complete visual parity between renderers.

## Startup

Four [cold-context launches per build](launch.md) at 640 × 360 showed **no consistent reduction in time to enter the game**. Navigation to the HUD averaged 41.48 → 41.53 seconds on WebGL 2 (+0.1%) and 484.13 → 490.43 seconds on WebGPU (+1.3%). The software adapter ran on the same CPU as the browser and other local checks. The same-build WebGL 2 comparison had a lower mean with WASM on but a higher median, and split the four rounds evenly. The standalone release entry increased from 2,347,030 to 2,478,750 bytes after compression in the local preview.

## Where performance still varies

- The long-update count did not meet an 80% reduction target. The largest Balanced outlier was **1,546 ms on the PR**, on a bike on State Street, compared with 613 ms at the slowest point on main. High's maximum went from 1,158 to 768 ms. In the same-build comparison the maximum was higher with WASM on at both presets. The [pass timings](stalls.md) and [function samples](samples.md) come from separate reruns and cannot explain a particular earlier spike.
- In two further rounds with CPU sampling, 5 of the 52 High updates over 50 ms on the PR had a gap between samples covering at least half the update. The longest such gap was 426 ms. No High update over 50 ms on the PR spent half its duration in recorded garbage collection. The sample gaps leave part of those stalls unexplained.
- On High, the multi-route cycling mean increased at Lakeshore Path (+2.1%) and Lake Mendota (+0.6%) even though their medians fell. Cycling across all six locations took more CPU in one of four rounds. In the [eight-round repeat](repeats.md), the mean was lower at Lakeshore Path (13.53 → 7.77 ms, 7/8 rounds) and Lake Mendota (10.34 → 5.14 ms, 8/8). The slower first result remains in the original table. These additional runs shared CPU time with other checks.
- The medium building group had a higher worker CPU P95 in the mixed sweep, 81.06 → 129.83 ms. The isolated 80-round repeat gave 78.48 → 70.25 ms. Treat this as workload-sensitive.
- Individual operations are mixed. For example, the 17-round sweep had a slower scalar woodland conversion, a slower High Lakeshore ground operation and slower grass field initialization. The 51-round texture repeat had a slower compact SIMD conversion. The normal implementation prefers scalar for compact woodland and SIMD for full size. The [per-operation tables](tables.md#individual-cpu-workloads) include both sweeps. The [61-round follow-up](repeats.md) showed lower median CPU time for grass field setup and High Lakeshore ground, but the separate grass tint pass was 17.9% slower at the median. It stays opt-in. A broad per-mesh frustum experiment was slower for all 18 viewpoints and was discarded.
- The client WASM arena at the end of the motion replay was 32.25 MiB on Balanced and 33.38 MiB on High. This excludes workers, the JS heap and GPU memory. The tests do not establish a reduction in overall memory use or draw count.

## What was verified

[All 1,807 building batches](tables.md#geometry-checks) matched the main JS version, including 10,936,812 vertices, indices, attributes, bounds and street metadata. The [verification log](checks.md) covers the terrain, vegetation, vehicle paths, rendering, fallback, build and release tests. Four extra asset and budget tests failed identically in both checkouts. No threshold was changed. The PR keeps the normal JavaScript fallbacks and does not cut texture resolution, actor counts or geometry to achieve a timing result.

## Reproduce and inspect

- [Environment, raw data, route tables, background jobs and frame captures](tables.md)
- [Release load and asset sizes](launch.md)
- [Pass timings and recorded garbage collection overlap](stalls.md) and [slow-update samples](samples.md)
- [Additional measurements for the lake routes and individual operations](repeats.md)
- [Builds, full-data verification and known failing checks](checks.md)
- [Earlier experiments and constraints](experiments.md), [earlier paired replays](exploratory.md) and [early renderer checks](render-pilot.md)
- [Instructions](../README.md#paired-game-replays) and [individual browser switches](../README.md#browser-ab-controls)

The tables link to compressed JSON. To check timings locally, pass the files to `node devtool/wasm/compare-replay.mjs`. For a screenshot comparison keep the PNGs next to the frame file. The comparison command intentionally fails a byte mismatch even if the decoded difference is tiny.
