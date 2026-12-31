# Madison campus art direction

The **art director** owns visual consistency and acceptance across buildings, outdoor props, vehicles, rooms, vegetation, water and lighting. The implementing owner below fixes issues and supplies reproducible views. The art director checks them independently, records unresolved defects with an owner here, and appends an entry when changing a standard or signing off a capture. The project lead owns integration, device profiling and release. A passing script alone cannot close a visual issue.

## Look and material standards

Aim for an inhabited, well maintained Wisconsin campus. Use real architectural dimensions and match construction details before adding surface noise. In daylight keep the ochre of wood, warm red masonry, cream limestone, lacquered Terrace colours and cool grey hardware distinct in the same exposure. At dusk keep glass transparent enough to see the room behind its sky reflection. Reserve intense colour for painted objects, signs and light sources.

- Use the [mobile art budget](mobile-art-budget.md) for density, texture memory, mesh limits and streaming profiles. Scale grain, brick joints and hardware to metres. Check the apparent size against a door, handrail or bike. Filter fine patterns before they shimmer.
- Use a rough dielectric response for stone and brick, directional grain and darker end grain for wood, dielectric pigment over coated metal and a coloured specular response only on exposed metal. Give glass a view-dependent reflection, rubber a broad dark response and leaf backs transmitted light. Snow rests on upward surfaces. Wet finishes darken and broaden or sharpen reflections according to surface roughness.
- Preserve contact and construction. Rails connect to posts, tabletops rest on supports, tires contact the road on grades, and windows sit behind frames. Check cast and contact shadows together. Avoid doubled darkness and painted-in highlights.
- Keep the room, building, vehicle and fixture identity stable across camera motion, quality and LOD. A distant light can be an emissive proxy. Its colour, position and timing must agree with the real local light.

## Interiors by landmark

**Architecture** assigns each room a building, floor, use and physical extent before choosing a layout. **Lighting** sets occupancy per room and controls the balance of transmission and reflection. The **art director** checks the result against the references and the game's corresponding enterable interior. The references guide architecture and room use. Furniture positions, colour variations and time-dependent lighting are design interpretations.

| Place and reference | What should read through the glass |
| --- | --- |
| Memorial Union east wing · [Terrace map](https://union.wisc.edu/sites/default/files/document/2025-05/Terrace-map-webPDF-22-0389-copy.pdf), [Lakeview Lounge](https://union.wisc.edu/dine/find-food-and-drink/lakeview-lounge), [interior](https://news.wisc.edu/content/uploads/2016/12/47_MIT2016.jpg), [counter](https://union.wisc.edu/sites/default/files/image/2025-04/LL.jpg) | One continuous dining and study area behind the north and west glazing. Use warm flooring, groups of café seats, table-height work surfaces, the timber ceiling grid, small opal pendants and a deeper service counter as scale cues. Preserve the aisles to the door bays. |
| Central curved bay and west wing · [Union floor directory](https://union.wisc.edu/visit/memorial-union), [hall, terrace and room references](rathskeller.md) | Keep Der Rathskeller's dark ceiling, oak furniture, hanging lamps and curved bay distinct from Lakeview. Distinguish the west lounge and theatre entrances with open circulation and lounge seating. On the upper floor, read Tripp Commons as a gathering room, with a continuous ceiling and fewer divisions. |
| Red Gym · [restoration and drill hall references](redgym.md) | Preserve the high arch, generous hall volume, structural bays, timber and stair landings. Keep ordinary rooms confined to appropriate wings. |
| Helen C. White Hall · [College Library plans and café references](college-visit.md) | Distinguish the library's long study tables and bookshelves from the café counter and entrance lobby. Track furniture across mullions. |
| State and Frances streets · [counter references](shop-windows.md) | Preserve distinct tavern, pizza and hot-food equipment and lighting. Anchor counters to shop boundaries. |
| State Street cafés and retail · [store and product references](dining.md) | At Colectivo, arrange a grinder and espresso machine behind a counter. At Chocolate Shoppe, group tubs inside a glazed dipping cabinet. Give the patisserie a tiered display with small pastries. In the University Book Store, break up the shelving with red and white clothing and caps. Leave an aisle clear behind each door. |
| Academic and administrative rooms · [building and entrance inventory](campus-buildings.md), [teaching survey](teaching.md) | Use different room families for teaching, group study, offices and circulation. A teaching room might show a long board with several rows of tables. In offices vary desk orientation, storage, blind height, lamps and the fraction of empty desks. Verify public evidence before adding specialised equipment. |

### Window review

- Put partitions at architectural boundaries. Carry furniture, floor height, ceiling and light across connected panes and transoms. A curtain wall should never repeat a desktop in each pane or restart the floor above a horizontal mullion.
- Use the same physical room identity for close intersections, simplified parallax, distant cards and projected light. Keep silhouettes and lamp schedules when removing fine detail. Bound room overrides to the intended facade and floor. Preserve authored storefronts and accessible entrances.
- Compare the Lakeview exterior with the game's [gallery](../src/rathskeller-lake.js), [seating](../src/rathskeller-banquette.js) and [service counter](../src/rathskeller-service.js). Inspect where the north run around z 41 turns onto the west return at x 27. The approximate floor elevation is 4.26 m. Check the door, sill and upper pane from both sides.
- At normal incidence the interior should remain visible behind trees and sky. At a grazing view let reflection strengthen smoothly. Check the underside of an overhang, a direct reflection, the darker shaded return and the room at night. Correct false partitions before changing Fresnel response.
- For Lincoln and Bascom use [UW's monument history](https://news.wisc.edu/uw-madisons-lincoln-statue-turns-100/) and [bronze conservation account](https://news.wisc.edu/lincoln-statue-to-get-cleaning/) as guides to silhouette and patina. Compare the head, coat, hands, chair and plinth as separate forms. Keep the support joint closed. At distance, simplify the casting as a coherent volume. Do not remove a dense sculpture by filtering individual small triangles. Check the curved inscription and the distant column shadows separately.

## Shadow geometry and surface markings

### Shadow proxies

The **rendering lead** owns proxy selection, memory, cache invalidation and profiling. **Architecture** owns the visible silhouette and any approved omissions. Keep an occluder at its real depth. A shadow mesh must preserve the roofline, parapets, overhangs, porticoes, openings and broad supports from the sun's viewpoint. A narrow frame that outlines a long shadow matters more than a decorative bolt. Never substitute an opaque box for a perforated screen, rail opening or transparent canopy.

- In [the cascade renderer](../src/cascades.js), the nearest slice uses original geometry or the assigned custom depth path. Only slices two and three use the optional [architecture proxy](../src/shadow-proxy.js) on eligible detailed building batches. Slice four uses a separate distant scene. Keep instanced foliage, animated meshes and custom depth casters on their intended paths. A proxy for sunlight needs separate validation before use for lamp shadows, reflections or precipitation.
- The current filter considers indexed batches with at least 300 triangles. It may omit triangles with longest edge below 1.2 m and altitude under 42 mm. Require at least 8% fewer indices before allocating a proxy. Share positions and bounds, dispose the extra index buffer when its owner unloads and restore the original geometry after rendering. Reassess the 42 mm threshold when changing shadow resolution or cascade coverage.
- Inspect identical cameras with proxies enabled and disabled. Test low morning sun and noon across Red Gym, a recessed entrance and an open colonnade. Walk backwards through each split, including a frame with the nearest cascade cached. Reject missing roof shadows, filled openings, detached feet, double shadows or a moving light leak. Check both warm and cold caches. Record shadow triangles, GPU time and additional index bytes before claiming a performance improvement.

### Paint, wear and decals

The **world artist** owns mark placement, scale and substrate response. **Rendering** owns filtering and depth order. The current terrain already layers paint into a local mask in [ground.js](../src/ground.js). [terrain-material.js](../src/terrain-material.js) selects the two strongest substrate weights separately. Nearby [street geometry](../src/roadside.js) and [marking materials](../src/roadside-material.js) add coverage, edge wear and dirt. Preserve these paths for static lane paint, crossings and weathering.

- Author at real scale with a stable world anchor. A mark changes pigment and local roughness while asphalt aggregate, concrete seams, shadows and weather remain visible. Add relief only when the actual material has thickness. Avoid coplanar duplicate faces and dark seams where geometry replaces the mask.
- Verify on a slope, at a curb, across a streamed cell edge and along the riding direction in clear and wet light. Check both close and distant passes for doubled lines, floating stripes, painted grass, UV crawl and sparkle. Keep small wear marks filtered into a stable average at distance.
- Consider a deferred decal pass only if many overlapping or dynamic marks need independent normal and roughness edits. First compare a bounded, batched forward implementation. Measure mobile attachment memory, bandwidth, draw count and frame time under the same conditions. Retain the existing layered path if extra passes do not improve measured cost or image quality.

## Review register and assignments

**Measured** means CPU geometry was built. **Indexed** means a source path was found. **Open** requires a fix or a visual check. **Accepted** requires a dated view or clip with build, camera, conditions, reviewer and result. Later entries in the change log supersede earlier open findings only for the exact view tested.

| Owner and area | Coverage and evidence | Next check for the art director |
| --- | --- | --- |
| Street art · Vilas Communications / East Campus Mall | Measured six picnic sets around x 68, z 472–494 in street.js, among 57 campus sets. Near detail includes rounded edges, separated planks, end grain, bolts and trestles. | Walk past x 68.1, z 484.9 at seated and standing height. Check both sides, end grain, support overlap and ground contact. Back away through both swaps. Confirm wood stays wood and the table never disappears within the far cell. |
| Waterfront art · generated furniture | Measured 81 Terrace sets via terrace-seats.js and enamel.js. Frances patio is a separate, near-only batch in frances-patio.js. | Keep the Terrace sunburst, enamel, seat holes, legs and foot shadows coherent at distance. Check Frances tables against the railing and pavement for floating parts and a conspicuous disappearance. |
| Street art · lamps, signs and furniture | Measured ordinary and Mall lamps, signals, flags, shelter, stops, bins, benches, planters, rental racks, parked bicycles and tourer. See street.js, life-enamel.js and mall-furniture.js. | At dusk check diffuser, proxy and pool alignment across swaps. Test the far Mall diffuser separately. Check wet benches, shelter transparency, painted tubing, planters, signal colours and banner legibility from both sides. |
| Vehicle art · parked and moving traffic | Measured 200 parked cars, four moving car shapes and one bus shape with two moving LODs. See life-motor.js and life-traffic-*.js. | Compare parked and moving paint in one exposure. Check clearcoat, cut lines, glass, alloy, tread, coach roof trim, plate readability, brake and headlamp states. Parked lights stay off. |
| Architecture and lighting · office windows | Indexed office-room.js, building-glazing.js, window-lod.js and lamp-gi.js. Near rooms use ray intersections and ceiling light integration. Distant rooms use an aperture-bound card. | Strafe and approach at noon and dusk. Inspect desk, shelf and fixture occlusion, consistent blind height, occupancy, reflection and falloff through the card transition. Check dark rooms stay dark and mullions occlude furniture. Separately check authored storefronts and enterable rooms. |
| Architecture · **333 East Campus Mall** | The user reported glass and cladding flicker by the banner. Two repaired stills pass. Motion remains open. Use geometry-audit.mjs and inspect the affected facade in motion. | Check both grazing directions, approach and retreat, high and low detail, with and without temporal filtering. Clip overlapping facade panels or separate real layers in depth. Inspect neighbouring panes, projecting signs and sill intersections after repair. |
| Waterfront art · lake and shore | Measured Goodspeed pier, cedar landings, hardware, moorings, 22 sloops, wake mesh, shore, railings and three bird templates. | Inspect at dock height, from water and across Lake Mendota. Check wood versus metal, mast shimmer, boat waterlines, wake sorting, reflection and empty mooring transitions. Check generic shoreline chunks separately. |
| World art · other paths | Measured rider bicycle, recumbent, kayak and sailboat, remote recumbent, kayak and sailboat, six walk drains, Terrace grates and Alumni Park service entrance. Indexed bridge, wayfinding, avatar and streamed roadside geometry. | Inspect handrails, gratings, drains, underpasses, remote rigs, close controls, skin, cloth and metal in direct and indirect light. Identify any shared shader that flattens a distinct material. |
| Environment art · remaining campus | Buildings, vegetation, visitors, sky and texture sheets use the separate asset inventory. | Compare Red Gym masonry, terrain seams, tree roots, clouds and skin under identical daylight and rain. Inspect reduced geometry while riding and moving shadows beneath trees. |
| Rendering lead · performance | Open device validation. Mesh counts omit shading, overdraw and thermal cost. | At native output log actual GPU/backend, quality, internal dimensions, frame-time median and 95th percentile, memory and dropouts after warm-up and a sustained ride. Target 60 fps, about 16.7 ms per frame. Software captures establish appearance only. |

## Acceptance route

1. Keep a clean baseline. Record commit or archived build, location, yaw, pitch, FOV, time, weather, traffic seed, quality, backend and dimensions. Compare the same camera and simulation instant. Review a normal phone-sized view and a full-resolution crop.
2. Repeat in clear sun, twilight and wet weather. Inspect shadow acne, screen corners, specular aliasing, transparent sorting, reflection, light leaks, snow cover and rain under shelter. Check contact from the reverse side.
3. Record continuous approaches, lateral movement and retreat. At each transition compare outline, hue, mean brightness, mip choice, normal response, transparency, occupancy, shadow, reflection and light pool. Watch several frames on either side and stop near the threshold. Flag persistent flicker, a one-frame hole, a moving seam or a light turning on with distance.
4. Measure thresholds using the correct coordinate. Street uses distance to a 52 m cell edge, reevaluated after more than 8 m of travel. High swaps at 18 and 76 m and releases at 215 m. Terrace uses 7 m cell centres with swaps around 10.9 and 29 m on hardware, 6.8 and 18 m on software, plus exit hysteresis. Moving cars and buses on High switch near 22 and 45 m with 3 m hysteresis. High office furniture blends to simpler parallax over 28–48 m, then to the distant card over 50–86 m. Recheck source when changing quality logic.
5. Inspect exposed interpenetrations and near-coplanar overlays separately. For intentional decals verify a stable depth order at grazing angles. For false positives document the hidden face or intentional joint. Check adjoining buildings and prop collisions manually. Retake the original moving view after each fix. A still image cannot resolve a flicker report.

## Reproduce the audit

Run from the repository root using the project's Node version.

```sh
node scripts/prop-audit.mjs
node scripts/prop-audit.mjs --json > prop-inventory.json
node scripts/asset-audit.mjs
node scripts/geometry-audit.mjs --json > facade-overlaps.json
```

[Prop audit](../scripts/prop-audit.mjs) counts survey records before and after Campus preparation and samples the final Street placements. These populations differ because some records move, merge, are rejected or are replaced by generated objects. It feeds the actual Street builder one placement per job with a stub light, then measures templates and static scene children. It counts indexed or non-indexed triangles per geometry reference, without multiplying by live instance counts. A zero at a distant level means intentional culling or a potential gap to inspect. Buffer byte counts exclude textures and GPU overhead. Tile IDs are local to the shader. Zero may represent painted steel or a custom shader. None of these metrics measure rendered quality.

JSON includes placement coordinates, geometry costs, tile IDs and a line index of common material, mesh, shader, weather and LOD terms across source files. The index is lexical and includes fallbacks. It cannot establish which shader ran or catch all indirect calls. Use the [asset inventory](../scripts/asset-audit.mjs) for packed assets and building budgets and the [geometry audit](../scripts/geometry-audit.mjs) to locate potential face conflicts. Review exposed overlaps in motion before making changes.

## Change log

- **2026-12-29 · Art director, v6 working tree.** Established the register and independent review route. Counted 1,581 surveyed entries, 1,663 after preparation and 1,714 placed Street objects across 15 types. Observed the picnic set change from 164 / 164 / 0 to 648 / 180 / 84 triangles per LOD in the first pass. Flagged the missing far Mall lamp diffuser to Street art and the 333 East Campus Mall flicker to Architecture. These were CPU and source findings.
- **2026-12-29 · Art director, v6 follow-up.** Rebuilt all 57 picnic sets after bolt simplification, now 488 / 180 / 84 triangles. Both lamp families retain the diffuser tag at all three levels. Stop, bus stop and flag supports retain the metal tag. The audit checks these roles and fails on unexpected empty meshes or increasing triangle counts.

### Geometry comparisons

CPU rebuild of the v5 and v6 snapshots on 2026-12-29. Each triple is the 95th percentile of triangles per placement, ordered near to far. Moving vehicle pairs are template costs. Zero marks an omitted LOD.

| Group | Sample count | v5 | v6 |
| --- | ---: | ---: | ---: |
| Picnic tables | 57 | 164 / 164 / 0 | 488 / 180 / 84 |
| Benches | 218 | 438 / 128 / 0 | 598 / 200 / 0 |
| Street lamps | 382 | 708 / 384 / 180 | 740 / 384 / 180 |
| Mall lamps | 20 | 512 / 196 / 104 | 512 / 196 / 124 |
| Bins | 83 | 296 / 124 / 0 | 328 / 124 / 0 |
| Parked cars | 200 | 5,632 / 888 / 0 | 5,920 / 888 / 0 |
| Moving cars | 4 | 7,044 / 888 | 7,332 / 888 |
| Bus | 1 | 8,750 / 1,444 | 8,950 / 1,444 |

If every Street placement were forced to the nearest LOD, the total would grow from 2,393,330 to 2,519,158 triangles. This artificial comparison isolates art costs. The actual scene streams nearby cells. The ten shared moving vehicle buffers grow from 2,338,384 to 2,418,880 bytes. Watch bike rack density, parked lots and the waterfront together in live performance tests.

### First visual pass, 2026-12-29

Art director review of v5 and v6 working snapshots at 848 × 574, clear weather. Poses are x, z, yaw, pitch. Day is 09:00 and night is 21:00. These are still-frame observations. Recheck changed geometry and shaders before closing motion issues.

| Capture | Pose | Observation and assignment |
| --- | --- | --- |
| Vilas wood, day | 69.35, 485.96, 308, −32 | The former repeating orange bands give way to quieter grain, side faces, separated planks and bolt rows. Wider Vilas and Mall views show stable-looking feet and contact shadows. Street art should verify reduced bolts and far transition in motion. |
| Street lamp, day and night | 39, 20, 345, 60 | Warm light reads as a frosted diffuser. The pole stays dark at night. The ordinary fixture reads clearly. Street art still owns the distant Mall fixture check. |
| Office, day and night | −99.89, 438.1, 122, 0 | Monitor stand, books, keyboard, desk edge and drawer pulls now read. Architecture should soften the overly uniform amber light and resolve noisy floor and ceiling junctions. |
| Banner corner, day | 79.15, 484.55, 171, 10 and 79, 481.95, 173, 11 | The broad pane overlap is reduced. A dark wedge and narrow vertical stripes remain at the foot of the cladding above the grey plinth. Architecture should recheck the base in motion. |

### Office verification, 2026-12-29

The art director reproduced the noisy diagonal joins and bands at the back of the office. The shader inferred room width by subtracting large world coordinates in neighbouring fragments. Projecting a camera-relative offset onto the pane axis in the vertex shader preserves precision with one interpolated float and no new vertex data. Repeated 848 × 574 mobile Chromium captures at the office pose above, clear at 09:00 and 21:00 with ray tracing disabled, show clean corners in both cases. Both frames reported zero WebGL errors. The office junction fix passes still review. The amber balance and moving transitions remain open. The building geometry and window LOD tests passed.

### Follow-up visual review, 2026-12-29

The art director inspected the final6 captures in mobile Chromium at 848 × 574 using the same clear daylight and night settings as the first pass. The following decisions apply to the sampled stills. No continuous camera move or phone performance measurement was included in this review.

| View | Finding | Owner and next action |
| --- | --- | --- |
| 333 East Campus Mall, seam2 and seam3 | **Pass for both poses.** The narrow vertical bands and dark wedge above the grey plinth are gone. The cladding meets the sill and stone base cleanly. | Architecture should verify while strafing beneath the banner. In the wider view at 73, 487, 35, −13, check whether the canopy cuts through the University Square lettering. |
| Office, close and lit | **Pass for the corner repair.** Both exposures preserve the desk, books and monitor through glass. The back wall has smooth corners and the skirting is straight. | Lighting should test a cooler indirect fill to retain material colours at night. Architecture should vary the visible furniture mix across adjacent bays. |
| Vilas, wood and wider table | **Pass at close range.** Grain follows the board, fasteners are distinct, slat ends have thickness and supports line up with the seat. A bench at −303.5, 174.6, 343, −20 shares the same finish. | Street art should check thin grain during a cycling pass and confirm the distant seats stay readable. |
| Bascom lawn, −270, 197.5, 279, −14 | **Open.** The dark transition band is softer than in v5. A boundary between dense near blades and smooth turf persists. Isolated black flecks are present at matching locations in both builds. The hill view at −272, 191.5, 278, −12 also shows them. | Environment art should isolate grass, litter and contact shadows in separate toggles. Inspect apparent shoots on the 333 pavement and bright green pinpoints in shaded grass by the bus. Verify the cause before changing coverage or colour. |
| Sedan, −28, 411.6, 129, −9 and bus, −4.36, 402.2, 123, −2 | Glass, trim, body paint, route display and tire contact read distinctly in daylight. | Vehicle art should inspect the door and hood seams in motion and compare wet and dry finishes. |
| Parked row, −13.1, 143.2, 188, −11 | **Open.** Adjacent cars show very similar paint and the same front plate. Repeated desks and shelves reinforce the pattern. | Vehicle art should space deterministic colour and plate variants across adjacent stalls. Keep choices stable per vehicle across LOD switches. |

## Integration results, 2026-12-29

- West Dayton north sidewalk by DoubleTree, camera (439, 675, 78, −2), (444, 675, 78, 0) and (451, 675, 75, −2). The original survey ridge occluded ground-floor windows. Repaired shared samples exposed the foundation and continuous sidewalk in all three High views. Keep tests/dayton-grade.mjs with future elevation rebakes.
- West Johnson, (−480, 536.5, 89, 2), clear at 09:00. The last eight fixed-time frame differences over the middle 49% of a 408 × 312 SwiftShader view averaged 1.725 RGB code values in V5 and 0.046 in V6. The share changing more than 8 values fell from 4.041% to 0.0004%. See tests/stationary-live.mjs. This isolates temporal sampling. It cannot establish device speed or eliminate all moving disocclusions.
- The last Bascom view after aligning the distant tuft normals has fewer dark pinpoints. A texture density change remains visible. Compare under motion before increasing grass draw distance. The sign panel now projects beyond the canopy trim.
- High uses a 1536² depth atlas with four 768² cells. Lower presets use four 512² cells. Shared position attributes and reduced indices for opaque architecture save 12,875 triangles out of 101,934 in the second and third Red Gym district passes before culling. Ivy and perforations keep their masks. Profile the larger depth footprint on physical mobile hardware.
- The final geometry scan covers 6,540 buildings at all three LODs. At a 2 mm tolerance and 0.01 m² minimum area 201 potential glass/solid pairs remain, including concealed faces. Inspect these in context. The scanner works within each building and cannot certify placement between separate assets.

## Memorial Union and Lincoln review, 2026-12-29

The art director reviewed the pre7 sunny 09:00 bicycle views at 440 × 766. The Terrace poses were 63.4, 30, 207, 2 and 65, 29, 209, 1 beside the orange chair, plus 43, 27, 199, 2 facing the central steps. In the baseline the gallery repeats monitors in the upper transoms and lower panes. At an oblique angle, side walls of the narrow simulated offices hide the desks and make the sky reflection dominate. Architecture owns the fix. Review a continuous dining room from all three poses and around the corner, then check the night schedule.

The Lincoln close views were −297.5, 187.3, 296, 4 and −297.8, 187, 302, 6. The art7 stills confirm the dotted gap between the bronze casting and its cap is closed. Measured geometry has 2 mm of intentional overlap at every LOD, with no additional triangles. Filtering the granite's high-frequency flecks by pixel footprint also reduced visible noise. In the first pose, for x 25–144 and y 355–559, the average absolute horizontal difference in mean RGB fell from 7.36 to 1.13 on an 8-bit scale while mean brightness changed from 211.9 to 212.9. These values describe a single daylight image. Both scenes returned zero WebGL errors. The building geometry and landmark test suites passed. The inscription shadows and distant Bascom facade at −231, 194, 278, 6 need separate lighting review.

In the same pre7 setup, Colectivo (354, 237, 174, 2), Chocolate Shoppe (562, 236, 12, 2), the University Book Store (199, 234, 182, 3) and the patisserie (620, 243, 179, 3) all displayed nearly identical desks and books. Through their entrance doors, monitors sat below the desktops behind the adjoining fixed glazing. Recheck door heights separately from the choice of room. A view from the steps at Lakeview (53, 35, 194, 6) also exposed a second row of shelves above the transom.

### First post7 comparison

The following are art director observations in matched sunny 09:00 stills. They cover only the recorded angles and time, without camera motion.

| Place | Result and follow-up |
| --- | --- |
| Lakeview, orange chair and central steps | A continuous ceiling, pendant globes and counter replaced both rows of monitors, including in the reflective panes on the right. The ceiling is dotted with small bright fixtures above the pendants. Too many identical menu panels line the back wall. Lighting should reduce ceiling accents and preserve some sky reflection. Architecture should cluster the menus near service. |
| Lincoln and Bascom | The letters on the curved wall are distinct again, though some fine strokes break up. The bronze casting is seated. A thin broken shadow persists below the overhanging cap. The granite already overlaps that cap by 25.5 mm. Lighting should check bias at this lip and filter distant classroom light strips. The far facade changed modestly in the lawn view. |
| Chadbourne, −78.2, 350.8, 236, 9 | A paved apron and side supports resolve the threshold. Red lounge seating replaces the office. Architecture should check clearance to the first table directly inside the door. |
| Colectivo and University Book Store | The café has a warm espresso counter and teal wall. The store now has recognisable red and white shirt displays. Both line up through the door glass. Architecture should address the solid raised sill below the door leaves and check whether display tables obstruct the entrance. |
| Chocolate Shoppe and patisserie | The illuminated cabinets align across door and fixed glass in both shops. The ice cream case has a distracting row of black arrow shapes on the front. Retail art should soften this motif, distinguish the pastry tiers from the ice cream tubs and reduce repeating menu boards. Check the raised brick sill below the ice cream shop door. |
| Gallery steps, Red Gym (112, 113, 17, 5), Memorial Library (115, 214, 6, 6) and upper Chadbourne (−74, 345, 248, 15) | All four views reveal overly bright ceiling strips. The gallery grid is continuous through the transoms. Red Gym has diagonal structure. The library's tall windows remain reflective between bright strips. Lighting should suppress strips in the historic rooms and fade them before they sparkle at distance. |

### Final V7 visual review

The art director checked 13 final7 views against the earlier images at 440 × 766 in mobile Chromium. All 13 sunny 09:00 renders returned zero WebGL errors. The two clear sky comparisons used the post7 captures and separate times. Acceptances below cover the named features in these stills. Physical phone frame times, transitions in motion and nighttime room occupancy remain unverified by this review.

| View | Decision | Remaining work |
| --- | --- | --- |
| Lakeview, orange chair, central steps and gallery stairs | **Pass for room continuity.** The same dining room and pendant row are visible across the three views. Transoms show a continuous ceiling. Reflected foliage no longer hides the counter at the right. The intense strip array has gone and the menu boards are grouped. | Architecture should inspect the west return in motion. The repeated tables and artwork could use more variety. |
| Lincoln close and Bascom lawn | **Pass for the casting joint and granite.** The figure meets the cap. Granite flecks appear subtle in the close view and the far classroom lights no longer dominate the windows. The change in apparent detail from the lawn remains subtle. | **Open for lighting.** Below the bronze lip, a narrow shadow still breaks into dashes. Some fine strokes in the curved wall inscription drop out. Recheck both at native phone resolution while walking. |
| Chadbourne, same position and pitch with yaw 233°, 236° and 239° | **Pass for the entrance.** In all three views, the apron joins the path, the brick cheeks meet the canopy and the table previously behind the doors has gone. The lobby artwork and seating stay aligned with the door glazing. | Architecture should check the threshold from a lower seated view and from the opposite side. |
| Colectivo, Chocolate Shoppe, University Book Store and patisserie | **Pass for room identity and thresholds.** Door leaves now reach the pavement or a low step. Fixed panes and doors agree on counter height. The café equipment, subtly patterned ice cream case, hanging shirts and three pastry tiers are distinguishable. | Retail art should vary product spacing on the shirt rails and pastry trays. The patterns are still very regular. Review the aisle behind the bookshop entrance. |
| Red Gym tower | **Pass for daylight intensity.** The diagonal structure remains visible behind more restrained glass. The strips no longer outshine the brick. | The Memorial Library and upper Chadbourne poses from the first pass had no matching final7 captures. Keep those checks open. |
| Terrace looking over Lake Mendota, 54, 31, 354, 18 at 11:21 | **Pass for midday cloud depth.** A shaded underside and brighter rim separate the main bank from the thinner horizon layers. | Sky art should check the soft edges during movement past the red canopy. |
| Lake at dusk, −73, −52, 267, 17 at about 17:32 | **Pass for dusk colour and depth.** Warm, separated banks recede towards the horizon. The water retains its narrow reflected highlight. | The nearest cloud at the top edge is soft. The boat rigging breaks into dots against the sunset in both captures. Waterfront art should check its minimum projected width and antialiasing. |

### Lincoln follow-up

At 09:00 with the same 440 × 766 High camera at (−297.5, 187.3), yaw 296° and pitch 4°, the final pass aligns the granite taper to the underside of the bronze cap. The former 12 mm overhang produced discontinuous shadows below the metal. The line is continuous in the repeat capture. A coverage adjustment for small glyphs preserves more strokes of the curved inscription, although thin strokes still need evaluation in motion. Two adjacent angles returned zero GL errors too.

## Library Mall and street fixtures, 2026-12-29

The art director compared V7 (`ddb9612`) with the first V8 art pass on `e46dfab`. Both used an 848 × 574 touch viewport at DPR 1 in Chromium with SwiftShader WebGL 2, High, RT off, walking, sunny at 09:00, simulation time and traffic reset to 12 s. Poses give x, z, yaw and pitch in metres and degrees. Vertical FOV was 64° except for the photo views. These are stills. They do not establish speed on a phone or validate the opt-in WebGPU output.

[On Wisconsin](https://onwisconsin.uwalumni.com/a-fountain-loved-and-hated/) identifies the shallow 30-foot pool, Minnesota red granite, bronze leaf casting and mosaic. The [Library Mall photograph](https://www.dailycardinal.com/article/2025/09/uwpd-investigating-red-paint-on-library-mall-and-bascom-hill) guides the shape of the central water plume. Tile colours, paving and jet pattern are interpretations.

| View | First pass and assignment |
| --- | --- |
| Mall (76, 186, 37, −4), west (73.95, 180.4, 77, −3) | The pool sits low against the lawn and the library comes into view above the rim. The survey had a peak over 1 m high beneath the basin. The Mall eye height remains 5.22 m. The west view rose 18 mm after grading. **Open for environment art.** Shoots penetrate the pale paving in both views. Break up the continuous light band around the granite. |
| Bronze and water (85.8, 182.1, 309, −10) | The pedestal, droplets and submerged tile grid read distinctly. **Open for effects.** The impact foam makes a conspicuous bright ring. Lower its contrast and vary the edge. This walking position dropped 33 cm with the repaired terrain. Use the Mall view for a fixed-height comparison. |
| Street flag (15.2, 118, 340, 67), normal and 4× photo at 17.76° | **Pass for the cloth silhouette and attachment.** The hoist meets both clips while the folds carry the stripes to the free end. The stars are soft at 4×. Street art should inspect cable shimmer, gusts and the static shadow in motion. Foliage masks most of the alternate views at (54, 182, 339, 69) and (16.4, 121.8, 340, 53). A sign blocks the attempted view from (408.9, 699.4, 340, 53). Exclude these three from acceptance. |
| Flag base (15.2, 118, 318, −2), 2.5× photo at 28.07° | The new stepped footing meets the grass. Street art should recheck the thin highlights on the black collar in direct sun. |
| Bin (88.15, 192.8, 326, −36) and reverse light (74.35, 165.5, 97, −33) | The raised dark disc has become a recessed opening in both exposures. **Open for street art.** Facets on the sloping shoulder interrupt the highlight. Check the top lip in motion after smoothing. |

All 11 V8 first-pass views reported zero WebGL errors. The CPU prop audit covered 1,714 placed objects with no reported errors in either build. Six flagpole meshes changed from 86 / 86 / 86 to 1,074 / 430 / 148 triangles per placement. The first pass on 83 bins changed 328 / 124 / 0 to 762 / 110 / 0. The fountain is part of the library batch and falls outside this count. These counts exclude draw frequency and overdraw.

### V8 fixture follow-up

The art director repeated four views in the revised working tree with the same settings. All four reported zero WebGL errors. The following passes cover the visible changes in the stills.

- **Mall.** The apron is clear of grass, the stone bands sit at ground level and the joints divide the paving into sectors. Environment art should check the fine radial joints during a walk. At this resolution a few lines break into dots at the sides.
- **Bronze and water.** The softer impact area lets the submerged grid show through. The spray fans out from a compact nozzle. Effects should examine the regular pattern in the foam and check glints while approaching.
- **Street flag at 4×.** The repeated frame matches the first V8 photo exactly. The earlier attachment and silhouette pass stands.
- **Bin at (88.15, 192.8).** A smooth highlight follows the rolled shoulder. The recessed lining and raised ribs remain distinct. Street art still owns the reverse-light motion check.

The final CPU audit again found no prop errors and the flag and bin counts were unchanged. An isolated rebuild of the fountain mesh measured 1,512 / 648 / 0 triangles in V7 and 1,752 / 660 / 48 before the joint repair. The separate spray draws at most 3,600 points. Check transitions and sustained frame times on hardware before extending acceptance to motion or performance.

### V8 paving joints

The art director rechecked the Mall, bronze and bin views after the shader began filtering narrow joints across each pixel. Two more Mall stills moved 12 cm sideways to (75.904, 185.928) and (76.096, 186.072) at the same 37° yaw and −4° pitch. All five captures reported zero WebGL errors. **Pass for the sampled joints.** The isolated dark dots now read as faint, continuous lines across both the apron and pool edge. The mesh now measures **1,496 / 660 / 48** triangles.

For the right apron joint at x 720–755 and y 390–423, take the minimum 8-bit luma in each column and average the absolute differences between adjacent columns. The result fell from 29.66 to 5.34 at the centre pose. The shifted views measured 4.86 and 5.74. This measures local contrast variation in single frames. Continuous motion, wet light and physical phone sampling remain open for rendering review.

### V9 outdoor precipitation review

The art director compared V8 (`5e21c07`) with the V9 working tree at Colectivo on State Street. Both used the retired V9 renderer in Chromium with SwiftShader, a 393 × 682 touch viewport at DPR 1, High quality and ray tracing off. The walking camera was at (354, 5.96, 237), yaw 174°, pitch 2°, vertical FOV 77°. The browser random seed was 529928. The particle generator used its own seed 8191. Run the three conditions below in order. Reset the game and traffic clocks to 12 s, clear the climate and rain travel offset before each arrival, then advance twice by 40 ms to 12.08 s. Hide the HUD in both builds.

| Condition | V9 submitted instances | Static visual decision |
| --- | ---: | --- |
| 09:00 heavy rain | 6,006 | **Pass.** Streaks read more continuously over the sign and ground. The shop name and silhouettes remain legible. |
| 09:00 heavy snow | 7,920 | **Pass for flake shape.** Small flakes stand out against the brick and nearby flakes retain soft edges. **Open for density.** The short view up to the glass still reads as relatively sparse. |
| 21:00 heavy rain | 6,008 | **Pass.** Rain stands out against the dark brick. The warm window lighting remains distinct with 15 clustered sources in the view. |

All six captures reported an active, presenting WebGPU path and zero WebGL errors. The V9 instance counts include rain impacts and precede depth, roof and visibility rejection. In 8-bit luma, the night sign region (x 40–359, y 177–227) rose from 45 to 63 at the 99.5th percentile. The full night image peaked at 249 in each build. The count above 245 fell from 429 pixels to 425. The samples support retaining the current brightness. Effects should check streak contrast in motion, roof edges and open-space snow coverage. No sustained hardware timing or physical phone acceptance is implied.

### V10 native WebGPU review, 2026-12-29

The art director compared V9 WebGL 2 (`8275791`) with the V10 native WebGPU working tree. Chromium used SwiftShader, High, 393 × 682 touch at DPR 1, scale 1, ray tracing off, walking, sunny weather, 77° vertical FOV and random seed 529928. Both runs reset the simulation and traffic clocks to 12 s before each arrival, then advanced twice by 40 ms. All four V10 captures used the native renderer and recorded zero validation errors. This review covers these outdoor cameras only.

| Camera and time | Art decision | Further review |
| --- | --- | --- |
| Library Mall, (76, 5.22, 186), yaw 37°, pitch −4°, 09:00 | **Pass for colour and silhouettes.** The first native draft lost the horizon and made Red Gym white. After fixes, the spray clears the rim, pool ripples replace dark patches and the red masonry reads distinctly against foliage. Mean display RGB8 over the facade at x 80–144, y 238–284 was (111, 70, 60) on V9 and (115, 77, 68) on V10. | Architecture should restore the relief and window recesses on the grey building at right. Effects should check stronger pool rings, bright spray and rim contact against the apron. |
| Same camera, zero-time repeat, then three 40 ms steps to (76.096, 5.22, 186.072) | **Pass for the frozen repeat.** On V9, 10,705 of 268,026 pixels changed by more than six codes in at least one RGB8 channel. All V10 pixels were identical. The lateral endpoint retained the spray and continuous paving joints. | Rendering should inspect the rim shade, thin branches and distant facade edges along a continuous path. Two endpoints cannot establish smoothness during motion. |
| Colectivo, (354, 5.96, 237), yaw 174°, pitch 2°, 21:00 | **Pass for the ground-floor layout and warm light.** The first native draft replaced the shop with a glowing rectangle. The final view restores the sign, three pendants, counter, menu boards, seating and light on the pavement. The renderer reported 15 local lights. | Architecture should vary the repetitive upper rooms and restore depth behind the glass. Lighting should check the brighter sign, dark door framing and pavement spill from oblique angles. |

The rendering lead still owns phone validation at physical display resolution, including sustained frame intervals, thermal behaviour and memory pressure. These software captures do not establish the 60 fps target.

**V10 release recheck, 2026-12-29.** The art director repeated the four captures above after shadow atlas batching and the leaf and lamp updates. All native captures reported zero validation errors. The frozen Mall repeat remained pixel-identical. Against the earlier native run, only 126 pixels changed by more than six RGB8 codes at the Mall and 119 at the lateral endpoint. At Colectivo, 4,164 pixels crossed that threshold as fallen leaves returned to the pavement under the lights. The sign, counter and three pendants remained visible. The sampled views pass for visual continuity. The V9 detail differences and phone checks above remain open.

### V11 WebGL and native WebGPU comparison, 2026-12-29

The art director reviewed the WebGL 2 and native WebGPU paths at V10 (`ffc8c5f`) against the V11 native working tree. [Render parity](../tests/render-parity.mjs) used Chromium SwiftShader, High, touch input, 416 × 360 at DPR 1, scale 1, ray tracing off and seed 529928. Each primary view starts at simulation time 12.04 s. In the initial comparison, 19 views and six repeats or movement endpoints matched in camera transform, field of view, simulation time, hour, weather, transport mode, quality and resolution. All 75 initial samples reported zero graphics errors. The initial V11 result still had a blue sunset, dark Terrace paving, black traffic signals and missing directional car shadows. The review below includes a second check after fixes, covering the first 20 captures through the Johnson Street arrival. Numerical comparisons use that second V11 run. The remaining views describe the initial test.

Coordinates are eye positions in metres followed by yaw and pitch in degrees. Defaults are 09:00 sunny, walking, 64° vertical FOV. Values in triples are WebGL / V10 native / V11 native. Y′ is Rec. 709 luma applied to display RGB8. Pixel ranges are inclusive, measured from the upper left.

| Matched views | Inspection and follow-up |
| --- | --- |
| Bascom lawn (−270, 30.27, 197.5), 279°, −14° | **Pass for shadow shape.** The rectangular canopy edge is gone. Mean Y′ at x 70–256, y 125–185 was 74.4 / 47.0 / 73.7. The fraction below 60 at the former straight edge, x 212–261, y 148–184, was 9.8% / 85.6% / 7.3%. Architecture should check the brighter window surrounds. |
| Tree 299 at 8, 65 and 100 m along bearing 274°, yaw 86°, pitch −14°, 4° and 3° respectively | The near shadow breaks into branch and leaf shapes. Foliage should check turf density and canopy transitions on a continuous approach. |
| Terrace (54, 5.262, 31), 354°, −13°, 11:21 and Lakeview (63.4, 5.262, 30), 207°, 2° | **Pass for the sampled lake colour, chair openings and stonework.** Water at x 153–277, y 122–146 averaged RGB (101,140,162) / (127,156,176) / (99,139,161). The production recheck restored dark leaves under the orange flowers. Props should inspect the bright green patch behind the far left chair. Architecture should vary the repeating counter behind the glass. |
| Goodspeed Pier (147.8, 2.57, −36.8), 245°, −12°, 15:00 | **Pass for cedar decking, shore reflection and sun streak.** Deck Y′ at x 10–404, y 280–349 was 134.0 / 240.5 / 135.4. Reflected shore Y′ at x 50–371, y 133–160 was 73.3 / 120.7 / 87.4. Water should check the softer, brighter reflection on a moving camera. |
| Kayak (−75.295, 0.87, −53.327), 298.89°, −6°, 66° FOV, decimal hour 17.53 | **Pass for sunset colour and boat reflections.** Mean RGB in the water at x 55–389, y 175–217 was (71,78,75) / (57,84,106) / (76,82,75). Lighting should match the brighter cockpit and cool sleeves to the sunset. |
| Library Mall (76, 5.22, 186), 37°, −4° and Red Gym (102, 4.39, 144), 15.4°, 7° | Fountain spray clears the bowl. The backpack now follows the walker. Architecture should restore facade depth on the grey building behind the fountain. Effects should check spray brightness and pool ripples. |
| Picnic table (69.35, 7.276, 485.96), 308°, −32° | Grain follows the boards. Mean Y′ at x 126–200, y 166–218 was 98.0 / 37.1 / 92.0. Props should restore more separation between planks, darken the bolt heads and strengthen the ground contact. |
| University Avenue (−28, 7.754, 411.6), 129°, −9° and Johnson Street (−480, 10.582, 536.5), 89°, 2° | The grey body paint and projected shadow returned. Y′ under the shadow at x 164–214, y 247–284 was 72.9 / 93.9 / 69.9. Traffic should check the opaque blue windscreen, flat headlamps and signal phases in motion. The Johnson Street repeat restored concrete and green vehicle signals. Verify pedestrian countdowns and the higher contrast crosswalk in the production build. |
| Colectivo (354, 5.96, 237), 174°, 2°, 21:00 | The door frame, pendants and spill onto the pavement read clearly. Lighting should check the brighter teal sign and dark upper facade. |
| Alumni Way bike (85.5, 5.838, 76.8), 31°, −13°, 67° FOV, rain and snow | Both particle systems are visible. Effects should check streak contrast, the waterline and snow coverage. Props should restore more contrast in the handlebar reflections. |
| Red Gym (121.273, 4.51, 101.324), 68.92°, 5°, College Library (−103.679, 11.12, 34.051), 1.07°, −1°, and Union (19.947, 5.91, 64.326), 213.92°, 2° | Architecture should restore the Red Gym brick joints, library floor and ceiling grid, and cooler Rathskeller plaster. Room structure and signage remain readable. |

The initial V11 frozen repeats at Bascom, the Terrace and Johnson Street were pixel-identical. The movement captures followed three 40 ms steps totalling +0.096 m east and +0.072 m south. The endpoints alone cannot establish continuous motion stability. Rendering still owns sustained physical-phone testing at display resolution, including thermal behaviour, memory, frame-time percentiles and continuous passes through shadow and LOD boundaries. These selective visual approvals leave overall quality and the 60 fps target open.

**V11 release check, 2026-12-29.** The complete release retake covers
all 25 views, including the flower backing and crosswalk signal changes.
All 75 samples matched pose, simulation time, size and quality with no
reported graphics errors. Across 19 equally weighted poses the mean RGB
error vs V10 WebGL 2 fell from 23.805 to 15.307 on the 0–255 scale. All
16 outdoor views moved closer. The three indoor deltas were unchanged.
The single frozen repeat at each of Bascom, Terrace and Johnson Street
matched its V11 anchor, and moving the camera changed 60.40%, 55.53% and
30.26% of pixels respectively by more than six levels in any channel.
This does not verify a full pedestrian signal cycle, sustained motion,
physical-device performance or the optional ray path. Keep WebGL as the
default until the outstanding reviews and device checks are complete.
See [the reproduction steps](render-parity.md).

### V12 native WebGPU performance changes, 2026-12-29

**Pass for visual continuity in the sampled views.** The art director compared V11 release (`e78a86d`) with the V12 working tree after shader specialization and ground patch culling. Both runs used Chromium SwiftShader, High, 416 × 360 touch at DPR 1, scale 1, seed 529928 and ray tracing off. The 19 cameras in the V11 table above and six rest or movement checks matched in pose, FOV, clock, weather, mode and render size. Neither run reported graphics errors.

Of 25 frame pairs, 21 matched exactly. Only 58 of 3,744,000 pixels changed. Measuring each pixel by its largest absolute RGB8 channel difference, 51 changed by one level, four by two levels and three by three levels. Side-by-side inspection found no visible change in the four affected views. The differences were confined to Lakeview paving and steps (54 pixels), the Goodspeed shoreline (2), the fountain (1) and the lawn at 65 m from tree 299 (1). The 100 m tree view remained identical despite a large change in submitted geometry. Each frozen repeat matched its anchor in both runs. The three movement endpoints matched between builds.

This check covers the performance changes relative to V11. The WebGL differences above remain open. Rendering still owns sustained motion and physical phone checks at native display resolution.

### V13 native WebGPU material and lawn review, 2026-12-29

The independent art director compared V10 WebGL 2 (`ffc8c5f`), V12 WebGPU (`c5b5bbc`) and the V13 WebGPU working tree. Use the poses, clock, weather, camera settings and 12 cm moves in the V11 table above. All three runs used Chromium SwiftShader, High, 416 × 360 touch at DPR 1, scale 1, seed 529928 and ray tracing off. All 75 samples matched camera and simulation settings and reported no graphics errors. Across 19 equally weighted primary views, mean absolute RGB8 error against WebGL changed from 15.307 to 13.206. This measures agreement with one reference frame per camera.

- **Interiors pass for materials.** Brick courses and individual floorboards are visible in Red Gym. The library has a suspended ceiling grid and tiled floor. The Rathskeller arch reads as light plaster again and both white fireplace patches have gone. Mean Y′ in the arch at x 248–355, y 77–197 was 147.8 / 97.5 / 152.6 in WebGL / V12 / V13. Architecture should sharpen the softened sign lettering and vary the repeated counters behind the Lakeview glass.
- **Rider finishes pass.** The paddle clamp no longer glows white and the sleeves pick up the sunset. The bell and curved handlebars have distinct light and dark reflections in rain and snow. The first V13 snow capture had black flecks in the left lawn. In the retake, the count of pixels below Y′ 90 at x 0–42, y 186–236 fell from 33 to zero. Effects should check weak snow on shrubs and the heavy white rain streaks against the sky.
- **Vehicle glass and night lighting pass at these angles.** The University Avenue driver remains visible behind a sky reflection and the headlamps have recessed housings. Windshield Y′ at x 222–268, y 161–183 fell from 82.9 in the first take to 55.7 in the retake. Traffic should check the bright wheel rims and reflections through a full turn. The new blue fill separates the bench and tree from the pavement at Colectivo and tones down the teal sign. Lighting should recover more upper wall texture.
- **Lawn culling passes at sampled poses.** Bascom, the Terrace and Johnson Street match V12 exactly at rest and after the move. Tree 299 retains its canopy at 8, 65 and 100 m with pixel-identical images to V12. The near shadow still breaks into individual branches. Foliage should verify the transition on a continuous walk. The bright window surrounds at Bascom and flat grey facade behind the fountain remain with Architecture.

Goodspeed Pier was slightly farther from the reference at 10.070 versus 10.053. The change affects a small region on the far shore and its reflection. Water should check it in motion.

The three frozen repeats in both native builds matched their anchors. Rendering still owns motion, flicker and thermal checks on physical phones at native display resolution. These stills do not establish sustained frame rate.

Signed by the independent V13 art director.

#### Follow-up after the V13 review

Lakeview now fades between two fixed interior layouts from 32 to 62 metres,
including in reflected views. The final Goodspeed Pier image exactly matches
the V12 PNG again. The close Terrace shot keeps the glass counters. This
closes the still-image discrepancy above. Camera sweeps through the fade
band on physical phones remain part of motion QA.
