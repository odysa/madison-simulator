# CPU samples during long updates

This is an extra instrumented run on the [same commits](tables.md#revisions). It does not replace the [route benchmarks](tables.md) or the [pass timings](stalls.md). It combines the CDP profiler with the V8 and timing trace. Sample timestamps are joined to the start and end marks of each update. The requested interval is 500 μs. Chromium may take samples at longer or irregular intervals. Count observations, not elapsed time. The sampler does not assign the time since the previous observation to a function.

Only turns, walks and rides are shown below. Raw data also includes the separate forced streaming moves. Both round and update indices are zero-based.

## Balanced

[sampler-balanced.json.gz](sampler-balanced.json.gz) · 2 rounds, 5,760 movement updates per build.

| Build | >50 ms | Largest gap ≥ half the update | GC overlap ≥ half | Median hits | Median max gap, ms | Longest max gap, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| main | 80 | 5 | 2 | 94 | 12.25 | 605.90 |
| PR | 41 | 0 | 1 | 143 | 18.79 | 186.54 |

The six longest updates per build, sorted by elapsed time. The top sampled function may have only a few observations. A large gap or an isolated hit is insufficient evidence for assigning a cause.

| Build | Route / round / step | Elapsed, ms | CPU, ms | Longest gap, ms | GC overlap, ms | Sample count | Top leaf and hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| main | bike-lakeshore / 1 / 75 | 918.70 | 639.09 | 605.90 | 0.00 | 84 | `(anonymous)` (22) |
| main | bike-bascom / 1 / 36 | 880.10 | 756.13 | 105.81 | 0.00 | 228 | `mark` (33) |
| main | bike-terrace / 0 / 20 | 674.50 | 560.67 | 50.19 | 0.00 | 269 | `three.module-Ct_6pw3n.js compose` (55) |
| main | walk-terrace / 0 / 84 | 673.40 | 673.80 | 61.44 | 0.00 | 281 | `three.module-Ct_6pw3n.js compose` (60) |
| main | turn-state / 0 / 91 | 627.00 | 579.99 | 105.45 | 0.00 | 272 | `(anonymous)` (40) |
| main | walk-bascom / 1 / 70 | 611.40 | 548.61 | 64.65 | 0.00 | 276 | `three.module-Ct_6pw3n.js compose` (54) |
| PR | bike-avenue / 1 / 91 | 781.50 | 705.84 | 153.84 | 0.00 | 73 | `mark` (26) |
| PR | walk-mendota / 1 / 105 | 759.70 | 705.22 | 81.72 | 0.00 | 226 | `mark` (54) |
| PR | turn-avenue / 1 / 44 | 751.50 | 575.38 | 117.89 | 125.77 | 244 | `(garbage collector)` (98) |
| PR | walk-avenue / 0 / 83 | 653.40 | 591.13 | 186.54 | 0.00 | 167 | `mark` (31) |
| PR | bike-state / 0 / 131 | 617.50 | 541.93 | 114.26 | 0.00 | 193 | `mark` (44) |
| PR | bike-terrace / 1 / 10 | 615.20 | 577.31 | 105.67 | 0.00 | 182 | `(anonymous)` (43) |

Most common recorded leaf frames across slow updates. This sums the top eight counts retained for each slow update. These are lower bounds on observations. The location of a WASM frame within the Rust code is not available here.

| Build | Leaf | Hits retained | Slow updates containing this leaf |
| --- | ---: | ---: | ---: |
| main | `mark` | 1,479 | 78 |
| main | `native-mesh.js pack` | 820 | 47 |
| main | `three.module-Ct_6pw3n.js compose` | 579 | 32 |
| main | `(anonymous)` | 562 | 49 |
| main | `(garbage collector)` | 309 | 12 |
| main | `three.module-Ct_6pw3n.js updateMatrixWorld` | 292 | 23 |
| main | `three.module-Ct_6pw3n.js getX` | 289 | 26 |
| main | `native-mesh.js mesh` | 277 | 35 |
| PR | `mark` | 966 | 41 |
| PR | `(anonymous)` | 482 | 28 |
| PR | `three.module-Ct_6pw3n.js updateMatrixWorld` | 210 | 22 |
| PR | `(garbage collector)` | 152 | 5 |
| PR | `three.module-Ct_6pw3n.js traverseVisible` | 146 | 15 |
| PR | `native-mesh.js mesh` | 136 | 16 |
| PR | `(wasm)` | 130 | 7 |
| PR | `g.optics.render` | 97 | 11 |

## High

[sampler-high.json.gz](sampler-high.json.gz) · 2 rounds, 5,760 movement updates per build.

| Build | >50 ms | Largest gap ≥ half the update | GC overlap ≥ half | Median hits | Median max gap, ms | Longest max gap, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| main | 138 | 3 | 3 | 91 | 7.87 | 250.73 |
| PR | 52 | 5 | 0 | 96 | 18.56 | 426.02 |

The six longest updates per build, sorted by elapsed time. The top sampled function may have only a few observations. A large gap or an isolated hit is insufficient evidence for assigning a cause.

| Build | Route / round / step | Elapsed, ms | CPU, ms | Longest gap, ms | GC overlap, ms | Sample count | Top leaf and hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| main | walk-state / 1 / 179 | 827.00 | 772.18 | 90.21 | 125.47 | 314 | `(garbage collector)` (81) |
| main | bike-mendota / 0 / 6 | 812.90 | 713.42 | 250.73 | 0.00 | 258 | `mark` (35) |
| main | bike-terrace / 0 / 85 | 706.20 | 653.14 | 34.05 | 0.00 | 351 | `near-canopy.js inside` (92) |
| main | bike-lakeshore / 0 / 79 | 646.70 | 578.13 | 62.08 | 0.00 | 433 | `mark` (85) |
| main | bike-state / 1 / 123 | 644.30 | 597.36 | 123.41 | 0.00 | 306 | `three.module-Ct_6pw3n.js compose` (40) |
| main | bike-mendota / 1 / 102 | 637.70 | 508.13 | 100.92 | 0.00 | 281 | `mark` (70) |
| PR | turn-lakeshore / 1 / 68 | 724.50 | 557.09 | 426.02 | 0.00 | 208 | `(anonymous)` (39) |
| PR | bike-avenue / 0 / 56 | 661.90 | 583.76 | 150.48 | 0.00 | 199 | `three.module-Ct_6pw3n.js compose` (22) |
| PR | bike-lakeshore / 1 / 123 | 641.90 | 501.08 | 272.31 | 0.00 | 282 | `three.module-Ct_6pw3n.js updateMatrixWorld` (70) |
| PR | walk-terrace / 0 / 163 | 641.10 | 434.16 | 204.07 | 0.00 | 211 | `mark` (43) |
| PR | walk-lakeshore / 1 / 108 | 637.70 | 605.43 | 44.80 | 0.00 | 225 | `mark` (47) |
| PR | bike-terrace / 1 / 49 | 629.20 | 610.90 | 84.44 | 0.00 | 221 | `mark` (34) |

Most common recorded leaf frames across slow updates. This sums the top eight counts retained for each slow update. These are lower bounds on observations. The location of a WASM frame within the Rust code is not available here.

| Build | Leaf | Hits retained | Slow updates containing this leaf |
| --- | ---: | ---: | ---: |
| main | `mark` | 2,490 | 137 |
| main | `native-mesh.js pack` | 1,006 | 90 |
| main | `three.module-Ct_6pw3n.js compose` | 947 | 62 |
| main | `(anonymous)` | 828 | 83 |
| main | `three.module-Ct_6pw3n.js updateMatrixWorld` | 673 | 65 |
| main | `(garbage collector)` | 613 | 22 |
| main | `native-mesh.js mesh` | 402 | 61 |
| main | `three.module-Ct_6pw3n.js traverseVisible` | 324 | 48 |
| PR | `mark` | 953 | 52 |
| PR | `(anonymous)` | 511 | 38 |
| PR | `three.module-Ct_6pw3n.js updateMatrixWorld` | 349 | 26 |
| PR | `three.module-Ct_6pw3n.js traverseVisible` | 160 | 19 |
| PR | `(wasm)` | 159 | 11 |
| PR | `g.optics.render` | 155 | 18 |
| PR | `three.core.js copy` | 144 | 19 |
| PR | `three.module-Ct_6pw3n.js compose` | 113 | 15 |

Reproduce with the [paired replay](../README.md#paired-game-replays) and `CPU_SAMPLES=1 CPU_STAGES=1 ROUNDS=2 TURNS=120 STEPS=8 MOVES=180` at each quality. Use a fresh browser profile and a separate machine for unrelated tests.
