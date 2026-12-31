# Browser WebGPU campus preview

Follow [#398](https://github.com/odysa/madverse/issues/398). The experimental build compiles the same main.js, Runtime, player, world, indoor visits, simulation, UI and multiplayer client for two backends. The default build and default selection remain WebGL2. No server changes. WebGPU is opt-in and **does not have visual or gameplay parity yet**.

[Daylight comparison](webgpu/daylight/README.md) · [Previous comparison](webgpu/compare/README.md) · [Reproduce the run](webgpu-routes.md)

## Run locally

Use the repository's Node toolchain and Chromium on localhost or HTTPS.

```sh
npm ci
npm run build:gpu
npm run preview
```

Open the preview root with one of these query strings.

| Query | Entry |
| --- | --- |
| No query or `?renderer=webgl` | Full game on WebGL2 |
| `?renderer=webgpu&start=bascom&mode=walk` | Full game runtime on Three WebGPURenderer |
| `?renderer=webgpu&study=1` | Separate Terrace study with EZ-Tree, indirect batches and look switches |

The selector chooses a single game module before loading Three. When WebGPU is missing, it loads the WebGL game directly. An adapter failure or device loss after startup reloads the WebGL URL, preserving the other query parameters and hash. Unsaved game state and active connections cannot survive reload. Vite dev and the ordinary production build still use WebGL.

### Campus rendering status

The campus path shares the main scene graph, survey and player streaming. It translates game-owned ShaderMaterials for each draw and restores the originals for simulation. A per-mesh cache avoids repeating material classification. Static shadows use the main caster layer and quality sizes. Compute AO processes the full depth target at 12 taps per pixel, followed by temporal reconstruction and presentation. The water tracer reads the static part of the gameplay worker field when available. The small pool canvas shares the game device with separate WGSL pipelines.

TSL coverage is partial. Architectural openings and inscriptions, vegetation motion, actor shading, specialty overlays, sky and water, indirect lighting, reflections, night lights and interiors can differ from WebGL. The full game still uses its own tree placements and LOD system. The study's indirect GPU-driven batches, EZ-Tree substitutions and look switches remain isolated. Photo lens effects, moving ray geometry, sustained multiplayer play, full activity completion, mobile and hardware GPU compatibility still need validation. Do not treat successful startup or static images as a parity test.

### Campus daylight and shadows

The WebGPU path now draws the surveyed distant roof and tree silhouettes from DistantShadow. The far cache follows 40 m cells. Near shadows use the game caster layer, a bilinear comparison on tier zero and Three PCF above it. The high-tier foliage penumbra search still differs. The lighting model uses the existing two-height sky field. The lake regression reads pixels with and without a blocker in the near and far maps, then replaces the far depth texture and changes quality.

Terrace tree wells, granite steps and planters interpret their own tile and tint attributes. Nearby windows use the existing wall and tree grids when available. The full runtime still needs hardware and high-tier comparisons, especially for BVH glass reflections, water mirrors and moving foliage.

### Material and activity pass

The campus build uses the existing opening attributes, shop plate assignments and letter atlas, surveyed grass fields, plant cutouts in shadow maps, wave and bathymetry textures, sky panorama and a display-space finish. Water receives reflected scenery when the main quality tier enables the mirror. The Auto software run selects tier 0 and does not exercise that mirror. The standalone lake test uses synthetic inputs for reflection, night lighting and wake coverage.

The 8 Games menu entries opened on a local WebGPU build. The smoke test exercises throwing, kicking or shooting in four activities and checks the journal, trip and both race starts. It does not complete each event. The first run exposed an inverted cornhole backdrop, missing kick guides and a misplaced fishing rod. The follow-up run exercised all eight again, including casting and timed sailing. See [activity captures and multiplayer results](webgpu/activities/README.md).

```sh
node tests/webgpu-lake.mjs
URL=http://127.0.0.1:4173/ SOLO=1 node tests/webgpu-play.mjs
```

For the two-player check, build with VITE_WORLD_URL pointing to a local world service, serve the preview at an origin accepted by that service and omit SOLO. Use GAMES='' to run only the two-player portion. The harness refuses external origins. No backend change is required.

### Campus checks

Run against the preview from above. Set URL to the printed address. The diagnostic query `benchmark=1` exposes the game test handle on the campus entry.

```sh
URL=http://127.0.0.1:4173/ node tests/webgpu-selection.mjs
URL=http://127.0.0.1:4173/ SOFTWARE=1 node tests/webgpu-campus.mjs
URL=http://127.0.0.1:4173/ SOFTWARE=1 STOPS=bascom VISIT=union BIKE=1 node tests/webgpu-campus.mjs
```

Omit SOFTWARE on a GPU host. The campus test checks Three's actual backend and captures both the submitted texture and composed HUD. The five outdoor views cover Bascom Hill, State Street, Lakeshore Path, Lake Mendota and Memorial Union Terrace. These are functional checks only. For SwiftShader, keep the Vulkan surface enabled for browser screenshots.

The AO microbenchmark compares the new shader with feb118f. The 12 paired samples per shader (three dispatches per sample, 513 × 513 synthetic depth step, Chromium SwiftShader) had median synchronized time 233.23 ms before and 196.15 ms after. Seven synthetic fixtures had identical RGBA16F readback. See [raw samples](webgpu-ao-samples.json). The PBR test counts texture reads in four generated study shaders, from 7/4/2/4 to 6/2/1/2. Static counts cannot establish execution time. Neither measurement establishes full-campus FPS.

## Terrace study only

Use WASD to walk, drag to turn, hold Shift to run and press R to return in the study. Optional `&scale=0.75` tests reconstruction. The remaining lab measurements below predate the campus entry.

## Pipeline and limits

- Three WebGPURenderer compiles a TSL scene into a half-float color and float depth target. The sky, stone, wind ripples and foliage port selected calculations from the existing GLSL. Appearance, lighting, antialiasing and material coverage still differ. Sun shadows are cached for the static Three geometry. Indirect district draws do not yet contribute to that map. The autumn look adds chair shadow proxies. The WebGL game follows main unchanged.
- A fixed Terrace neighborhood streams building and roadside packets into a 4 MiB arena. Compute tests bounds and sets indexed indirect counts. The soft time budget is checked between packets. A single large mesh can exceed it. LOD for buildings is chosen at construction.
- The far forest uses frustum-tested compacted quad indices in Three storage buffers. Chairs, grass and litter share a conservative maximum-depth pyramid built after the district draw. Compute selects detail, compacts IDs and emits indirect counts. Grass and litter still need full material and silhouette matching. The static footprint does not follow long-distance travel.
- The compute reflection pass uses the game's threaded triangle BVH with opaque local meshes. It traces water hits and filters reflection history alongside jittered color, with motion from camera reprojection, per-tap depth rejection and neighborhood clipping. Moving object vectors have an input slot only. The tracer still needs animated geometry, foliage transparency and district integration. This is a reconstruction experiment, not AMD FSR 2.
- The lab uses Three r188 backend texture and buffer access. Recheck these on upgrade. A splat provider can use `window.madverseLab.splats.replace({encode(encoder,view){},dispose(){}})` and detach with `replace(null)`. Providers must preserve depth and leave encoder submission to the host.
- The KTX2 pilot uses the original close-up paving tile from `public/art/close.webp` (see public/credits.txt). Recreate it with ImageMagick and Basis Universal 1.16.3 in a scratch directory, then copy the output to src/webgpu.

```sh
convert /path/to/public/art/close.webp -crop 1024x1024+1024+1024 +repage -alpha off PNG24:paving.png
basisu -ktx2 -uastc -mipmap -file paving.png
```

## Checks

Run from the repository root. Set CHROME if Chromium is outside the usual location. Set WALK=1 for movement and odd-size resize coverage. Set HD=1 for a 1280 × 720 lab capture. The lab check needs the dual build preview URL including the trailing slash and a writable output directory. It copies a presented GPU texture to PNG in capture mode only.

```sh
node tests/forest-route.mjs
node tests/webgpu-forest.mjs
node tests/webgpu-culling.mjs
node tests/webgpu-ground.mjs
node tests/webgpu-district.mjs
node tests/webgpu-temporal.mjs
URL=http://localhost:4173/ OUT=. node tests/webgpu-lab.mjs
```

See [route methodology](webgpu-routes.md). A software smoke run on the full game covered five locations at 400 × 240 Auto, with only three intervals per stop. Both requests ran WebGL2. Each pair of PNGs matched byte for byte. Hardware timings, VRAM, full gameplay visual comparisons and Arc, NVIDIA, M3 and mobile testing remain open.

Before the campus integration, the default build at feb118f matched main at 11196e2. Of 143 output files, 141 matched byte for byte. The game bundle differed only by the injected Git revision, and index.html referenced its corresponding content hash. The experimental canopy replay remains a correctness check. The earlier WebGL allocation and voice experiments are no longer applied. The lab carries its own crown atlas and metadata.

## Design references

- [ThreeRT temporal history](https://github.com/meshy-dev/ThreeRT/blob/6b9b2a06d031d0b867b167c63995a8ccb97bce3d/packages/three/src/hybrid/passes/history/temporal.ts) informed history validation. WebGPU compute traverses the existing Madverse BVH without native hardware tracing extensions.
- [TokyoRT town](https://github.com/threert/TokyoRT/blob/main/src/town.ts) informed spatial batching and bounded work. [DeerRT instances](https://github.com/threert/DeerRT/blob/main/src/instances.ts) informed placement reuse. All placements here come from the existing Madverse campus.
- [Wisconsin Union Terrace](https://union.wisc.edu/visit/terrace-at-the-memorial-union/) is the visual reference for the study.

## Terrace autumn look

In the dual build, open `?renderer=webgpu&study=1&look=autumn` (default WebGPU look) or `?renderer=webgpu&look=original` (the c04ac8c look). Add any of `&ez=0`, `&pbr=0`, `&ao=0` or `&grade=0` to isolate a pass. Use 1 to enable a single change on the original look. These switches do not change the default WebGL2 game.

- [EZ-Tree](https://github.com/dgreenheck/ez-tree) 1.1.0, MIT, Daniel Greenheck. See src/webgpu/ez-tree-LICENSE.txt and scripts/ez-grove.mjs for the offline build. Four seeded oak and ash forms are estimates. The placement, spread, height, leaf and bark textures come from Madverse. All 13 nearby deciduous trees occupy two material batches with 79,482 triangles total. The other trees retain the existing indirect path.
- PBR reuses the close-up [CC0 concrete scan](https://polyhaven.com/a/concrete_floor_02) as a second KTX2 texture for normals, roughness and cavity detail. Extraction commands are in src/webgpu/pbr.js. This switch also enables garden cutouts, wooden pier and painted table surfaces, calibrated shadow bias and a shared, shadow-only chair proxy. The shadow proxy omits the armrests and perforations.
- AO runs after the indirect draws, before temporal accumulation. A depth-derived view-space normal, three sample rings, distance rejection and a capped darkening factor approximate ambient visibility. Screen-space AO cannot see occluders outside the image and also affects direct light in the composited color.
- The display pass applies a luminance-weighted color adjustment to keep painted chairs and autumn reds from clipping, with cooler shade and warmer sunlight. No additional fullscreen pass.

### Reproduce the paired run

```sh
npm run build:gpu
npm run preview -- --host 127.0.0.1 --port 5694
# In a second terminal
node tests/webgpu-ez.mjs
node tests/webgpu-pbr.mjs
node tests/webgpu-ao.mjs
OUT=test-results/ab node tests/webgpu-look.mjs
OUT=test-results/ba LOOKS=autumn,original node tests/webgpu-look.mjs
WIDTH=1280 HEIGHT=720 SAMPLES=0 OUT=test-results/hd node tests/webgpu-look.mjs
```

The paired test uses a new browser process for each look, requires actual WebGPU and fails if the browser reports a pipeline error. Use SOFTWARE=1 for a Chromium SwiftShader diagnostic. Check the returned adapter string even on a hardware machine. Capture uses a settled district and fixed clock at 41.15, 30.75, yaw 341°, pitch −7°. The benchmark adds two settling frames after readback and then pans through 24° with no resolution scaling. Each sample waits for queue completion. The reciprocal of mean latency describes serial throughput, not interactive FPS. Submission wall time includes the renderer, command encoding, browser scheduling and any driver stalls. It excludes the final queue wait. First-frame time includes navigation, compilation and synchronous district settlement in capture mode. No GPU timestamps or VRAM measurements are inferred.

### Initial software observations

Chromium 156.0.8078.79, Google SwiftShader, 640 × 360, scale 1. Two runs in opposite order, each with 12 measured frames per look. The 1280 × 720 screenshots are separate captures. Both variants had 1,145 trees, 36 building packets, eight street packets and 284 chairs.

| Measurement | Original | Autumn |
| --- | ---: | ---: |
| Mean latency, first pair (ms) | 1355.79 | 1799.72 |
| Mean latency, reverse pair (ms) | 1194.89 | 2084.02 |
| Combined mean (ms) | 1275.34 | 1941.87 |
| P95 / P99, nearest rank (ms) | 1752.1 / 2021.2 | 2929.2 / 3030.9 |
| Average submission wall time (ms) | 27.81 | 46.43 |
| Serial frames per second | 0.78 | 0.51 |
| Frames over 50 ms | 24 / 24 | 24 / 24 |
| Mean settled first frame (s) | 15.66 | 21.63 |

The enhanced path took longer in both runs. The small sample and software adapter do not establish a hardware regression or isolate which pass is responsible. The two new binary assets total 669,188 bytes. The WebGL game has no dependency on them.

[Original 720p](webgpu/original.png) · [Autumn 720p](webgpu/autumn.png) · [Raw results in run order](webgpu-look-results.json)

## Paired switch replay at a1fcb83

Run the following against the dual preview above. Add SOFTWARE=1 only for software diagnostics.

```sh
LOOKS=autumn MATRIX=1 SAMPLES=10 node tests/webgpu-look.mjs
LOOKS=autumn,autumn-ez,autumn-pbr,autumn-ao,autumn-grade,original node tests/webgpu-look.mjs
```

Chromium 156 SwiftShader at 640 × 360, scale 1. Each of ten poses sees all five settings in rotated order, reversed for the second block. Two warmup poses precede sampling. Each variant has its own temporal history. The replay holds the shadow map fixed, excluding shadow generation and asset loads. EZ off uses the regular grove. PBR off tests the original surface shaders. Positive paired differences mean disabling that effect saved time at the same pose. P95 and P99 both equal the maximum at n=10.

| Disabled | Mean ms | Median ms | P95 / P99 ms | Median submission ms | Median paired saving ms | Faster / 10 |
|---|---:|---:|---:|---:|---:|---:|
| None | 2059.0 | 1866.9 | 3221.4 | 9.2 | 0.0 | — |
| ez | 2006.6 | 1928.1 | 2632.8 | 9.1 | 70.4 | 6 |
| pbr | 1524.2 | 1529.6 | 2111.9 | 13.8 | 398.4 | 8 |
| ao | 1707.9 | 1710.8 | 2509.5 | 8.7 | 565.1 | 6 |
| grade | 2105.8 | 2039.6 | 3073.1 | 7.2 | 51.0 | 5 |

[Raw runs](webgpu-switches.json) include the separate-process pre-change toggles. Those runs varied substantially with host load. The post-change screenshot run overlapped other jobs, so its latency is excluded from comparisons. The all-on 341° capture had zero different pixels versus d7f9b27. This does not establish equality at other views or parity with the full WebGL game. Software results cannot predict hardware FPS.

PBR is the most consistent suspect in this sample (8/10 faster when disabled, largest mean difference). AO has the largest paired median but only 6/10 faster. The noisy results do not reliably order these two on real GPUs. All four effects remain enabled. The 341° EZ-Tree range check submits 20,652 of 79,482 local triangles in four indirect commands instead of two full batches. Shadow views retain the full range.

## Campus screenshots

Historical captures from the first integration. See the [new comparison](webgpu/compare/README.md) for the current material pass.

Chromium SwiftShader, 640 × 360 viewport, Auto, fall morning. Main 11196e2 starts at each location. The experimental 7a9d9fb game starts at Bascom and travels by map. The Lakeshore image comes from a separate direct start after restoring the trail mask. Clock, streaming progress, traffic and NPCs vary. These are unedited browser screenshots for visual review. They cannot establish equal rendering cost or pixel parity.

| Location | main · WebGL2 | experimental · WebGPU |
| --- | --- | --- |
| Bascom Hill | ![Bascom Hill main](webgpu/campus/main-bascom.png) | ![Bascom Hill webgpu](webgpu/campus/webgpu-bascom.png) |
| Memorial Union Terrace | ![Memorial Union Terrace main](webgpu/campus/main-terrace.png) | ![Memorial Union Terrace webgpu](webgpu/campus/webgpu-terrace.png) |
| Lakeshore Path | ![Lakeshore Path main](webgpu/campus/main-lakeshore.png) | ![Lakeshore Path webgpu](webgpu/campus/webgpu-lakeshore.png) |
| Lake Mendota | ![Lake Mendota main](webgpu/campus/main-mendota.png) | ![Lake Mendota webgpu](webgpu/campus/webgpu-mendota.png) |

Compare the windows and grass at Bascom and the lake, canopy shadows and chair edges at Terrace. Lighting and surface response still differ.

### More WebGPU smoke checks

State Street, Memorial Union interior and Lakeshore cycling. The interior capture predates final cockpit compositing changes. The bike capture predates the trail mask fix.

| State Street | Union | Bike |
| --- | --- | --- |
| ![State Street](webgpu/campus/state.png) | ![Union](webgpu/campus/union.png) | ![Bike](webgpu/campus/bike.png) |
