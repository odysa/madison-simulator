# Red Gym exterior

Look up from Langdon Street at the entrance west of the middle tower. The stone sill climbs over the large arch and drops again at the stair windows. On the lake side three sloping piers separate four tall, round-headed windows. The broad stair wing facing Alumni Park accounts for the different window counts on the two long walls.

## Reading the building

The [National Historic Landmark record](https://npgallery.nps.gov/AssetDetail/NRIS/93001618) includes the [description and drawings](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/93001618_text) on pp. 4–7 and PDF sheets 23–25, and [archival photographs](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/93001618_photos) 1–5. These document three connected masses, the drill hall, the stair, the dressed sandstone base, the red brick and the battlements. The historical description predates the [1998 reopening](https://news.wisc.edu/red-gym-set-to-reopen/). Later public photographs guide features that changed during restoration.

| Elevation | Views | Features used |
| --- | --- | --- |
| Langdon Street | [UW Morgridge Center](https://morgridge.wisc.edu/wp-content/uploads/sites/529/2017/02/red_gym_2-e1753379011767.jpg), [south front](https://commons.wikimedia.org/wiki/File:University_of_Wisconsin_Armory_and_Gymnasium_%28Red_Gym%29%2C_University_of_Wisconsin%2C_Langdon_Street%2C_Madison%2C_WI_-_54303338248.jpg), [UW autumn doorway](https://msc.wisc.edu/wp-content/uploads/sites/439/2026/05/Red_Gym_door_fall_2023-10-31JM_3354.jpg), [hardware and masonry](https://commons.wikimedia.org/wiki/File:University_of_Wisconsin_Armory_and_Gymnasium_%28Red_Gym%29%2C_University_of_Wisconsin%2C_Langdon_Street%2C_Madison%2C_WI_-_54303329814.jpg) | Stepped cornice, upper slots, corbelled turret, brick arch, four plank leaves with dark iron straps, three curved lights and the 1893 tablet. |
| East | [UW October aerial](https://news.wisc.edu/content/uploads/2024/04/Aerial-Memorial-Union-2023-10-22JM-4182.jpg) and [upper room](https://msc.wisc.edu/wp-content/uploads/sites/439/2023/10/MSC-Lounge-Default-Set-up.jpg) | Eight round-headed drill hall lights, six external piers, raised lower sills and upper hoppers. |
| West | [UW from Alumni Park](https://news.wisc.edu/content/uploads/2017/10/AlumniPark17_6778.jpg), [2024 aerial](https://news.wisc.edu/content/uploads/2025/08/Drone-Red-Gym-2024-06-10BR-008.jpg), [2026 view](https://news.wisc.edu/content/uploads/2026/08/Memorial-Library-Special-Collections-Drone-2026-04-16AD-30.jpg) | Six drill hall openings, two piers, reopened clerestory, roof lights, two short stair towers and present west doorway. The temporary staging is omitted. |
| Lake | [UW from the northwest](https://news.wisc.edu/content/uploads/2026/04/Terrace-Drone-2025-09-17AD-041.jpg) and [shoreline](https://news.wisc.edu/content/uploads/2020/10/AlumniPark_shoreline17_6367.jpg) | Tapering buttresses, four window axes and seven smaller rectangular lights above. The large fire escape in the archival photograph is gone. |

## Scale and limits

The exterior takes its axes, 2.86 m entrance datum and 4.74 m rise to the gallery from the [indoor visit](redgym.md). The nominal historical drill hall measured 160 by 93 feet. In the game its walls enclose about 49.9 by 28.4 m. The side sashes share an interior sill 2.915 m above the gallery. Their arches spring another 3.225 m up. The stair wing obscures part of the west wall.

The [Morgridge Center view through the open door](https://morgridge.wisc.edu/wp-content/uploads/sites/529/2017/06/CPO-Meetings.jpg) shows the timber leaves swinging outward in front of a glazed vestibule. The wood doors are closed in the fall view. A 5.83 m brick vault surrounds a 4.63 m oak frame set 1.53 m behind the wall. The fanlight, entrance and landing share the interior doorway's centreline. Estimating the centreline from exterior photos relative to the six narrow upper windows puts the real opening roughly a metre farther east. The game keeps the doors aligned across the outdoor and indoor scenes.

### Roof profile

[USGS 3DEP returns from Dane County in 2017](https://usgs-lidar-public.s3.amazonaws.com/WI_DaneCo_2017/ept.json) give a rise of 0.662 m per metre of run for the main roof and 0.659 m for the aisle roofs. Heights above the entrance are about 15.4 m at the low eaves, 24.4 m at the gable shoulders, 27.9 m at the ridge and 30.7 m at the two centre finials. The two large lakeside drums now stand at about 20.1 m. They were previously about six metres too tall.

The fit uses the roof planes and parapets registered to the existing [mapped footprint](https://www.openstreetmap.org/way/37804098). The alignment shifted the samples approximately 0.8 m west and 0.7 m north. For 10,493 retained returns, the median absolute difference in height from the top of the model changed from 25.6 cm to 7.5 cm. The 95th percentile changed from 110.4 cm to 26.5 cm. These values describe the fit to the same data used for modelling. They do not measure absolute survey accuracy. The residuals are largest near the steep sides of the drum parapets and stepped gables.

### Walking around the building

Individual masonry courses, window subdivisions, metalwork, the small plaque lettering and restoration colours are estimates. Some stone projections and tower radii are reduced to preserve clearance along the existing paths. The nine west treads follow the continuous walking surface on a sloping site. A short paved connection at the top bends into the existing Alumni Park path. Its exact profile is estimated from the 2026 aerial and local ground levels. The planted border follows the edges of this connection and stays clear of the treads. The stair remains walkable, with a closed west exit. Only the Langdon entrance opens the public visit. Temporary scaffolding is omitted.

The model uses original geometry and the game's existing materials. It requires no external imagery or additional texture downloads.

## Checks

Run in the project root with Node and the project dependencies.

```sh
node tests/armory-exterior.mjs
node tests/building-geometry.mjs
node tests/building-budget.mjs
node tests/district-worker.mjs
node tests/landmarks.mjs
node tests/redgym.mjs
node tests/redgym-visit.mjs
node tests/rathskeller-visit.mjs
```

The first check builds the indexed mesh at all three distances, casts rays through the entrance, stair and drill hall openings, and checks the ridge, stepped gables, tower crowns and west stair. It tests clearance against the mapped shell at the three camera heights for walking, riding a bicycle and riding a recumbent. A planted landscape cell exercises the west stair with both borders present. No plant should emerge through the treads or their connecting walk. The test also reports the cost of the isolated building including the glazing attributes and index buffer. The building shares the district material and uses 16-bit indices at each distance.

| Detail | Triangles before → after | Buffer bytes before → after | Spatial batches before → after |
| --- | ---: | ---: | ---: |
| Near | 37,978 → 37,924 | 3,996,416 → 3,340,992 | 4 → 4 |
| Middle | 4,980 → 3,924 | 478,016 → 329,512 | 1 → 1 |
| Far | 1,558 → 1,332 | 142,788 → 106,480 | 1 → 1 |

At close range the wall mesh breaks at each opening so the arch, reveal, frame and glass occupy separate depths. At middle and far distances simpler window faces retain the large opening centres, roof pitch and principal silhouettes. The batch counts describe this one building in isolation. Culling, adjoining buildings and reflection passes affect the number of draw calls in a game frame.

For repeatable visual checks, use walking eye height, the normal lens and the positions below. Campus coordinates are in metres, yaw runs clockwise from north and positive pitch looks up.

| View | x | z | Yaw | Pitch |
| --- | ---: | ---: | ---: | ---: |
| Recess and hardware | 121.14 | 109.89 | 0.9° | 9.0° |
| Gables above Langdon | 125.75 | 133.90 | 1.9° | 16.0° |
| Alumni Park side | 80.03 | 77.85 | 80.9° | 17.1° |
| West stair | 96.08 | 70.68 | 89.9° | 17.0° |
| East lights | 144.08 | 91.72 | 354.0° | 37.0° |
| Lake buttresses | 128.57 | 37.64 | 181.9° | 40.0° |
