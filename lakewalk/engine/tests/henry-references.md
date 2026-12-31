# State Street, N Henry Street and W Johnson Street

[Issue 16](https://github.com/odysa/madison-simulator/issues/16) covers the east end of the walk from Library Mall to this intersection and the neighbouring storefronts and residential buildings. Capitol Square remains a distant view. The existing campus, height, shoreline and lighting files are unchanged.

## Entrance handoff

The game measures metres from 43.077° N, 89.4° W, with x east, y up from Lake Mendota and z south. These are model coordinates from the near-detail door records, rounded for integration. The horizontal unit normals point out onto the sidewalk. Add 1.6 times the normal to (x, z) for a clear point in front of the door and use the local floor height there.

| Door | Footprint | Threshold (x, y, z) | Outward (x, z) |
| --- | --- | --- | --- |
| [The Globe, 309 N Henry](https://www.openstreetmap.org/node/14278618883) | [425416196](https://www.openstreetmap.org/way/425416196) | (796.317, 7.336, 209.185) | (−0.73480, +0.67828) |
| [Ovation 309, W Johnson](https://www.openstreetmap.org/node/9555439589) | [880849781](https://www.openstreetmap.org/way/880849781) | (788.039, 6.318, 290.486) | (−0.69048, −0.72336) |

The Globe and the house at 311 share a footprint in the campus extract. The [restaurant outline](https://www.openstreetmap.org/way/1455361287), [storefront photo](https://static.goto-where.com/35382-albums-1.jpg), [Madison Commons article](https://madisoncommons.org/restaurant-brings-global-community-to-madison/) and [311 N Henry listing](https://offcampushousing.madisoncollege.edu/311-n-henry-street-madison-wi-house) informed the setback, left-hand door, brickwork, awning and window. The sign follows the burgundy version in the storefront photo.

Ovation uses the architect's [lobby](https://eua.com/wp-content/uploads/2023/06/Ovation-309-4.jpg), [street](https://eua.com/wp-content/uploads/2023/06/Ovation-309-scaled.jpg) and [aerial](https://eua.com/wp-content/uploads/2023/06/Ovation-309-6-scaled.jpg) views, the [city planning report](https://www.cityofmadison.com/planning/projects/rezoning/documents/27649StaffComments.pdf#page=3) and the [engineer's project description](https://www.pierceengineers.com/our-projects/ovation-309). Dimensions of signs, window bays, recesses, balconies and planters are estimates. Geometry and lettering are drawn in code. The game includes no reference photos.

## Rebuild the extension

The patch uses [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The Overpass response reported a base timestamp of 2026-12-28T06:48:08Z. [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) were accessed on 2026-12-28 through the AWS public bucket. See the [terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

Run from the project root with Python 3, NumPy, SciPy, Pillow and Shapely 2. The game loads the checked-in result offline. To refresh the streets with current OSM data, remove the date clause. Overpass servers with historical data can reproduce the earlier snapshot. Check for changed road geometry and feature counts when updating.

```sh
work=$(mktemp -d)
curl -fsSL -G 'https://overpass-api.de/api/interpreter' --data-urlencode 'data=[out:json][timeout:22][date:"2026-12-28T06:48:08Z"];
(
  way[highway](43.07236,-89.39061,43.07701,-89.38741);
  node[natural=tree](43.07236,-89.39061,43.07701,-89.38741);
  node[amenity~"^(bench|bicycle_parking|waste_basket)$"](43.07236,-89.39061,43.07701,-89.38741);
  node[highway~"^(street_lamp|traffic_signals|bus_stop|stop)$"](43.07236,-89.39061,43.07701,-89.38741);
  way[amenity=parking](43.07236,-89.39061,43.07701,-89.38741);
);out geom;' -o "$work/block.json"
curl -fsSL 'https://s3.amazonaws.com/elevation-tiles-prod/geotiff/14/4123/6015.tif' -o "$work/tile.tif"
python3 scripts/henry.py "$work/block.json" "$work/tile.tif"
```

The script clips the new data to x = 768–1024 and z = 0–512. It snaps endpoints within 35 cm of the campus street ends and writes `src/henry.json` and the identical compressed download `public/world/henry.gz`. This revision has 300 road and path segments, 94 surface areas, 187 tree positions and 82 fixtures. Of the 31 crossings, 16 have the parallel line treatment. Road widths, tree heights and the concrete aprons at the corner are estimates.

The 33 × 65 elevation samples are decimetres above lake level, spaced 8 m apart. The runtime interpolates to 2 m triangles, matches each survey edge vertex at x = 768 and blends over 32 m toward a 0.45 m local datum correction. The worker uses the same height field. Lighting beyond the original grid uses the existing edge samples. The player boundary extends from x = 618 to 874 only between z = 128 and 384, leaving a buffer on all three sides. Water travel retains its previous bounds.

## Storefronts and apartments

The blocks use the existing survey footprints. Door positions prefer OSM entrances. Where those are missing, the model projects a shop point onto a street wall or estimates its position from the frontage. Neighbouring tenants sometimes share a building. The names are a model of this streetscape at the time of the reference material. They do not constitute a current business directory.

| Area | Model and references |
| --- | --- |
| State at Gorham | [Badger Liquor](https://badgerliquorshop.com/about/) and [the UW street photograph](https://onwisconsin.uwalumni.com/content/uploads/2026/02/State-Street-2025-10-20JM_7924-600x0-c-default.jpg) inform the hanging sign, red siding and trim. [ReThreads](https://www.visitmadison.com/listings/rethreads-state-street/180409/) has twin yellow canopies. Le C’s and Mimosa face them across the street. |
| ōLiv Madison | [Retail plan, page 3](https://www.jacobsoncre.com/s/JCRE-Flyer-oLiv-GorhamSt-0925.pdf#page=3), [architect](https://www.antunovich.com/oliv-madison), [street views](https://www.harmonichg.com/madison/) and [New Here Coffee](https://www.olivmadison.com/amenities/new-here-coffee/). The tower steps back from the storefronts on the State and Gorham sides. |
| 300 block, south | [Ragstock](https://ragstock.com/pages/stores/madison-wi-state-street), [The Soap Opera](https://www.thesoapopera.com/pages/about-us), [Mackesey’s Irish Pub](https://www.visitmadison.com/listings/mackeseys-irish-pub/184824/), [311–315 State](https://www.crexi.com/lease/properties/337703/wisconsin-315-state-st), [Jazzman & Duet](https://www.jazzmanmadison.com/about) and an [older view of 305](https://www.loopnet.com/Listing/305-State-St-Madison-WI/3644667/). The former restaurant at 305 retains the green awnings without a tenant name. Display merchandise, furniture, window lettering and small signs are illustrative. |
| 300 block, north | [Triangle Market](https://www.madisonproperty.com/img/properties/p2720/property_StateSt3025.jpg) and [UW street photograph](https://onwisconsin.uwalumni.com/content/uploads/2026/02/State-Street-2025-10-18JM_0529-1200x900-1-600x0-c-default.jpg). The roof sample on the narrow tip of [the footprint](https://www.openstreetmap.org/way/359839957) missed the upper floor. The local model estimates 8.24 m to the parapet and approximately 12 m to the turret finial. [Soli](https://www.visitmadison.com/listings/soli-by-jazzman/184813/), [Parthenon](https://www.visitmadison.com/listings/parthenon-gyros/181909/) and [Madison Modern Market](https://shopmadmod.square.site/) help locate the intervening storefronts. |
| State Street station | [OSM shelter 1310765228](https://www.openstreetmap.org/way/1310765228), [BRT photographs](https://chi.streetsblog.org/2025/01/14/taking-a-ride-on-madisons-new-and-quick-bus-rapid-transit-line) and [stop 10077](https://metromap.cityofmadison.com/bustime/wireless/html/eta.jsp?direction=WESTBOUND&id=10077&route=A&showAllBusses=off). The destination sign is static. A tree sample inside the shelter is suppressed at runtime. |
| Henry and Johnson | [Plaza Tavern](https://www.travelwisconsin.com/food-drink/bars-taverns/plaza-tavern), [Windsor](https://windsor.stevebrownapts.com/), [Laurel Commons](https://www.rentable.co/madison-wi/laurel-commons) and [Lumen House](https://www.madisonproperty.com/tempuploads/openhouse_LumenHouse.pdf). The two small Johnson apartment buildings use estimates for roofs, materials and entries. |
| East of the intersection | [Baked Wings & Things](https://www.bakedwingsandthings.com/wi-location), [Noodles](https://www.openstreetmap.org/way/359839963), [Little Luxuries](https://littleluxuriesmadison.com/contact), [Anthology](https://www.anthologymadison.com/find-us/) and the [228–230 State facade](https://www.loopnet.com/Listing/228-230-State-St-Madison-WI/20544449/). |

To audit shop placement, use the following Overpass query with the same projection as above. The result is for manual comparison only. The game has no dynamic tenant feed.

```text
[out:json][timeout:20][date:"2026-12-28T07:27:56Z"];
(
  node[shop](43.07352,-89.39262,43.07593,-89.38881);
  node[amenity](43.07352,-89.39262,43.07593,-89.38881);
  node[entrance](43.07352,-89.39262,43.07593,-89.38881);
  way[building](43.07352,-89.39262,43.07593,-89.38881);
);out center;
```

## Checks

```sh
node tests/henry.mjs
node tests/street-doors.mjs
node tests/roadside-surfaces.mjs
node tests/district-worker.mjs
node tests/guide.mjs --all
node tests/kayak-guide.mjs --all
```

The Henry test checks the full State Street approach, the survey seam, eight terrain tiles, both doorway rays and 18 directed trips between Library Mall and the two doors across all three land modes. It also visits 40 named entrances from the junction in each land mode, checks the pub terrace collision and samples the station aisle.

In the browser, start at Library Mall and follow State Street east. Turn left at N Henry for The Globe or right onto W Johnson for Ovation. Use the map to check the stepped boundary. The main menu, multiplayer meeting limits and interiors are separate work.
