# Morgridge Hall · 1205 University Avenue

Use Morgridge Hall on the campus map, walk to the glass doors at Orchard
Street and go in. The other entrances face University Avenue and the
courtyard. The stairs nearest University lead down to the Garden Atrium.
Follow the stairs in the large central atrium, or use the elevator bank
on its south side, to reach the seventh floor and its outdoor terrace.

## Visual references

* [LMN Architects, project gallery](https://lmnarchitects.com/project/computer-data-information-sciences-university-of-wisconsin-madison)
  includes eight design plans and a section (2022) plus completed building
  photographs. These informed the stepped volumes, narrower ground floor,
  east cantilever, classroom locations, atrium, elevator bank, rooftop
  seminar hub and south shade canopy.
* [UW Conferences & Events, Morgridge Hall](https://uwconferencesevents.wisc.edu/venues/morgridge-hall/)
  shows the completed atria, terrace and seminar hub. The
  [garden](https://uwconferencesevents.wisc.edu/app/uploads/2026/01/MH-Garden-Level.pdf),
  [first](https://uwconferencesevents.wisc.edu/app/uploads/2026/01/MH-1Floor.pdf) and
  [seventh](https://uwconferencesevents.wisc.edu/app/uploads/2026/01/MH-7thFloor.pdf)
  floor maps supplied the main public rooms and paths, including Hello
  World Auditorium and the Orchard entrance.
* [UW College of Computing and Artificial Intelligence](https://cai.wisc.edu/morgridge-hall/)
  shows the University frontage, glass doors, pale stair screens and
  Ground Truth café sign.

These are reference links only. All game geometry and lettering are drawn
in code. The street location follows the existing campus coordinates.
The design plans have been fitted to the game block by eye. Heights,
door offsets, stair runs, skylight grid, column spacing and the façade
bay counts are estimates. The large teaching rooms use simplified desk
rows and flat floors. Floors 3–6 share a gallery layout with glazed
office fronts. Small offices, labs, service spaces, furniture,
landscaping, outdoor views and people are representative. Food service
is scenery. The upper terrace is accessible, the lower planted roof
is modeled from outside only. No claim is made that this is a survey
or a wayfinding guide.

Run `node tests/morgridge.mjs` for entries, elevators, stairs and lighting.
Rebuild the baked light after geometry changes with
`node scripts/venue-bake.mjs src/morgridge-room.js public/inside/morgridge.bin 64`.
