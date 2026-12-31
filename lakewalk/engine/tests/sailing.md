# Sailing on Lake Mendota

Choose **Sail** or press **5**. At the Terrace the dinghy starts in clear water with the rig eased. Press **W** once or tap **Set sail**. Steer left or right. The boat keeps moving when you let go.

## Under way

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Sail or stop | W to start, S or Space to stop | Set sail or Stop |
| Steer | A and D, Q and E, or the arrow keys | Move the stick sideways |
| Tack through the wind | T | Tack |
| Sheet in or ease out | Hold Z or X, or drag the slider | Drag the slider |
| Return to automatic trim | R | Auto |
| Lean out to balance the boat | Hold Shift | Drag to the outside of the stick |
| Look around | Drag on the water | Swipe |
| Head for a point | Click clear water | Tap clear water |
| Switch between the helm and a chase view | C | View |
| Step ashore | Click Dock at a landing | Dock |

The number in knots is your speed over the water. The gold arrow and red sector turn with the wind relative to the bow. In the red sector you lose drive. With automatic trim on, the helm will help you turn out of it. To make progress toward the wind, sail diagonally and tack back across it. The pennant and little ribbons respond to the air moving past the rig.

The angle slider limits how far the sail can swing out. Match the white marker as the wind shifts. If the windward ribbon lifts, pull the sheet in. If the leeward ribbon tumbles, ease the sheet out. Pulling the sail in too far can slow you down.

Open **Map** and choose a destination and **Set route**. **Follow** or **G** sails to the nearest suitable landing. The route can zigzag upwind and use the rudder to scull through short, confined channels. Steering takes control back. To continue inland, choose **Dock** near shore or switch to a land mode.

For a picture, switch to the chase view, open **Photo** and drag to orbit at 1×. Zoom in and drag vertically to frame the crew or the rig. Returning to 1× restores the orbit height.

## How this version works

The original model draws on the short cat-rigged Badger Tech dinghies used by the Hoofer Sailing Club. The sail number, name, fabric drawing, rig, hull and flotation vest are game artwork. The seated sailor uses the game's shared character library.

The rig uses a changing northwesterly breeze, apparent wind, a boat-speed estimate by heading, crew weight, rudder angle, leeway and a swinging centerboard. The charted bottom automatically lifts the board in shallow water. The displayed sounding is an approximation derived from the Wisconsin DNR's 1981 survey. The sailing model and map are for play only. Never use them for real navigation.

Visual references include UW–Madison photographs of a [Badger Tech sailing](https://news.wisc.edu/content/uploads/2026/08/sailboat-Mendota-2026-06-12JM_6332.jpg), a [dinghy at the pier](https://news.wisc.edu/content/uploads/2026/08/sailboat-Mendota-2026-06-12JM_6372.jpg), a [rigging lesson](https://news.wisc.edu/content/uploads/2018/06/Hoofer_Sailing_Club12_3529.jpg), and [the fleet racing in September](https://news.wisc.edu/content/uploads/2025/04/Hoofers-Race2024-09-28XS-7062.jpg). The game loads no photographs from these links.

## Verification

Run these from the project root with the same Node version used by the other guide tests.

```sh
node tests/sailing.mjs
node tests/sailing-geometry.mjs
node tests/sailing-traffic.mjs
node tests/sailing-guide.mjs --all
```

The browser tests use the Vite development server and Playwright Chromium. Supply the server address and a local directory for screenshots. Set `CHROME` if Chromium is installed away from `/usr/bin/chromium`.

```sh
export URL=http://127.0.0.1:5174/
export OUT=shots
node tests/sailing-layout.mjs
node tests/sailing-live.mjs
TOUCH=1 node tests/sailing-live.mjs
node tests/sailing-shots.mjs terrace reach helm sheet landing crew pair
```

The layout test uses the actual interface with scene loading disabled. The interaction tests drive the real player and HUD while explicitly advancing time between inputs. The shot script uses reproducible positions, moves the rig through a short physical run and renders directly from the game canvas.
