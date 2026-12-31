# Mobile art and rendering budgets

The campus contains 6,540 buildings, 19,664 trees, 7,864 road records and 1,581 props. A street scene can contain hundreds of objects. Prioritize faces, brick joints, curb edges, bark and vegetation within reach. Use cheaper silhouettes to preserve the skyline across the lake.

## Reproduce the audit

From the repository root after a production build, run

```sh
node scripts/asset-audit.mjs --dist --check
node scripts/asset-audit.mjs --json > ../asset-inventory.json
```

The first command checks the 90 delivered files in `art`, `inside` and `world` against the build, including the two generated visitor packs. The second lists file dimensions, hashes, byte counts, packed images, per-asset triangle counts, percentile targets and exceptions. Remove `--dist` for a source-only check. The audit covers 76 WebP files, 2 JPEGs, 52 embedded WebPs in two visitor packs and 10 compressed data files. It reads image headers and checks packed ranges. It does not rate the visual quality of a scan or the placement of a UV seam.

## Texture allocation

The nine core sheets contain 76 color layers, 24 relief layers and eight close-up layers. Choose a profile at initial load. Compact High uses the higher-resolution close sheet when the memory estimate is at least 4 GiB. Browsers with no reported memory use a 4 GiB estimate. The estimate is a heuristic and needs device testing.

| Profile | Color and relief side | Close side | WebP source | RGBA8 with mips | Review ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact | 256 | 512 | 6.55 MiB | 44.00 MiB | 45 MiB |
| Compact High | 256 | 768 | 10.05 MiB | 57.33 MiB | 58 MiB |
| Full | 512 | 1024 | 19.04 MiB | 176.00 MiB | 177 MiB |

The high mobile profile downsamples each 1024-square source tile independently. Its 4,096 × 2,048 source sheet can transiently take another 32 MiB to decode. Inspect peak memory during startup, indoor transitions and repeated teleports. The ceilings apply to the core arrays alone. Visitor color and surface maps add up to 32.5 MiB compact or 130 MiB full with mipmaps if all 13 rigs are resident. The 16 indoor assets total 7.89 MiB compressed and about 212 MiB if every image were RGBA8 with mips at once. Load interiors on demand. Actual memory also includes terrain masks, geometry, reflections, post effects, browser copies and other resources.

For new content, use these review criteria.

- Ground and masonry within 4 m should target 256–512 source texels per metre in the close pass. At 768 px per side a repeat spans 1.5–3 m. Preserve physical brick dimensions, filter joint width over the pixel footprint and avoid duplicating coarse painted shadows in albedo.
- Use 128–256 texels per metre on ordinary walls and street furniture, and 32–128 beyond 25 m. Check tangent-space normal orientation, mip transitions and roughness at grazing angles. Do not enlarge an existing blurry source to meet the number.
- Keep compact visitor color at 512 × 768 and surface data at 256 × 384. Full images double both dimensions. Check skin, cloth and painted metal separately under afternoon sun and a nearby lamp.
- Seven source sheets exceed 2,048 pixels on at least one side. The full sky panoramas, treeline pair, canopy, natural and close sheets need explicit review on phones. Procedural clouds use an 80³ RG8 density and erosion volume (1.12 MiB) with mipmaps. The 80 × 72 atmospheric table stores angular and elevation samples. Judge both by cloud edges and horizon stability while rotating the camera.
- For masks, atlases and transparent vegetation, inspect edge bleed and distant shimmer during motion. Use mipmaps and independent padding or array layers. Recheck color-space handling whenever a channel changes meaning.

## Geometry

The automated check caps each group's nearest-rank 95th percentile. Bake or simplify detail when an entire group crosses the limit. Inspect individual outliers before reducing a landmark. Each successive LOD must cost no more triangles than its predecessor.

| Group | Count | Measured P95, near / middle / far | P95 ceiling | Objects above each ceiling |
| --- | ---: | ---: | ---: | ---: |
| Ordinary buildings | 6,486 | 1,554 / 346 / 134 | 1,600 / 360 / 150 | 313 / 310 / 280 |
| Authored landmarks | 54 | 35,303 / 4,860 / 1,332 | 36,000 / 5,000 / 1,400 | 2 / 2 / 2 |
| Broadleaf sample | 48 | 6,328 / 1,137 / 2 | 6,500 / 1,200 / 2 | 0 / 0 / 0 |
| Conifer sample | 48 | 2,934 / 912 / 2 | 3,000 / 1,000 / 2 | 2 / 0 / 0 |
| Woodland templates | 29 | 404 / 124 | 420 / 130 | 1 / 1 |
| Visitor rigs | 13 | 9,855 / 1,642 | 10,000 / 1,700 | 0 / 0 |

The two-level rows show near and far. All building LODs are regenerated from the survey. Memorial Union is the largest near landmark at 53,970 triangles. Ordinary near geometry reaches 24,653 triangles. The sample covers tree heights across both species groups, excluding extra view-dependent shoot instances. Grass templates use 29, 49 and 69 triangles per swatch across Performance, Balanced and High. Instance counts, overdraw and shadows matter more than template size alone.

## Mobile streaming and live verification

At ordinary focal lengths, measure from the camera to the closest edge of a cell. A 128 m building cell can retain detail well beyond the nominal threshold. The zoom lens selectively promotes cells in the view cone.

| Compact Balanced and High | LOD changes in metres | Streaming radius |
| --- | --- | ---: |
| Buildings | 70, 220 | 875 m |
| Trees (Balanced) | 24, 75 | 500 m |
| Trees (High) | 55, 95 | 500 m |
| Terrain | 36, 180, 400 | 815 m |

Use the live tool against a running development server. Match camera, quality, aspect ratio, time and ray settings when comparing two builds.

```sh
URL='http://127.0.0.1:5174/?rt=off' MOBILE=1 Q=2 node tests/mesh-budget.mjs 85.5,76.8,15,-4 terrace library bascom
URL='http://127.0.0.1:5174/?rt=off' MOBILE=1 Q=2 node tests/mesh-budget.mjs tree:5 tree:65 tree:100 tree:165
```

The report counts primary camera mesh submissions including instance expansion. It distinguishes attached and actually drawn meshes. Its totals exclude shadows, reflections, separate first-person overlays, points and post effects. Review any same-camera increase above 10% in triangles or calls. Check the actual cell LOD on either side of a switch.

Remaining checks include detailed UV-density sampling on procedural buildings and props, indoor memory residency, close-up accessory geometry, GPU timing and a sustained thermal test on physical phones. Verify with a 60-second ride across Alumni Way, an afternoon-to-night scrub, and fast travel between the Terrace and Bascom Hill. Record median and P95 frame times, dropped frames, peak memory and the device model. Use 33.3 ms as the initial frame-time target for 30 fps.

## Native display and baseline

New visits default to High. High and Balanced target the physical viewport, including fractional device scale and orientation. The display and temporal history stay at the canvas size up to device limits. Outdoor shading runs at 80% per axis, or 64% of the original pixel count. At 1179 × 2556 output the primary scene uses 943 × 2045. The eight jitter phases feed a display-sized reconstruction with camera reprojection, depth rejection, neighbourhood bounds and sharpening. Independently moving objects have no motion vectors, so inspect passing people and spinning wheels for ghost trails. The camera, stills and interiors use native shading. Auto and Performance retain explicit output caps.

For an A/B test append `&scale=1` for native shading or `&scale=.75` for a lighter pass. Native mode restores MSAA on eligible devices. The FPS readout samples rendered frames in windows of at least 750 ms. Use `stats=0` to hide it. With `stats=1`, compare active-play FPS for 0–5 s against 10–15 s and record P95, peak interval and fraction above 20 ms. The target is sustained 60 fps at native output (16.67 ms per frame). Repeat the same ride after several minutes of continuous play. The intervals include CPU and browser scheduling and cannot isolate GPU time. No software-rendered capture certifies the target.

A Chromium software-rendered touch viewport of 393 × 722 CSS pixels at DPR 1 with High, clear weather and ray tracing disabled produced the following primary camera submissions. These are geometry counts, not a timing estimate.

| Camera | Mesh draws | Triangles | Focus tree LOD |
| --- | ---: | ---: | ---: |
| Alumni Way | 112 | 385,543 | — |
| Terrace | 84 | 359,611 | — |
| Tree at 5 m | 51 | 238,722 | 0 |
| Tree at 65 m | 156 | 394,320 | 0 |
| Tree at 100 m | 152 | 350,746 | 1 |
| Tree at 165 m | 169 | 410,394 | 2 |

The camera moves between tree samples, so the totals include different surrounding scenery. Only the focus tree column describes the same object at four distances.

## Transitions and startup costs

High plans a new set of cells after 5 m of movement. Its first tree boundary is 55 m to protect the nearest 50 m. The next boundary on desktop is 118 m. The close pass adds curved grass blades and folded hedge leaves to surveyed plantings. The outer blades retract at 50–59 m. Dense turf stays close to the viewer. Each tree uses a branch mesh and selected curled shoots in addition to simpler foliage clusters. Some inner cutouts, hand-built plantings and shoreline art remain. Individual groundcover templates add 21, 39 or 132 triangles per instance.

The 128 m terrain cells have 2, 4, 8 and 16 m interior grids. All edges have the same 65 samples. With every cell above water, their triangle counts are 8,192, 2,424, 824 and 408. The fine lattice samples the actual coarse triangles during swaps. Terrain keeps its eight mask combinations. Six base material responses include shared asphalt beneath painted markings. The two strongest weights blend normal, roughness and occlusion data. The existing color overlays include wet edges and litter.

During movement, unrelated geometry uses complementary coverage masks over 420 ms. Both versions may draw during a transition. Jump cuts replace cells immediately. Check moving silhouettes and near-ground intersections in addition to a stationary screenshot. A mask test checks coverage for identical silhouettes, which cannot guarantee a perfect match for unrelated geometry.

A local reflection probe captures one face per frame into the inactive cube. The mobile pair of 64 px RGBA8 cubes with mipmaps costs about 0.25 MiB before depth. The facade shader reaches 16 active sampler units. Additional samplers require consolidating maps or a separate pass. Up to four mobile lights share a 384 × 576 depth atlas. A spot update uses one draw pass. A point light needs six initial faces and refreshes two faces per frame on compact devices. Only one lamp refreshes per frame. A miss can cost substantially more than a cache hit. Measure the entire frame with the optional stats panel.

## Reproducing the device comparison

To build the optional local comparison, put a clean checkout of upstream 9046582 with dependencies installed at ../original. Run the following from this checkout.

```sh
npm run build
node scripts/compare/build.mjs ../original
npm run preview
```

Open /compare.html in a WebGL 2 browser. Click the render button and keep the tab visible. The two production bundles share the same public assets. A build hook drives the same camera along Alumni Way. Each build renders separately with its own High resolution policy. Only 480 × 540 JPEG frames are kept for replay, at 12 samples per second. The page does not send frame data or driver information to a server. Use /?ride=alumni&quality=high&mode=recumbent&light=morning&rt=off&stats=1 to check live frame intervals on the new version. Tap once after loading to leave the camera rail early.

Software rendering can use different anisotropy and reduced postprocessing targets. Any offline capture is a visual regression aid. For release, record device, browser, thermal state, display scale, time to first frame, rolling P50/P95 while moving and repeated context-loss or memory pressure events. Count this separately from offline capture speed.

The first 50 m vegetation pass raised the Alumni Way measurement from 212,020 to 410,878 triangles. Compacting fully retracted roots beyond 61 m removed 25,335 triangles and six draws there. The last two metres protect movement between CPU updates. This optimization affects submissions outside the visible radius. The offline comparison film was captured before that last culling change. The published comparison uses the updated culling logic.


## Campus palette and night lighting

Use the unlit sRGB targets in `src/outdoor-materials.js` to grade scans. Preserve variation relative to the measured mean and keep relief, roughness and coverage in data space. The same palette applies across close and distant masonry, clay, limestone, concrete, asphalt, bark and grass. Terrain writes depth ahead of buildings and vegetation. A 96 × 96 RGBA16F cache stores representative terrain pigments and ground height over 48 metres. Contact tint fades over 13–19 m and moves with the streamed terrain in 8 m steps. It is a terrain classification estimate, so joints and individual blades need not match.

High uses ray intersections against finite room surfaces, shelves, desks and fittings inside eligible sash openings. A four-sample area approximation lights the room. The shader crossfades from solids to parallax at 28–48 m and from parallax to fixed artwork at 50–86 m. Window occupancy follows the aperture and clock. Emission fades at 460–730 m under atmospheric extinction. These rooms are visible through windows only. Authored interiors and bespoke storefronts retain their own treatment.

Near street lights keep forward material lighting and a shared shadow atlas. Distant lamps receive a depth-tested glow out to 500 m and a low-frequency ground pool fading at 190–270 m. On High and Balanced the deferred gather adds spill through low windows and the missing vertical response of street lamps outside the live budget. The CPU bins conservative projected volumes into 16 × 12 screen regions and 12 logarithmic depth slices. The fragment shader reconstructs visible positions and normals from depth. It shares the existing low-resolution light buffer with bloom and scattering. There is no depth readback or additional full-size G-buffer. This approximation cannot account for every occluder between a lit pane and the exterior.

The supplemental list holds 192 sources and up to 48 IDs per cluster, ordered nearest first. A 108 KiB integer list plus a 9 KiB source table are allocated. Tiny footprints fade from 72 to 12 pixels of estimated high-energy area. During a 400-view rotation test over four sampled neighbourhoods, the peak occupancy was 38. This is a sampled budget check. Denser views can overflow. Recheck this after adding lamp families. Use `tests/cluster-light.mjs` for coverage and capacity and `tests/cluster-live.mjs` against a Vite server for the illuminated and blocked samples.

## Red Gym exterior and local weather

Rebuild the exterior transfer with `node scripts/bake-armory.mjs` after editing
the Armory geometry. Run `node scripts/bake-armory.mjs --check` to compare the
uncompressed output. The four elevation maps are packed into the upper 960
rows of the existing 1024-wide architectural mask atlas. They add about 5
MiB of RGBA8 mip storage. The close facade still uses 16 texture units.
The bake integrates horizon angles on the projected mesh separately for the
upper and lower hemispheres. A depth check rejects unrelated surfaces behind
the visible elevation. This corrects the broad 4 m probe field around sills
and cornices, leaving direct sun, shadows and evening lights dynamic.
Small details behind another facade, foliage and reflected glass are not
fully represented by the bake.

| Geometry | Triangles | Vertex and index bytes |
| --- | ---: | ---: |
| Near | 37,712 | 3,340,968 |
| Medium | 4,734 | 398,332 |
| Distant | 1,332 | 106,480 |

Photo references for qualitative comparison only include [UW–Madison](https://exploreuw.wisc.edu/learning-spaces/),
[Madison Trust](https://www.madisonpreservation.org/past-programs-and-special-tours) and
[The Badger Herald](https://badgerherald.com/artsetc/2023/03/19/the-red-gym-rich-history-leads-to-home-for-student-organizations/).
The photographs are not bundled as game assets.

Use High with RT off, game time 48, and a manual clock for repeatable screenshots.

| View | East | South | Yaw | Pitch | Hour | Weather |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Langdon | 125.5 | 137 | 3 | 14 | 12 | clear |
| Street corner | 92 | 121 | 46 | 12 | 12 | overcast |
| Alumni Park | 72 | 99 | 56 | 8 | 9 | clear |
| Entry | 117 | 115 | 25 | 14 | 14 | clear |
| Tower | 109 | 120 | 24 | 20 | 10 | clear |
| West window | 101 | 73 | 90 | 19 | 10 | overcast |
| Alumni Way bike | 85.5 | 76.8 | 31 | -13 | 9 | rain or snow |

During precipitation the local roof cache projects detailed building
triangles vertically onto a 32 m square, 256 by 256 R32F map. It answers
ground, spray and particle queries. This does not trace wind through
doors or partial cover. A second 256 by 256 RGBA8 field stores radial
directions, distance and phase for rain impacts. Combined memory for
the two base levels is 512 KiB. The compact path submits up to 6,000
rain streaks or 5,040 snow points before depth, distance and visibility
rejection. Reduced motion suppresses precipitation particles.

Exercise the individual passes with `node tests/contact-patterns.mjs`,
`node tests/weather-surface.mjs`, `node tests/particles.mjs` and
`node tests/rain-cover.mjs`. Set URL to the Vite dev server to include
the WebGL covered-versus-open particle test. Run the first three Armory
checks with `node tests/armory-exterior.mjs`, `node tests/armory-shadow.mjs`
and `node tests/armory-ray.mjs`. Confirm performance on a physical handset
before making any frame-rate claim.
