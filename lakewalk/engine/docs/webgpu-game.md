# WebGPU rendering

## V13 native renderer

The default URL uses WebGL 2. The native WebGPU path is opt-in on
secure origins while device performance and appearance are under review.
An unavailable adapter or unsupported initialization falls back to WebGL 2. A lost WebGPU device requires a fresh canvas. The page
reloads with `renderer=webgl` to prevent repeated device-loss reloads.

- `?renderer=native&quality=high` or `?renderer=webgpu&quality=high` requests
  native WebGPU even on a software adapter. Check the FPS badge for the
  actual backend. A native frame uses the game canvas alone.
- `?renderer=webgl&quality=high&scale=1` selects the previous full-size
  WebGL 2 renderer. `?renderer=hybrid&quality=high` selects the V9 bridge.
- Append `&stats=1` for local frame time percentiles, early and late ride
  windows, mesh bytes and shadow passes. On adapters with timestamp queries the
  HUD samples existing render and compute passes every 30 frames. Scene
  time excludes shadows, post, weather, cockpit and CPU simulation.
  Even the sum of all passes excludes presentation and browser work.
  No timing data leaves the browser.

V13 specializes both vertex and fragment stages for high-volume materials.
Keep skinned geometry on the general pipeline. Short lawn and long beds use
different fade distances. Their visible instances are packed in order once
per draw and uploaded together before submission. Overflow takes the original
draw path. Test the distance limits and edge guard with
`node tests/native-lawn.mjs`. For measured A/B tests use the same adapter,
resolution, route, sample count and lighting in both worktrees. Keep the
timestamp split replay separate from full frame benchmarks. Splitting a pass
adds depth and color stores, particularly costly on tile renderers.

The native path uses the Three.js scene graph and animation data with a
custom WebGPU renderer. There is no WebGL frame upload. The 16 × 12 × 12
cluster mask compute pass feeds forward shading. Sun cascades share one
depth atlas and local lights share a second atlas. The scheduler batches
dirty tiles per atlas. Main colour is linear RGBA16F, with depth24plus.
The sky is depth tested after opaque geometry. Rain and snow sample actual
scene depth before cockpit composition. The last pass applies spatial edge
filtering, bloom, tone mapping and display encoding at canvas size. High
uses the physical viewport size up to the device texture limit. Auto and
Performance remain explicit alternatives.

Features with different implementations include room windows, reflections,
glass, material responses, vegetation animation and close vehicle details.
The native renderer currently lacks the WebGL ray effects, live planar lake
reflections, full photo lens model and temporal reconstruction. Its spatial
filter does not jitter the camera. Keep both older backends available for
visual comparisons. Do not interpret this migration as device certification.

### Regression and performance checks

Run `node tests/native.mjs` with CHROME pointing to Chromium and URL set
to the running Vite dev server with `/?rt=off&quality=high`. The harness
blocks WebGL context creation and checks game frames, precipitation, still
export, Red Gym, College Library, Memorial Union, exit, resize and night.
It forces software Vulkan. For the device test, keep High and compare the
same route and weather on a real phone. Record the physical buffer size,
OS/browser, power state, rolling P95 and sustained FPS after warm-up.
The 60 Hz budget is 16.67 ms for the entire frame.

In the matched Library Mall to Colectivo sequence in the art register,
the early native renderer held 242,353,928 then 441,517,344 bytes of vertex,
index and instance buffers. After using position-only buffers for opaque
shadow-only geometry it held 114,915,972 then 211,314,100 bytes. Captures
used Chromium SwiftShader at 393 × 682. The visible batches also differed
slightly during iteration. These counters exclude textures, attachments,
CPU memory and driver allocations. They are not peak memory measurements.

## V9 hybrid renderer

Use `/?renderer=hybrid&quality=high` on a secure origin.
In the game, a visible `#gpu-world` canvas means the hybrid path is presenting.
An absent canvas means WebGL 2, including on an adapter or pipeline failure.
A hidden canvas means a temporary switch for an interior, a photograph or a mode
without temporal reconstruction. Controls and the bike overlay stay on #game.

The live camera and streamed emitters feed the same native WGSL compute passes as
the isolated State Street test. JavaScript keeps distance and projected-size
selection but skips all per-cluster CPU assignment and integer texture updates.
At night a second, reduced image transports 16-bit linear eye depth out to 128 m
and an octahedral world normal. The native grid supports 192 emitters per cell.
Lighting is added to display-referred colour before temporal reconstruction, so
the original pre-tonemap interaction with bloom is approximate.

One WebGL canvas transfer per frame carries RGB and log depth. A second transfer
is needed only with active emitters. No JavaScript pixel readback is used.
A browser can still synchronize or stage these copies. Rasterization, shadows,
materials, lens effects, interiors and cockpit still require WebGL 2. Do not use
this build as evidence of a fully native renderer or a mobile performance gain.

Run `node tests/webgpu-game.mjs` with CHROME pointed at Chromium and URL at a
running Vite development build. It forces software Vulkan for repeatability.
Exercise the live bike, day, dusk, turns, portrait/landscape and fallback. On
hardware compare the same route with and without renderer=hybrid. Record device,
browser, dropped frames and P95 after warm-up before changing the default.

## V9 weather and light buffers

The hybrid outdoor path draws rain, snow and impacts at output resolution after
temporal reconstruction and before the cockpit. This keeps moving streaks out
of colour history. The CPU still simulates flakes and impacts. Rain seeds stay
resident and the cached overhead cover map uploads on revision. Scene depth for
this pass is the 8-bit log depth in the history alpha channel. Thin silhouettes
and distant occluders need a hardware check. Photos and fallback draws retain
the original WebGL particles.

The live clustered light output uses one hardware-filtered RGBA16F texture
(8 bytes per texel, previously 16). The standalone numerical test retains the
float32 reference. Run tests/webgpu-precipitation.mjs for the isolated cover
and depth checks, then tests/webgpu-game.mjs for weather, photo mode, reduced
motion, resize and fallback with the scene loaded.

To isolate the physical-size check, use `DPR=3 STILL=1 node tests/native.mjs`.
At 393 × 682 CSS pixels the release test observed 1179 × 2046 for the scene
target with zero WebGL requests and one sun atlas pass. SwiftShader is the
software device for that check. Do not use those timings to predict phone FPS.
