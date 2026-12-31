# WebGPU rendering

## Native renderer and fallback

The game opens WebGPU by default on a secure origin. No WebGL context is
created on a successful WebGPU launch. If the API, adapter or device is
unavailable, the game opens WebGL 2 on the same canvas. A failure after
binding WebGPU or loss of the active device requires a fresh canvas. The
page reloads once with `renderer=webgl2` and preserves the other URL options.
If WebGL 2 also fails, the game displays the error.

- `?renderer=webgpu` and `?renderer=native` follow the default policy. Check
  the FPS badge for the actual backend. A software adapter can run WebGPU.
- `?renderer=webgl2` selects WebGL 2 directly. All other values follow the default policy.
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
The native renderer uses a planar lake reflection pass and spatial
filtering. The WebGL 2 fallback retains its own ray effects, temporal
reconstruction and photo lens. Compare both with identical camera settings.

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

Run `node tests/renderer-start.mjs` for the selection policy. With CHROME set
to a Chromium binary and URL pointing at the Vite dev server or a V22
`lighting-lab.html` build, run `node tests/renderer-routing.mjs`. This
records context requests and checks device loss and fallback navigation.
Run `node tests/webgpu-precipitation.mjs` to check occlusion against actual
depth and the roof cache, and `node tests/webgpu-clusters.mjs` for the
isolated cluster reference.

To isolate the physical-size check, use `DPR=3 STILL=1 node tests/native.mjs`.
At 393 × 682 CSS pixels the release test observed 1179 × 2046 for the scene
target with zero WebGL requests and one sun atlas pass. SwiftShader is the
software device for that check. Do not use those timings to predict phone FPS.
