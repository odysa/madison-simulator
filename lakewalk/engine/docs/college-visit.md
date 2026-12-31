# College Library and Open Book Café

Enter Helen C. White Hall from the covered courtyard facing Observatory Drive. In the game the doors open onto the first floor. Walk straight past the information desk for a seat overlooking Lake Mendota. Turn right just beyond the gates to find Open Book Café on the lake side of room 1250, or turn left for the Ethnic Studies Collection and the tall ranges of the Main Collection.

## What the visit covers

The visit connects the public areas of 1209, 1193, 1191, 1250 and 1250A. It includes the three student services areas, checkout, course reserves, a tool lending desk, the west elevator lobby, two collections of books in the west wing, the reading room and café in the east wing, and the vending area. The player stays on one level. The lifts, stair doors, restrooms, staff areas, reserved classroom 1193D and spaces behind service counters are closed in this visit.

The room layout follows the public plan. The dimensions, lighting and furniture are estimates. Photos span different years and show changing arrangements. The booths sit on two steps as in the reference, so the game treats them as furniture and keeps the walking floor level. The books, screen content, posters, shelf labels and café boards are original set dressing. The three hot drinks and their prices match the game's menu. For current menus, hours, accessible routes, or study-room reservations, use the university sites below.

## Public references

- [College Library floor plans](https://www.library.wisc.edu/college/spaces/floor-plans/) and the [March 2026 first-floor diagram](https://cms.library.wisc.edu/college/wp-content/uploads/sites/5/2026/03/College_Library_Floor_1.png) locate the three wings, the lake side, counters, collections and vending room.
- [Accessibility at College Library](https://www.library.wisc.edu/college/about-college/accessibility/) describes the courtyard entry, the two banks of eight glass doors, the five entrance lanes and the elevator on the west side.
- [Study spaces](https://www.library.wisc.edu/college/spaces/study/), [instruction spaces](https://www.library.wisc.edu/college/spaces/other-instruction-spaces/) and [Student Services](https://www.library.wisc.edu/college/spaces/student-services-area/) give room uses and the counts of three, eight and two tables in 1209A, B and C. The [Student Services photograph](https://cms.library.wisc.edu/college/wp-content/uploads/sites/5/2014/05/studentservices3-e1401161475532.jpg) shows the maple dividers, upholstery and bench arrangement.
- Wisconsin Union's [Open Book Café](https://union.wisc.edu/dine/find-food-and-drink/open-book-cafe/) and its [interior photograph](https://union.wisc.edu/sites/default/files/image/2025-05/OpenBook.jpg) informed the stepped cherry booths, the café columns and the row of coffee dispensers. College Library's photographs show [the service line](https://www.flickr.com/photos/collegelibrary/52063076005/), [the corridor by room 1250](https://www.flickr.com/photos/collegelibrary/55695766028/) and [the vestibule](https://www.flickr.com/photos/collegelibrary/55721843440/).
- UW–Madison's photographs show [group tables and the lake window mullions](https://news.wisc.edu/content/uploads/2023/12/4-Studying-2023-12-08TW-3131.JPG-1024x682.jpg), [portable whiteboards](https://news.wisc.edu/content/uploads/2026/05/Finals-Study-2026-05-04TW-2165-1200x799.jpg), [shelf details](https://news.wisc.edu/content/uploads/2022/04/Schimke_Elise17_2281.jpg) and [the view over the moorings](https://news.wisc.edu/content/uploads/2018/04/White_library_study16_8307-1024x683.jpg).
- The [campus aerial](https://news.wisc.edu/content/uploads/2018/11/Aerial_Campus18_9731.jpg) and [courtyard view](https://news.wisc.edu/content/uploads/2018/03/College-Library-in-Helen-C.-White-Hall.jpg) show the north frontage, stairs, concrete supports and bicycle parking. The courtyard follows [USGS 3DEP's 2017 Dane County elevation data](https://usgs-lidar-public.s3.amazonaws.com/WI_DaneCo_2017/ept.json). The gallery extends about 5.4 m from the entrance. Its parapet reaches about 9.6 m above the floor and the upper eave reaches 16.6 m. The central court is open to the sky beyond it. The two flights share a landing and the upper landing continues to the west wing. The well walls along Observatory Drive and the planting below street level are estimates. The registration uses [OpenStreetMap way 37749300](https://www.openstreetmap.org/way/37749300) and [entrance node 5448561143](https://www.openstreetmap.org/node/5448561143), © OpenStreetMap contributors under the [ODbL](https://www.openstreetmap.org/copyright).

These sources guided the model. The game includes no copies of the reference photographs, floor plans or posters.

## Coordinates

The campus grid measures metres east and south. Heading is in degrees clockwise from north. The finished floor is 9.47 m above game water level, within 1 mm of the surveyed surface at the approach in the game terrain. The standing eye is at 11.12 m. Seated eye height follows the selected chair. The indoor map bounds are `[-155, 3, -60, 72]`.

| Position | East | South | Heading | Pitch |
| --- | ---: | ---: | ---: | ---: |
| Outdoor approach | −104.434 | 41.040 | 1.07° | 2° |
| Inside the vestibule | −103.679 | 34.051 | 1.07° | −1° |
| Exit | −103.704 | 35.400 | 181.07° | −2° |
| Café order point | −79.510 | 15.906 | 271.07° | −2° |
| Barista | −81.816 | 15.863 | 91.07° | 0° |
| Information desk attendant | −110.059 | 22.525 | 181.07° | 0° |

The floor, collision grid, map and camera all use the same transform in `src/college-plan.js`. The local X axis follows the long lakeside wall. The café worktop is 1.04 m above the floor. The checkout desk is 1.033 m high. Each attendant stands 40 cm behind the edge. A reach of 41.8 cm lets the hands rest on the worktop. Only the café accepts orders.

## The Observatory Drive court

The courtyard, low roof, two wings and upper floors are fitted to the 2017 Dane County LiDAR returns and checked against UW's aerial and entrance photographs above. The open part of the courtyard has a level path to the library. Walk up the exterior stairs to reach the elevated walkway. Both the walkway and the passage underneath it are open, and outdoor directions use the ground entrance. Upper rooms are outside the visit.

The entrance glazing looks into a view rendered by the game. Rebuild that texture after changing the lobby or camera with the following commands from the project root.

```sh
HCW_WIDTH=1500 HCW_OUT=/tmp/white node tests/college-live.mjs --render --aa windowView
ffmpeg -y -i /tmp/white/windowView.jpg -vf scale=1280:512 -c:v libwebp -quality 89 public/art/windows/library.webp
node tests/white-geometry.mjs
```

## Rendering and maintenance

`createCollege` in `src/college-visit.js` assembles the model and reads six local WebP sheets. A room can borrow the outdoor sky, tree and palette textures. Closing the visit frees the local sheets, reflection and shadow data, materials and meshes. Compact displays use smaller artwork and skip the sharpest reflections.

The geometry and shelf contents are deterministic. Each lit surface receives a separate patch in the light atlas, with 2,887,943 samples across the whole floor. An offline Embree solve samples the finite ceiling fixtures, daylight through the exterior glass, contact occlusion, two diffuse bounces and both solar directions. It also records six reflection probes. At runtime the shader projects the probes into the local room and adds the reflections of individual ceiling strips. Switching the time of day keeps the scene in place. Near a table or counter, the shader uses the animated wrist and finger positions to shade the surface below the hand. It also adds contact shadows under cups smaller than one sample in the light atlas.

The view outside the glass uses reduced versions of the campus elevations, terrain, October trees and the distant shore. The distant shore follows the same 64 m USGS elevation grid as the outdoor scene, sampled from the north reading windows. Twelve sailboats follow the outdoor scene's courses and anchorages. Thirty-four more boats fill the nearby piers. The arch, loading door and roof visible from the north study tables belong to the Water Science and Engineering Laboratory. Changing the pier setting swaps the seasonal decks in the window view while the player stays seated. The reduced scene omits street traffic, outdoor visitors and distant activity. Indoor visibility tests use the four main openings, full-height walls, the backs of the tall ranges and the actual window apertures.

The committed sheets are sufficient to run the game. Rebuild the art only after changing the artwork or its fonts. Rebuild the lighting after any change to geometry, material numbers, chart density, lamp positions or the average colours in the artwork. The order of the geometry batches matters even when the atlas dimensions stay the same.

```sh
python3 scripts/college-art.py
node tests/college-berths.mjs --write
OMP_NUM_THREADS=1 node tests/college-bake.mjs --write
```

The art script expects Python 3 with Pillow, NumPy and SciPy and the Open Sans and DejaVu TrueType families in `/usr/share/fonts/truetype`. It creates the prints, book bindings and material swatches plus `src/college-prints.js`. Regenerate `src/college-berths.js` separately after any change to the pier layout or marina. It reads the placement and sail colours of boats in the game. The optional bake uses the shared workshop frame and the solver exported by `tests/rathskeller-bake.mjs`. It requires a C++17 compiler with OpenMP, Embree 4 and ImageMagick 7. Use `CXX`, `EMBREE_INCLUDE`, `EMBREE_LIBRARY` and `MAGICK` for custom tool locations and linker flags. The final bake uses 448 hemisphere samples. For a quick check, `SAMPLES=12 HCW_OUT=/tmp/hcw node tests/college-bake.mjs --inspect` generates small diffuse-only views without replacing game assets.

### Verification

```sh
node tests/college-access.mjs
node tests/college-contacts.mjs
node tests/college-visit.mjs
node tests/college-berths.mjs
INSIDE=college node tests/portable.mjs
```

These check the entrance on the outdoor terrain, all four clearance radii, walks to 22 destinations, 184 chairs, seated visitors, hand clearance at both counters, the surfaces beneath 27 drinks, the window apertures, the courtyard roof and stairs, light patch separation, complete teardown, and the moorings and sailing routes in both pier configurations. The 14 seats reserved for conversations leave 170 available. The access test checks the route to every available seat and the ability to stand up or meet a friend beside it.

```sh
OMP_NUM_THREADS=1 node tests/college-sight.mjs --inspect
node tests/college-live.mjs --render --tour --compare
node tests/college-live.mjs --render --portrait --compact --toggle entry counter chair:34
node tests/college-live.mjs --render --history --motion sailing wake
```

The first optional test uses Embree to trace more than five million rays from standing and seated positions against the full scene, independently of the visibility decisions used by the renderer. The other tests use Playwright, Chromium and a temporary Vite server bound to loopback on port 5335. Set `CHROME`, `HCW_PORT`, `HCW_WIDTH` or `HCW_OUT` as needed. The `--compare` option renders a second frame with every interior batch enabled and compares the pixels. Use `--all` in place of `--tour` for all 59 standing positions. The `--history` pass uses the game's temporal filter. The `--motion` test checks lake movement over three seconds at a fixed camera position.
