# Madverse · Madison Simulator

On GitHub the development copy lives under `lakewalk/` on `candong/dev`. Enter that directory before running any commands below. The files outside it belong to the upstream game. The original hosting repository keeps this project at its root. Only serve `dist/` and keep the upstream deployment separate.

| Entry | Purpose |
| --- | --- |
| dist/index.html | Stable V21 game. No field console or Light Lab. |
| dist/test-v22.html | V22 candidate for gameplay checks. No field console or Light Lab. |
| dist/lighting-lab.html | V22 development build with Light Lab and field console. |

Run `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist` and open the relevant path on http://127.0.0.1:4173. A working WebGL 2 or WebGPU device is needed. The rebuilt V22 game and lab request native WebGPU by default. Use `?renderer=webgl2` to select WebGL 2. If WebGPU fails after acquiring the canvas, the page reloads once in WebGL 2. The FPS badge shows the actual backend. The V21 landing page keeps its original behavior. The Diagnostics button works before entering a scene.

## Restoring or testing a checkout

Restore the full candong/dev history, including its merge parents. No credentials or working-session records are included. Static recovery and console checks need only Node 24, Git and Python 3.11+. Run from the directory containing this README.

```sh
git fsck --full --no-dangling
python3 -B tools/runtime/rebuild.py
(cd tools/console && node verify-release.mjs && node verify-jump.mjs)
```

The runtime rebuild starts from the retained V18 script in dist, uses the lighting and rendering adapters in tools/runtime, checks the V22 engine insertions and builds the development and player assets independently. It compares all three resulting JavaScript files with the tracked bytes and leaves the working tree unchanged. To regenerate the V22 candidates after editing an adapter or the console, run `python3 -B tools/runtime/rebuild.py --write`. This replaces the active candidate scripts and updates both entry points. Review and stage the replacements and deletions before running verify-release, which checks the Git index. Repeat the read-only rebuild and console checks above. Run `node tools/console/verify-landings.mjs` after installing engine dependencies to check all survey positions against collision and lake navigation.

The engine directory is the recovered graphics-000002 tree plus the V22 engine changes. The original hosting commit 8b44083 and GitHub commit 417fd7e each contain the exact original 1,151-file tree under engine, Git tree 8d89c973ab1b07b2030ea1229a05964f8d7bb7ff. The original historical commit graph of the upstream game was unavailable. The independent runtime adapter is needed to reproduce the hosted scripts. Building engine alone produces the engine project, not the full hosted version. The patch tools/v22-engine.patch has already been applied.

```sh
(cd engine && npm ci --ignore-scripts && npm run build && node tests/district-geometry.mjs)
bash tools/regression/run.sh
(cd engine && node tests/renderer-start.mjs)
# With the V22 static server running and CHROME set to a Chromium binary
(cd engine && URL=http://127.0.0.1:4173/lighting-lab.html node tests/renderer-routing.mjs)
# Optional Linux x64 software shader regression
(cd tools/regression/shader-check && npm ci --ignore-scripts)
bash tools/regression/run.sh --shader
```

Software rendering does not establish mobile or hardware acceptance. The test pages are candidates. In the hosting repository the preceding production snapshot is 3ac516c401d449c7e0e65bf913dd27fc25f19955. Keep its root page intact until approval. Historical review pages and credits are under dist.

## State Street GPU test

The isolated GPU page uses a small street model. To rebuild it, run `(cd engine && node scripts/gpu/build.mjs)` after the engine build, then `node tools/regression/verify-gpu-fixture.mjs engine/dist/state-gpu.gz`. Compare that file with `dist/state-gpu.gz`. The test covers finite vertex positions, light data, indices and lamp geometry. The full game streams its own world.

## Development console

Open lighting-lab.html and use the Diagnostics button at the menu. In a scene, press Alt+J or the backquote key to open the field console. Alt+F toggles freeze and Alt+[ or Alt+] moves between review locations. Arrows in the command box recall command history. Type help to see commands.

Examples include `time 18.5`, `weather rain`, `bloom off`, `view 11`, `step`, `save A`, `load A`, `near`, `stats`, `report` and `reset`. Lighting overrides are applied only during rendering. Step advances the render clock by 1/60 second. Frame percentiles measure intervals between rendered frames, not GPU execution time. A/B slots and history last for the current page only.

Launch example: `lighting-lab.html?qa=r19c37%2FN&view=11&freeze=1&labhour=18&labweather=rain&labbloom=false`. Choose Start exploring. The lab also accepts `madison.go("r10c2/N")`, `madison.command("night")`, `madison.queue(["r19c37/N","r19c37/S"])`, `madison.stop()`, `madison.report()`, and `madison.startup()` in the browser console. Commands never execute arbitrary supplied JavaScript. Use a single healthy instance for successive poses and invalidate a capture batch on a graphics context loss. A successfully parsed location or a mock test does not verify the actual rendered image.

In the development console, use `sweep 6` or `sweep -6` while stationary in walking mode to cross a tree transition using normal movement. Stop cancels. The result lists actual distance, frames with tree fades, and affected cells. The optional 160 × 90 probe counts pixels that go from bright to very dark and back over three frames. A null result means readback was unavailable. The count can include unrelated detail and is not a pass criterion. Sampling adds overhead. Measure performance separately.
