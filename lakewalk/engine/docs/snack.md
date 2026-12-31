# Food and drinks in first person

The bag owns the purchase. The first-person view holds one serving at a time. A combination meal shows its signature item, often with a basket or bowl. Portion counts control how many times the player can take a bite or a sip. They are gameplay choices, independent of real serving sizes and prices.

## Inventory and rendering

Import `snackFor` from `src/snack-menu.js` in bag code. It accepts a dining item or its full key. A supported selection returns a frozen `{key, kind, flavor, action, portions}`. The action is `Eat` or `Drink`. Unknown keys and merchandise return `null`. This lookup has no Three or artwork dependencies.

Load the 3D view only when a player equips a serving.

```js
const {Snack} = await import('./snack.js')
game.snack ??= new Snack(game)
const equipped = game.snack.hold(item, remaining)
```

- `hold` accepts the same item or key. Omit the count for a new serving. Restoring a count from the bag also restores bite marks, remaining pieces and drink level. An invalid selection or empty portion clears the hands. Repeating the current key preserves an active gesture. Use `clear()` first to swap in a second purchase of the same item during that gesture.
- `taste(last = false)` returns `true` once when a gesture starts. Debit the bag only on success. Repeated inputs are ignored until the current gesture ends. The last portion lowers out of view and clears itself. Passing `true` also makes this the last gesture.
- `active`, `key` and `busy` describe the view. `ready` resolves after the first material requests settle. The order stays visible with neutral material data if the surface texture cannot load.
- `clear()` puts the serving away immediately. `quiet()` stops active and pending tasting sounds without changing the serving. Call it when a panel or pause suspends drawing. `dispose()` also releases the session's textures and materials.

After the main world and cockpit passes, draw on the current target. Give the view the same active camera, delta in seconds and player state used for the frame.

```js
game.snack?.render(renderer, camera, dt, {
  photo, save, seated, indoor, visible
})
```

The overlay occupies the lower part of the screen. It clears depth and writes over the completed frame. Each new frame starts with a fresh world pass. `visible: false` pauses motion and skips drawing, which keeps hands out of incompatible activities. Photos and saves hold the serving still. `game.settings.reduce` suppresses the lift, steam, crumbs and moving liquid. Indoor lighting uses a warm room source. Person-to-person state and inventory persistence remain outside the local camera view.

## Art and motion

The models are original geometry authored in millimetres. The right hand follows a food or cup grip. The left can support a paper boat or dish. The jacket, fabric swatch and two-joint arm solver come from the existing paddle and fishing rigs. The glove pads conform to a tapered cup, the opening in a mug handle, the curved underside of a slice or the folds in a sandwich wrapper.

The serving shares an opaque draw with the gloves and sleeves. Curved bite boundaries expose the inside of the crust. Each new grip reaches the freshly exposed edge. The lightest pieces sit on top in each basket so removing them leaves the rest supported. A fork or spoon returns empty to the bowl, meets the next portion and lifts it out. The beverage surface follows gravity within the available headroom, with separate foam, ice or latte art. Ice and fruit settle against the base of the glass before the last of the drink goes. The one-pass clear shell adds condensation and reflected sky. The campus light and a small local shadow resolve sun on the hands, paper and filling. A completed still can reuse its local shadow.

The tasting sounds are short original friction and contact effects generated on demand. They use the unlocked campus audio context and master gain. Stowing, a camera or room transition, disabling sound, leaving the foreground or cancelling a gesture silences the effects. There are no timers, recurring audio nodes or extra recordings.

## Rebuilding the two optional data assets

Both files live in `public/art/snack/`. The procedural source requires no photographs, fonts or external models.

```sh
python3 scripts/snack-pantry.py
node scripts/snack-occlusion.mjs
```

The first script uses NumPy, SciPy and Pillow with WebP support. It packs fine grain, fried batter relief, foam pores and condensation into the four data channels of `pantry.webp`. Preserve the alpha channel and the original data values.

The second script needs the project's Node dependencies. It traces short hemispherical rays over each distinct serving and stores four bits of ambient occlusion per vertex in `contact.gz`. The bake excludes moving liquid surfaces and avoids leaving shadows from removed toppings. It runs offline on the CPU. Regenerate it after edits to model geometry, grip, rest pose or the menu variants. A missing table or unmatched topology falls back to dynamic lighting.

## Verification

From the project root, run the geometry, lifecycle and sound checks without a graphics driver. These cover the menu, actor and asset memory, the distance from the mouth to each new bite, fingertip and garnish placement, consecutive tastes, muting, late asset arrival and restoring a portable order after a switch.

```sh
node tests/snack-fit.mjs
node tests/snack-life.mjs
node tests/snack-sound.mjs
```

Run the browser checks against a development server with Playwright and Chromium available. Set `CHROME` to the executable if necessary.

```sh
URL=http://127.0.0.1:5174/ OUT=../scratch node tests/snack-live.mjs
URL=http://127.0.0.1:5174/ OUT=../scratch node tests/snack-switch.mjs
```

The first script saves gameplay frames for visual review. Supply case names such as `chicken mac latte beer brat` to limit the set. The second keeps a completed campus frame constant and compares pixels after every visibility change. It also checks final consumption, switching orders, photo stability and GPU resource release.
