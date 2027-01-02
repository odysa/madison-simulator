# For coding agents

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you change anything. The parts that are easy to miss:

- Work on one issue at a time and send one pull request for it. Look through the open issues and [#6](https://github.com/odysa/madverse/issues/6) first, because someone may have started already.
- Add only what people could really see or do on campus, now or in the past. Link a public source and say what you estimated.
- Link your issue in #6 before you touch `architecture.js`, `geo.js`, `atlas.js`, `player.js` or `runtime.js`.
- Leave out real names, faces, license plates and photos you have no right to share.
- Leave the license and the repository settings alone. Ask before you change `src/room-wire.js` or `server/`.
- Run `npm run build` and the tests for the part you changed, then look at the change in the running game. In the pull request, say what you ran and what you did not.

Ground leaf displacement is shared by both renderers through the runtime wake uniforms. Keep this separate from tree wind and seasonal leaf coverage.

## Self-updating docs & changelog

- **Update `CHANGELOG.md`:** For every pull request with user-facing or notable technical changes, add a concise bullet under `## [Unreleased]` (`Added`, `Changed`, `Fixed`, or `Performance`) in plain visitor-facing language with the issue/PR reference. Skip trivial typo or comment-only edits.
- **Self-update `AGENTS.md`:** Whenever your pull request changes core architecture, shared hotspots, build/test/profiling commands, or contributor guardrails, update this file in the same PR so future agents start with accurate instructions. Keep entries short and high-signal.

## Big interiors

- `src/venue-*.js` builds large indoor places of several levels from plan data. After a change to such a plan or its pieces, run `node scripts/venue-bake.mjs src/<name>-room.js public/inside/<name>.bin`. The light in that file belongs to exact vertices, and a test fails when the two no longer match.

## North Randall Avenue

After changing the four east-side facades in `src/district-randall.js`, run `node tests/randall-fronts.mjs`. Street views and the bicycle camera are in `tests/randall-fronts.md`.

## Computer Sciences

For the Computer Sciences exterior, keep the Orchard Street recess in `src/computer-sciences-site.js` aligned with the facade. Run `node tests/computer-sciences.mjs` for the two approaches and worker geometry.

## Client checks
- See [engine pilots](docs/engine-pilots.md) for opt-in WebGPU lawn culling, KTX2 and atlas WASM. Keep both GPU flags off by default pending hardware and visual comparisons.
- For a move out of `src/`, register the exact new path in `scripts/layout.mjs` and compare old, new and rename selections in `tests/ci.mjs`. Keep the import graph keyed by real file paths. The migration checklist is in `docs/repository-layout.md`.
- Import renderer URL selection from `#madison/bootstrap/settings/renderer-option.js`. Keep the strict TS file entry and the bookmark tests in sync.

- For Lighting Lab shader hooks, run `node tests/lab-hooks.mjs` without a GPU. After `npm run build` and `npm run build:lab`, run `CHROME=/path/to/chrome RENDERER=webgpu npm run test:lab` to check the compiled diagnostics.
- For cross-tab voice, run `node tests/voice-consent.mjs` and `go test -race ./...` from `server/go` for the relay. With Node 22+, Vite and a dedicated loopback Go world, run `CHROME=/path/to/chrome URL=http://127.0.0.1:5173/ node tests/background-voice.mjs` for two Chrome tabs with simulated microphones. Use a local world only.
- Local background listening is separate from voice and vehicle PA. Use `node tests/sound-recovery.mjs` and, with Node 22+, `CHROME=/path/to/chrome URL=http://127.0.0.1:5173/ node tests/background-listening.mjs` against Vite with a local Go world. The latter switches real tabs using a synthetic microphone and the lake recording.
- For garden water or reflection changes, run `node tests/botany-garden.mjs`, `node tests/garden-pond.mjs` and `node tests/renderer-parity.mjs --tier=2`. See [the footbridge camera](tests/botany-garden.md).

- Lakeshore grades use the two-metre survey before worker upload. After adjusting path heights or clearance, replay both directions with `node tests/lakeshore-ride.mjs` and check the marina with `node tests/temin-marina.mjs`.

- For Public Campus sync changes, keep the initial JSON handshake and legacy fallback. Only send vehicle radio packets after the server advertises `radio: true`. Run `node tests/world-binary.mjs` from the root and `go test -race ./...` from `server/go`. Check the mixed-client and voice paths. The Go server is deployed separately from Pages. Keep the public roster name-only and public game positions separate from nearby motion. Joining Public Campus automatically requests both after the visibility notice. Public pins are independent of teams. Check `tests/world.mjs`, `tests/campus-map-live.mjs` and `tests/campus-scroll-live.mjs` one at a time against a dedicated server.
- Register shared artwork, room sheets and sounds under `projects/madison/code/runtime/` in `render/materials/`, `world/levels/campus/interiors/` and `audio/` respectively. Share only read-only inputs. Each audio decoder and room owns its buffers and textures. Add lazy indoor builders in `projects/madison/code/runtime/world/levels/campus/interiors/scene-registry.js` alongside the matching site in `src/indoor-sites.js`. Run `npm run test:registries` and `npm run check:contracts`.
- Register modal games in `projects/madison/code/runtime/gameplay/activities/activity-registry.js`. Sessions own their frame loop and release resources on `close(false)`. Run `node tests/activity-registry.mjs` and the Pages checks after changing launch paths. With the dev server running, `BAGS_LOAD_FAILURE=1 node tests/bags-live.mjs` also checks recovery from a failed Cornhole import.
- Run `npm run check:imports` for entry and lazy module boundaries and `npm run check:contracts` for strict JS modules and the TypeScript integration checks in `projects/madison/tests/world/registries.ts`.
- Pages uses `npm run build:pages`, then `npm run report:pages` and `node tests/pages-build.mjs`. Keep `npm run build` for standalone packaging and hosts without release history. See [build notes](docs/pages-build.md).

- Run `node tests/hero-avatars.mjs` after changing avatar tiers. `node scripts/hero-avatar-lod.mjs <source.glb> <near.glb> <crowd.glb>` makes smaller meshes with the same pose and textures. To rebake just the ray index stream after changing a crowd mesh, run `node scripts/hero-avatar-lod.mjs --rays public/art/hero-avatars/*-low.glb`. Keep the shared ray mesh under the 2,000-face limit per visitor.
- For new Meshy exports, stage the Blender import outside the public directory as described in [avatar intake](docs/meshy-avatar-intake.md).
- Load compact GLBs first. Keep the packed visitor rig and textures for profiles whose model fails to load. Run `node tests/visitor-arrival.mjs` for normal, retry and offline paths.

## Browser CPU kernels

- Keep the same-job JS fallback and compare its output against Rust. Rebuild checked-in binaries with `node scripts/build-walk-wasm.mjs` (client), `node scripts/build-terrain-wasm.mjs` (district worker) or `node scripts/build-atlas-wasm.mjs` (texture sheets) using Rust with the `wasm32-unknown-unknown` target.
- Run the matching `tests/*-wasm.mjs` checks. For CPU comparisons use `CHROME=/path/to/chromium node devtool/wasm/browser-replay.mjs`. Distinguish these measurements from in-game frame rates.
- For building changes, run `BASE=/path/to/main node devtool/wasm/block-replay.mjs` with dependencies installed in both checkouts. If frame captures differ, run `node devtool/wasm/pixel-replay.mjs /path/to/frames.json` to diagnose the differences without replacing the strict PNG comparison.

- Team map positions are game coordinates only. Public Campus clients advertise support with `?teamMap=1`. Keep this team-only feed separate from nearby avatars, collision and voice. Check `node tests/team-bearings.mjs` and the Go team tests when changing it.

## Capitol Square

- Keep the Henry raster edge at x=1024. The Capitol paths use `squareGrade` and the extra ground tiles in `src/henry.js`. The permanent skyline and streamed street detail share a footprint. Run `node tests/capitol-square.mjs` and `node tests/henry.mjs` after moving paths, stairs or district limits.

## Film

Keep Film opt-in in every build. Store it as the graphics preference while retaining High’s numeric rendering path. Direct links never overwrite the saved choice. Keep profiling tools out of public builds. See `devtool/perf/README.md` for pacing, production and recording checks.
