# Shop windows

Three original, straight-on interior renders live under `public/art/windows/`.
The tavern has a walnut back bar, lit bottle shelves, two banks of draft
taps, hanging glassware and coolers. The pizza kitchen has a working deck oven,
a heated display, folded cartons, boards and a red belt of wall tile. A
separate hot-food galley pairs a two-tier warming case with wire fry baskets,
a stockpot range, hood filters and a spring-neck rinse station.

The pizza kitchen draws on the warm lighting, tile colors and cooking equipment
visible from the street in [this exterior view](https://ianspizza.com/wp-content/uploads/2020/10/Ians-Pizza_Frances_1200w-1.jpg)
of [Ian’s Pizza on Frances Street](https://ianspizza.com/location/frances-street-madison/).
All three rooms are interpretations for the game. Every surface, light and prop is
built from original geometry and procedural materials. No photographs or
third-party models are used as scene assets.

## Map a back wall

The images are `tavern.webp`, `kitchen.webp` and `galley.webp`. Each is an
opaque 1600 × 640 sRGB WebP. A level orthographic camera covers 8.5 m
across by 3.4 m from the floor up. For bottom-up UVs, use
`u = x / 8.5 + 0.5` for a horizontal distance `x` in meters from the center
and `v = h / 3.4` for the height `h` above the floor.

The renders flatten lit three-dimensional equipment and furnishings to a
single color plane. The game supplies perspective, the near ledge, glass,
reflections and window framing. Depth within the baked image stays fixed
as the player moves.

The compositions keep their horizontal ends clear so neighboring bays can
meet at a column or tile seam. A tapered blend evens the illumination over
the last 7 cm of matching trim or tile at either end. A mullion can hide
the join on a long frontage.

## Rebuild

Use Blender 4.3.2 with Cycles and Python 3 with Pillow and WebP support.
The release plates used the CPU build of [Open Image Denoise 2.4.0](https://github.com/RenderKit/oidn/releases/tag/v2.4.0).
Put `oidnDenoise` on the path or set `OIDN` to the absolute path of that
executable. It reads scene-linear color, albedo and normal passes before
Blender applies the AgX view transform. A Blender installation with
built-in denoising can preview the rooms without the separate utility.
The full scenes use deterministic seeds, adaptive sampling with a maximum
of 30 samples for the tavern and 42 each for the pizza kitchen and galley.
The WebP quality setting is 80. These plates used Pillow 13.0.0 with libwebp 1.6.0.
Sampling, denoising and codec versions can affect exact pixels.

The window scripts are self-contained. They read no menu files, maps,
textures or HDRIs. Run these commands from the project root.

```sh
# Three drafts in work/
nice -n 15 python3 scripts/window_render.py tavern kitchen galley --preview 1000 --samples 9 --threads 2

# Full-resolution plates, one Cycles scene at a time
nice -n 15 python3 scripts/window_render.py --threads 2

# Encode again from the full-size working PNGs
nice -n 15 python3 scripts/window_render.py --encode-only

# Decode and verify all three WebPs
python3 scripts/window_render.py --check
```

`window_stage.py` defines geometry, procedural shader helpers and the camera.
`window_fixtures.py` provides shared materials and fitted details.
`window_kitchen.py`, `window_tavern.py` and `window_galley.py` describe the
rooms. The galley reuses the steel finish, wall shelf, pan, plate and
condiment helpers from the pizza kitchen. The Blender entry point
`window_scene.py` handles the passes and final color transform. The running
game needs only the three finished WebPs.
