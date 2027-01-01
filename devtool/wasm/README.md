# Madverse browser Rust kernels

The normal site, development server and portable build use the checked-in WebAssembly modules. Everything still runs in the browser. See [game integration](#game-integration), [A/B switches](#browser-ab-controls) and [paired measurements](#paired-game-replays). The server, room protocol and renderer selection are independent of these kernels.

## Original experiment

The standalone lab began on Madverse `e7cd322394c7770408c8bf147f3ec1169202ffcb`. Its separate server swaps selected functions for earlier experiments. Its URL switches and results apply to that server only. Use the regular Vite app and the paired scripts below to measure the current game.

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

Regenerate the checked-in modules after editing Rust. Regular builds use the embedded modules directly. Use Rust 1.101.0 and the wasm32-unknown-unknown target for reproducible binaries. The standalone lab dist build is needed only for its own commands.

```sh
node scripts/build-ray-wasm.mjs
node scripts/build-terrain-wasm.mjs
node scripts/build-walk-wasm.mjs
node scripts/build-atlas-wasm.mjs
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

Start the game with the regular Vite server or a preview build. Omit the query to run normal feature detection. Set one or more switches in the query, for example `?renderer=webgpu&meshWasm=off&instanceWasm=off`. A clean checkout of main is the baseline for an overall PR comparison. The JS switch only isolates the kernels and retains other code changes such as buffer reuse and fixed transforms.

| Query | Scope |
| --- | --- |
| `?wasm=off` | Disable WASM in the client, texture worker, district worker and ray worker |
| `?wasm=all` | Also opt into the separate grass tint pass and distant bed instance packing |
| `?lawnWasm=on` | Enable standalone tint when the combined meadow builder is unavailable |
| `?turfWasm=on` | Include extended beds and more distant turf in native instance packing |
| `?walkWasm=off`, `?pathWasm=off` | Pavement updates and Temin Path shoulder fields |
| `?terrainWasm=off` | Regular synchronous terrain tiles and LOD morphing. Worker prefetch is separate |
| `?forestWasm=off`, `?sprayWasm=off` | Distant tree packing and the client and worker stand builders |
| `?meadowWasm=off`, `?litterWasm=off`, `?groundWasm=off` | Grass placement with tint, leaf scatter and dense ground visibility |
| `?atlasWasm=off`, `?textureWasm=off`, `?woodlandWasm=off` | Texture sheet conversion, leaf relief and shoot data, woodland alpha |
| `?panelWasm=off`, `?indoorWasm=off` | Client and worker facade expansion, Workshop room construction |
| `?curbWasm=off`, `?propWasm=off` | Roadside generation and furniture batches |
| `?roadWasm=off`, `?footprintWasm=off`, `?busWasm=off` | Static street lookup, footprint tests, transit path expansion and bus velocity profiles |
| `?ridingWasm=off` | NPC cycling course construction including corner and braking speeds |
| `?districtViewWasm=off`, `?shadowWasm=off` | Building rejection during the eye pass and static shadow proxies |
| `?lightingWasm=off`, `?lampWasm=off`, `?emitterWasm=off` | Irradiance decode, lamp field and candidate light selection |
| `?reflectionsWasm=off`, `?motionWasm=off` | Landmark reflection masks and moving reflection mesh refits |
| `?meshWasm=off`, `?instanceWasm=off`, `?turfWasm=off` | WebGPU vertex, instance and near-lawn upload preparation |
| `?sparkWasm=off` | Fireworks trail calculations |
| `?selection=off` | Original static ray selection, retaining the worker BVH |

The client shares one scalar instance. Loading overlaps survey and lighting requests. JS handles live game objects, dynamic obstacles, authored exceptions, Canvas painting, networking and GPU commands. Each native pass consumes results before the next allocation or copies them to engine-owned arrays. The district and ray workers own their own modules. Texture SIMD is independent and can fall back to JS when unsupported. Unsupported vertex formats, small batches and custom terrain can remain in JS. The normal path keeps full geometry, texture sizes and actor counts.

Grass placement and tint normally share Rust memory. Sending only tint on a second trip is opt-in, as is packing distant beds that cost very little to reject in JS. Neither option changes the distance tests. The compiler does not turn a GPU-bound scene into a CPU-bound one.

The facade builder queues quads and individual vertices in pages of 1,024 commands. Only the material tags and indices need mutable arrays for most buildings. If a model edits existing positions, normals, UVs or colours, the builder reconstructs those arrays before the first edit and finishes in JS. A trap also replays the pending commands in JS. Both fallbacks preserve the original draw order. Each thread caches at most 16 idle pages (3.5 MiB). The WASM module reuses a single page and copies its outputs into independent Three.js buffers.

The district worker refreshes the survey view when building geometry, tree expansion or lake texture generation can grow memory. Both client and worker finish reading ground heights before expanding the middle-distance tree geometry. Each 48 m cell preserves the original branch order, projected leaf margins, vine and pine layouts, normal quantization and index width. Both modules use browser math for tree rotations and pine normals. The client uses the browser's `Math.hypot` for the bus spline. The worker uses `Math.sin`, `Math.cos` and `Math.pow` for the procedural lake maps. The SIMD ray worker remains independent. All binaries are embedded for offline packaging.

### Replaying individual operations

The regular app modules can run against identical campus inputs on Chromium without drawing. Set `CHROME` to a Chromium executable if it is outside `/usr/bin/chromium`. The script starts a local Vite server and requires checked-in binaries only.

```sh
ROUNDS=17 OUT=/tmp/kernels.json node devtool/wasm/browser-replay.mjs
ONLY=indoor,instances,meadow,curbs,path,textures ROUNDS=31 OUT=/tmp/subset.json node devtool/wasm/browser-replay.mjs
node devtool/wasm/compare-replay.mjs /tmp/kernels.json
```

Use `ONLY` to filter the named groups in [browser-replay.mjs](browser-replay.mjs). The script compares operation outputs, warms each variant three times, alternates the order and records elapsed and Chromium thread CPU milliseconds. Some groups isolate only one operation. For example, `transpose-*` uses a separate SIMD alpha pass as the reference, `canopy-sheet-*` measures complete sheet packing and `woodland-simd-*` includes Canvas readback. `ONLY=curbs,trace-only` additionally isolates curb tracing. The bus test expands all 36 routes in one batch. `ONLY=riding,bus-drive` tests cycling paths and stored drive profiles with both input and output conversion. Run `node tests/bus-drive-wasm.mjs --full` for every moving segment of all eight stored days. Gameplay opens them on demand. Kernel measurements cannot predict FPS.

### Paired game replays

Use clean checkouts with the same dependencies. Keep the two roots separate so each gets an independent Vite cache. Run the following sequentially on an otherwise idle machine, from the PR checkout. Replace `MAIN` with the exact target revision for the comparison.

```sh
MAIN=174c319052738fa3aeeaa448ae0a239e2f39f265
git worktree add --detach ../reference "$MAIN"
(cd ../reference && npm ci)
npm ci
export BASE=../reference CHROME=/usr/bin/chromium
OUT=/tmp/worker.json ROUNDS=12 node devtool/wasm/worker-replay.mjs
for QUALITY in balanced high
do
  OUT=/tmp/$QUALITY.json QUALITY=$QUALITY ROUNDS=4 TURNS=120 STEPS=8 MOVES=180 node devtool/wasm/campus-replay.mjs
done
node devtool/wasm/compare-replay.mjs /tmp/worker.json /tmp/balanced.json /tmp/high.json
for RENDERER in webgl2 webgpu
do
  OUT=/tmp/$RENDERER RENDERER=$RENDERER WIDTH=384 HEIGHT=216 ROUNDS=2 FRAMES=6 QUALITY=balanced node devtool/wasm/frame-replay.mjs
  node devtool/wasm/compare-replay.mjs /tmp/$RENDERER/frames.json
done
```

To separate the effect of Rust from other changes, use a second checkout of **the same PR commit** for `BASE` and set `BASE_WASM=off` on both the campus and worker commands. This forces the reference through the same JS fallback used when WASM is disabled. The names `main` and `pr` in the output always refer to the reference and candidate respectively. Check `heads` and `disableBaseWasm` before interpreting the result. To isolate a packet type, e.g. medium buildings, pass `KINDS=b1` to the worker replay. Its default mix includes `lake,b0,b1,t0,t1`.

- The **worker replay** runs the actual district worker on each revision. The unmeasured preflight compares every returned typed array and serialized metadata. The worker uses a fixed seeded world and warms up on these jobs. The timed sweeps separate CPU inside the worker message handler from elapsed time between sending a single job and receiving the response. This is a serial sum over a batch of jobs, not the game's concurrent loading time.
- The **campus CPU replay** uses synchronous streaming in a real browser. It includes player input and collision on movement runs, district generation, scene updates, visibility tests and the WebGPU mesh cache against a mock upload queue. It drains independent street and roadside jobs so the workload is comparable. It omits actual rendering, mirror and shadow draws and first-person overlays. `draws` counts candidate meshes, `bytes` counts attempted writes. No FPS or GPU time can be derived from this replay.
- The **frame replay** selects the actual backend, rejects fallback, captures canvases and records draw and triangle counts. The time before returning from render is reported separately from elapsed time through queue completion or WebGL readback. Waiting on every frame prevents normal pipelining. The reciprocal of mean elapsed time is serial throughput, not interactive FPS. Boot includes Vite requests, page initialization and a local transit timetable. The reported WebGPU cache size omits textures, drivers and render targets. It does not estimate total VRAM. On a software-only host, prefix the frame command with `SOFTWARE=1` to opt into SwiftShader. Do not compare those frame rates with hardware numbers.
- The default locations are Terrace, Lakeshore Path, Bascom Hill, State Street, Lake Mendota and University Avenue. `PLACES=terrace,state` runs a subset. Both checkouts use local assets, the same Madison clock and bus date, fall, clear morning, RT off and the same site coordinates. Motion at the pier follows the deck toward land. The paired scripts record both commit hashes. Keep changes out of both directories until the tests complete.
- The comparison command checks that both runs are present in every round, that sampled geometry and motion agree, and that captured PNGs have identical bytes. If the PNG encoding differs, compare decoded pixels before drawing conclusions. Keep launch, frame and job times separate. Low sample counts and shared CPUs make tails particularly noisy.
