# A first-floor walk through Memorial Union

The visit connects Der Rathskeller, Der Stiftskeller and Lakeview Lounge. Four doors correspond to the two returns of the projecting lake bay and two public openings in Lakeview's north and west glazing. Visitors can cross the old hall, take the west arch into the billiards room, reach the food line on the east or turn into the glazed gallery.

## What the sources establish

| Place | Evidence | Details used |
| --- | --- | --- |
| Plan and architecture | [National Register record 15000255](https://npgallery.nps.gov/AssetDetail/NRIS/15000255), section 7 pp. 8–9, figure 3A and photos 13–14. [Union first-floor plan](https://union.wisc.edu/animation/mu/images/MU_F1_background_icons.png) | Arches, northern stage and curved bay, square W capitals, original chain lights, cork ceiling, terrazzo, glazed chair rail, oak furnishings and western billiards room. The fireplace scenes depict a lecture in the west and a toast in the east. |
| Der Rathskeller | [Wisconsin Union history](https://terraceviews.org/did-you-know-about-the-rathskeller/), [UW's empty hall](https://news.wisc.edu/content/uploads/2020/06/03MemU_Rathskeller_empty20_9572-1024x681.jpg), [stage and lights](https://news.wisc.edu/content/uploads/2019/12/28MIT2019_WWC_Rathskeller19_2828-1024x683.jpg), [hearth](https://terraceviews.org/wp-content/uploads/2017/01/Screen-Shot-2017-01-18-at-2.00.27-PM.png), [tabletop](https://news.wisc.edu/content/uploads/2020/12/06Rathskeller_Heart20_7825-1024x683.jpg) | Pier spacing and vault profile estimated from the seated view, old pendant shades, near-black cork, deep red wainscot, inset tiled hearths and worn table tops. |
| Terrace and Alumni Park | [National Register record 15000255](https://npgallery.nps.gov/AssetDetail/NRIS/15000255), photos 8–10, [October Terrace photograph](https://news.wisc.edu/content/uploads/2026/11/Fall-central-campus-2026-10-23AD-3424.jpg) and [view from the shore](https://news.wisc.edu/content/uploads/2026/12/Spring-Campus-2026-03-09TW-3526.jpg) | Sandstone apron beneath the balcony, exposed trees, coloured seats and the chrysanthemums between tiers of steps. Curved paths, planted beds and seat walls follow the campus model's [OpenStreetMap](https://www.openstreetmap.org/copyright) geometry. |
| Food line | [UW's counter view](https://news.wisc.edu/content/uploads/2017/10/Rathskeller.gif), [Union renovation notes](https://terraceviews.org/der-rathskeller-features-new-food-same-comforting-feel/), [current dining page](https://union.wisc.edu/dine/find-food-and-drink/der-rathskeller) | Bowed service top, low warm pass, dark pendants, queue rails and menu header. |
| Der Stiftskeller | [Union renovation notes](https://terraceviews.org/der-stiftskeller-reopens-with-murals-history-still-intact/), [UW's reopening photo](https://news.wisc.edu/content/uploads/2014/02/Stiftskeller14_1524.jpg), [bar](https://union.wisc.edu/sites/default/files/image/2025-04/Stiftside3.jpg), [billiards](https://union.wisc.edu/sites/default/files/image/2025-04/Dine-Unit-580x460-Stiftskeller2.jpg) and [dining page](https://union.wisc.edu/dine/find-food-and-drink/der-stiftskeller) | Tiered order counter, three hanging boards, glazed steins, three pool tables, brass lights, acoustic tile, painted ribbons and a hillside scene. |
| Lakeview Lounge | [Opening interior](https://news.wisc.edu/content/uploads/2016/12/47_MIT2016.jpg), [study tables](https://terraceviews.org/wp-content/uploads/2023/10/MemorialUnion_MURFirstFloorOpening2016-OpeningEvent12.5.16_AM_112-1024x629.jpg), [counter](https://union.wisc.edu/sites/default/files/image/2025-04/LL.jpg), [dining page](https://union.wisc.edu/dine/find-food-and-drink/lakeview-lounge) | Window orientation, timber lattice, pendant globes, contrasting floor finishes, striped and patterned curved seating, wood shell chairs, menu panels and study materials. |

These photographs and plans informed the model. The shipped illustrations, lettering layouts, fictitious carved initials and material textures were drawn or generated specifically for this visit. No photograph, scan or reproduction of a historical mural is embedded. Pirata One by Rodrigo Fuenzalida and Nicolas Massi ([SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/pirataone/OFL.txt)) and DejaVu Sans and Serif are used to rasterize signs offline. No font files are needed to display them.

## Scope and limits

This is an architectural interpretation across several dates. The external door centres follow the campus model. Interior dimensions, the precise return to the gallery, furniture, ceiling fixtures, service equipment and counter positions are estimates. The stage and raised hearths are scenery. A flat floor at 4.26 m joins all public areas in the visit. Staff-only rooms, the full circulation network, other floors and several doors remain closed. Menu illustrations suggest food categories. The game's shop catalogue controls availability and prices.

## Runtime and checks

`createRathskeller` in `src/rathskeller.js` receives a dedicated scene. It returns the entry view, four exits, three order points, `blocked`, `tick` and `dispose`. `staff` and `seats` provide world-space placement, heading, floor or seat height `y` and absolute `tableY` for independently animated people. `visibleAt(x,z)` is the conservative room mask from the most recent camera tick. Callers still test each person's projected bounds.

The outdoor view reuses the campus seat inventory, shoreline, building geometry, tree atlas, sky and elevation data. Distant water, shadows and the fleet use cheaper stand-ins. Reflections use six locally projected environment captures. The visit has its own light maps and no need to keep rendering the full outdoor scene. The frame tests compare room culling with the result of drawing all rooms from the same pose.

Run the following from the project root after installing the standard project dependencies. The first two checks require Node alone. The optional visual test needs a local Chromium executable. Set `CHROME` if it is outside `/usr/bin/chromium`, `RATH_PORT` to override the temporary localhost port, or `RATH_OUT` for the frames.

```sh
node tests/rathskeller.mjs
node tests/rathskeller-visit.mjs
node tests/rathskeller-live.mjs --render --compare
node tests/rathskeller-live.mjs --render --compact --toggle hall annex gallery lake
```

### Comparing the views

The local origin is the centre of the arch between the stage and the window bay. The x-axis runs east along the Union and z runs south. The hall's four central piers stand on an estimated 8.13 m cross span. The end and middle arches do not have the same width. The camera named `ref` uses an eye height of 1.236 m above the floor, a vertical field of view of 84.1° and a 1.505 aspect ratio to approximate the seated photograph. Ordinary walking views use 1.65 m and 64°.

| Camera names | What to compare |
| --- | --- |
| `ref hall ceiling` | UW's empty hall, the angle of the vault springs, chair rail heights and centre stage |
| `hearth toast lecture chair` | Tiled fireplace reveals, brass log irons, the two original scenes and the scratched finish on the oak |
| `line service rathskeller` | Food line and pickup counter, illuminated pass and register height |
| `tapside stiftskeller annex pool` | Staggered order ledges, clearance below hanging signs and space around the pool tables |
| `long gallery modern taps` | Opening photographs, timber grid, glazing, upholstered alcoves and the beverage counter |
| `terrace entrance north gallery` | Initial views looking in from each of the four entrances |
| `west lawn trees` | Rotunda from the outside, paths across the park toward the Red Gym, trusses and light through the trees |
| `exit0 exit1 exit2 exit3 windows lake` | Door alignment, the nine-sided window bay, light on the Terrace and Lake Mendota |

Pass any of these names after the visual test's `--render` flag. The `--toggle` option reloads the alternate sky without rebuilding the room. The `--compare` option verifies the same pixels with room culling enabled and disabled. Add `--all` to cover all 42 viewpoints, including every counter and exit. Use `--portrait` to check 390 by 844 mobile framing.

## Rebuilding the five local textures

The WebP files in `public/inside/rath-*` ship with the game. These commands are only for changes to surfaces, room construction or light placement. They run offline with ImageMagick 7. The print step also uses Inkscape, Fontconfig, DejaVu and [Pirata One](https://github.com/google/fonts/tree/main/ofl/pirataone). Point `RATH_FONTS` at a local directory containing `PirataOne-Regular.ttf` if it is not installed globally. The light baker uses a C++17 compiler with OpenMP, Embree 4 development headers and the Embree library. Set `CXX`, `EMBREE_INCLUDE` and `EMBREE_LIBRARY` for a nonstandard toolchain.

```sh
node tests/rathskeller-tiles.mjs --write
node tests/rathskeller-art.mjs --write
SAMPLES=256 OMP_NUM_THREADS=1 node tests/rathskeller-bake.mjs --write --inspect
```

The bake emits one chart per lit face, direct lighting from 242 sources, two diffuse bounces, visibility at the two sun positions and a sky fraction. The first set of indirect rays also captures short-range occlusion under the chairs and mouldings. Six reflection probes share the same scene. `--inspect` adds small diffuse-only pinhole renders in the temporary output directory. The two other generators also accept `--inspect` to produce a private copy. Packing is deterministic. After changing geometry, inspect the result and refresh the chart size and coordinate checksum in `tests/rathskeller.mjs` together with the light, sunlight and probe sheets.
