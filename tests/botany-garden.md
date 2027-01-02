# Botany Garden on University Avenue

Run `node tests/botany-garden.mjs` to check the gazebo aisle, deck, rails, pond, grade, planting and worker geometry at all three detail levels.

## Ground views and alignment

* Start at **−361.8, 392.7** facing **16.1°** at autumn sunset for the [reported view](https://github.com/odysa/madverse/issues/532). This point is inside the garden edge. The street panorama coverage I found stops on the other side of the garden.
* From the southwest bend (**−354.4, 380.8** looking **53°**), compare [UW’s path view](https://lsmagazine.wisc.edu/app/uploads/2024/04/botany-gardens.jpg) and [autumn view](https://onwisconsin.uwalumni.com/content/uploads/2024/05/Botany_Garden_autumn16_4953.jpg). The dark red roof and lantern sit to the left of Lathrop Hall. The view along the curved west planting bed shows the edging and small plant labels. The photos have no exact camera coordinates here. The path angle is approximate.
* Step inside the shelter at **−343.1, 365.85** and compare [the roof lining and railing in winter](https://news.wisc.edu/content/uploads/2021/03/17Botany_Garden_winter21_0514-1600x0-c-default.jpg). The mapped six-sided outline supplies the post positions.
* From **−349.26, 338.61**, look downhill toward University Avenue. [Panoramax at Lathrop Drive](https://api.panoramax.xyz/#focus=pic&pic=fc637d68-42c4-41aa-98a2-63be789d5550) shows the evergreen row above the pond. The [UW aerial](https://livingcollection.biology.wisc.edu/visit-us/) and [garden guide, page 19](https://greenhouse.botany.wisc.edu/Garden-Finalspreadsheet-20170523-print-copy.pdf#page=19) locate the planted loop, gazebo, pool and lawns.
* Cross east from **−339.7, 374.6**. [UW describes the summer pond and aquatic plants](https://livingcollection.biology.wisc.edu/home-2/living-plant-collection/aquatic-plants-and-koi-fish/). Both lobes use the same level. Only the terrain samples in and immediately around the basin are lowered to clear the water. The rest of the hillside uses the existing survey.

## Source and limits

[Gazebo and seating](https://www.openstreetmap.org/way/989760824), [pond outline](https://www.openstreetmap.org/way/432707852) and [wooden bridge axis](https://www.openstreetmap.org/way/432707866) are © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). Projected positions are in `src/botany-site.js`. The source photographs were consulted as references only.

Planting, stones, bench placement, bridge height and rail details are estimates. The pond uses the same nearby wall and tree reflections as the facade materials. Only Allen Centennial Garden uses a planar mirror. Lake Mendota keeps its own water pass. The sculptures, waterfall and fish are outside this change.

## Renderer check

Run `node tests/renderer-parity.mjs --tier=2` in Chrome. The `botany-pond` camera sits on the footbridge at **−335.3, 372**, looking north at **357°** and down **23°** at sunset. Check the tree silhouettes between the railing and the lily pads. The existing outdoor luminance bounds catch the bright sky texture that WebGPU formerly sampled here. The full frame includes leaf litter and rocks. To check the reflections directly, a 280 × 40 pixel crop of open water must also retain contrast and a luminance correlation of at least 0.85 between renderers.

The `botany-winter` view repeats that camera on a foggy winter night. Its water, footbridge deck and woodland bank must each meet the outdoor mean absolute error limit. The ice-like surface comes from snow over the pond material. Ripples and reflected silhouettes remain visible. There is no separate ice mesh or change to walking or collision rules.
