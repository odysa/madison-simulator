# Rust in the browser · measurements

Results cover one Linux host using Chromium on an AMD EPYC CPU. Each arrow goes from reference to candidate. Negative changes in time mean less work. **The CPU replay does not measure game FPS.** The separate rendering run uses Chromium's software adapter. There is no physical GPU in this environment.

## Revisions

- Reference, main at the time of testing [`5f811ab`](https://github.com/odysa/madverse/commit/5f811aba547727b214680a4b9aa2d5fd2398436f)
- Candidate, PR #439 [`7ccea71`](https://github.com/odysa/madverse/commit/7ccea71c3a07f9d3be878e9fcaf5d58f9454a4ac)
- Chromium 156.0.8078.79 · AMD EPYC 9V74 80-Core Processor · Node 24 · Rust 1.101.0 · wasm32-unknown-unknown

The processor model describes the host. The test container was limited to four CPUs of aggregate time and shared that quota across processes. CPU rendering also used it. The host model name does not imply the full processor was available.

The **main → PR** rows include all changes, including JS-side work such as caching static transforms. **WASM off → on** uses a separate checkout of the exact same candidate with `?wasm=off` as reference. This second pair measures the effect of enabling all default WASM paths in that revision, including ones already present in main. Subtracting these percentages would not isolate one kernel.

## Route summary

Per build and preset, four rounds of six locations include 120 turns, 180 walking updates and 180 cycling updates at each location. There are 11,520 movement samples. Forced relocation is separate. Elapsed time includes scheduling. CPU time is from Chromium thread timestamps on the page renderer.

| Comparison · preset | Mean CPU, ms | P95 CPU | P99 CPU | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: |
| main → PR · Balanced | 9.08 → 5.35 (-41.1%) | 17.68 → 11.06 | 42.36 → 24.64 | 92 → 57 (-38.0%) |
| main → PR · High | 12.50 → 7.89 (-36.9%) | 25.13 → 15.47 | 67.79 → 38.33 | 162 → 84 (-48.1%) |
| WASM off → on · Balanced | 8.65 → 5.44 (-37.1%) | 16.46 → 9.98 | 39.82 → 21.73 | 100 → 55 (-45.0%) |
| WASM off → on · High | 12.09 → 7.46 (-38.3%) | 23.54 → 14.71 | 75.19 → 34.60 | 159 → 83 (-47.8%) |

In this test the real scene and player update synchronously. Street and roadside work is drained, shadow and mirror draws are disabled, and the WebGPU mesh cache writes into a mock upload queue. It includes allocation and vertex packing on the host, without GPU rendering or normal frame pacing. The comparisons check matching route endpoints, mesh counts, element and instance totals. Upload bytes are attempted writes. Linear memory is the allocated client WASM arena, separate from GPU and JS memory.

[Reproduction commands](../README.md#paired-game-replays) · [Earlier browser runs](exploratory.md) · [Initial render diagnostics](render-pilot.md)

## Whole branch, main → PR

[base-balanced.json.gz](base-balanced.json.gz) · [base-high.json.gz](base-high.json.gz)

| Preset | Mean CPU, ms | P95 CPU | P99 CPU | Mean elapsed | P95 elapsed | P99 elapsed | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | 9.08 → 5.35 (-41.1%) | 17.68 → 11.06 | 42.36 → 24.64 | 9.15 → 5.44 (-40.5%) | 18.10 → 11.20 | 43.40 → 25.70 | 92 → 57 (-38.0%) |
| High | 12.50 → 7.89 (-36.9%) | 25.13 → 15.47 | 67.79 → 38.33 | 12.70 → 7.93 (-37.6%) | 25.50 → 15.80 | 70.90 → 38.60 | 162 → 84 (-48.1%) |

| Preset and task | n per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced · Turn | 2,880 | 11.04 → 5.80 (-47.5%) | 7.72 → 4.27 | 25.85 → 11.48 | 49.70 → 19.52 | 30 → 13 |
| Balanced · Walk | 4,320 | 7.35 → 4.08 (-44.5%) | 5.81 → 2.81 | 12.70 → 9.49 | 21.95 → 18.53 | 16 → 12 |
| Balanced · Cycle | 4,320 | 9.51 → 6.31 (-33.6%) | 6.50 → 3.72 | 16.21 → 12.18 | 55.08 → 36.36 | 46 → 32 |
| Balanced · Stream | 192 | 554.36 → 275.10 (-50.4%) | 157.22 → 89.55 | 2,920.29 → 1,544.69 | 5,972.87 → 3,370.57 | 170 → 131 |
| High · Turn | 2,880 | 15.05 → 7.53 (-50.0%) | 9.92 → 5.28 | 34.78 → 14.51 | 81.17 → 33.02 | 63 → 18 |
| High · Walk | 4,320 | 10.70 → 6.39 (-40.3%) | 8.04 → 4.82 | 19.72 → 12.55 | 39.52 → 23.14 | 34 → 18 |
| High · Cycle | 4,320 | 12.60 → 9.63 (-23.6%) | 8.41 → 6.05 | 23.17 → 20.38 | 80.88 → 54.96 | 65 → 48 |
| High · Stream | 192 | 569.93 → 364.42 (-36.1%) | 173.18 → 98.22 | 3,219.83 → 1,801.93 | 5,973.93 → 4,589.21 | 176 → 156 |

#### Balanced by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 14.03 → 6.09 (-56.6%) | 8.80 → 5.29 (-39.9%) | 10.48 → 6.84 (-34.7%) | 804.13 → 521.41 (-35.2%) |
| Lakeshore Path | 9.34 → 3.18 (-66.0%) | 5.21 → 2.60 (-50.1%) | 7.86 → 4.97 (-36.8%) | 606.14 → 278.23 (-54.1%) |
| Bascom Hill | 12.01 → 6.53 (-45.6%) | 6.68 → 3.43 (-48.6%) | 8.55 → 5.78 (-32.4%) | 634.63 → 255.02 (-59.8%) |
| State Street | 13.24 → 5.72 (-56.8%) | 7.80 → 3.28 (-57.9%) | 9.23 → 7.77 (-15.9%) | 499.26 → 226.48 (-54.6%) |
| Lake Mendota | 5.09 → 3.95 (-22.4%) | 6.00 → 2.62 (-56.2%) | 8.89 → 5.06 (-43.1%) | 260.17 → 161.32 (-38.0%) |
| University Avenue | 12.53 → 9.34 (-25.5%) | 9.65 → 7.26 (-24.8%) | 12.01 → 7.47 (-37.8%) | 521.83 → 208.12 (-60.1%) |

#### High by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 17.44 → 10.29 (-41.0%) | 11.52 → 7.20 (-37.5%) | 11.84 → 8.79 (-25.8%) | 798.20 → 650.64 (-18.5%) |
| Lakeshore Path | 9.91 → 6.00 (-39.5%) | 8.77 → 4.38 (-50.0%) | 11.21 → 11.45 (+2.1%) | 600.26 → 379.98 (-36.7%) |
| Bascom Hill | 14.95 → 8.69 (-41.9%) | 13.68 → 6.67 (-51.2%) | 11.06 → 9.25 (-16.3%) | 561.92 → 330.68 (-41.2%) |
| State Street | 14.55 → 6.53 (-55.2%) | 11.26 → 5.21 (-53.7%) | 15.86 → 10.66 (-32.8%) | 707.78 → 289.62 (-59.1%) |
| Lake Mendota | 12.32 → 4.57 (-62.9%) | 6.78 → 5.00 (-26.3%) | 8.58 → 8.64 (+0.6%) | 324.05 → 200.43 (-38.1%) |
| University Avenue | 21.13 → 9.11 (-56.9%) | 12.20 → 9.89 (-19.0%) | 17.07 → 9.00 (-47.3%) | 427.34 → 335.19 (-21.6%) |

#### Round-to-round variation

| Preset and task | Runs faster | Least reduction or largest increase | Largest reduction |
| --- | ---: | ---: | ---: |
| Balanced · Turn | 4/4 | -21.1% | -60.8% |
| Balanced · Walk | 4/4 | -24.9% | -58.3% |
| Balanced · Cycle | 4/4 | -26.1% | -39.2% |
| Balanced · Stream | 4/4 | -39.2% | -63.7% |
| High · Turn | 4/4 | -40.8% | -56.8% |
| High · Walk | 4/4 | -20.7% | -56.1% |
| High · Cycle | 3/4 | +13.6% | -44.2% |
| High · Stream | 4/4 | -12.5% | -51.2% |

| Preset | Client arena at end, MiB | Bytes queued for mock upload, MiB | Candidate mesh visits | Instance visits |
| --- | ---: | ---: | ---: | ---: |
| Balanced | 32.25–32.25 | 896.10 → 895.95 | 641,972 | 1,606,703 |
| High | 33.38–33.38 | 939.80 → 939.65 | 910,915 | 5,355,932 |

Each cell is the mean motion CPU time in ms for one pair of rounds. The reference runs first in rounds 0 and 3. The candidate runs first in rounds 1 and 2. Round-to-round variation is part of this result.

| Preset | Round 0 | Round 1 | Round 2 | Round 3 |
| --- | ---: | ---: | ---: | ---: |
| Balanced | 9.31 → 4.92 (-47.2%) | 9.16 → 4.42 (-51.7%) | 9.10 → 6.26 (-31.2%) | 8.77 → 5.80 (-33.8%) |
| High | 11.61 → 7.49 (-35.5%) | 11.98 → 9.73 (-18.8%) | 11.98 → 7.25 (-39.5%) | 14.44 → 7.10 (-50.9%) |

## Same commit, WASM off → on

[toggle-balanced.json.gz](toggle-balanced.json.gz) · [toggle-high.json.gz](toggle-high.json.gz)

| Preset | Mean CPU, ms | P95 CPU | P99 CPU | Mean elapsed | P95 elapsed | P99 elapsed | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | 8.65 → 5.44 (-37.1%) | 16.46 → 9.98 | 39.82 → 21.73 | 8.70 → 5.46 (-37.3%) | 16.90 → 10.10 | 41.00 → 22.90 | 100 → 55 (-45.0%) |
| High | 12.09 → 7.46 (-38.3%) | 23.54 → 14.71 | 75.19 → 34.60 | 12.20 → 7.53 (-38.3%) | 23.80 → 15.00 | 77.00 → 36.40 | 159 → 83 (-47.8%) |

| Preset and task | n per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced · Turn | 2,880 | 9.34 → 5.84 (-37.4%) | 6.71 → 4.33 | 21.89 → 10.56 | 45.67 → 17.73 | 25 → 9 |
| Balanced · Walk | 4,320 | 7.72 → 4.33 (-43.9%) | 5.64 → 3.08 | 14.09 → 7.84 | 28.19 → 15.15 | 24 → 13 |
| Balanced · Cycle | 4,320 | 9.12 → 6.27 (-31.2%) | 5.92 → 3.93 | 14.99 → 11.23 | 66.78 → 35.22 | 51 → 33 |
| Balanced · Stream | 192 | 483.77 → 303.57 (-37.3%) | 138.94 → 84.54 | 2,752.77 → 1,732.58 | 4,205.54 → 3,106.15 | 169 → 140 |
| High · Turn | 2,880 | 13.23 → 7.55 (-42.9%) | 8.64 → 5.20 | 30.24 → 15.58 | 70.61 → 31.75 | 49 → 15 |
| High · Walk | 4,320 | 11.35 → 6.77 (-40.3%) | 7.54 → 4.52 | 21.01 → 15.03 | 47.48 → 30.96 | 45 → 23 |
| High · Cycle | 4,320 | 12.08 → 8.10 (-32.9%) | 7.73 → 5.08 | 20.97 → 14.00 | 112.38 → 47.86 | 65 → 45 |
| High · Stream | 192 | 636.54 → 344.75 (-45.8%) | 206.47 → 107.20 | 2,940.22 → 1,787.68 | 6,586.77 → 3,641.38 | 176 → 152 |

#### Balanced by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 11.78 → 7.42 (-37.0%) | 7.79 → 6.07 (-22.0%) | 9.20 → 7.05 (-23.4%) | 703.34 → 443.93 (-36.9%) |
| Lakeshore Path | 7.13 → 5.68 (-20.4%) | 5.53 → 3.42 (-38.1%) | 8.34 → 8.03 (-3.8%) | 577.56 → 334.67 (-42.1%) |
| Bascom Hill | 10.42 → 7.10 (-31.8%) | 9.73 → 3.23 (-66.8%) | 9.59 → 5.58 (-41.8%) | 462.14 → 294.00 (-36.4%) |
| State Street | 9.87 → 4.37 (-55.8%) | 7.46 → 4.62 (-38.2%) | 9.60 → 5.83 (-39.3%) | 496.82 → 271.09 (-45.4%) |
| Lake Mendota | 4.71 → 2.52 (-46.5%) | 4.82 → 3.05 (-36.8%) | 6.14 → 3.45 (-43.8%) | 238.52 → 170.11 (-28.7%) |
| University Avenue | 12.10 → 7.95 (-34.3%) | 10.97 → 5.60 (-49.0%) | 11.83 → 7.71 (-34.8%) | 424.27 → 307.59 (-27.5%) |

#### High by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 18.98 → 9.27 (-51.1%) | 9.11 → 9.25 (+1.5%) | 11.30 → 6.89 (-39.1%) | 988.69 → 500.53 (-49.4%) |
| Lakeshore Path | 12.77 → 7.94 (-37.9%) | 8.26 → 4.43 (-46.4%) | 13.74 → 9.52 (-30.7%) | 633.55 → 358.25 (-43.5%) |
| Bascom Hill | 15.43 → 9.74 (-36.9%) | 12.67 → 7.35 (-42.0%) | 11.79 → 9.00 (-23.7%) | 689.02 → 312.71 (-54.6%) |
| State Street | 11.58 → 6.44 (-44.3%) | 14.49 → 5.54 (-61.8%) | 12.24 → 6.47 (-47.2%) | 567.04 → 284.96 (-49.7%) |
| Lake Mendota | 7.22 → 3.58 (-50.4%) | 9.32 → 5.79 (-37.9%) | 9.99 → 8.09 (-19.0%) | 395.14 → 227.89 (-42.3%) |
| University Avenue | 13.38 → 8.30 (-37.9%) | 14.23 → 8.28 (-41.8%) | 13.42 → 8.65 (-35.5%) | 545.82 → 384.18 (-29.6%) |

#### Round-to-round variation

| Preset and task | Runs faster | Least reduction or largest increase | Largest reduction |
| --- | ---: | ---: | ---: |
| Balanced · Turn | 4/4 | -20.8% | -46.8% |
| Balanced · Walk | 4/4 | -30.3% | -52.6% |
| Balanced · Cycle | 3/4 | +1.4% | -42.9% |
| Balanced · Stream | 4/4 | -26.5% | -50.3% |
| High · Turn | 4/4 | -36.4% | -51.7% |
| High · Walk | 4/4 | -31.7% | -50.4% |
| High · Cycle | 4/4 | -25.1% | -38.8% |
| High · Stream | 4/4 | -36.1% | -51.5% |

| Preset | Client arena at end, MiB | Bytes queued for mock upload, MiB | Candidate mesh visits | Instance visits |
| --- | ---: | ---: | ---: | ---: |
| Balanced | 32.25–32.25 | 896.10 → 895.95 | 641,972 | 1,606,703 |
| High | 33.38–33.38 | 939.80 → 939.65 | 910,915 | 5,355,932 |

Each cell is the mean motion CPU time in ms for one pair of rounds. The reference runs first in rounds 0 and 3. The candidate runs first in rounds 1 and 2. Round-to-round variation is part of this result.

| Preset | Round 0 | Round 1 | Round 2 | Round 3 |
| --- | ---: | ---: | ---: | ---: |
| Balanced | 8.81 → 5.22 (-40.8%) | 7.95 → 5.71 (-28.2%) | 8.14 → 5.16 (-36.7%) | 9.68 → 5.67 (-41.4%) |
| High | 12.03 → 7.87 (-34.6%) | 12.42 → 7.42 (-40.3%) | 11.37 → 7.29 (-35.9%) | 12.55 → 7.28 (-42.0%) |

## District worker

One sweep replays a set of individual jobs serially. CPU covers the worker handler. Round trip includes communication with the page. Each side warms up before timing and checks typed arrays and metadata outside the timed loop. Values in the first row are totals per sweep. These figures cannot be added to the route figures or interpreted as page load time.

### main → PR

[base-worker.json.gz](base-worker.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 46 | 1,557.44 → 764.08 (-50.9%) | 1,496.47 → 711.61 | 2,000.16 → 1,079.96 | 1,701.84 → 927.25 (-45.5%) |
| Lake maps | 1 | 182.16 → 131.73 (-27.7%) | 155.33 → 98.48 | 342.26 → 311.88 | 214.85 → 207.79 (-3.3%) |
| Near buildings | 11 | 403.15 → 213.24 (-47.1%) | 371.36 → 195.02 | 770.78 → 362.64 | 438.02 → 239.05 (-45.4%) |
| Medium buildings | 10 | 46.08 → 40.57 (-12.0%) | 38.23 → 30.84 | 81.06 → 129.83 | 62.14 → 58.88 (-5.3%) |
| Near trees | 12 | 741.42 → 314.22 (-57.6%) | 676.86 → 296.04 | 1,251.52 → 515.86 | 782.81 → 345.34 (-55.9%) |
| Medium trees | 12 | 184.63 → 64.31 (-65.2%) | 161.69 → 62.33 | 404.39 → 90.19 | 204.01 → 76.20 (-62.6%) |

### WASM off → on

[toggle-worker.json.gz](toggle-worker.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 46 | 1,645.32 → 850.45 (-48.3%) | 1,675.46 → 714.88 | 2,721.18 → 2,121.59 | 1,827.95 → 982.41 (-46.3%) |
| Lake maps | 1 | 248.90 → 151.90 (-39.0%) | 180.27 → 115.22 | 673.54 → 326.24 | 289.71 → 198.86 (-31.4%) |
| Near buildings | 11 | 402.02 → 231.03 (-42.5%) | 297.39 → 190.82 | 815.45 → 532.39 | 452.47 → 254.43 (-43.8%) |
| Medium buildings | 10 | 42.52 → 34.37 (-19.2%) | 38.35 → 28.60 | 117.83 → 62.07 | 59.83 → 47.68 (-20.3%) |
| Near trees | 12 | 786.86 → 362.78 (-53.9%) | 751.33 → 321.46 | 1,101.61 → 1,044.24 | 841.01 → 399.31 (-52.5%) |
| Medium trees | 12 | 165.01 → 70.37 (-57.4%) | 152.79 → 61.82 | 458.71 → 157.41 | 184.93 → 82.13 (-55.6%) |

### Medium buildings in isolation, main → PR

[base-medium.json.gz](base-medium.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 10 | 41.91 → 33.47 (-20.1%) | 30.86 → 27.46 | 78.48 → 70.25 | 53.68 → 46.51 (-13.4%) |
| Medium buildings | 10 | 41.91 → 33.47 (-20.1%) | 30.86 → 27.46 | 78.48 → 70.25 | 53.68 → 46.51 (-13.4%) |

## Full renderer, main → PR

Both builds use the Balanced desktop preset at 384 × 216, without ray tracing. Each backend runs twice per build with six timed view turns at each of the six locations. Each location begins with a forced relocation and one additional warm frame. WebGL 2 waits for a pixel read and finish. WebGPU waits for submitted work after every frame. This removes normal pipelining. Fenced elapsed time includes the software renderer, queueing and synchronization. It is not GPU time. Serial frames/s is the reciprocal of mean fenced time. One slow observation can dominate the mean and P99 with only 72 frames per build.

The screenshots come from a separate render at the original heading. The hard comparison checks PNG bytes. Decoded RGBA differences and repeat captures of the same code are additional diagnostics. The repeated captures have half as many image pairs as the cross-build comparison.

| Renderer and stage | n per build | Mean, ms | P50 | P95 | P99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| WEBGL2 · Submit CPU | 72 | 68.16 → 69.64 (+2.2%) | 33.02 → 43.04 | 324.35 → 305.30 | 689.39 → 355.64 |
| WEBGL2 · Submit elapsed | 72 | 76.32 → 74.47 (-2.4%) | 34.10 → 40.70 | 355.20 → 369.90 | 762.90 → 436.30 |
| WEBGL2 · Fenced elapsed | 72 | 5,643.12 → 5,340.21 (-5.4%) | 4,894.80 → 4,376.30 | 12,578.70 → 11,152.20 | 16,183.60 → 12,716.50 |
| WEBGL2 · Relocation | 12 | 35,894.53 → 35,125.93 (-2.1%) | 28,783.70 → 28,620.60 | 81,364.30 → 74,608.60 | 81,364.30 → 74,608.60 |
| WEBGPU · Submit CPU | 72 | 58.80 → 45.17 (-23.2%) | 33.40 → 30.80 | 176.59 → 109.26 | 807.07 → 273.27 |
| WEBGPU · Submit elapsed | 72 | 61.71 → 49.81 (-19.3%) | 36.20 → 35.20 | 178.70 → 126.70 | 875.30 → 287.60 |
| WEBGPU · Fenced elapsed | 72 | 10,491.09 → 12,087.16 (+15.2%) | 10,146.20 → 10,566.50 | 18,961.90 → 27,934.50 | 22,384.10 → 32,188.30 |
| WEBGPU · Relocation | 12 | 42,362.70 → 45,969.55 (+8.5%) | 33,924.80 → 35,938.00 | 104,012.30 → 127,274.50 | 104,012.30 → 127,274.50 |

### Where submission time went

Both builds wrapped the same passes in trace marks. The last row is the union of recorded GC intervals on the render thread, measured in elapsed time. It can overlap other rows. Other CPU includes everything outside the measured passes.

| Backend · pass | Mean, ms | P50 | P95 | Max |
| --- | ---: | ---: | ---: | ---: |
| WEBGL2 · stream | 0.52 → 0.40 (-23.4%) | 0.17 → 0.18 | 2.15 → 1.91 | 7.50 → 3.21 |
| WEBGL2 · shadows | 0.21 → 0.08 (-63.6%) | 0.03 → 0.04 | 0.48 → 0.26 | 9.99 → 0.36 |
| WEBGL2 · mirror | 1.31 → 1.48 (+13.5%) | 0.12 → 0.11 | 5.33 → 9.33 | 37.62 → 34.74 |
| WEBGL2 · world | 22.89 → 26.16 (+14.3%) | 14.98 → 18.19 | 47.80 → 77.44 | 303.60 → 157.99 |
| WEBGL2 · other | 43.23 → 41.52 (-4.0%) | 15.77 → 18.29 | 169.48 → 153.17 | 566.47 → 321.37 |
| WEBGL2 · GC overlap | 10.57 → 11.99 (+13.5%) | 0.00 → 0.00 | 71.65 → 104.26 | 262.29 → 189.10 |
| WEBGPU · stream | 2.64 → 0.37 (-86.1%) | 0.18 → 0.24 | 1.37 → 1.24 | 170.21 → 2.46 |
| WEBGPU · shadows | 1.29 → 0.24 (-81.8%) | 0.10 → 0.11 | 0.67 → 0.79 | 80.80 → 2.48 |
| WEBGPU · world | 22.49 → 19.64 (-12.7%) | 17.25 → 14.27 | 70.49 → 35.44 | 144.79 → 216.30 |
| WEBGPU · finish | 0.80 → 1.24 (+55.8%) | 0.67 → 0.84 | 1.63 → 3.45 | 4.31 → 10.28 |
| WEBGPU · other | 31.58 → 23.68 (-25.0%) | 15.66 → 15.73 | 118.39 → 72.02 | 406.96 → 135.85 |
| WEBGPU · GC overlap | 3.75 → 3.49 (-7.1%) | 1.12 → 0.00 | 21.08 → 20.77 | 45.11 → 22.17 |

| Backend · build | Longest submit CPU, ms | Location / round / frame | Largest pass, ms | GC overlap, elapsed ms |
| --- | ---: | ---: | ---: | ---: |
| WEBGL2 · main | 689.39 | University Avenue / 2 / 2 | other 566.47 | 40.88 |
| WEBGL2 · PR | 355.64 | Terrace / 1 / 2 | other 321.37 | 114.36 |
| WEBGPU · main | 807.07 | Terrace / 2 / 4 | other 406.96 | 44.32 |
| WEBGPU · PR | 273.27 | State Street / 2 / 2 | world 216.30 | 0.00 |

## Screenshot repeatability

| Backend | Equal PNGs | Different pixels | Max channel difference | main repeat pixels | PR repeat pixels |
| --- | ---: | ---: | ---: | ---: | ---: |
| WEBGL2 | 6/12 | 166 / 995,328 | 9 | 54 / 497,664 | 77 / 497,664 |
| WEBGPU | 12/12 | 0 / 995,328 | 0 | 0 / 497,664 | 0 / 497,664 |

Per location, each cell gives changed pixels out of 82,944 / maximum absolute channel difference on the 8-bit scale. Both rounds are included in the raw data. The gallery below shows round one.

| Renderer | Build | Boot, s | Serial frames/s | Reported draws, mean | Triangles, mean | Max mesh cache, MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WEBGL2 | main | 29.90, 24.80 | 0.1772 | 249.8 | 536,860.0 | n/a |
| WEBGL2 | PR | 33.04, 35.98 | 0.1873 | 249.8 | 536,860.0 | n/a |
| WEBGPU | main | 413.94, 513.84 | 0.0953 | 240.1 | 543,194.2 | 66.20 |
| WEBGPU | PR | 442.46, 455.27 | 0.0827 | 240.1 | 543,194.2 | 66.26 |

Boot times include a fresh page on Vite, local assets and a local bus timetable. There are only two observations per build. The WebGPU mesh cache figures omit textures, render targets, driver allocations and other browser memory.

| Location | Round 1 | Round 2 | main vs main | PR vs PR |
| --- | ---: | ---: | ---: | ---: |
| WEBGL2 · Terrace | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · Lakeshore Path | 3 / 1 | 1 / 1 | 2 / 1 | 2 / 1 |
| WEBGL2 · Bascom Hill | 9 / 3 | 7 / 2 | 11 / 2 | 12 / 3 |
| WEBGL2 · State Street | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · Lake Mendota | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · University Avenue | 71 / 5 | 75 / 9 | 41 / 2 | 63 / 8 |
| WEBGPU · Terrace | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Lakeshore Path | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Bascom Hill | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · State Street | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Lake Mendota | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · University Avenue | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

[WEBGL2 frame timings](webgl2/frames.json.gz) · [Pixel counts](webgl2/pixels.json.gz)

[WEBGPU frame timings](webgpu/frames.json.gz) · [Pixel counts](webgpu/pixels.json.gz)

| Preset and location | main | PR |
| --- | ---: | ---: |
| WEBGL2 · Terrace | [![main Terrace](webgl2/main-0-terrace.png)](webgl2/main-0-terrace.png) | [![PR Terrace](webgl2/pr-0-terrace.png)](webgl2/pr-0-terrace.png) |
| WEBGL2 · Lakeshore Path | [![main Lakeshore Path](webgl2/main-0-lakeshore.png)](webgl2/main-0-lakeshore.png) | [![PR Lakeshore Path](webgl2/pr-0-lakeshore.png)](webgl2/pr-0-lakeshore.png) |
| WEBGL2 · Bascom Hill | [![main Bascom Hill](webgl2/main-0-bascom.png)](webgl2/main-0-bascom.png) | [![PR Bascom Hill](webgl2/pr-0-bascom.png)](webgl2/pr-0-bascom.png) |
| WEBGL2 · State Street | [![main State Street](webgl2/main-0-state.png)](webgl2/main-0-state.png) | [![PR State Street](webgl2/pr-0-state.png)](webgl2/pr-0-state.png) |
| WEBGL2 · Lake Mendota | [![main Lake Mendota](webgl2/main-0-mendota.png)](webgl2/main-0-mendota.png) | [![PR Lake Mendota](webgl2/pr-0-mendota.png)](webgl2/pr-0-mendota.png) |
| WEBGL2 · University Avenue | [![main University Avenue](webgl2/main-0-avenue.png)](webgl2/main-0-avenue.png) | [![PR University Avenue](webgl2/pr-0-avenue.png)](webgl2/pr-0-avenue.png) |
| WEBGPU · Terrace | [![main Terrace](webgpu/main-0-terrace.png)](webgpu/main-0-terrace.png) | [![PR Terrace](webgpu/pr-0-terrace.png)](webgpu/pr-0-terrace.png) |
| WEBGPU · Lakeshore Path | [![main Lakeshore Path](webgpu/main-0-lakeshore.png)](webgpu/main-0-lakeshore.png) | [![PR Lakeshore Path](webgpu/pr-0-lakeshore.png)](webgpu/pr-0-lakeshore.png) |
| WEBGPU · Bascom Hill | [![main Bascom Hill](webgpu/main-0-bascom.png)](webgpu/main-0-bascom.png) | [![PR Bascom Hill](webgpu/pr-0-bascom.png)](webgpu/pr-0-bascom.png) |
| WEBGPU · State Street | [![main State Street](webgpu/main-0-state.png)](webgpu/main-0-state.png) | [![PR State Street](webgpu/pr-0-state.png)](webgpu/pr-0-state.png) |
| WEBGPU · Lake Mendota | [![main Lake Mendota](webgpu/main-0-mendota.png)](webgpu/main-0-mendota.png) | [![PR Lake Mendota](webgpu/pr-0-mendota.png)](webgpu/pr-0-mendota.png) |
| WEBGPU · University Avenue | [![main University Avenue](webgpu/main-0-avenue.png)](webgpu/main-0-avenue.png) | [![PR University Avenue](webgpu/pr-0-avenue.png)](webgpu/pr-0-avenue.png) |

## Individual CPU workloads

Each row compares the corresponding JS and Rust operations in the same Chromium instance, including their input and output work. The reference and native outputs are checked before timing. The first group covers all kernel cases. The second group retests texture operations with more samples. One row may process a full batch of assets. Do not sum rows or convert these times to game FPS. Timing differences in very small workloads can be dominated by noise.

[kernels.json.gz](kernels.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `footprints` | 17 | 75.633 → 62.274 (-17.7%) | 95.445 → 387.151 | 76.600 → 62.200 |
| `roads` | 17 | 131.723 → 32.371 (-75.4%) | 421.232 → 54.724 | 132.000 → 32.300 |
| `props` | 17 | 132.769 → 112.094 (-15.6%) | 387.578 → 143.022 | 132.900 → 113.400 |
| `instances` | 17 | 10.863 → 1.608 (-85.2%) | 21.810 → 7.677 | 11.300 → 1.700 |
| `turf` | 17 | 1.214 → 1.081 (-11.0%) | 4.094 → 2.653 | 1.200 → 1.000 |
| `turf-near` | 17 | 5.641 → 2.381 (-57.8%) | 10.833 → 4.881 | 5.600 → 2.300 |
| `trees-near` | 17 | 53.402 → 9.132 (-82.9%) | 203.331 → 25.094 | 53.800 → 9.100 |
| `distant-shadow` | 17 | 25.305 → 24.908 (-1.6%) | 59.191 → 34.766 | 25.500 → 24.800 |
| `shrubs-1` | 17 | 79.582 → 65.993 (-17.1%) | 241.219 → 109.362 | 79.600 → 70.400 |
| `shrubs-2` | 17 | 224.164 → 209.805 (-6.4%) | 914.760 → 317.698 | 230.000 → 210.500 |
| `groundcover` | 17 | 110.231 → 46.767 (-57.6%) | 497.627 → 69.870 | 111.400 → 46.700 |
| `meadow-1` | 17 | 32.941 → 18.807 (-42.9%) | 58.051 → 34.870 | 32.900 → 18.800 |
| `meadow-2` | 17 | 45.766 → 28.457 (-37.8%) | 84.446 → 39.149 | 46.300 → 28.500 |
| `litter` | 17 | 133.471 → 77.892 (-41.6%) | 693.048 → 162.886 | 136.300 → 77.900 |
| `pockets` | 17 | 103.107 → 72.276 (-29.9%) | 450.362 → 336.822 | 103.300 → 71.000 |
| `path` | 17 | 15.300 → 12.913 (-15.6%) | 27.781 → 52.620 | 15.200 → 12.800 |
| `grass-field` | 17 | 4.757 → 4.860 (+2.2%) | 16.663 → 13.157 | 4.600 → 4.800 |
| `transpose-canopy-256` | 17 | 3.230 → 2.645 (-18.1%) | 14.259 → 12.924 | 3.200 → 2.600 |
| `transpose-natural-256` | 17 | 4.770 → 3.112 (-34.8%) | 8.496 → 9.222 | 4.700 → 2.900 |
| `transpose-perennials-256` | 17 | 0.403 → 0.313 (-22.3%) | 8.427 → 4.487 | 0.400 → 0.300 |
| `transpose-close-256` | 17 | 2.338 → 1.804 (-22.8%) | 5.114 → 3.769 | 2.200 → 1.800 |
| `transpose-canopy-512` | 17 | 11.441 → 7.191 (-37.1%) | 15.373 → 10.475 | 11.200 → 7.200 |
| `transpose-natural-512` | 17 | 9.744 → 6.445 (-33.9%) | 34.441 → 46.643 | 9.800 → 6.400 |
| `transpose-perennials-512` | 17 | 1.201 → 0.951 (-20.8%) | 1.344 → 1.728 | 1.200 → 1.000 |
| `transpose-close-512` | 17 | 9.529 → 9.439 (-0.9%) | 15.105 → 12.924 | 9.500 → 9.300 |
| `alpha-256` | 17 | 11.538 → 2.173 (-81.2%) | 21.613 → 4.866 | 11.500 → 2.100 |
| `canopy-sheet-256` | 17 | 25.724 → 12.923 (-49.8%) | 40.300 → 27.863 | 25.700 → 12.900 |
| `alpha-512` | 17 | 48.804 → 9.531 (-80.5%) | 60.356 → 15.028 | 48.700 → 9.500 |
| `canopy-sheet-512` | 17 | 95.922 → 52.388 (-45.4%) | 291.035 → 136.660 | 100.000 → 53.400 |
| `riding-courses` | 17 | 57.860 → 33.125 (-42.7%) | 87.953 → 153.880 | 67.300 → 33.100 |
| `light-list-terrace` | 17 | 2.567 → 0.526 (-79.5%) | 8.942 → 4.579 | 2.200 → 0.500 |
| `light-list-state` | 17 | 2.278 → 0.479 (-79.0%) | 7.649 → 2.179 | 2.200 → 0.500 |
| `lamps` | 17 | 126.826 → 115.169 (-9.2%) | 780.345 → 208.663 | 126.800 → 115.600 |
| `lighting` | 17 | 41.726 → 16.716 (-59.9%) | 63.561 → 51.888 | 41.800 → 16.700 |
| `tree-grid` | 17 | 21.174 → 16.570 (-21.7%) | 34.174 → 25.024 | 21.600 → 16.600 |
| `wall-grid` | 17 | 15.758 → 11.739 (-25.5%) | 24.199 → 17.297 | 15.800 → 11.600 |
| `district-terrace` | 17 | 1.690 → 0.990 (-41.4%) | 3.521 → 2.216 | 1.600 → 0.900 |
| `district-state` | 17 | 1.521 → 1.264 (-16.9%) | 3.464 → 4.696 | 1.500 → 1.100 |
| `district-bascom` | 17 | 0.606 → 0.516 (-14.9%) | 1.604 → 4.449 | 0.600 → 0.500 |
| `curbs-far` | 17 | 52.619 → 41.394 (-21.3%) | 73.848 → 58.627 | 52.500 → 41.400 |
| `curbs-near` | 17 | 134.207 → 110.985 (-17.3%) | 645.442 → 212.529 | 132.600 → 111.100 |
| `indoor-union` | 17 | 92.443 → 64.598 (-30.1%) | 525.756 → 147.891 | 92.700 → 64.500 |
| `upload-union` | 17 | 97.434 → 23.278 (-76.1%) | 577.675 → 44.576 | 97.500 → 23.200 |
| `indoor-gym` | 17 | 99.872 → 59.174 (-40.8%) | 437.398 → 181.640 | 100.600 → 63.900 |
| `upload-gym` | 17 | 58.703 → 11.435 (-80.5%) | 289.408 → 99.138 | 58.800 → 11.400 |
| `indoor-college` | 17 | 198.127 → 112.143 (-43.4%) | 515.418 → 856.257 | 200.300 → 112.100 |
| `upload-college` | 17 | 137.666 → 27.272 (-80.2%) | 435.702 → 93.112 | 137.900 → 27.000 |
| `indoor-upper` | 17 | 96.162 → 54.766 (-43.0%) | 146.321 → 80.921 | 98.300 → 54.800 |
| `upload-upper` | 17 | 59.217 → 8.649 (-85.4%) | 70.242 → 13.593 | 59.200 → 8.500 |
| `sparks-normal` | 17 | 8.489 → 1.913 (-77.5%) | 33.511 → 8.713 | 7.600 → 2.000 |
| `sparks-finale` | 17 | 28.668 → 12.669 (-55.8%) | 47.558 → 25.769 | 28.600 → 12.600 |
| `motion` | 17 | 14.461 → 7.980 (-44.8%) | 19.477 → 14.913 | 14.400 → 7.900 |
| `bus-drive` | 17 | 19.318 → 11.587 (-40.0%) | 28.412 → 16.013 | 19.100 → 11.500 |
| `bus-lines` | 17 | 87.066 → 38.006 (-56.3%) | 560.967 → 83.700 | 87.600 → 38.000 |
| `lake-compact` | 17 | 40.689 → 16.949 (-58.3%) | 430.864 → 24.096 | 40.400 → 16.900 |
| `woodland-simd-compact` | 17 | 15.164 → 13.105 (-13.6%) | 39.659 → 41.136 | 15.400 → 13.000 |
| `woodland-compact` | 17 | 10.388 → 12.512 (+20.4%) | 42.113 → 31.070 | 10.300 → 12.600 |
| `tissue-compact` | 17 | 12.876 → 10.117 (-21.4%) | 28.107 → 18.282 | 12.900 → 10.000 |
| `shoots-compact` | 17 | 28.206 → 15.964 (-43.4%) | 93.394 → 41.388 | 28.200 → 15.900 |
| `lake-full` | 17 | 88.906 → 52.622 (-40.8%) | 337.003 → 156.567 | 89.000 → 52.700 |
| `woodland-simd-full` | 17 | 53.740 → 38.308 (-28.7%) | 403.629 → 177.489 | 53.700 → 38.300 |
| `woodland-full` | 17 | 48.641 → 59.298 (+21.9%) | 488.381 → 186.036 | 48.600 → 59.100 |
| `tissue-full` | 17 | 62.967 → 49.597 (-21.2%) | 203.172 → 141.671 | 64.000 → 49.700 |
| `shoots-full` | 17 | 111.121 → 59.943 (-46.1%) | 326.592 → 246.111 | 111.400 → 59.900 |
| `terrain-0` | 17 | 35.829 → 6.303 (-82.4%) | 56.939 → 11.718 | 35.800 → 6.100 |
| `terrain-1` | 17 | 27.325 → 3.635 (-86.7%) | 959.672 → 52.941 | 27.800 → 3.500 |
| `terrain-2` | 17 | 8.992 → 1.604 (-82.2%) | 25.036 → 5.821 | 8.700 → 1.500 |
| `terrain-3` | 17 | 2.120 → 0.682 (-67.8%) | 4.149 → 1.553 | 2.100 → 0.700 |
| `terrain-morph` | 17 | 7.394 → 3.272 (-55.7%) | 10.782 → 12.974 | 7.300 → 3.200 |
| `shadows` | 17 | 12.957 → 7.998 (-38.3%) | 32.148 → 31.821 | 12.900 → 7.900 |
| `mesh-eye` | 17 | 206.549 → 25.602 (-87.6%) | 811.912 → 38.037 | 207.400 → 25.500 |
| `mesh-cutout` | 17 | 69.786 → 7.642 (-89.0%) | 1,034.867 → 27.899 | 78.000 → 7.500 |
| `panels-0` | 17 | 416.805 → 282.639 (-32.2%) | 1,044.977 → 721.525 | 417.200 → 282.600 |
| `panels-1` | 17 | 61.695 → 33.778 (-45.3%) | 128.141 → 945.023 | 63.000 → 36.100 |
| `panels-2` | 17 | 17.186 → 13.633 (-20.7%) | 88.682 → 41.396 | 17.200 → 15.600 |
| `near-broadleaf` | 17 | 210.102 → 94.503 (-55.0%) | 865.956 → 216.005 | 232.800 → 96.500 |
| `sprays-broadleaf` | 17 | 47.141 → 16.063 (-65.9%) | 74.391 → 31.704 | 49.700 → 16.000 |
| `near-mixed` | 17 | 602.751 → 271.790 (-54.9%) | 1,978.008 → 783.943 | 615.900 → 273.700 |
| `sprays-mixed` | 17 | 119.539 → 42.893 (-64.1%) | 290.311 → 333.386 | 134.100 → 42.800 |
| `near-shore` | 17 | 584.527 → 260.185 (-55.5%) | 1,248.945 → 1,296.287 | 598.300 → 262.100 |
| `sprays-shore` | 17 | 94.324 → 36.254 (-61.6%) | 497.324 → 97.324 | 97.600 → 37.600 |
| `ground-1-lakeshore` | 17 | 25.915 → 19.756 (-23.8%) | 77.058 → 226.006 | 25.900 → 19.600 |
| `ground-1-bascom` | 17 | 12.910 → 11.228 (-13.0%) | 23.834 → 25.008 | 12.800 → 11.200 |
| `ground-1-terrace` | 17 | 8.889 → 6.789 (-23.6%) | 11.630 → 8.706 | 8.900 → 6.800 |
| `ground-1-state` | 17 | 10.033 → 9.613 (-4.2%) | 167.128 → 61.857 | 10.200 → 9.400 |
| `ground-1-avenue` | 17 | 9.377 → 7.458 (-20.5%) | 17.669 → 10.859 | 9.200 → 7.300 |
| `ground-2-lakeshore` | 17 | 44.875 → 47.575 (+6.0%) | 424.077 → 111.003 | 44.900 → 46.800 |
| `ground-2-bascom` | 17 | 30.038 → 21.123 (-29.7%) | 68.828 → 31.612 | 29.900 → 20.800 |
| `ground-2-terrace` | 17 | 12.126 → 8.710 (-28.2%) | 23.884 → 11.056 | 12.300 → 8.600 |
| `ground-2-state` | 17 | 9.282 → 7.874 (-15.2%) | 18.704 → 9.508 | 9.300 → 7.800 |
| `ground-2-avenue` | 17 | 11.570 → 9.252 (-20.0%) | 15.397 → 13.162 | 11.400 → 9.000 |
| `grass` | 17 | 2.760 → 2.676 (-3.0%) | 5.414 → 7.953 | 2.700 → 2.700 |

[textures.json.gz](textures.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `woodland-simd-compact` | 51 | 14.306 → 15.052 (+5.2%) | 66.532 → 66.779 | 15.500 → 14.900 |
| `woodland-compact` | 51 | 17.302 → 12.936 (-25.2%) | 62.173 → 116.638 | 17.200 → 12.900 |
| `tissue-compact` | 51 | 16.994 → 14.072 (-17.2%) | 33.533 → 22.603 | 16.900 → 14.100 |
| `shoots-compact` | 51 | 24.908 → 15.106 (-39.4%) | 71.334 → 35.330 | 25.000 → 15.100 |
| `woodland-simd-full` | 51 | 66.836 → 55.816 (-16.5%) | 211.448 → 161.722 | 66.900 → 55.900 |
| `woodland-full` | 51 | 49.539 → 45.806 (-7.5%) | 176.783 → 194.054 | 49.700 → 45.800 |
| `tissue-full` | 51 | 56.703 → 42.489 (-25.1%) | 107.416 → 224.461 | 57.000 → 42.400 |
| `shoots-full` | 51 | 83.415 → 51.842 (-37.9%) | 300.299 → 117.705 | 83.400 → 51.900 |

## Sorting the WebGPU draw queue

These are CPU samples for sorting the existing opaque and transparent queues. The WebGPU traversal runs over the same full campus JS scene without issuing GPU commands. The input at each site covers eight headings. Each sample is the average over 80 queue pairs. Every item is checked against the JS order before timing. Small lists still use JS.

### Balanced

[sort-balanced.json.gz](sort-balanced.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `draw-terrace` | 51 | 0.028 → 0.012 (-56.6%) | 0.056 → 0.023 | 0.027 → 0.011 |
| `draw-lakeshore` | 51 | 0.034 → 0.014 (-58.2%) | 0.080 → 0.030 | 0.034 → 0.014 |
| `draw-bascom` | 51 | 0.028 → 0.011 (-60.2%) | 0.085 → 0.029 | 0.027 → 0.011 |
| `draw-state` | 51 | 0.031 → 0.012 (-61.7%) | 0.057 → 0.028 | 0.030 → 0.011 |
| `draw-mendota` | 51 | 0.017 → 0.0084 (-49.6%) | 0.036 → 0.024 | 0.016 → 0.0075 |
| `draw-avenue` | 51 | 0.031 → 0.0092 (-70.1%) | 0.060 → 0.047 | 0.030 → 0.0087 |

### High

[sort-high.json.gz](sort-high.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `draw-terrace` | 51 | 0.029 → 0.014 (-52.1%) | 0.045 → 0.024 | 0.029 → 0.014 |
| `draw-lakeshore` | 51 | 0.051 → 0.023 (-55.0%) | 0.090 → 0.056 | 0.049 → 0.023 |
| `draw-bascom` | 51 | 0.037 → 0.014 (-61.0%) | 0.066 → 0.026 | 0.036 → 0.014 |
| `draw-state` | 51 | 0.048 → 0.018 (-62.3%) | 0.120 → 0.039 | 0.050 → 0.018 |
| `draw-mendota` | 51 | 0.028 → 0.011 (-58.8%) | 0.057 → 0.023 | 0.026 → 0.011 |
| `draw-avenue` | 51 | 0.042 → 0.022 (-48.8%) | 0.079 → 0.052 | 0.041 → 0.021 |

## Geometry checks

[Raw building batch digests](blocks.json.gz) include all three LODs and the always-present dome. Each row compares the main JS builder with the candidate's Rust-backed builder. The comparison covers the ordered vertex attributes, indices, bounding sphere and street metadata. Each nonempty candidate batch must reach the Rust exporter.

| LOD | Batches | Rust batches | Vertices | Rust vertices |
| --- | ---: | ---: | ---: | ---: |
| 0 | 602 | 602 | 7,588,021 | 7,588,021 |
| 1 | 602 | 602 | 2,489,642 | 2,489,642 |
| 2 | 603 | 603 | 859,149 | 859,149 |
