# WebGPU materials and lighting review

[Staging cd7f687](https://github.com/odysa/madverse/commit/cd7f687f0080491861df0c6c1f76c8dbe757f60c) follows the [staging foundation](https://github.com/odysa/madverse/tree/candong/staging-foundation-20261231). The [dev foundation](https://github.com/odysa/madverse/tree/candong/dev-foundation-20261231) points to e18ad3d. The test site now serves the updated staging build.

## Six close checks

The 13 staging views were captured again at 1920 × 1080, High, 64° vertical FOV, RT off. Camera position, orientation, season, time and weather match the saved main dfda8a2 views. Local Chromium used SwiftShader for image checks only.

- Allen Garden (11). Cutout windows no longer write a solid rectangle over brick or timber. Combined wall and window tiles still draw their own wall. The lower brick, upper timber and glass probes measured RGB (135, 77, 57), (116, 79, 53) and (109, 115, 122).
- Red Gym (2, 8). Buff brick keeps the authored tint. The red facade retains its own material.
- State Street (3). Sample sign ink independently of the backing and surrounding shadow.
- Garden bridge (5). Preserve paint over the grain and use both horizontal axes on decking.
- East courts (5). Blend wire coverage and retain the solid posts.
- Carillon (13). Restore wood colour to street bench slats without tinting the frame.

## Shadows and weather

Solid conifer triangles now bypass the branch card mask in both the colour and shadow paths. The first two cascades retain the existing filter. An experimental foliage stencil and wider PCF produced doubled edges and extra texture reads on the Terrace. It was discarded.

Checked 120 season, time and weather combinations, ten GPU lighting samples, and 15 WebGPU captures. The two fixed grass patches at Bascom Hill differed by 54.8 display levels on a clear morning, 8.4 under cloud, 4.6 in rain and 14.0 on a clear night. The comparison includes surface colour and ambient light. No exposure or shadow settings changed. WebGL 2 passed the separate four-stop sunlight test.

## 4K desktop spot check

[20 raw windows](material-recheck.csv) · [Earlier two-run baseline](main-comparison.md)

One pass per build on the same desktop Chrome, staging first. High, 3840 × 2160, bloom on, RT off, two seconds of warm-up and five measured seconds per view. All 20 windows passed camera, target, preset, foreground and API checks. P95 is the mean of per-window 95th percentiles in milliseconds.

| View | Main FPS | Staging FPS | Main P95 | Staging P95 |
| --- | ---: | ---: | ---: | ---: |
| 01-terrace | 119.98 | 120.00 | 9.20 | 9.30 |
| 02-lakeshore | 100.80 | 120.00 | 11.60 | 9.30 |
| 03-bascom | 89.40 | 120.00 | 12.80 | 9.30 |
| 04-state | 81.87 | 120.00 | 14.00 | 9.20 |
| 05-mendota | 120.17 | 120.01 | 9.00 | 9.30 |
| 06-night | 82.14 | 120.00 | 13.90 | 9.30 |
| 07-windows | 74.22 | 120.00 | 15.00 | 9.30 |
| 08-rain | 120.00 | 120.01 | 9.10 | 9.30 |
| 09-snow | 120.00 | 120.00 | 8.60 | 9.30 |
| 10-pond | 81.17 | 120.00 | 14.00 | 9.10 |
| Mean | 98.97 | 120.00 | 11.72 | 9.27 |

The mean FPS difference was +21.24%. Main used 4× MSAA and staging used a single-sample target with spatial antialiasing. Staging approached the 120 Hz ceiling. These are whole-build results. They do not isolate the impact of the API or of this material patch.

## Reproducing targeted checks

Use a WebGPU-capable Chromium via `CHROME`. Run `node tests/native-facades.mjs`, `node tests/native-needles.mjs`, `node tests/native-field-wire.mjs` and `node tests/native-windows.mjs`. The facades check starts Vite and uses the actual garden camera. For `tests/sunlight.mjs`, run Vite separately and set `URL` to the local server with `?renderer=webgl2&rt=off`. Production, lab and benchmark builds passed. Mobile hardware was outside this review.
