# Wisconsin State Capitol

Search for **Capitol Square** to arrive at the State Street approach, or follow the street east from Library Mall. **Capitol View** still leads to Bascom Hill. The visit covers the exterior, including the paths around all four wings. The doors stay closed.

## Sources and estimates

- [Aerial photograph of the Capitol](https://commons.wikimedia.org/wiki/File:Wisconsin_State_Capitol_Building_6.jpg) for the projecting wings, porticoes, roof line, window rhythm and paths. The building center and orientation follow the existing [OpenStreetMap footprint](https://www.openstreetmap.org/way/26720999) and game model.
- [Capitol from the street](https://commons.wikimedia.org/wiki/File:Wisconsin_State_Capitol.jpg) for scale and the street-facing arches. [Pediment photograph](https://commons.wikimedia.org/wiki/File:WiscCap2.jpg) for the arrangement of standing, seated and reclining groups. The reliefs are original simplified silhouettes. Photos were viewed as references only.
- The existing USGS 3DEP transects in [henry.js](../src/henry.js) carry the last measured height grid into the square. The eastern slope mirrors the western one beyond the last transect, with a level apron around the building. Lawn edges, sidewalk widths, stairs, planting, fixtures, facade details and the outer street are estimates. Surrounding blocks beyond the paths remain outside the playable area.

The shared skyline mesh stays visible from across campus. Street-level details load in the building grid, with the same materials and worker path as nearby buildings. The terrain, tree and furniture grids supply the walkable surface and collision. No multiplayer protocol changes are required.

![Walk from State Street to the west portico](capitol-square.jpg)

The [State Street elevation](https://commons.wikimedia.org/wiki/File:Madison_August_2022_075_(Wisconsin_State_Capitol).jpg)
and [longer view](https://commons.wikimedia.org/wiki/File:Madison_August_2022_074_(Wisconsin_State_Capitol).jpg)
show three tiers behind the six columns, blind granite returns, three low doors and lamps.
The west elevation is repeated on the other wings. Sculpture, flags and landscaping are simplified.
Rebuild the shared granite column with `blender -b -t 2 -P scripts/blender/capitol-stone.py`.

[State Street approach, west garden and entrance](capitol-west.jpg) in autumn, from the map stop and two closer positions. The two return flights, stone rail and lamps follow the same west-facing references above. The stair count, spacing of the balusters and garden planting are estimates. The other approaches retain their earlier layout.

All four wings, curved re-entrant corner pavilions, rusticated granite bases, recessed arched and pedimented windows, rooftop balustrade parapets, diagonal drum statuary groups, 36-column Corinthian drum colonnade, 16-ribbed dome with oculus dormers, open 12-column lantern cupola and gilded *Wisconsin* statue share the Bethel Vermont white granite and bronze facade shaders across LOD 0 and LOD 1, while the permanent skyline mesh carries the distant silhouette from campus and Lake Mendota.
