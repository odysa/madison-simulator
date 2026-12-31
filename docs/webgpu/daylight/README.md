# Campus backend comparison

Chromium 156.0.8078.79 on Linux SwiftShader, 480 × 270, DPR 1, Auto (both tier 0), fall morning. One fresh launch per backend, WebGL2 first. WebGPU was rebuilt with the last material changes after the WebGL2 run. The WebGL2 bundle from 1298804 matched the one built from 5c53ff2 byte-for-byte after normalizing the embedded Git SHA. Two warm-up frames and five measured intervals per location. Each camera moved 0.8 m and turned 22°. Timing covers actual game submissions. Both runs reached the same recorded endpoints. Standalone lake and menu checks overlapped part of the WebGL2 run, so treat these as smoke results. Other processes, moving actors, shader compilation, time and scene streaming can affect the result. Neither identical pixels nor a physical GPU comparison. No hardware speedup is established.

[Raw intervals and counters](routes.json) · [Harness](../../webgpu-routes.md)

Each pair lists WebGL2 first and WebGPU second. At this sample count P95 and P99 both equal the maximum. Render wall time includes driver waits. Geometry refers to unique backing buffers, excluding textures and driver allocation. Draw counts come from Three and exclude raw WebGPU passes.

| Site | FPS | P95 / P99 ms | Render wall ms | GPU query ms | Draws | Geometry MiB | >50 ms |
|---|---|---|---|---|---|---|---|
| terrace | 0.43 / 0.64 | 3158.8 / 1985.5 | 57.14 / 75.54 | 1863.21 / n/a | 108.6 / 107.6 | 63.3 / 66.1 | 5 / 5 |
| lakeshore | 0.31 / 0.3 | 3818.3 / 6807.3 | 42.52 / 139.58 | 2947.68 / n/a | 153.4 / 154.2 | 53.2 / 55.7 | 5 / 5 |
| bascom | 0.25 / 0.47 | 4602.1 / 2691.8 | 57.36 / 108.6 | 3752.48 / n/a | 139.6 / 136.6 | 60.0 / 62.5 | 5 / 5 |
| state-street | 0.11 / 0.15 | 12757.8 / 7650.2 | 51.56 / 173.28 | 8708.22 / n/a | 182.8 / 181.2 | 78.7 / 80.8 | 5 / 5 |
| mendota | 0.44 / 0.44 | 2816.3 / 3366.8 | 32.92 / 60.14 | 2076.46 / n/a | 160.8 / 160.6 | 62.1 / 67.9 | 5 / 5 |

| Backend | Navigation to game | Play to game |
|---|---|---|
| webgl | 47.89 s | 40.36 s |
| webgpu | 34.32 s | 31.38 s |

| WebGL2 | WebGPU |
|---|---|
| ![terrace](webgl-terrace.png) | ![terrace](webgpu-terrace.png) |
| ![lakeshore](webgl-lakeshore.png) | ![lakeshore](webgpu-lakeshore.png) |
| ![bascom](webgl-bascom.png) | ![bascom](webgpu-bascom.png) |
| ![state-street](webgl-state-street.png) | ![state-street](webgpu-state-street.png) |
| ![mendota](webgl-mendota.png) | ![mendota](webgpu-mendota.png) |

## Extra storefront check

![State Street Brats](webgpu-brats-sign.png)

This sixth view only ran on WebGPU. It is excluded from the five-route comparison. The raw WebGPU record includes it under `supplementary`.

## Limits

Both runs used Chromium's CPU rasterizer. GPU timers were unavailable on WebGPU. The five intervals at each stop include initial streaming and shader work. They cannot establish steady-state performance or a hardware speedup. Validate Balanced and High separately on physical devices. Tier zero does not exercise the high-tier planar reflection pass. Both shadow cascades are enabled, but the WebGPU near filter still lacks the main branch’s high-tier foliage penumbra, and some window reflections lack BVH hits.

## WebGPU follow-up

[Original intervals before the spatial resolve and fallen leaf changes](before-edges.json). Both passes use the same route settings. The earlier run used commit 1403ace and the later one used 5c53ff2. Runs were sequential, with no repeated trials. Differences include timing noise and streaming variability.

| Stop | Earlier FPS | Later FPS | Earlier P95 ms | Later P95 ms |
|---|---|---|---|---|
| terrace | 0.62 | 0.64 | 2455.9 | 1985.5 |
| lakeshore | 0.43 | 0.3 | 3902.8 | 6807.3 |
| bascom | 0.56 | 0.47 | 2286.3 | 2691.8 |
| state-street | 0.17 | 0.15 | 7847.7 | 7650.2 |
| mendota | 0.41 | 0.44 | 4136.4 | 3366.8 |

| Before | With edge resolve and leaf shading |
|---|---|
| ![terrace earlier](before-webgpu-terrace.png) | ![terrace later](webgpu-terrace.png) |
| ![lakeshore earlier](before-webgpu-lakeshore.png) | ![lakeshore later](webgpu-lakeshore.png) |
| ![state-street earlier](before-webgpu-state-street.png) | ![state-street later](webgpu-state-street.png) |

### Review notes

- The tree well no longer shows a green patch. Terrace paving and planter stone now have separate finishes. Chair edges still differ.
- The fallen leaves on Lakeshore Path are less bright. The fifth interval there was 6,807.3 ms, up from 3,902.8 ms. Mean draws were similar at 154.2 and 154.0. The trace does not isolate the cause.
- Bascom Hill window contrast, foliage silhouettes, shadows and the lake wave pattern remain visibly different. Moving actors and boats were not synchronized.
- The entire 25-interval sample per backend exceeded 50 ms on this software adapter. Do not use it to predict Apple Silicon, Arc, NVIDIA or phone performance.
