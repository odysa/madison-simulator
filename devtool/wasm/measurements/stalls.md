# Movement stalls

The CPU replay advances the real camera and input logic. Walking and cycling finish eligible streaming work synchronously. Draw submission to the GPU and hand overlays are disabled. These are elapsed times for individual updates, **not displayed frames**. Elapsed time includes scheduling delays. CPU comes from Chromium thread timestamps and can be slightly higher due to timing granularity. Forced relocation is separate in the [route results](tables.md). Round and sample indices start at zero.

## Four-round comparison with main

Each row includes 11,520 motion samples. The maxima compare the worst update in each set. They need not be on the same route or simulation step.

| Preset | Build | >50 ms | >100 | >200 | >500 | Peak elapsed | CPU in that sample | Where |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | Main | 92 | 51 | 30 | 8 | 613.10 | 550.40 | turn-bascom, r0, i41 |
| Balanced | PR | 57 | 35 | 18 | 6 | 1,545.90 | 1,167.23 | bike-state, r3, i29 |
| High | Main | 162 | 82 | 50 | 11 | 1,157.60 | 698.19 | bike-state, r3, i64 |
| High | PR | 84 | 49 | 27 | 5 | 768.30 | 733.12 | bike-state, r3, i12 |

## Four-round comparison within the PR

The same revision runs with WASM disabled and enabled. The off switch also disables modules already present on main.

| Preset | Build | >50 ms | >100 | >200 | >500 | Peak elapsed | CPU in that sample | Where |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | Off | 100 | 55 | 33 | 6 | 746.90 | 698.92 | bike-state, r3, i46 |
| Balanced | On | 55 | 39 | 23 | 4 | 863.80 | 750.41 | bike-lakeshore, r3, i96 |
| High | Off | 159 | 92 | 55 | 10 | 736.10 | 562.68 | bike-terrace, r1, i79 |
| High | On | 83 | 53 | 29 | 7 | 1,164.90 | 748.17 | bike-mendota, r0, i107 |

## Separate diagnostic rerun with extra tracing

This rerun compares main and the PR. It adds timestamps to five methods and collects V8 events. Extra tracing can change timing, so these results do not replace the four-round comparison or identify what occurred in an earlier run. The CPU columns cover the main thread. “Other” includes player input and all work outside the five methods. Main-thread GC overlap is the union of traced GC intervals intersecting an update, counted once even for nested events. It is elapsed time already inside the update. Absence of a recorded event does not rule out a collection. A repeated slow slot is an update on the same route, task and index that exceeded 50 ms in another round of that build.

| Preset | Build | >50 ms | >100 | >200 | >500 | Peak elapsed | CPU in that sample | Where |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | Main | 59 | 30 | 22 | 3 | 1,686.80 | 1,557.11 | walk-bascom, r0, i53 |
| Balanced | PR | 30 | 13 | 9 | 3 | 615.50 | 546.55 | turn-avenue, r1, i66 |
| High | Main | 70 | 41 | 29 | 9 | 853.60 | 821.87 | bike-state, r1, i106 |
| High | PR | 39 | 25 | 17 | 6 | 647.90 | 473.73 | turn-lakeshore, r0, i30 |

### Balanced

2 rounds per side, 5,760 motion samples per build. [diag-balanced.json.gz](diag-balanced.json.gz)

Mean CPU in ms, including collection work in the enclosing pass. The last column only includes samples with elapsed time above 50 ms in that build, so those two subsets are not paired.

| Pass | All motion | Turn | Walk | Cycle | Slow samples only |
| --- | ---: | ---: | ---: | ---: | ---: |
| District streaming | 1.01 → 0.43 (-57.3%) | 0.48 → 0.27 (-43.2%) | 0.73 → 0.28 (-61.8%) | 1.63 → 0.68 (-58.0%) | 41.95 → 30.32 (-27.7%) |
| Campus life | 1.65 → 1.66 (+0.8%) | 1.70 → 1.80 (+5.9%) | 1.86 → 1.66 (-11.0%) | 1.40 → 1.58 (+12.4%) | 30.28 → 54.18 (+78.9%) |
| Landscape | 0.19 → 0.18 (-6.0%) | 0.04 → 0.05 (+14.4%) | 0.15 → 0.11 (-25.9%) | 0.34 → 0.34 (+1.0%) | 1.84 → 6.14 (+234.2%) |
| Roads | 0.04 → 0.04 (+9.4%) | 0.03 → 0.03 (-14.0%) | 0.03 → 0.03 (-7.1%) | 0.06 → 0.07 (+27.5%) | 0.30 → 2.15 (+618.6%) |
| Mock draw preparation | 5.84 → 2.63 (-54.9%) | 8.43 → 3.23 (-61.6%) | 5.29 → 2.37 (-55.2%) | 4.67 → 2.50 (-46.5%) | 86.89 → 41.75 (-52.0%) |
| Other | 1.43 → 1.24 (-13.7%) | 1.39 → 1.39 (-0.0%) | 1.61 → 1.09 (-32.3%) | 1.28 → 1.28 (-0.1%) | 34.28 → 44.69 (+30.4%) |

| Build | Elapsed >50 ms | >50 and GC ≥50% of elapsed | >50 with no GC event | >50 and same slot slow again | Mean GC overlap per sample | Mean elapsed per sample |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Main | 59 | 4 | 42 | 16 | 0.20 | 10.30 |
| PR | 30 | 1 | 24 | 8 | 0.11 | 6.29 |

The five longest samples in each build, in elapsed order. The last two columns show a CPU category including nested work. A long GC can make whichever category it interrupts appear slow.

| Build | Where | Elapsed, ms | CPU, ms | GC overlap, ms | Largest CPU category | CPU there, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Main | walk-bascom, r0, i53 | 1,686.80 | 1,557.11 | 0.00 | Campus life | 795.31 |
| Main | bike-state, r1, i106 | 942.80 | 886.50 | 29.73 | District streaming | 786.31 |
| Main | bike-avenue, r0, i106 | 738.60 | 721.05 | 81.55 | District streaming | 567.46 |
| Main | bike-lakeshore, r0, i101 | 471.80 | 430.43 | 0.00 | Other | 158.83 |
| Main | walk-lakeshore, r0, i177 | 405.50 | 399.68 | 0.00 | Mock draw preparation | 332.88 |
| PR | turn-avenue, r1, i66 | 615.50 | 546.55 | 0.00 | Campus life | 306.15 |
| PR | turn-state, r0, i114 | 526.70 | 494.14 | 0.00 | Mock draw preparation | 206.81 |
| PR | walk-avenue, r1, i89 | 519.90 | 472.46 | 150.15 | Campus life | 236.13 |
| PR | bike-avenue, r1, i0 | 435.70 | 434.54 | 0.00 | Other | 252.46 |
| PR | walk-avenue, r0, i147 | 397.60 | 333.11 | 0.00 | Mock draw preparation | 242.66 |

### High

2 rounds per side, 5,760 motion samples per build. [diag-high.json.gz](diag-high.json.gz)

Mean CPU in ms, including collection work in the enclosing pass. The last column only includes samples with elapsed time above 50 ms in that build, so those two subsets are not paired.

| Pass | All motion | Turn | Walk | Cycle | Slow samples only |
| --- | ---: | ---: | ---: | ---: | ---: |
| District streaming | 1.12 → 0.52 (-53.1%) | 0.59 → 0.40 (-32.3%) | 1.05 → 0.34 (-67.8%) | 1.54 → 0.80 (-48.4%) | 27.45 → 23.98 (-12.6%) |
| Campus life | 2.05 → 1.86 (-9.4%) | 2.09 → 2.21 (+5.7%) | 2.03 → 1.62 (-20.2%) | 2.06 → 1.88 (-8.9%) | 48.45 → 53.66 (+10.8%) |
| Landscape | 0.29 → 0.30 (+2.5%) | 0.04 → 0.09 (+147.5%) | 0.16 → 0.15 (-7.3%) | 0.59 → 0.58 (-1.1%) | 3.45 → 11.97 (+246.8%) |
| Roads | 0.05 → 0.06 (+11.2%) | 0.03 → 0.05 (+90.1%) | 0.05 → 0.03 (-41.1%) | 0.07 → 0.09 (+27.1%) | 1.01 → 3.37 (+234.3%) |
| Mock draw preparation | 7.35 → 3.81 (-48.1%) | 9.50 → 4.99 (-47.5%) | 5.87 → 3.13 (-46.7%) | 7.38 → 3.71 (-49.7%) | 106.26 → 80.05 (-24.7%) |
| Other | 1.56 → 1.38 (-11.5%) | 1.65 → 1.63 (-1.6%) | 1.36 → 1.02 (-25.2%) | 1.70 → 1.58 (-7.0%) | 32.72 → 47.01 (+43.7%) |

| Build | Elapsed >50 ms | >50 and GC ≥50% of elapsed | >50 with no GC event | >50 and same slot slow again | Mean GC overlap per sample | Mean elapsed per sample |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Main | 70 | 1 | 51 | 12 | 0.23 | 12.65 |
| PR | 39 | 1 | 36 | 6 | 0.06 | 8.10 |

The five longest samples in each build, in elapsed order. The last two columns show a CPU category including nested work. A long GC can make whichever category it interrupts appear slow.

| Build | Where | Elapsed, ms | CPU, ms | GC overlap, ms | Largest CPU category | CPU there, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Main | bike-state, r1, i106 | 853.60 | 821.87 | 362.45 | District streaming | 444.31 |
| Main | bike-avenue, r0, i52 | 725.00 | 701.98 | 0.00 | Mock draw preparation | 656.82 |
| Main | bike-terrace, r0, i112 | 680.10 | 670.60 | 0.00 | Other | 263.98 |
| Main | bike-mendota, r0, i146 | 677.70 | 528.10 | 0.00 | Mock draw preparation | 515.89 |
| Main | turn-state, r1, i55 | 662.50 | 619.16 | 0.00 | Mock draw preparation | 594.37 |
| PR | turn-lakeshore, r0, i30 | 647.90 | 473.73 | 0.00 | Mock draw preparation | 460.97 |
| PR | turn-terrace, r0, i51 | 632.20 | 503.93 | 0.00 | Other | 232.01 |
| PR | walk-avenue, r1, i74 | 577.10 | 546.00 | 0.00 | Campus life | 278.70 |
| PR | bike-avenue, r1, i6 | 554.70 | 511.32 | 0.00 | Campus life | 303.03 |
| PR | bike-bascom, r1, i150 | 544.60 | 509.41 | 0.00 | Other | 185.72 |

To repeat, use the [campus CPU replay](../README.md) with `CPU_STAGES=1 ROUNDS=2 TURNS=120 MOVES=180 STEPS=8` and each quality. Preserve the same base, candidate and renderer settings as in the main comparison. The files above contain the per-update CPU, elapsed and GC overlap data, without full browser traces.
