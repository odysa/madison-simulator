# Browser WebGPU study

Follow [#398](https://github.com/odysa/madverse/issues/398). This branch contains a walkable rendering experiment at Memorial Union Terrace. The default game, offline build and multiplayer use WebGL2. The experimental page has no room connection, NPCs, activities, traffic or interiors. Do not use it to measure full-game gains.

## Run locally

Use the repository's Node toolchain and Chromium on localhost or HTTPS.

```sh
npm ci
npm run build:gpu
npm run preview
```

Open the preview root with `?renderer=webgpu`. Walk with WASD, drag to turn, hold Shift to run, press R to return. Optional `&scale=0.75` tests reconstruction at lower internal resolution. Default scale is 1. Choose Full game or `?renderer=webgl` to play. The selector runs only in the dual build. Vite dev and the normal production build serve the full game and record a fallback for WebGPU requests.

The experimental build emits two independent entries. It selects a module before loading Three. A missing API, missing adapter, initialization error or lost device leads to the full game. Diagnostics appear in `window.__madverseRenderer`. A fatal error after loading the GPU module necessarily incurs a second load. No native runtime or new server messages are required.

## Pipeline and limits

- Three WebGPURenderer compiles a TSL scene into a half-float color and float depth target. The sky, stone, wind ripples and foliage port selected calculations from the existing GLSL. Appearance, lighting, antialiasing and material coverage still differ. Sun shadows are cached for the static Three geometry. Indirect district draws do not yet contribute to that map. The autumn look adds chair shadow proxies. The WebGL change skips invalidations for painted roadside decals. It does not implement tiled shadow redraw.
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

After syncing main at 1ac12ed, the changed LOD rings produced 276,857 sampled tree occurrences in both runs. The same replay measured 1,024 vs 506 newly allocated geometries after warmup and 279,516 vs 132,012 cumulative bytes in new index arrays. Concurrent browser work makes wall time unsuitable for comparison. Reproduce against 1ac12ed with the same replay as below.

The earlier CPU far-forest replay at b2a4572 and on this branch sampled 278,621 tree occurrences each. Over 96 steps after warmup, new geometries went from 1,003 to 481 and cumulative new index array bytes from 266,892 to 115,548. The three P95 samples were 5.99 / 9.78 / 6.08 ms before and 4.55 / 5.19 / 10.49 ms after. This isolates allocation churn. It cannot establish lower frame times, GPU memory use or FPS changes. To repeat the baseline, copy the replay into a checkout at b2a4572 and run through the first stream.clear(), omitting the new deadline assertions.

## Design references

- [ThreeRT temporal history](https://github.com/meshy-dev/ThreeRT/blob/6b9b2a06d031d0b867b167c63995a8ccb97bce3d/packages/three/src/hybrid/passes/history/temporal.ts) informed history validation. WebGPU compute traverses the existing Madverse BVH without native hardware tracing extensions.
- [TokyoRT town](https://github.com/threert/TokyoRT/blob/main/src/town.ts) informed spatial batching and bounded work. [DeerRT instances](https://github.com/threert/DeerRT/blob/main/src/instances.ts) informed placement reuse. All placements here come from the existing Madverse campus.
- [Wisconsin Union Terrace](https://union.wisc.edu/visit/terrace-at-the-memorial-union/) is the visual reference for the study.

## Terrace autumn look

In the dual build, open `?renderer=webgpu&look=autumn` (default WebGPU look) or `?renderer=webgpu&look=original` (the c04ac8c look). Add any of `&ez=0`, `&pbr=0`, `&ao=0` or `&grade=0` to isolate a pass. Use 1 to enable a single change on the original look. These switches do not change the default WebGL2 game.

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
