# Madison rendering checkpoints

The local branch is madison/rendering-milestones. The upstream base is 9046582b5a3cf810a12e67352cf66981b8ddb350. A bundle of this branch requires that base in the destination repository. Fetch into a new local branch and leave main alone.

```sh
git bundle verify Madison-v7.bundle
git fetch Madison-v7.bundle refs/heads/madison/rendering-milestones:refs/heads/madison/v7-review 'refs/tags/milestone/*:refs/tags/milestone/*'
git switch madison/v7-review
```

| Local tag | Contents |
| --- | --- |
| milestone/v7-campus | WebGL 2 game, mobile audio return, storefronts, landmark windows, entrance geometry, high sun atlas, clouds, streamed mesh packing and tighter district bounds |
| milestone/v7-performance | Guarded shadow reuse, narrower light lists and release of immutable texture upload data |
| milestone/webgpu-cluster-prototype | Isolated WebGPU raster, G-buffer and WGSL deferred lighting for State Street |
| milestone/v7-review | Lincoln cap and lettering refinements, review notes and build instructions |

## Build and inspect

Use the project dependencies. The optional comparison needs a clean upstream worktree with its dependencies. The device test has its own build step and does not load in ordinary gameplay.

```sh
npm run build
node scripts/compare/build.mjs ../original
node scripts/gpu/build.mjs
node scripts/asset-audit.mjs --dist --check
npm run preview
```

Open / for the game, /?quality=high&stats=1 for diagnostic counters, /compare.html for the replay and /gpu.html for the isolated camera sweep. WebGPU requires localhost or HTTPS. The device test uses the display grid up to 4.2 megapixels and adapter storage limits. It starts with an 86-emitter slice at State Street, with no full-campus shader set, weather, moving characters or post stack. A 15 s horizontal sweep reports animation callback intervals. Repeat with lights disabled to inspect the incremental cost. Switching applications invalidates a run. The test has no game save or telemetry. Measure a complete ride separately.

## Evidence and limits

* At 40 m with a fixed sun and unchanged casters, the synthetic walk in tests/outdoor-light.mjs required 14 cascade redraws instead of 72. Projection containment, sun changes and forced re-renders are checked separately. High uses one 3328 × 1536 texture with 768, 768, 1024 and 1536 pixel slices. The atlas adds about 13.1 MiB versus V6 assuming a four-byte depth attachment plus R8. A 500 m reach gives about 1.43 texels per world metre on the outer slice. It cannot match the near slice at this memory cost.
* The conservative WebGL 2 cluster refinement rejected 3,807 of 15,848 candidate pairs. All 23,848 projected sphere samples in tests/cluster-light.mjs remained present. The full game uses camera depth and reconstructed normals with forward materials and a deferred local-light gather.
* tests/block-packets.mjs measured 12,368,296 bytes before and 9,413,484 after for four example packets including the Armory. This measures typed arrays, not native GPU heap use. High compact staging buffers for immutable relief and close textures total 24 MiB. The renderer releases its CPU references after upload. The GPU textures remain RGBA8. WebP is transport compression. ASTC/ETC2 transcode quality, GPU heap and device temperature remain unmeasured.
* tests/webgpu-clusters.mjs exercises a 192 × 128 native pass on a software adapter. It checks 2,304 masks and the CPU lighting reference, including dense and daylight reset cases. The scene test selected 30 emitters with the WebGL candidate policy. The interactive benchmark keeps a fixed, broader set during rotation. The full game has not moved to WebGPU. A device target of 16.7 ms per frame remains open.
* The WebGL ray pass uses a bounded scene BVH, sky and local probes. The Union test checked reflection-only and first-bounce changes at two frames per mode, with no GL errors. Automatic rays stay off for compact and software configurations. The audio tests cover interruptions, frozen context time and gestures. Test real Safari foreground returns before closing the phone issue.

## Technical and location references

* [Nubis³, SIGGRAPH 2023](https://www.guerrilla-games.com/read/nubis-cubed) informed the ground-view cloud work. We use deterministic density samples and light-side extinction in a small repeating volume. We omit the flight simulation and compressed distance field.
* [Lighting architecture, SIGGRAPH 2018](https://advances.realtimerendering.com/s2018/Siggraph%202018%20HDRP%20talk_with%20notes.pdf) describes successive coarse and narrow light tests. Our CPU path narrows conservative screen bounds using the sphere and logarithmic cell bounds. WGSL uses plane tests and bit masks.
* [Shadows of Cold War](https://research.activision.com/publications/2021/10/shadows-of-cold-war--a-scalable-approach-to-shadowing) and [Sparse Shadow Trees](https://research.activision.com/publications/archives/sparse-shadow-trees) motivated a bounded allocation and reuse study. The current atlas uses fixed allocations per tier. It does not implement sparse trees or per-frame repacking.
* [State Street coffee](https://colectivo.com/pages/state-street), [Chocolate Shoppe](https://chocolateshoppeicecream.com/madison-shoppes/), [University Book Store](https://www.visitmadison.com/listings/the-university-book-store-state-street/177776/) and [Le C's](https://isthmus.com/food-drink/three-state-strreet-tea-shops/) inform shop use. Furniture and stock are authored approximations. See docs/art-direction.md for building references.
