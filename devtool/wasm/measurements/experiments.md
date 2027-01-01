# CPU experiments before the final run

These were exploratory runs using Chromium 156.0.8078.79 on the Linux host. The code was still being edited. SHA fields in the raw files identify the **parent checkout**, not a reproducible snapshot of the uncommitted experiments. They explain which directions were kept. Use [the pinned runs](tables.md) for the release candidate. All time pairs go from JS to WASM.

## Tree queries, grass and facade batches

These trials ran before the final sweep. The tree and panel prototypes used a working tree based on `29d8478`. The sparse groundcover trial was based on `2c93b4c`. Timings include the JS bridge. The tree index is populated separately. Its construction time belongs to startup, so the isolated lookup result alone cannot establish a load-time improvement. The query workload contains 2,879 lookups. The groundcover workload contains 145 cells, with 139 using the fast path. It includes the JS handling of site-specific exceptions.

[probe-tree-results.json.gz](probe-tree-results.json.gz) · [probe-panel-results.json.gz](probe-panel-results.json.gz) · [probe-grass-replay.json.gz](probe-grass-replay.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `trees-near` | 35 | 78.701 → 9.036 (-88.5%) | 137.118 → 15.651 | 78.600 → 9.000 |
| `meadow-1` | 35 | 35.012 → 21.370 (-39.0%) | 62.413 → 42.062 | 35.500 → 21.300 |
| `meadow-2` | 35 | 51.109 → 33.002 (-35.4%) | 90.423 → 46.615 | 52.300 → 33.000 |
| `litter` | 35 | 137.635 → 57.333 (-58.3%) | 374.042 → 128.292 | 139.500 → 57.900 |
| `pockets` | 35 | 104.916 → 79.586 (-24.1%) | 220.390 → 134.069 | 108.200 → 81.400 |
| `distant-shadow` | 17 | 22.086 → 20.484 (-7.3%) | 97.293 → 37.153 | 22.000 → 20.400 |
| `shrubs-1` | 17 | 113.393 → 83.361 (-26.5%) | 210.785 → 429.715 | 113.500 → 85.300 |
| `shrubs-2` | 17 | 258.693 → 199.289 (-23.0%) | 444.882 → 351.437 | 259.200 → 201.700 |
| `panels-0` | 17 | 235.945 → 201.824 (-14.5%) | 614.355 → 571.812 | 236.800 → 201.700 |
| `panels-1` | 17 | 44.720 → 33.773 (-24.5%) | 254.098 → 156.266 | 45.400 → 37.000 |
| `panels-2` | 17 | 11.935 → 8.761 (-26.6%) | 27.616 → 30.197 | 12.000 → 8.700 |
| `groundcover` | 47 | 109.672 → 45.195 (-58.8%) | 154.470 → 72.029 | 111.300 → 45.300 |

## Discarded experiment with per-mesh frustum tests

This prototype packed a sphere and a 4 × 4 transform into 20 f64 values per mesh, then copied back depth and visibility. It tested the eye, mirror and shadow lists against the existing JS frustum and object-depth tests. A separate sort-only trial used a copy of the eye list. All object references, depths and order were checked before timing. A sample covers 12 repetitions per view and the reported times are per repetition. There are 31 paired samples per row. No frames were submitted to the GPU.

Batching frustum tests this way took more median CPU time in all 18 camera cases. No per-object WASM frustum test was added to the game. The separate sort trial motivated [the production queue test](tables.md#sorting-the-webgpu-draw-queue), which exercises both opaque and transparent lists and retains JS below the crossover.

[probe-draw-results.json.gz](probe-draw-results.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `eye-terrace` | 31 | 0.606 → 0.692 (+14.1%) | 1.988 → 2.940 | 0.608 → 0.625 |
| `mirror-terrace` | 31 | 0.225 → 0.275 (+22.6%) | 0.553 → 0.894 | 0.225 → 0.267 |
| `shadow-terrace` | 31 | 0.177 → 0.261 (+47.7%) | 0.459 → 0.490 | 0.183 → 0.250 |
| `sort-terrace` | 31 | 0.013 → 0.012 (-6.5%) | 0.138 → 0.126 | 0.017 → 0.0083 |
| `eye-lakeshore` | 31 | 0.345 → 0.434 (+25.9%) | 1.005 → 1.198 | 0.342 → 0.425 |
| `mirror-lakeshore` | 31 | 0.260 → 0.293 (+12.8%) | 0.432 → 0.742 | 0.250 → 0.292 |
| `shadow-lakeshore` | 31 | 0.334 → 0.417 (+24.7%) | 1.580 → 0.935 | 0.333 → 0.408 |
| `sort-lakeshore` | 31 | 0.060 → 0.027 (-55.2%) | 0.247 → 0.089 | 0.058 → 0.033 |
| `eye-bascom` | 31 | 0.254 → 0.316 (+24.5%) | 0.462 → 0.625 | 0.242 → 0.308 |
| `mirror-bascom` | 31 | 0.326 → 0.455 (+39.5%) | 3.227 → 3.222 | 0.317 → 0.450 |
| `shadow-bascom` | 31 | 0.289 → 0.404 (+40.1%) | 0.501 → 1.431 | 0.275 → 0.367 |
| `sort-bascom` | 31 | 0.056 → 0.017 (-69.4%) | 0.179 → 0.083 | 0.058 → 0.017 |
| `eye-state` | 31 | 0.295 → 0.341 (+15.5%) | 0.550 → 0.630 | 0.292 → 0.325 |
| `mirror-state` | 31 | 0.328 → 0.355 (+8.1%) | 0.856 → 0.571 | 0.325 → 0.358 |
| `shadow-state` | 31 | 0.220 → 0.257 (+16.7%) | 0.612 → 0.479 | 0.217 → 0.258 |
| `sort-state` | 31 | 0.038 → 0.015 (-60.9%) | 0.210 → 0.032 | 0.033 → 0.017 |
| `eye-mendota` | 31 | 0.180 → 0.196 (+9.1%) | 0.289 → 0.472 | 0.175 → 0.192 |
| `mirror-mendota` | 31 | 0.186 → 0.250 (+34.9%) | 0.515 → 0.538 | 0.175 → 0.250 |
| `shadow-mendota` | 31 | 0.188 → 0.205 (+8.6%) | 0.390 → 0.481 | 0.183 → 0.200 |
| `sort-mendota` | 31 | 0.041 → 0.013 (-68.1%) | 0.126 → 0.069 | 0.042 → 0.017 |
| `eye-avenue` | 31 | 0.350 → 0.378 (+8.2%) | 1.272 → 2.029 | 0.342 → 0.375 |
| `mirror-avenue` | 31 | 0.439 → 0.494 (+12.4%) | 1.186 → 1.533 | 0.425 → 0.483 |
| `shadow-avenue` | 31 | 0.259 → 0.352 (+35.8%) | 1.184 → 1.217 | 0.250 → 0.342 |
| `sort-avenue` | 31 | 0.087 → 0.018 (-78.8%) | 0.279 → 0.248 | 0.083 → 0.017 |

## Where the CPU samples led

In an exploratory High preset Chromium profile we sampled JavaScript stacks at a requested 300 µs interval. Data below are unweighted samples at the top of the stack, not durations or percentages of frame time. The scripted game used synchronous streaming and texture jobs, six camera positions and a mock upload device. The profile includes relocation. It omits final drawing. A call to a DOM API or a native typed-array copy can show up in the JS wrapper. Counts may also vary between runs. They are useful for finding code to investigate, not for timing the final build.

| Workload | Top call sites in the game source (self samples) | Samples across all stacks |
| --- | ---: | ---: |
| Boot | `atlas-pixels.js` copy (6,655), `woodland.js` woodlandTexture (1,137), `atlas-kernel.js` atlasTiles (814), `mesh.js` v (361), `geo.js` assemble (241) | 26,965 |
| Stream | `spray-batch.js` attribute (1,088), `panel-batch.js` expand (575), `ground.js` splat (549), `mesh.js` quad (457), `geo.js` near (374) | 28,301 |
| Turn | `spray-batch.js` attribute (919), `panel-batch.js` expand (788), `native-mesh.js` mesh (641), `native-mesh.js` entry (477), `mesh-kernel.js` copy (476) | 31,487 |
| Walk | `spray-batch.js` standMesh (649), `panel-batch.js` expand (645), `native-mesh.js` mesh (555), `ground.js` splat (387), `spray-batch.js` attribute (360) | 30,400 |
| Bike | `native-mesh.js` mesh (690), `spray-batch.js` attribute (592), `panel-batch.js` expand (591), `spray-batch.js` standMesh (516), `ground.js` splat (455) | 34,659 |

[probe-game-profile.json.gz](probe-game-profile.json.gz)

- Atlas loading calls Canvas image drawing and pixel readback. The fused tile and alpha conversion can run in Rust SIMD. The browser owns the image decoder and Canvas. Using typed arrays across this boundary still has a cost.
- In the cycling profile, `splat` had 3,583 inclusive samples. Of these, 940 came through `fillRect`, 349 through `getContext` and 278 through `stroke`. Rasterizing different shapes in software would change the coverage and antialiasing of pavement, grass and paths.
- Tree and facade construction use Rust for expansion, packed attributes and geometry calculations. Creating Three.js objects and giving them independent arrays stays in JS. Exporting live views into a resizable WASM heap would invalidate the scene on memory growth. Workers need separate transferable buffers.
- Mesh and instance preparation have Rust batches. Buffer creation, cache identity, queue writes and command encoding stay in the browser graphics API. Reducing their cost needs a change to resource lifetime or submission, not an extra per-object bridge.
- DOM events, live gameplay state, networking and dynamic contact with vehicles use JS. Numeric route, ground and visibility batches can cross the boundary without moving ownership of the game or changing the multiplayer format.
