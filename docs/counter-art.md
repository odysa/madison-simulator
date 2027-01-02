# October counter portraits

The game serves twelve still lifes from `public/art/counters/`. A counter uses
one of these illustrations to suggest what is on offer. Several venues share an
illustration. Portions, vessels, garnishes and the clothing design are artistic
interpretations, and they can differ from an actual order.

The original meshes, colors and surface patterns live in the Python recipes
under `scripts/blender/`.
The only file read into a scene is a sky for reflections and ambient light.
Everything else, including the lake, terrace chairs, maple leaves, timber,
embroidery and milk pour, is built at render time. There is no branding or
lettering on the merchandise. The little sail-and-sun badge is an original
motif for the game.

| File | Subject | Recipe |
| --- | --- | --- |
| brat.webp | Grilled Wisconsin brat, onions, mustard and pickles | counter_grill.py |
| beer.webp | A cold amber draft at the Terrace | counter_drinks.py |
| chicken.webp | Three hand-battered tenders with crinkle fries and dip | counter_fryer.py |
| smoke.webp | Smoked pork, cabbage slaw, pickles and barbecue sauce | counter_grill.py |
| burger.webp | A pub burger with bacon, garlic sauce and melted cheese | counter_grill.py |
| curds.webp | Fried cheese curds. The open curd shows warm cheese | counter_fryer.py |
| fish.webp | Battered cod, tartar sauce, fries, slaw, roll and lemon | counter_fryer.py |
| cream.webp | Two scoops with hot fudge, caramel, cream and a cherry | counter_bakes.py |
| pizza.webp | Macaroni, cheddar and mozzarella on a hearth crust | counter_bakes.py |
| coffee.webp | A warm cup with a rosetta of steamed milk | counter_drinks.py |
| store.webp | A cardinal hoodie and a two-tone embroidered cap | counter_store.py |
| dumplings.webp | Four steamed Tibetan momos with a bowl of red chili sauce | counter_momo.py |

## Render a plate

Use Blender 4.3.2 with Cycles and a separate Python 3 installation with Pillow
and WebP support. Have these tools available on the command path. Run the
commands from the project root. The game itself uses only the finished WebP
files.

The sky is [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky).
Greg Zaal photographed it and Jarod Guest edited the sky. Poly Haven
releases it under [CC0](https://polyhaven.com/license). Put the [1K Radiance
HDR file](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_38d_partly_cloudy_puresky_1k.hdr)
in a sources directory. Its filename and SHA-256 digest follow.

```text
kloofendal_38d_partly_cloudy_puresky_1k.hdr
78882f3e560d7f6f2856f5ff071c52da51098507c391fdbb811dc9f79c403704
```

The release renders used the CPU build of [Open Image Denoise
2.4.0](https://github.com/RenderKit/oidn/releases/tag/v2.4.0). Put the
`oidnDenoise` executable on the command path, or point the `OIDN`
environment variable to its full path. This step reads the scene-linear
color, albedo and normal passes and preserves a little of the original
sample variation. Blender applies the AgX view transform. A Blender
installation with its own denoiser can also generate previews when the
separate utility is unavailable.

```sh
# One full-size plate
nice -n 15 python3 scripts/counter.py brat --sources ../sources --threads 2

# A small test render of two subjects. Nothing in public/ changes.
nice -n 15 python3 scripts/counter.py coffee beer --preview 440 --samples 8 \
    --tag proof- --sources ../sources --threads 2

# All twelve images, one CPU scene at a time
nice -n 15 python3 scripts/counter.py --sources ../sources --threads 2

# Re-encode the finished PNG renders without running Blender
nice -n 15 python3 scripts/counter.py --encode-only

# Check every WebP and report the total size
python3 scripts/counter.py --check
```

Full renders are 760 × 820 pixels. Place the focus at the center for a
345 × 360 desktop panel or a 108 × 162 handset panel. The handset shows
the central 547 pixels of the source width. The scripts keep the working
PNGs under `work/` and encode the final images with Pillow. Color,
geometry and lighting are deterministic for each recipe. CPU sampling,
denoising and codec versions can change the exact pixels. Keep the sky,
render tools, temporary files and full-resolution working images outside
the game bundle.
