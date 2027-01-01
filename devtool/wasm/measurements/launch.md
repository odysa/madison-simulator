# Launch and packaging

This separate test uses production distributions on local Vite preview servers. It presses Play at DOMContentLoaded, once the title icons are populated. The clock stops when the game HUD is shown and the loading overlay is hidden. That is earlier than a guaranteed frame presented to a physical screen. No test waits for a human to finish reading the title or for a browser idle preload. Each half of each pair has a new Chromium context. A single browser process is reused across rounds. The two orders are balanced.

All runs use the desktop Balanced preset at 640 × 360 with RT off, local weather and no external traffic. Unlike the six-location CPU replay, these runs allow the normal district and texture workers. The timer includes the local HTTP server, browser scheduling, software graphics and shader setup. These are not network or real-device load-time predictions. Four rounds are too few to interpret P95 or P99.

## Start times

The first two pairs compare main with the PR. The third compares the PR build with its own JS path. Each arrow reads from the named reference to Rust enabled. Times are seconds. The first row for each pair measures time from navigation to Play. The second measures Play to the HUD. The third covers the whole launch.

| Comparison | Phase | Mean, s | P50 | Range · reference | Range · Rust | Rounds with lower elapsed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WebGL 2 | Navigation → Play | 3.566 → 5.896 (+65.3%) | 2.418 → 5.654 | 1.975–7.134 | 2.525–8.447 | 1/4 |
| WebGL 2 | Play → HUD | 37.915 → 35.635 (-6.0%) | 38.295 → 33.532 | 32.594–41.022 | 32.762–41.776 | 2/4 |
| WebGL 2 | Navigation → HUD | 41.481 → 41.531 (+0.1%) | 41.031 → 38.415 | 34.569–46.882 | 36.997–48.735 | 2/4 |
| WebGPU | Navigation → Play | 2.808 → 3.840 (+36.7%) | 2.429 → 3.364 | 1.590–4.760 | 2.837–5.145 | 1/4 |
| WebGPU | Play → HUD | 481.318 → 486.590 (+1.1%) | 421.970 → 474.236 | 359.201–586.389 | 416.163–564.511 | 2/4 |
| WebGPU | Navigation → HUD | 484.127 → 490.431 (+1.3%) | 424.399 → 477.074 | 360.791–588.843 | 419.526–569.656 | 2/4 |
| WebGL 2 off → on | Navigation → Play | 2.328 → 4.271 (+83.5%) | 2.163 → 2.901 | 0.910–3.161 | 1.176–7.840 | 2/4 |
| WebGL 2 off → on | Play → HUD | 48.915 → 39.085 (-20.1%) | 35.114 → 38.546 | 32.048–73.827 | 33.951–43.265 | 2/4 |
| WebGL 2 off → on | Navigation → HUD | 51.243 → 43.356 (-15.4%) | 36.025 → 41.447 | 34.212–76.905 | 35.127–51.106 | 2/4 |

[launch-webgl2.json.gz](launch-webgl2.json.gz) · [launch-webgpu.json.gz](launch-webgpu.json.gz) · [launch-off.json.gz](launch-off.json.gz)

Treat these as launch checks under variable load. The CPU handled browser work, graphics and concurrent local checks. Each configuration had only two faster overall launches in four pairs. The same-build WebGL 2 mean was especially sensitive to the two longest runs with WASM disabled. Its median increased with WASM enabled. These results do not show a reliable startup speedup.

## Asset sizes

The same game entry includes both the JS fallback and the Rust client. The sizes in bytes cover the entire entry and the three worker scripts, before and after gzip. These are not all requested on every visit. The entry’s transfer body was also checked in Chromium using Resource Timing. The district, ray and texture rows use Node gzip for payload estimates. Browser caches and the host's content encoding can change actual traffic.

| Asset | Raw, main → PR | gzip, main → PR |
| --- | ---: | ---: |
| index | 6,226,588 → 6,428,193 (+3.2%) | 2,347,030 → 2,478,750 (+5.6%) |
| district-worker | 1,532,589 → 1,638,310 (+6.9%) | 596,272 → 637,574 (+6.9%) |
| texture-worker | 1,672 → 4,381 (+162.0%) | 988 → 2,564 (+159.5%) |
| ray-worker | 54,357 → 54,506 (+0.3%) | 24,437 → 24,492 (+0.2%) |
| All four | 7,815,206 → 8,125,390 (+4.0%) | 2,968,727 → 3,143,380 (+5.9%) |

Observed entry body sizes in this preview, bytes: 2,347,030, 2,478,750.

The original candidate entry at `a8e4aa2` measured 6,665,157 raw bytes. This Chromium's cache stopped retaining a single response above 6,553,600 bytes. A loopback test with the real recovery flow observed one download at the boundary and two with one extra byte. That reproduced [the original CI failure](https://github.com/odysa/madverse/actions/runs/53139245469/job/164553049789).

Gzip before base64 reduced the embedded client from 278,551 bytes of WASM to 100,751 bytes of compressed binary. The recovered WASM was byte-for-byte identical. The release entry dropped to 6,428,193 raw bytes. The unmodified recovery test verified one download of each missing asset. The change keeps the entry within the observed cache limit without adding another release URL or a runtime fetch. The cache threshold is machine dependent and future campus additions can push the size up again. The PR still ships more code than main.

## Embedded client startup

This isolated trial uses alternate base64 strings for the same Rust module. It measures browser elapsed time per new instance, after four warm-up pairs. It excludes the download and JS parsing. The raw alternative decodes base64. The packed alternative also uses the browser's gzip DecompressionStream. The full startup measurement additionally includes WebAssembly.instantiate and the pavement table initialization. V8 may reuse compiled code, so neither represents a cold-start compiler benchmark. These timings should not be added to the launch totals because initialization overlaps asset loading.

[init.json.gz](init.json.gz)

| Trial | Pairs | Mean elapsed, ms | P50 | P95 |
| --- | ---: | ---: | ---: | ---: |
| Decode | 80 | 0.993 → 12.964 (+1206.2%) | 0.400 → 7.000 | 3.700 → 16.000 |
| Through initialization | 80 | 4.376 → 16.730 (+282.3%) | 3.500 → 10.000 | 8.000 → 24.000 |

## Reproduction

Build the three clean checkouts with the same toolchain and dependencies. The WASM switch uses another copy of the same candidate for the reference, avoiding shared Vite state. Run the replay scripts from the repository root that contains the reporting tools. The sample data pins the two builds by the SHA embedded in their production scripts.

```sh
export CHROME=/usr/bin/chromium SOFTWARE=1 ROUNDS=4 CANDIDATE=/path/to/candidate
for RENDERER in webgl2 webgpu; do
  BASE=/path/to/main RENDERER=$RENDERER OUT=/tmp/launch-$RENDERER.json node devtool/wasm/launch-replay.mjs
done
BASE=/path/to/other-candidate BASE_WASM=off RENDERER=webgl2 OUT=/tmp/launch-off.json node devtool/wasm/launch-replay.mjs
ROUNDS=80 OUT=/tmp/init.json node devtool/wasm/init-replay.mjs
node devtool/wasm/compare-replay.mjs /tmp/launch-{webgl2,webgpu,off}.json /tmp/init.json
```
