# For coding agents

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you change anything. The parts that are easy to miss:

- Work on one issue at a time and send one pull request for it. Look through the open issues and [#6](https://github.com/odysa/madverse/issues/6) first, because someone may have started already.
- Add only what people could really see or do on campus, now or in the past. Link a public source and say what you estimated.
- Link your issue in #6 before you touch `architecture.js`, `geo.js`, `atlas.js`, `player.js` or `runtime.js`.
- Leave out real names, faces, license plates and photos you have no right to share.
- Leave the license and the repository settings alone. Ask before you change `src/room-wire.js` or `server/`.
- Run `npm run build` and the tests for the part you changed, then look at the change in the running game. In the pull request, say what you ran and what you did not.

## Self-updating docs & changelog

- **Update `CHANGELOG.md`:** For every pull request with user-facing or notable technical changes, add a concise bullet under `## [Unreleased]` (`Added`, `Changed`, `Fixed`, or `Performance`) in plain visitor-facing language with the issue/PR reference. Skip trivial typo or comment-only edits.
- **Self-update `AGENTS.md`:** Whenever your pull request changes core architecture, shared hotspots, build/test/profiling commands, or contributor guardrails, update this file in the same PR so future agents start with accurate instructions. Keep entries short and high-signal.

## Client checks

- Register modal games in `src/activity-registry.js`. Sessions own their frame loop and release resources on `close(false)`. Run `node tests/activity-registry.mjs` and the Pages checks after changing launch paths.

- Run `npm run check:imports` for entry and lazy module boundaries and `npm run check:contracts` for the strict JS files in `tsconfig.contracts.json`.
- Pages uses `npm run build:pages`, then `npm run report:pages` and `node tests/pages-build.mjs`. Keep `npm run build` for standalone packaging and hosts without release history. See [build notes](docs/pages-build.md).

## Friend Room games

- Keep turn messages within the existing 512-character direct channel limit. Run `node tests/turn-match.mjs` and `URL=http://127.0.0.1:5174/ node tests/turn-rtc.mjs` against Vite. The optional `--loopback` tests the UI when local WebRTC is unavailable.

## Browser CPU kernels

- Keep the same-job JS fallback and compare its output against Rust. Rebuild checked-in binaries with `node scripts/build-walk-wasm.mjs` (client), `node scripts/build-terrain-wasm.mjs` (district worker) or `node scripts/build-atlas-wasm.mjs` (texture sheets) using Rust with the `wasm32-unknown-unknown` target.
- Run the matching `tests/*-wasm.mjs` checks. For CPU comparisons use `CHROME=/path/to/chromium node devtool/wasm/browser-replay.mjs`. Distinguish these measurements from in-game frame rates.
