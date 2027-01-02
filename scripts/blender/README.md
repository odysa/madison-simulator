# Offline Blender Authoring Scripts

This directory isolates the standalone offline Python scripts that invoke Blender's `bpy`, `bmesh`, or `mathutils` APIs (and their transitive helper modules).

## License & Runtime Boundary

- Because these scripts import Blender's Python API (`bpy`), they are governed by GNU GPL v3 or later when executed inside Blender.
- They are **strictly offline authoring tools** used to generate static art and geometry assets (`public/art/hero-avatars/*.glb`, `public/world/visitors.gz`, `src/capitol-order.json`, `src/reading-stone.json`, `public/art/counters/*.webp`, and `public/art/windows/*.webp`).
- None of these scripts are imported, bundled, or executed by the browser game, Node runtime, or multiplayer server.
- This directory is excluded from the portable source archive (`Madverse-source.zip`) in `scripts/package.mjs`.

## Scripts

### Avatar & Rig Pipelines
- `pack-meshy-hero.py` — Imports rigged Meshy hero GLBs, retargets them to the 15-bone Madverse rig, bakes Cycles AO, and writes shipping GLBs (see [docs/meshy-avatar-intake.md](../../docs/meshy-avatar-intake.md)).
- `build-compact-avatars.py` — Decimates shipping hero GLBs and UV-bakes compact `-low.glb` tiers.
- `visitor-rig.py` — Builds `public/world/visitors.gz` from cached MIT-licensed Microsoft Rocketbox FBX sources via `scripts/visitor_source.py` (see [docs/visitors.md](../../docs/visitors.md)).

### Architectural Stonework & Interior Props
- `capitol-stone.py` — Builds the shared Wisconsin State Capitol granite column mesh (`src/capitol-order.json`; see [docs/capitol-square.md](../../docs/capitol-square.md)).
- `reading-room.py` — Builds the Wisconsin Historical Society reading-room fluted Ionic shaft and turned lamp shade (`src/reading-stone.json`; see [docs/union-neighbors.md](../../docs/union-neighbors.md)).

### Cycles Still-Life Counter Art & Shop Windows
- `counter_scene.py`, `counter_studio.py`, `counter_denoise.py`, `counter_service.py`, `counter_food.py`, `counter_bakes.py`, `counter_drinks.py`, `counter_fryer.py`, `counter_grill.py`, `counter_momo.py`, `counter_store.py` — Invoked by the pure-Python driver `scripts/counter.py` to render `public/art/counters/*.webp` (see [docs/counter-art.md](../../docs/counter-art.md)).
- `window_scene.py`, `window_stage.py`, `window_fixtures.py`, `window_galley.py`, `window_kitchen.py`, `window_outfitter.py`, `window_sweets.py`, `window_tavern.py` — Invoked by the pure-Python driver `scripts/window_render.py` to render `public/art/windows/*.webp` (see [docs/shop-windows.md](../../docs/shop-windows.md)).
