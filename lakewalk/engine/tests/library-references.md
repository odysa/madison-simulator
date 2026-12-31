# Memorial Library at 728 State Street

[UW–Madison’s entrance directory](https://accessibility.fpm.wisc.edu/campus-building-locations-entrances/) identifies building 0015. The [UW–Madison Libraries Facilities Master Plan](https://cms.library.wisc.edu/www/wp-content/uploads/sites/2/2018/02/15H1L-00-SD-Master-Plan-Final-Report-2-2018forweb.pdf#page=76) shows the building and its additions in the existing conditions section (printed pages 72–75). The game uses the existing campus footprint, ID `101606146`.

## Street-level references

- [John December’s State Street view](https://johndecember.com/places/mad/album/photomemlib.html) shows the different widths of the recesses on either side of the entrance. The [closer view](https://s4.localdatacdn.com/wi/madison/4947485/original/ciOuIbyGth.jpg) shows the half-round canopy, glass drum, side doors and lettering.
- The [southeast corner](https://s7.localdatacdn.com/wi/madison/4947485/original/nTbvaftQAA.jpg) shows three recessed groups of windows facing State Street and four facing Lake Street. The [covered walk](https://s10.localdatacdn.com/wi/madison/4947485/original/4X52250BaQ.jpg) shows the square piers, red-brown beams, white ornaments and address plaque. A [fall view of the mall](https://onwisconsin.uwalumni.com/content/uploads/2021/08/LibMll_food_carts20_6498.jpg) informed the paving.
- The [west front](https://s6.localdatacdn.com/wi/madison/4947485/original/1VxcCBSNqu.jpg) shows nine tall window bays, two narrow windows at each end, and four doors above a short stair facing the fountain.

The close views are linked from the [Memorial Library photo listing](https://www.loc8nearme.com/wisconsin/madison/memorial-library/4947485/). The photographs remain with their publishers. All geometry and materials are generated in the game.

## Interpreting the footprint

The upper floors overhang a mapped footway. `src/library-site.js` keeps the roof and map outline and builds a separate ground-level polygon for collision and contact shadows. The drum, flanking recesses and arcade use the same local axes as the visible model. Check the vertex order in `prepareLibrary` and `librarySouth` when refreshing the campus data.

The model estimates a 3.5 m deep arcade with eight spans on nine piers about 4 m apart. Trees obscure part of the row. The 32.6 m tower height above the building datum, 2.64 m canopy radius and 1.28 m drum radius are visual estimates. The rear walls use simplified window patterns. The doors are static and the interior is closed.

## Checks

Run `node tests/library.mjs` to check the entrance, stairs, pillars, pavement, routing and sightlines at all three levels of detail. The test also drives the player through the covered walk in both directions on foot, on a bicycle and on a recumbent. The mapped path follows State Street under the overhang from (171.5, 219.6) to (204.4, 220.2) in local metres.

With `npm run dev` running, open `/survey.html?test=1` and use these camera positions in the console after the scene loads.

| View | Command |
| --- | --- |
| South entrance | `engine.view(151,239,0,13,1.7,64)` |
| Inside the covered walk, facing east | `engine.view(187.95,219.9,91.045,2,1.68,72)` |
| Looking west from Lake Street | `engine.view(207,235,290,12,1.7,64)` |
| Facing east across Library Mall | `engine.view(98,181,90,15,1.7,64)` |
