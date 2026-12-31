# Madverse · Madison Simulator

This repository contains the deployed static site and the development sources on candong/dev. Keep main as the deployable static snapshot. Do not publish the development tree as a directory. The hosting manifest serves only dist.

| Entry | Purpose |
| --- | --- |
| dist/index.html | Stable V21 game. No field console or Light Lab. |
| dist/test-v22.html | V22 candidate for gameplay checks. No field console or Light Lab. |
| dist/lighting-lab.html | V22 development build with Light Lab and field console. |

Run `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist` and open the relevant path on http://127.0.0.1:4173. A working WebGL 2 or WebGPU device is needed. The game prefers WebGL 2 and the lab prefers WebGPU. Check the actual backend. The Diagnostics button works before entering a scene.

## Restoring or testing a checkout

Restore the full candong/dev history, including its merge parents. No credentials or working-session records are included. Static recovery and console checks need only Node 24, Git and Python 3.11+. Run from the repository root.

```sh
git fsck --full --no-dangling
python3 -B tools/runtime/rebuild.py
(cd tools/console && node verify-release.mjs && node verify-jump.mjs)
```

The runtime rebuild starts from the retained V18 script in dist, uses the lighting and rendering adapters in tools/runtime, checks the V22 engine insertions and builds the development and player assets independently. It compares all three resulting JavaScript files with the tracked bytes and leaves the working tree unchanged. After changing console sources, run `cd tools/console && node build.mjs` to emit the hashed lab asset and update its pointer. Review changed assets before retiring any prior deployed files.

The engine directory is the recovered graphics-000002 tree plus the V22 engine changes. Commit 8b44083 contains the exact original 1,151-file tree under engine, Git tree 8d89c973ab1b07b2030ea1229a05964f8d7bb7ff. The original historical commit graph of the upstream game was unavailable. The independent runtime adapter is needed to reproduce the hosted scripts. Building engine alone produces the engine project, not the full hosted version. The patch tools/v22-engine.patch has already been applied.

```sh
(cd engine && npm ci --ignore-scripts && npm run build && node tests/district-geometry.mjs)
bash tools/regression/run.sh
# Optional Linux x64 software shader regression
(cd tools/regression/shader-check && npm ci --ignore-scripts)
bash tools/regression/run.sh --shader
```

Software rendering does not establish mobile or hardware acceptance. The test pages are candidates. The preceding production snapshot is 3ac516c401d449c7e0e65bf913dd27fc25f19955. Keep its root page intact until approval. Historical review pages and credits are under dist.

## Development console

Open lighting-lab.html and use the Diagnostics button at the menu. In a scene, press Alt+J or the backquote key to open the field console. Alt+F toggles freeze and Alt+[ or Alt+] moves between review locations. Arrows in the command box recall command history. Type help to see commands.

Examples include `time 18.5`, `weather rain`, `bloom off`, `view 11`, `step`, `save A`, `load A`, `near`, `stats`, `report` and `reset`. Lighting overrides are applied only during rendering. Step advances the render clock by 1/60 second. Frame percentiles measure intervals between rendered frames, not GPU execution time. A/B slots and history last for the current page only.

Launch example: `lighting-lab.html?qa=r19c37%2FN&view=11&freeze=1&labhour=18&labweather=rain&labbloom=false`. Choose Start exploring. The lab also accepts `madison.go("r10c2/N")`, `madison.command("night")`, `madison.queue(["r19c37/N","r19c37/S"])`, `madison.stop()`, `madison.report()`, and `madison.startup()` in the browser console. Commands never execute arbitrary supplied JavaScript. Use a single healthy instance for successive poses and invalidate a capture batch on a graphics context loss. A successfully parsed location or a mock test does not verify the actual rendered image.
