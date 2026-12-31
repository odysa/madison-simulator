# A walk through the Red Gym

Enter at the big arched doors on Langdon Street. The stair is on the right. Follow the broad first flight east, turn at the end and come back up the other side. The paneled oak doors open into the second-floor gallery. Continue into the old drill hall to find the Multicultural Student Center Lounge on the right and reading seats on the left.

This visit is a reconstruction of selected public areas. The source photos span different years and furniture arrangements. Office interiors, classrooms, event spaces, upper mezzanines and service routes are outside the playable area. The simulation does not describe current access, opening hours or accessible routes.

![Looking through the art gallery toward the former drill hall](screenshots/armory-gallery.jpg)

## Evidence and interpretation

| Area | Public references | What informs the model |
| --- | --- | --- |
| Headhouse and drill hall | [National Register record 93001618](https://npgallery.nps.gov/AssetDetail/NRIS/93001618), [nomination and drawings](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/93001618_text), pp. 6–8 and PDF sheets 23–25, [photographs](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/93001618_photos), especially 3, 5, 6 and 9 | Position of the broad turning stair, balusters and newels, entrance vestibule, narrow timber boards, cream brick, 9½-foot paneled doors, high arched windows, riveted steel bents and the north end wall. |
| Present circulation | [UW on reopening in 1998](https://news.wisc.edu/red-gym-set-to-reopen/), [UW on the restoration](https://news.wisc.edu/smooth-move-expected-at-red-gym/), [Morgridge view of the entrance](https://morgridge.wisc.edu/wp-content/uploads/sites/529/2017/06/CPO-Meetings-1024x578.jpg), [undergraduate gallery](https://news.wisc.edu/undergraduate-art-gallery-opens-in-red-gym/), [2024 exhibit](https://news.wisc.edu/latine-heritage-month-at-uw-madison-shines-a-light-on-the-power-of-the-arts/), [2020 alterations](https://news.wisc.edu/remodeling-project-improves-student-spaces-at-red-gym/) | Surviving staircase, inner glass and brass doors, older steel above modern partitions, student gallery, inserted mezzanines and acoustic baffles. The outer leaves stay shut to match the game exterior. |
| Room 249 | [MSC visitor guidance](https://msc.wisc.edu/about/), [MSC rooms and uses](https://msc.wisc.edu/msc-room-reservations/), [default setup](https://msc.wisc.edu/wp-content/uploads/sites/439/2023/10/MSC-Lounge-Default-Set-up.jpg), [alternate seating plan](https://msc.wisc.edu/wp-content/uploads/sites/439/2024/06/Lounge-open-circle-style.png), [2024 room photo](https://msc.wisc.edu/wp-content/uploads/sites/439/2024/06/441923975_860456452618505_1435131554083097545_n.jpg), [earlier room view](https://msc.wisc.edu/wp-content/uploads/sites/439/2016/10/Robinson_MSC15_3529.jpg) | Four pods of tables, mesh chairs with sled bases, long bench, six café tables and stools, game cabinet, sofa, twin entrances, monitor, lectern, fan and sloping glazed screen. The paired windows, media cabinet and 30-inch work surfaces provide a scale check. The door swing follows the alternate seating plan. |
| Surfaces and details | UW views of [steel and game cabinet](https://news.wisc.edu/content/uploads/2024/11/MENA-Bazaar-2024-03-01AD-7755-Enhanced-NR-1024x682.jpg), [windows](https://news.wisc.edu/content/uploads/2025/08/APIDA-Heritage-Event-2023-04-01BR-1194-1200x799.jpg), [partitions](https://news.wisc.edu/content/uploads/2023/03/MENA-Bazaar-2023-03-01CM-1221-1024x681.jpg), [study tables](https://news.wisc.edu/content/uploads/2022/12/Studying_Red_Gym22_2350-1024x681.jpg) and [red gallery railing](https://news.wisc.edu/content/uploads/2018/08/Cultural-Center-students-on-balcony-1024x683.jpg) | Painted historic brickwork, slender muntins, capsule lights, study furnishings, notice boards and a quarter-turned carpet weave. |

The nomination gives the historic drill hall as 160 by 93 feet. Its drawing and the existing game exterior give a modeled shell about 49.9 by 28.4 metres including wall margins. The nomination describes a 43-foot height. The transverse drawing places the underside of the structure over the trusses at about 10.5 metres above the upper floor at the printed scale. The model follows that lower visible ceiling line. The modern partitions, exact rises, window views and gallery layout are estimates. The exhibits, posters, notices and room plaques are original illustrations. The game embeds no UW or National Park Service photographs.

## Navigation and rendering

The plan uses the same tilted axes and 2.86 m threshold elevation as `landmark-armory.js`. The approach on the outdoor walk is about 8 cm below the threshold. The two playable levels cross at the stair and at the stacked passages. Pass the previous absolute foot elevation as the final argument to `floorAt(x,z,foot)`, `areaAt(x,z,foot)` and `blocked(x,z,radius,foot)`. The landing between the two flights is 5.23 m above lake level. The upper floor is 7.60 m. The geometry has 28 individual risers and the eye moves on an interpolated walking surface through the tread centres. The four `stairs` points on the visit follow the two flight centrelines and cross the half-landing, in ascending order and in campus coordinates.

Only the outdoor sash receives the special view of the neighbouring Pyle Center, Memorial Library, Memorial Union and autumn crowns. Interior glass transmits the view into the connected rooms. The visit borrows the outdoor sky and tree textures and uses the same solar bearings and elevations. At the east windows, two layers of individual autumn sprays move against the more distant building as the viewer crosses the room. Six local reflection volumes, direct light at each sun position, sky exposure and two bounces of diffuse light are precomputed. The sky mask has 17 soft levels. The independent direct sun masks are kept lossless to avoid mixing bright and shaded windows across the two times of day.

Long edges at the windows and landings are split at the ends of adjoining masonry and trim. This closes hairline gaps on single-sample displays. The split takes place after packing the light maps, preserving the area and texture coordinates of each face. The complete visit has 23 batches, of which only those in view and reachable by sight through the connected openings are drawn. The software rendering path uses the projected size of grain to filter the surface textures and omits the finest paper and metal flecks.

## Checks

Run from the project root. The first two require the project dependencies and Node. The optional browser checks use Playwright, a local Chromium executable and a temporary Vite server on localhost. Set `CHROME`, `REDGYM_OUT`, `REDGYM_WIDTH` or `REDGYM_PORT` to choose the executable, capture directory, frame width or port.

```sh
node tests/redgym.mjs
node tests/redgym-visit.mjs
node tests/indoor-stairs.mjs
node tests/redgym-live.mjs --render --compare --all
node tests/redgym-live.mjs --render --compare --seats
node tests/redgym-live.mjs --render --compact --portrait --toggle spawn cross upper msc reading
node tests/redgym-live.mjs --render --software --compare --toggle spawn gallery msc
node tests/redgym-live.mjs --render --guests --aa ref reverse chairs
```

The plan checks cover mesh area and texture continuity, both stair directions, both decks at the same coordinates, seated eye clearance and connected walkable areas. The visit harness tests actual WebP sizes, blocked entrances, culling, light changes, interrupted image loads and resource disposal. In the browser, `--compare` checks each culled frame against the same camera with the entire room drawn. The `ref` view looks past the near MSC door towards the cabinet in the UW setup photo. `--seats` tests every free seat with the same eye height and downward angle used for sitting. The guest test uses the indoor character shader and places three pairs of students at work tables.

To check entry from Langdon Street and meet a friend upstairs, run a local room server with `npm run dev:rooms -- --port 5227`. In a second terminal run

```sh
URL=http://127.0.0.1:5227/ INSIDE=redgym MOBILE=1 DOORS=1 node tests/indoor-live.mjs
URL=http://127.0.0.1:5227/ INSIDE=redgym node tests/friends-live.mjs
```

The multiplayer test puts the two players on different floors in the same part of the building. The marker, name and shadow disappear from the other floor. The guest can then join the host at a second-floor table and follow them out through the Langdon entrance.

## Rebuilding the local artwork and light

The game ships five dedicated `public/inside/redgym-*.webp` files. It reuses the Union's `rath-tiles.webp` for material samples and its chart packer and offline renderer. The illustration generator uses Inkscape and the Liberation Sans and Serif fonts. The texture commands use ImageMagick 7. The ray checker and light baker additionally use a C++17 compiler, OpenMP and Embree 4. Set `CXX`, `EMBREE_INCLUDE` and `EMBREE_LIBRARY` to override the local compiler, include path and library argument.

```sh
node tests/redgym-art.mjs --write
node tests/redgym-yarn.mjs --write
RAYS=1711 STEP=.216 RADIUS=.226 node tests/redgym-rays.mjs
OMP_NUM_THREADS=1 SAMPLES=384 node tests/redgym-bake.mjs --write --inspect
```

The ray checker samples the standing and seated viewpoints, tests the shell above and below each walkable position and reports any uncovered directions. The light bake writes a separate set of diffuse pinhole checks with `--inspect`. Set `REDGYM_OUT` to keep the bake in a particular scratch directory. Regenerate the light, solar and probe sheets together after changing geometry, surface assignments or fixtures. Check the light chart dimensions and coordinate checksum before accepting the updated sheets.
