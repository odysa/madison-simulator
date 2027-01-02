# Computer Sciences exterior at 1210 West Dayton

The model uses the [existing building outline](https://www.openstreetmap.org/way/153660099) and the tower, plant room and west wing elevations in `src/district-roofs.js`. Only the Orchard Street entry cuts into the collision boundary. The directory approach stays on Dayton.

- [North Orchard Street](https://api.panoramax.xyz/#focus=pic&pic=e0b66e86-2f5f-408f-b5a9-3ce756e80a54) and [the neighboring panorama](https://api.panoramax.xyz/#focus=pic&pic=3aabd0b6-4321-4d82-b012-4cd35f2fd9cd) show the connector over the entry, its horizontal glazing bars and the west wing. Face east, away from Union South. Both views are by hobbesvsboyle on October 30, 2025, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The [Nelson Institute photograph](https://nelson.wisc.edu/meet-computer-sciences-our-home-away-from-home/) shows the Dayton courtyard, office tower, ribbon windows and narrow paired openings.
- The [Geography entrance photo](https://geography.wisc.edu/contact-us/finding-the-geography-department/) shows the glass atrium, upright dividers, double doors and bicycle racks.
- The [CDIS detail](https://cdis.wisc.edu/wp-content/uploads/2022/01/compsci-building.jpg) shows the dark arched sign and red trim next to the Dayton entrance.

The 3.9 m recess, door widths, window spacing, colors, planting clearances, sign and rack details are estimates. The other elevations are simplified. All geometry and lettering use existing campus materials. No source images are included.

Run `node tests/computer-sciences.mjs` for collision, winding, worker geometry, height and triangle checks. For #531 walk east from (-590.7, 598.7), yaw 85° and pitch 7°, then back up to (-598, 599) for the connector. View the south entrance from (-542.56, 658) facing north.
