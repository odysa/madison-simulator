# Focused repeats

These tests follow up on regressions or mixed results from the [original four-round comparison](tables.md). The first results stay in that table. A repeat that runs fewer locations has a different streaming and memory history. It is a check for sensitivity to the workload and is not interchangeable with the six-stop run.

Some rounds overlapped unrelated builds, connection tests and short shader probes on the same host. This can affect both scheduler delays and cache behavior. The report includes every completed pair.

## High cycling near the lake

The first run increased mean CPU time when cycling at Lakeshore Path and Lake Mendota. At both locations the median was lower but P95 was higher. This only occurred in the full change against main, not the same-build comparison. The following tables show individual sites within each run.

### Original, 4 rounds, main to PR

[base-high.json.gz](base-high.json.gz)

| Route | Updates per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms | Rounds with lower CPU in PR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lakeshore Path | 720 | 11.21 → 11.45 (+2.1%) | 7.59 → 6.65 | 17.96 → 23.37 | 83.55 → 66.38 | 11 → 11 (+0.0%) | 3/4 |
| Lake Mendota | 720 | 8.58 → 8.64 (+0.6%) | 5.88 → 5.41 | 14.97 → 18.52 | 45.87 → 44.42 | 6 → 5 (-16.7%) | 2/4 |

### Original, 4 rounds, WASM off to on in the PR

[toggle-high.json.gz](toggle-high.json.gz)

| Route | Updates per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms | Rounds with lower CPU in PR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lakeshore Path | 720 | 13.74 → 9.52 (-30.7%) | 8.71 → 6.11 | 24.42 → 17.89 | 146.91 → 66.38 | 13 → 8 (-38.5%) | 4/4 |
| Lake Mendota | 720 | 9.99 → 8.09 (-19.0%) | 5.49 → 4.20 | 14.67 → 12.90 | 97.61 → 47.86 | 11 → 8 (-27.3%) | 2/4 |

### Repeat, 8 rounds, main to PR, two sites

[high-repeat.json.gz](high-repeat.json.gz)

| Route | Updates per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms | Rounds with lower CPU in PR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lakeshore Path | 1,440 | 13.53 → 7.77 (-42.6%) | 8.29 → 5.06 | 22.92 → 16.96 | 108.54 → 52.00 | 22 → 17 (-22.7%) | 7/8 |
| Lake Mendota | 1,440 | 10.34 → 5.14 (-50.3%) | 6.90 → 3.86 | 18.44 → 11.19 | 81.13 → 28.72 | 21 → 3 (-85.7%) | 8/8 |

## Repeat of selected operations

The 17-round sweep showed a higher median CPU time for the High Lakeshore ground test and for grass field initialization, plus an increase in P95 for cycling route construction. Here are all results from a separate 61-round sweep of the corresponding groups. As in the original, the median and P95 for each operation are measured in isolation. A median reduction in one group does not guarantee a reduction across a route.

[terrain-repeat.json.gz](terrain-repeat.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `grass-field` | 61 | 2.865 → 1.128 (-60.6%) | 4.799 → 2.457 | 2.800 → 1.100 |
| `riding-courses` | 61 | 45.027 → 15.617 (-65.3%) | 204.977 → 68.834 | 48.600 → 16.100 |
| `ground-1-lakeshore` | 61 | 24.138 → 19.238 (-20.3%) | 34.857 → 27.540 | 24.200 → 19.300 |
| `ground-1-bascom` | 61 | 11.752 → 9.838 (-16.3%) | 17.852 → 16.584 | 11.700 → 9.800 |
| `ground-1-terrace` | 61 | 8.814 → 6.961 (-21.0%) | 16.185 → 15.666 | 8.500 → 6.900 |
| `ground-1-state` | 61 | 10.050 → 7.992 (-20.5%) | 18.231 → 16.161 | 10.000 → 7.900 |
| `ground-1-avenue` | 61 | 9.111 → 6.946 (-23.8%) | 12.820 → 11.378 | 9.000 → 6.800 |
| `ground-2-lakeshore` | 61 | 34.972 → 26.631 (-23.9%) | 57.799 → 41.366 | 34.900 → 26.600 |
| `ground-2-bascom` | 61 | 15.483 → 12.823 (-17.2%) | 20.498 → 17.725 | 15.400 → 12.800 |
| `ground-2-terrace` | 61 | 12.858 → 10.304 (-19.9%) | 23.648 → 15.543 | 12.700 → 10.300 |
| `ground-2-state` | 61 | 11.140 → 9.472 (-15.0%) | 26.033 → 22.235 | 11.300 → 9.400 |
| `ground-2-avenue` | 61 | 10.035 → 7.259 (-27.7%) | 13.389 → 12.077 | 10.000 → 7.200 |
| `grass` | 61 | 2.212 → 2.608 (+17.9%) | 5.312 → 6.296 | 2.100 → 2.600 |

## Reproduce

Set `BASE` to the [pinned reference](tables.md#revisions) and use the pinned candidate checkout. Use the same Chromium binary and environment as the [paired replays](../README.md#paired-game-replays). Each command runs separately.

```sh
PLACES=lakeshore,mendota QUALITY=high ROUNDS=8 TURNS=120 STEPS=8 MOVES=180 OUT=/tmp/high-repeat.json node devtool/wasm/campus-replay.mjs
ONLY=grass-field,ground,grass,riding ROUNDS=61 OUT=/tmp/terrain-repeat.json node devtool/wasm/browser-replay.mjs
node devtool/wasm/compare-replay.mjs /tmp/high-repeat.json /tmp/terrain-repeat.json
```
