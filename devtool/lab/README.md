# Lighting Lab

Use `npm run dev:lab` locally. The command `npm run build:lab` produces the developer site in `dist-lab/`. Preview it with `npm run preview:lab`. Both `index.html` and `lighting-lab.html` open the same game. Keep this site separate from the public build in `dist/`.

The lab uses the campus renderer in the running game. Start exploring outdoors before using the console. The movement commands require a solo session. Reloading clears the lab state.

## Keys and commands

| Key | Action |
| --- | --- |
| Alt+J | Open or close the command console |
| Alt+F | Freeze or resume the scene |
| Alt+[ and Alt+] | Jump between review sites |
| Up and Down | Recall previous commands in the command field |
| Shift+P | Cycle the upstream WebGL performance HUD |

Select a channel in the Light Lab panel or enter `view 11` for albedo. Use `channels` to see the available IDs, `gain 2` for dim light, and `final` to return to the normal view. The renderer exposes 56 WebGPU and 62 WebGL entries, including the final image.

- `go r18c21/W` loads a named survey point. `go -1309,108,270,-5,walk` takes campus X, Z, yaw, pitch and travel mode. Use `here` to inspect the actual landing. A new collision or changed shore can invalidate an older point.
- `save A`, `save B`, `load A` and `load B` retain two comparisons in memory. `freeze`, `step` and `resume` control animation. `time 18.5`, `rain`, `snow` and `bloom off` override the scene. `reset` restores the original outlook.
- `stats` reports resolution, draw count, triangle count and observed frame intervals. `near` finds nearby walls and trees. `report` downloads a local JSON snapshot.
- From a stationary walking start, use `sweep 6 hd` or `pan 20` to measure short dark transitions. `stop` cancels a run. Motion and ordinary shadows can also trigger the detector.
- `glass r18c21/W r20c25/N` compares the window mask (62) and normal detail (60). `panes 0` returns the first results. Each row holds the point, interior pixel count, count with detail above 5, peak interior detail, all detailed pixels, dimensions and backend. An interior pixel and its four direct neighbors must all reach 250 in the mask. An empty mask gives no evidence about the pane.

## Repeating a view

Append `?renderer=webgpu&quality=high&qa=r18c21/W&view=62&freeze=1` to the developer page. Use `renderer=webgl2` for WebGL 2. The Copy link button records the pose and overrides. Browser automation can await `madison.go('r18c21/W',{view:62,freeze:true})`, then read `madison.stats()` and `madison.here()`.

Use `resolution=4k`, `5k`, or `6k` for 3840 × 2160, 5120 × 2880, or 6144 × 3456. Check device limits before testing large targets. Add `uncapped=1` to skip the game’s minimum frame interval in this lab. Browser refresh and the renderer’s in-flight frame limit still apply. The canvas stays at the requested resolution as the viewport changes. The projection follows the CSS viewport. Use a 16:9 viewport for square-pixel captures. The override leaves the normal quality and effect settings intact. Check both `resolution` and `renderTarget` in `stats`, and check the actual backend in case a device fell back to WebGL. Reduced-resolution passes such as bloom keep their usual scale.

Unsupported material paths stay black or gray. WebGL uses a sky panorama and a single cloud deck. Its separate cirrus and flare contributions are zero, and the post-flare frame matches the shaft output. The native surface lighting path has no separate material AO multiplier. The sum residual (19) is meaningful inside its coverage mask (23). Texture density estimates the primary mip-zero map from the local texture-coordinate and world-space gradients. It excludes procedural detail.

## Checks

Build both sites first. Run `CHROME=/path/to/chromium npm run test:lab` with a WebGPU-capable Chromium. It checks release isolation, compiles the scene, sky, water and display WGSL, then exercises the WebGL site in a browser. Use `RENDERER=webgpu` for the native site, `ALL_VIEWS=1` to read each view or `RESOLUTION=4k` for a hardware stress run. Set `COMPACT=1` to request touch input for the lower-memory software-renderer check. The quick check `npm run test:lab -- --shaders` stops after build isolation and WGSL compilation.

The Vite lab plugin checks the source locations it changes. When shader code changes, follow the corresponding new lighting term, update the diagnostic and compare channel output in the running game. Keep launch options and shader instrumentation inside the lab plugin.

## Desktop comparison

After building the lab, open `route.html?renderer=webgl2` on the preview site. Start exploring in solo mode, then select **Run five views** and keep the tab visible. Repeat with `renderer=webgpu`. The page pins the full-resolution color target to 3840 × 2160. It measures two seconds of warm-up followed by six seconds of normal game rendering per stop. It rejects hidden tabs, fallback, missing draws, unexpected target sizes and mismatches between WebGPU submissions and the game frame counter. The draw counters are renderer-specific. Consult [the benchmark notes](../../docs/webgpu-benchmark.md) before interpreting them.
