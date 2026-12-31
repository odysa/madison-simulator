# Lure fishing on Lake Mendota

To start with the rod in hand, open [Goodspeed Family Pier](https://odysa.github.io/madison-simulator/?start=mendota&mode=walk&light=afternoon&fish=1) or [a kayak off Porter Boathouse](https://odysa.github.io/madison-simulator/?start=boathouse&mode=kayak&fish=1) and press **Start exploring**. The `fish=1` option applies only on the first visit.

From the Memorial Union Terrace, press **J** or select **Fish**. Choose **Lakeside Steps** for the shallow bank, **Goodspeed Family Pier** for the wooden platform, or **Fish from a kayak**. These jumps require a choice. If you are already at a clear spot by the water, J equips the rod where you are. A kayak stops and the paddle goes away.

## First cast

1. Drag the view or use the arrow keys to aim. The ring marks the cast and shows the distance in metres. The depth reading describes the water at the ring.
2. Hold **Space** or the **Cast** button to build range, then let go. A tap casts a medium distance.
3. Start with the copper spinner. Hold the same button to reel. The line follows the lure as it sinks, rises or crosses the surface.
4. When **Strike!** appears, press again before the timer empties. If you are already holding the button, let go first.
5. Reel when the line slackens. Let the fish run when the gauge climbs into red. Keep the marker in green to work the fish toward the net.
6. In the net, read the length in centimetres and inches. Tap the camera next to the length or press **P** for a photo. Use **Catch** or **N** to hide or show the net. Zoom in for scales and markings. **Save photo** or **Enter** saves a PNG with the species and length in the filename when the fish is visible.
7. Close the camera with **×** or **P**. Press **Release** to return the fish to the lake.

When you fish on foot, the view dips gently to follow a fish near the water’s edge. Drag the view to take control. Reduced motion keeps your chosen angle throughout.

Use **L** or the lure illustration to open the tackle box. It pauses the cast and contains the catch log, a short guide and the spot picker. Choosing a different lure retrieves the old line. During a fight or landing, the log and guide remain available. Press **J** or select **×** to put the rod away. Travel controls resume. In photo mode, **L** retains its usual camera function.

## Six ways to fish

| Lure | Retrieve in the game | Likely targets |
| --- | --- | --- |
| Copper spinner, ¼ oz | Hold steadily. Brief pauses let the blade sink. | Perch, bass |
| Chartreuse grub, ⅛ oz | Give the jig time to reach the feeding depth. Make short lifts with pauses. | Bluegill, perch |
| Perch crank, ⅜ oz | Hold to dive. Pause to let the plug float up. | Smallmouth bass, walleye |
| Red stripe spoon, ½ oz | Make a long pull, then let the spoon flutter down. | Northern pike, occasional musky |
| Bone popper, ¼ oz | Tap to disturb the surface, then pause. | Bluegill, largemouth bass |
| Silver minnow, ⅜ oz | Twitch twice and pause. The plug suspends near its running depth. | Walleye, northern pike |

Look for dimples from schooling baitfish. The reading changes from total water depth to include lure depth once the lure lands. Slopes, cover, bait schools, lure action and the lighting setting influence which fish follow. Walleye move into shallower water in afternoon light. A sinking jig can reach suspended fish in the deep basin. Expect an easier first strike and occasional quiet casts after that.

The log tracks seven species. Expand a species for field marks and tactics. A personal best keeps the lure, lighting, simulated habitat and depth at the strike. The game saves lengths in millimetres, counts and the selected lure in local browser storage under `mendota.fishing.v1`. When site storage is unavailable the log lasts for the current session. The record contains no coordinates or identity.

## Data and limitations

The Wisconsin DNR [Lake Mendota overview](https://apps.dnr.wi.gov/lakes/lakepages/LakeDetail.aspx?wbic=805400) and [facts](https://apps.dnr.wi.gov/lakes/lakepages/LakeDetail.aspx?wbic=805400&page=facts) describe a 9,781-acre lake with a maximum depth of 83 feet. The game uses a subset of the lake's fish, with yellow perch and bluegill representing panfish. The shared depth field in `src/mendota-depth.js` approximates the [1981 contour chart](https://apps.dnr.wi.gov/doclink/lakes_maps/0805400a.pdf). The waterway collision map separately accounts for banks, docks, moorings and the summer swim area.

Wisconsin DNR species profiles informed the identification marks and game tactics for [yellow perch](https://dnr.wisconsin.gov/topic/fishing/species/yperch.html), [bluegill](https://dnr.wisconsin.gov/topic/fishing/species/bluegill.html), [smallmouth bass](https://dnr.wisconsin.gov/topic/fishing/species/smbass.html), [largemouth bass](https://dnr.wisconsin.gov/topic/fishing/species/lmbass.html), [walleye](https://dnr.wisconsin.gov/topic/fishing/species/walleye.html), [northern pike](https://dnr.wisconsin.gov/topic/fishing/species/npike.html) and [muskellunge](https://dnr.wisconsin.gov/topic/Fishing/species/musky.html).

Photos published by the [U.S. Fish & Wildlife Service](https://www.fws.gov/species/northern-pike-esox-lucius) and [Minnesota DNR](https://www.dnr.state.mn.us/fish/northern/index.html) informed the pike’s jaw shape and markings. The fish meshes and patterns are original and generated in the game.

Depths are approximate. Weed lines, bottom patches, moving schools, fish sizes, activity, catches and equipment behavior are simulated. Real access restrictions, water levels, species distributions and fishing regulations can change. Never use the game to navigate on the lake or to decide where fishing is allowed.

## Implementation

- `src/fishing.js` coordinates input and travel. `game.fishing.busy` covers an equipped rod or an open tackle dialog. `active` indicates the rod is equipped. The game keeps ownership of movement, travel, pause, map and photo controls.
- `fishing-water.js` finds continuous casting lanes. A moving boat entering the line brings the tackle back. Changing dock season, transport mode or travel destination stows the rod.
- `fishing-sim.js` advances the lure and fight in steps of at most 20 ms. The line stretches under load, the rod bends and the drag lets line out. `fishing-catch.js` handles habitats, fish selection and the local record.
- `fishing-view.js` draws lake disturbances and surfacing fish in world depth. The first-person gear uses a separate depth pass with the same projection. The rod, reel, gloves, six lures, landing net, fish profiles, scale patterns and illustrated cards are generated locally. Short mechanical and water sounds use the existing audio mixer.
- `game.fishing.pose()` returns `undefined` when stowed. Otherwise it supplies the lure's horizontal displacement in world axes, height relative to the lake surface, rod pitch in degrees and normalized tension. These fit the existing activity sample in `room-wire.js`. Fish records stay local.

## Verification

With project dependencies installed, run these Node checks from the project directory.

```sh
node tests/fishing-water.mjs
node tests/fishing-sim.mjs
node tests/fishing-view.mjs
```

The water tests exercise the spot picker from every landmark in both seasons. The simulation tests cover all six lures, seven species, missed hooks, escaping fish, deep retrieves and blocked storage. The view tests check line connections, moving hands, the telescoping net, compact framing, finite geometry, audio gates and multiplayer sample bounds.

For browser checks, point `FISH_URL` at a running Vite development server and optionally set `FISH_SHOTS` to a screenshot directory. The UI suite substitutes a renderer without WebGL. It checks touch reeling and 16 screen sizes. Set `FISH_SOUND=1` to also exercise touch audio. The scene suite uses the real WebGL passes. `FISH_RUN=1` replays a seeded spoon retrieve, a close pike run and the landing at Goodspeed Family Pier.

```sh
export FISH_URL=http://127.0.0.1:5174/
FISH_LINK=1 FISH_START=steps node tests/fishing-scenes.mjs
FISH_LINK=1 FISH_START=boathouse FISH_MODE=kayak MOBILE=1 node tests/fishing-scenes.mjs
FISH_SOUND=1 node tests/fishing-ui.mjs
FISH_SPOT=pier node tests/fishing-scenes.mjs
FISH_RUN=1 FISH_FRAMES=surface,breach,trophy node tests/fishing-scenes.mjs
FISH_RUN=1 FISH_PHOTO=1 FISH_FRAMES=trophy node tests/fishing-scenes.mjs
MOBILE=1 FISH_SPOT=kayak FISH_SUMMER=1 node tests/fishing-scenes.mjs
FISH_LIGHT=afternoon FISH_GALLERY=1 node tests/fishing-scenes.mjs
```

With `npm run dev:rooms` on that port, `ANGLING=1 URL=$FISH_URL node tests/friends-live.mjs` checks two independent browsers. The guest sees the host cast from a pier and a kayak. It checks both endpoints against the transmitted lure and verifies that putting away the rod restores the paddle.
