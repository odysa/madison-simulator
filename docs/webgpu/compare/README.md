# Campus backend comparison

This exploratory capture used the integrated branch before the final motion-dependent history weighting, detail filter and activity fixes. A separate activity build overlapped part of the WebGPU run on the shared host.

Chromium 156.0.8078.79 on Linux SwiftShader, 480 × 270, DPR 1, Auto (both tier 0), fall morning. One fresh launch per backend, WebGPU first. Two warm-up frames and five measured intervals per location. Each camera moved 0.8 m and turned 22°. Timing covers actual game submissions. Both runs reached the same recorded endpoints. Other processes, moving actors, shader compilation, time and scene streaming can affect the result. Neither identical pixels nor a physical GPU comparison. No hardware speedup is established.

[Raw intervals and counters](routes.json) · [Harness](../../webgpu-routes.md)

Each pair lists WebGL2 first and WebGPU second. At this sample count P95 and P99 both equal the maximum. Render wall time includes driver waits. Geometry refers to unique backing buffers, excluding textures and driver allocation. Draw counts come from Three and exclude raw WebGPU passes.

| Site | FPS | P95 / P99 ms | Render wall ms | Draws | Geometry MiB | >50 ms |
|---|---|---|---|---|---|---|
| terrace | 0.44 / 0.96 | 2719.1 / 1432.1 | 84.18 / 173.78 | 109.6 / 108.6 | 63.4 / 66.3 | 5 / 5 |
| lakeshore | 0.38 / 0.49 | 5089.2 / 3139.6 | 49.46 / 90.08 | 153.4 / 154 | 53.4 / 55.8 | 5 / 5 |
| bascom | 0.37 / 0.49 | 3524.2 / 2623.9 | 88.34 / 185.06 | 139.6 / 137 | 60.0 / 62.5 | 5 / 5 |
| state-street | 0.12 / 0.22 | 10949.6 / 5519.7 | 138.66 / 146.12 | 182.8 / 181.2 | 78.4 / 80.8 | 5 / 5 |
| mendota | 0.56 / 0.49 | 2496.2 / 3012.8 | 49.52 / 126.56 | 160.8 / 160.6 | 62.1 / 64.6 | 5 / 5 |

| Backend | Navigation to game | Play to game |
|---|---|---|
| webgl | 39.58 s | 33.54 s |
| webgpu | 35.77 s | 32.10 s |

| WebGL2 | WebGPU |
|---|---|
| ![terrace](webgl-terrace.png) | ![terrace](webgpu-terrace.png) |
| ![lakeshore](webgl-lakeshore.png) | ![lakeshore](webgpu-lakeshore.png) |
| ![bascom](webgl-bascom.png) | ![bascom](webgpu-bascom.png) |
| ![state-street](webgl-state-street.png) | ![state-street](webgpu-state-street.png) |
| ![mendota](webgl-mendota.png) | ![mendota](webgpu-mendota.png) |
