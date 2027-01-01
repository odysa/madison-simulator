# Initial full renderer replay

These runs precede the final round of optimization. Compare `174c319` and `29d8478` in Chromium 156.0.8078.79 with SwiftShader. Both use the Balanced preset at 384 × 216. The [main report](README.md) covers scope, settings and limitations. Serial waits remove normal pipelining. Software rendering is highly sensitive to host load.

## Times in milliseconds

The WebGL 2 pilot includes an 828 ms render-thread sample at University Avenue in round one. That sample remains in the mean and tail statistics. Median and mean moved in opposite directions. There is no claim of a WebGL 2 frame-rate improvement.

| Renderer and stage | n per build | Mean, ms | P50 | P95 | P99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| WEBGL2 · Submit CPU | 72 | 54.93 → 67.68 (+23.2%) | 43.41 → 41.69 | 150.24 → 217.90 | 203.93 → 827.86 |
| WEBGL2 · Submit elapsed | 72 | 56.53 → 70.76 (+25.2%) | 44.30 → 42.90 | 154.80 → 228.00 | 237.40 → 895.50 |
| WEBGL2 · Fenced elapsed | 72 | 4,165.18 → 4,299.52 (+3.2%) | 3,591.50 → 3,299.60 | 7,517.50 → 9,751.00 | 11,519.10 → 14,743.10 |
| WEBGL2 · Relocation | 12 | 33,704.62 → 32,416.75 (-3.8%) | 22,553.00 → 24,405.70 | 86,618.70 → 86,408.40 | 86,618.70 → 86,408.40 |
| WEBGPU · Submit CPU | 72 | 49.96 → 35.01 (-29.9%) | 29.29 → 27.36 | 120.66 → 96.57 | 630.01 → 162.91 |
| WEBGPU · Submit elapsed | 72 | 51.64 → 36.01 (-30.3%) | 30.50 → 28.80 | 118.40 → 95.10 | 607.20 → 169.10 |
| WEBGPU · Fenced elapsed | 72 | 9,332.92 → 9,288.23 (-0.5%) | 8,678.40 → 8,763.30 | 16,530.70 → 19,482.90 | 24,026.90 → 25,879.50 |
| WEBGPU · Relocation | 12 | 36,837.10 → 35,520.98 (-3.6%) | 29,696.50 → 28,246.20 | 90,342.40 → 101,118.10 | 90,342.40 → 101,118.10 |

## Counts and repeatability

The following two tables show the environment, then changes in RGBA pixels, reported as changed pixels out of 82,944 / largest absolute 8-bit channel difference. The last two columns compare different runs of the **same** code. A nonzero pair is not an exact match. Main and PR each change slightly between runs. That alone cannot establish the cause of a cross-build difference.

| Renderer | Build | Boot, s | Serial frames/s | Reported draws, mean | Triangles, mean | Max mesh cache, MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WEBGL2 | main | 19.59, 27.34 | 0.2401 | 247.2 | 528,204.6 | n/a |
| WEBGL2 | PR | 31.94, 25.49 | 0.2326 | 247.2 | 528,204.6 | n/a |
| WEBGPU | main | 368.45, 362.19 | 0.1071 | 237.4 | 534,564.5 | 61.59 |
| WEBGPU | PR | 323.47, 302.89 | 0.1077 | 237.4 | 534,564.5 | 61.66 |

Boot times include a fresh page on Vite, local assets and a local bus timetable. There are only two observations per build. The WebGPU mesh cache figures omit textures, render targets, driver allocations and other browser memory.

| Location | Round 1 | Round 2 | main vs main | PR vs PR |
| --- | ---: | ---: | ---: | ---: |
| WEBGL2 · Terrace | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · Lakeshore Path | 0 / 0 | 37 / 2 | 2 / 1 | 35 / 2 |
| WEBGL2 · Bascom Hill | 19 / 2 | 13 / 2 | 16 / 2 | 17 / 2 |
| WEBGL2 · State Street | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · Lake Mendota | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGL2 · University Avenue | 46 / 2 | 40 / 2 | 31 / 4 | 27 / 3 |
| WEBGPU · Terrace | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Lakeshore Path | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Bascom Hill | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · State Street | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · Lake Mendota | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| WEBGPU · University Avenue | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

[WEBGL2 frame timings](early-webgl2/frames.json.gz) · [Pixel counts](early-webgl2/pixels.json.gz)

[WEBGPU frame timings](early-webgpu/frames.json.gz) · [Pixel counts](early-webgpu/pixels.json.gz)
