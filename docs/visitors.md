# Autumn visitors

Thirteen clothed adult models supply the walkers, riders, seated guests, counter staff and friends. A person keeps the same face, clothes, handedness and stride while the camera moves. A route or a seat can reuse an actor with a different outfit colour. These are fictional students and other visitors.

## Models and rights

The source meshes, skin weights and texture maps are from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9), copyright 2020 Microsoft, under the MIT license. The full notice is in [public/credits.txt](../public/credits.txt). [visitor_source.py](../scripts/visitor_source.py) lists the selected adult models and the texture numbers for that revision.

The project adds original clothing geometry, fabric patterns, lettering and embroidery, retouches the face and eye maps and drives the characters with the game's own motion. The small sailboat, crossed oars and lettering were drawn procedurally for the game.

UW–Madison photos of [a cyclist on the Lakeshore Path](https://news.wisc.edu/content/uploads/2019/10/Lakeshore_Path_Fall16_7384.jpg), [walkers on Bascom Hill](https://news.wisc.edu/content/uploads/2026/11/Midterm-Elections-2026-11-03JP-4558.jpg) and [students drawing on the hill](https://news.wisc.edu/content/uploads/2026/11/Fall-Campus-2026-10-06TW-2581-1.jpg) informed the layering, backpacks and relaxed poses. No photographs or scans of those people are in the game.

## How the clothing fits

The offline builder separates connected pieces of the original garments at their UV seams. It measures sleeve length along each arm and fits the new layers in the rest pose. The resulting parkas, folded collars, drawstrings, knit hats, low-top shoes and spectacle frames use the same skeleton as the original bodies. The eyewear has open, clear apertures. Individual lenses do not refract the scene.

When a campus path first loads, the game looks for walkers or cyclists with the same face. Each person keeps their route, walking rhythm and choice of gear. A rider and a walker on a long path can share a model in different colours. The waterfront circuit, people at the tables and friends have their own appearance settings.

The colour and surface maps contain stitching, quilting, checks, cuffs, wear and soft shading where nearby surfaces meet. Pockets and lettering are placed in garment coordinates so designs line up across the texture atlas. A second, smaller atlas is baked for phones. Only one resolution is loaded. Each figure uses one draw for the skinned body, with a separate batch for any pack, cup, helmet or bicycle.

Backpacks follow two shoulder paths fitted over the underlying coat. The four designs have different openings, pocket arrangements and stitching. Walkers holding a strap turn the wrist with its slope and follow the rise of the shoulder as they breathe. The coffee cup has a tapered body, paper sleeve and raised drinking lip. The fingers wrap around the measured taper at each distance. Cups on the tables use the same base height.

Blink, brow, cheek and lip weights come from the source rig. The upper and lower face share four channels because their muscles act in different regions. The rest of the body uses those bytes for fabric and exposed skin. The file layout and the fifteen skinning transforms are unchanged. Update the rig, maps and shaders together to keep those masks in sync. If the browser still has an older rig in its cache, the game detects the missing fabric mask on the first body vertex. It then uses sleeve lengths and the eye positions in the original atlas. The reflection pass understands the earlier dye format and the new masks. Reflections show the skinned silhouette and garment colours. They omit props, individual fibres and expressions.

## Reproducing the art

The checked-in assets are ready to serve. Rebuilding them needs the project's Node dependencies, Python, Blender with the FBX importer and FFmpeg with libwebp. The original files stay in the source cache outside the project. Run the following from the project root. The download step can be skipped if the cache is already populated.

```sh
npm ci
export MENDOTA_ACTORS="$HOME/.cache/madison/actors"
python3 scripts/visitor_source.py
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender/visitor-rig.py
node scripts/visitor-textures.mjs
node scripts/visitor-distance.mjs --check
```

The Blender step writes `public/world/visitors.gz`. The texture step reads this finished geometry and writes the WebPs under `art-source/visitors` and `art-source/compact/visitors`. Vite packs each resolution into its own `visitors.bin` using [visitor-packs.mjs](../scripts/visitor-packs.mjs). The game runs without Blender, FFmpeg or a model service.

Two complete rebuilds using Blender 4.3.2, Node 24.22.3 and FFmpeg 7.1.5 produced matching SHA-256 checksums for the rig and all 52 WebPs. Encoders on other systems may produce different bytes.

## Cost and checks

These counts cover the whole library. The renderer chooses one index buffer per visible actor. The distant mesh uses the same vertex attributes and omits narrow cords, frames and hardware. Photo mode uses the apparent size of a visitor to select material detail. At high magnification the camera can also bring up to two distant figures into the close mesh tier, or one in Performance mode. This keeps fingers, eyeglass frames and eyes visible without raising the number of people in the scene. Zooming back out restores the normal distance limits. At high quality the close material filters the sun over five points on a patch of skin or fabric. This keeps the edge of a branch shadow from jumping across a cheek as a student walks by. The distant material takes one sample per shadow cascade. It keeps the lighting direction while skipping the second texture lookup and the fine surface highlights.

Some source hair strips were duplicated back to back. The material shades both sides of each strip, so the builder can drop triangles with identical positions, UVs and skin weights. It spends part of that budget on eyes and facial contours. The offline simplifier pins the lids around each socket and traces the visible nose and lip surfaces from the front. Each model keeps both eyes at both distances.

| Across all 13 actors | Previous | Autumn wardrobe |
| --- | ---: | ---: |
| Close triangles | 102,798 | 107,440 |
| Distant triangles | 20,576 | 19,890 |
| Rig and both index levels, gzip bytes | 1,585,296 | 1,667,130 |
| Desktop WebPs, bytes | 3,928,988 | 4,029,030 |
| Compact WebPs, bytes | 1,049,244 | 1,052,084 |

Run these checks without a browser.

```sh
node tests/visitor-library.mjs
node tests/visitor-wardrobe.mjs
node tests/visitor-attention.mjs
node tests/visitor-accessories.mjs
node tests/visitor-cast.mjs
node tests/visitor-lens.mjs
node tests/visitor-reflections.mjs
node tests/visitor-arrival.mjs
node tests/human-visitors.mjs
node tests/human-visitor-budget.mjs
node tests/human-conversation.mjs
node tests/college-contacts.mjs
node tests/indoor-chair.mjs
node tests/friends.mjs
```

The wardrobe check traverses both index buffers, validates the garment masks and checks every attachment. The attention check projects the eyelids against all 26 eye meshes in both index buffers at rest, half closed and fully shut. It also exercises two speakers taking turns, separate blink rhythms and glances while passing someone. The accessory checks measure the distance between the actual cup surface and the posed hand, tabletop height and the attachment of pack straps. The lens check exercises zoom and material changes. The reflection check covers dye formats, legacy data and new garment colours. The contact checks exercise the walking, cycling, table and chair poses.

With Playwright and Chromium installed, run `node tests/visitor-grip.mjs` to check the actual WebGL vertex positions at every distance and during a zoom. It runs without a server. The browser checks use `/usr/bin/chromium` by default. Set the `CHROME` environment variable to the browser executable on your system if it is installed elsewhere.

To inspect real camera frames, start the development server and use its URL and an output directory of your choice.

```sh
export URL=http://127.0.0.1:5174/
export OUT=../scratch/visitor-checks
node tests/human-visitor-gallery.mjs
node tests/human-visitor-live.mjs temin friends table dusk
OUT=../scratch/visitor-checks/phone TOUCH=1 node tests/human-visitor-live.mjs temin friends table
```
