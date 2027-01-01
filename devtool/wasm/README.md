# Madverse WebAssembly experiment

This is an isolated developer tool built against Madverse main at `e7cd322394c7770408c8bf147f3ec1169202ffcb`. It keeps the original browser renderer, geometry budgets, materials and multiplayer code. Production includes static ray selection, packing and BVH construction in the ray worker, terrain, lake maps and architectural partitions in the district worker and shared client kernels on the main thread. This lab keeps an explicit JS baseline and separate selectable WASM builds.

## Try it locally

Use Node 24, the repository's npm dependencies, Chromium and a recent Rust toolchain. The experiments here used Rust 1.101.0 and Node 24.22.3. Run from the root of a Madverse checkout containing this directory. The lab requires its own builds in `devtool/wasm/dist/`. To rebuild from source, run all four commands.

```sh
npm ci
rustup target add wasm32-unknown-unknown
node devtool/wasm/build.mjs
node devtool/wasm/live.mjs
```

The loopback server prints the actual port. The default port is 5189. Open these paths on that server.

| Path | Purpose |
| --- | --- |
| `/?renderer=webgl2&wasm=off&rt=on` | Original JS calculations with ray tracing enabled |
| `/?renderer=webgl2&wasm=bvh&rt=on` | Use Rust only in the static ray Worker. Recommended first trial |
| `/?renderer=webgl2&wasm=auto&rt=on` | Use Rust for all three kernels |
| `/?renderer=webgl2&wasm=simd&rt=on` | Request the SIMD module explicitly |
| `/?renderer=webgl2&wasm=scalar&rt=on` | Request the scalar module explicitly |
| `/devtool/wasm/` | Run a four-way CPU replay in the browser and download elapsed samples |

Omitting the parameter or specifying `off` leaves WASM unloaded. The `auto` and `bvh` options try SIMD, then scalar, then JS if loading or compilation fails. A failed forced module reverts directly to JS. This fallback covers startup. Unexpected runtime errors during a kernel call are surfaced by the experiment. Both modules are required for the four-way benchmark. `window.wasmLab` shows the active module. In the game, check `window.tour.game.rays.stats.wasmKind` after the ray field is ready. Outside the experimental server, `?wasm=off` disables both WASM paths. Use `?selection=off` to isolate the old ray selector with the SIMD tree.

## Reproduce the comparison

Browser commands use `/usr/bin/chromium` by default. Set `CHROME` to a Chromium executable on other systems. For example, on macOS use `export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`. Run the measurements sequentially. Use `--smoke` for a short wiring check and keep smoke outputs separate.

```sh
node devtool/wasm/test.mjs --full
node devtool/wasm/fallback.mjs
ROUNDS=32 TAG=cpu-first node devtool/wasm/run.mjs --cpu
RAY_ROUNDS=16 TAG=ray-first node devtool/wasm/run.mjs --rays
ROUNDS=32 RAY_ROUNDS=16 TAG=repeat node devtool/wasm/run.mjs
ROUNDS=24 TAG=ground-first node devtool/wasm/run.mjs --ground
ROUNDS=24 TAG=ground-repeat node devtool/wasm/run.mjs --ground
RAY_ROUNDS=16 TAG=transfer-first node devtool/wasm/run.mjs --transfer
RAY_ROUNDS=16 TAG=transfer-repeat node devtool/wasm/run.mjs --transfer
node devtool/wasm/scene.mjs
node devtool/wasm/game-tests.mjs ray-stream
WIDTH=384 HEIGHT=216 FRAMES=3 node devtool/wasm/game-tests.mjs ray-motion
RAY_ROUNDS=12 TAG=ready-first node devtool/wasm/ready.mjs
RAY_ROUNDS=12 TAG=ready-repeat node devtool/wasm/ready.mjs
node devtool/wasm/report.mjs cpu-first.json ray-first.json repeat.json ground-first.json ground-repeat.json transfer-first.json transfer-repeat.json ready-first.json ready-repeat.json
```

The report processor reads the listed Chromium JSON files in `devtool/wasm/results/`. It includes optional `checks.json`, `fallback.json`, `frames.json` and matching PNGs when present. The resulting `report.html` works offline. `summary.json` retains aggregate measurements and individual pass medians. Raw samples are in the input JSON files. Keep each comparison on the same source revision, CPU and Chromium build. The report rejects mismatched environments and differing Worker workloads. The browser GUI only records elapsed times. The CLI additionally requires Chromium with per-thread CPU timestamps in the trace.

## What is being measured

- **Terrain.** The bridge copies the finished Int16 survey once, computes grids, normals, UVs, indices, perimeter skirts and the early depth flag in Rust, then copies the resulting typed arrays into Three.js-owned buffers. The original JS sampler handles special grades near the waterfront, summit and Henry extension. A pure JS control preallocates typed arrays, reuses edge normals and bypasses special-grade tests on ordinary tiles.
- **Ground construction.** Replay the Balanced ground rings at twelve viewpoints before and after a 32 m eastward move. Build the changed tiles through the game's `buildGround`, including Canvas drawing calls, material creation and trail masks. Compare every mesh, ground texture byte and material define before timing. Resource retirement, GPU uploads and final draws are outside this clock. Increments in the position are a deterministic workload, not a recorded player's trajectory.
- **Sidewalks.** Retain the original road search, ordering, 512 × 512 texture, rolling update and 8 m threshold. Rust paints the changed rectangles from cached segment data. Include input gathering and copying the painted pixels back. The JS control caches the same segment records. The roads and survey are assumed to be immutable after world preparation.
- **Ray field.** Keep candidate selection, material packing, moving actors, vehicle refits, shader code and the texture format in JS. Rust replaces the static 10-bin SAH BVH construction inside the existing Worker. Measure the build alone and the enclosing `buildField` separately. The latter includes the former. A JS control reuses temporary arrays. Both WASM timings include copying selected triangles into linear memory and copying the packed result out to a transferable buffer.
- **Worker round trip.** The kernel replay uses campus subsets generated with the game's building, tree, terrain, Terrace and geometry collectors. The core comparison holds 32 extra atlas rows fixed across all implementations. The transfer replay switches to the game's quality-specific moving-geometry reservation, worker cache and texture padding. It measures a warm postMessage until the response arrives, both with all input geometry transferred and with cached geometry. It excludes gathering the scene and preparing transferable buffers.
- **In-game readiness.** A separate replay freezes a fully loaded scene and forces a rebuild at the same viewpoint. Time begins just before `RayWorld.update(true)` and ends after `RayWorld.ready()`. Every iteration checks the complete CPU-side atlas against JS, including the moving geometry. A cleared known-geometry set forces fresh collection. The cached case still rebuilds the structure. This test disables final drawing like the project's ray-stream test. It measures how soon the field can be used for drawing, without GPU completion or frame scheduling.
- **Correctness.** Node checks the whole streaming grid at all four LODs, including empty and fallback tiles. Browser tests cover selected terrain positions, walk patches, duplicate triangles, empty trees and real scene inputs. For pixel comparisons, first require two original fixed-camera frames to match, then replace the ground data, sidewalk field and Worker output. Compare all four channels for every pixel and save the two images. The three low-resolution software-rendered views do not establish parity across every GPU or scene.

## Timing and interpretation

The harness alternates the order and reverses every cycle. It excludes three warm-up rounds for the terrain and sidewalk replays and two for the other cases. Percentiles use nearest rank over all recorded samples without dropping outliers. For batched work each sample is a round's total divided by its operation count. Those percentiles describe batches. A Worker sample is a single rebuild. Asynchronous readiness and messaging use elapsed time only.

The CLI uses matching `blink.user_timing` marks on one Chromium process and thread per synchronous measurement. It checks both trace timestamps and fails on missing CPU clocks. Thread time excludes time descheduled and work performed by other threads. Elapsed times can be noisy on shared machines. Initialization records elapsed time for fresh instances of a compiled module, including height copy and the walk lookup table. It excludes download and compilation. Linear memory capacities are separate from JS allocations, process RSS and GPU memory.

`dist/` contains the two Rust binaries and generated JS fixtures with narrow function substitutions. `live.mjs` applies only in-memory replacements for a separate Vite server. If the game changes, rebuild and review the replacement checks, special grading bounds and streamed job rules before reusing this lab. No release integration, new backend protocol, GPU acceleration claim or FPS forecast is implied.

## Game integration

Use the toolchain above. Regenerate the checked-in modules after editing the Rust sources. Regular site and offline builds use the embedded modules directly.

```sh
node scripts/build-ray-wasm.mjs
node scripts/build-terrain-wasm.mjs
node scripts/build-walk-wasm.mjs
node tests/walk-surface.mjs
node tests/ray-kernel.mjs
node tests/terrain-worker.mjs --full
node devtool/wasm/build.mjs
node devtool/wasm/run.mjs --walk
node tests/surface-wasm.mjs --bench
node tests/forest-wasm.mjs --bench
node tests/canopy-wasm.mjs --bench
node tests/partition-wasm.mjs --bench
node tests/motion-wasm.mjs --bench
node devtool/wasm/selection-test.mjs
node devtool/wasm/terrain-replay.mjs
```

Run each benchmark separately. The selection check measures a complete worker round trip with and without geometry replacement. It checks every returned atlas word against JavaScript selection with the SIMD tree. The terrain check replays twelve 32 m eastbound segments in Balanced mode, with accelerated movement and no waiting for worker readiness. It compares ground attributes, indices, clip flags, material defines and texture pixels during warmup. Its route CPU samples include scheduling, ground construction and disposal on the main thread. They exclude worker CPU time, other district construction and GPU draws. Neither test measures FPS. Raw samples go to `results/selection.json` and `results/terrain-replay.json`.

### Browser A/B controls

Use the regular Vite app or a preview build. The separate lab server overrides the production selectors for its own controls.

| Query | Effect |
| --- | --- |
| `?wasm=off` | Use the JavaScript reference for the client, district worker and ray worker |
| `?wasm=all` | Also enable the experimental Temin Path field, grass tint and woodland alpha pass |
| `?pathWasm=on`, `?lawnWasm=on`, `?woodlandWasm=on` | Enable each experimental path independently |
| `?forestWasm=off`, `?motionWasm=off`, `?walkWasm=off` | Disable distant tree packing, dynamic reflection refits or pavement respectively |
| `?panelWasm=off` | Disable facade expansion in the client and district worker while keeping subdivision enabled |
| `?sprayWasm=off` | Disable mid-distance crown expansion in the client and district worker |
| `?busWasm=off`, `?groundWasm=off`, `?textureWasm=off` | Disable bus route expansion, dense ground visibility or leaf relief and shoot projection respectively |

The client shares one scalar instance across pavement, vegetation, moving reflection geometry and traffic. Play can start while the module compiles. Each pass copies results into engine-owned buffers or consumes them synchronously. Ground visibility sends the frustum once per refresh and tests only intersecting patches with at least 96 instances. JavaScript retains the source order, pending upload ranges, bus timetable and loop extensions. The smaller experimental operations stay opt-in because memory transfers can erase their arithmetic savings.

The facade builder queues quads and individual vertices in pages of 1,024 commands. Only the material tags and indices need mutable arrays for most buildings. If a model edits existing positions, normals, UVs or colours, the builder reconstructs those arrays before the first edit and finishes in JS. A trap also replays the pending commands in JS. Both fallbacks preserve the original draw order. Each thread caches at most 16 idle pages (3.5 MiB). The WASM module reuses a single page and copies its outputs into independent Three.js buffers.

The district worker refreshes the survey view when building geometry, tree expansion or lake texture generation can grow memory. Both client and worker finish reading ground heights before expanding the middle-distance tree geometry. Each 48 m cell preserves the original branch order, projected leaf margins, vine and pine layouts, normal quantization and index width. Both modules use browser math for tree rotations and pine normals. The client uses the browser's `Math.hypot` for the bus spline. The worker uses `Math.sin`, `Math.cos` and `Math.pow` for the procedural lake maps. The SIMD ray worker remains independent. All binaries are embedded for offline packaging.

### Replaying live game inputs

Run from the repository root with Chromium installed. Set `CHROME` to the executable if it is outside `/usr/bin/chromium`. This replay uses the checked-in modules directly and launches a local Vite server.

```sh
node tests/bus-wasm.mjs
node tests/lake-wasm.mjs
node tests/specimens-wasm.mjs
node tests/ground-view-wasm.mjs
node tests/sprays-wasm.mjs --full
node tests/panels-wasm.mjs --full
ROUNDS=15 OUT=/tmp/madverse-browser.json node devtool/wasm/browser-replay.mjs
```

Use `ONLY=ground,grass` to select a subset of `bus,lake,textures,panels,sprays,ground,grass`. Before timing, the replay compares buffers and checks that the accelerated paths ran. For each building detail level, the replay constructs packets for seven 128 m blocks, including a near block with hand-edited vertices. It compares all transfer buffers before timing and uses the same subdivision code on both sides. The three tree batches each build and release six real stands, including trunks and geometry copies. The ground workload replays 48 camera poses per populated spot in Balanced and High. The bus workload expands all 36 routes in one batch even though the game opens routes lazily. Lake maps run on the calling thread for this test. In play they run in the district worker.

The replay alternates the two paths, excludes three warmup rounds and records both elapsed and Chromium thread CPU milliseconds per batch. Texture inputs are already decoded. The woodland pass includes canvas readback. These measurements exclude game startup, network time, worker messaging and GPU drawing. They cannot predict FPS.
