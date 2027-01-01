# Exploratory browser runs

These were earlier revisions of #439. Use the [latest comparison](README.md) for the final change. A higher time is a regression. All CPU values come from per-thread Chromium trace timestamps. Elapsed times include scheduling and waits.

## Campus CPU replay before the cycling and timetable changes

The same routes and sampling as the final run. Main `174c319` and PR `2add507`. These include JS-side changes. Keep the forced stream steps separate from normal movement.

[early-balanced.json.gz](early-balanced.json.gz) [early-high.json.gz](early-high.json.gz)

| Preset | Mean CPU, ms | P95 CPU | P99 CPU | Mean elapsed | P95 elapsed | P99 elapsed | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | 9.75 → 5.62 (-42.3%) | 18.86 → 10.49 | 54.45 → 26.78 | 9.82 → 5.63 (-42.6%) | 19.20 → 10.60 | 54.90 → 26.70 | 125 → 57 (-54.4%) |
| High | 11.27 → 7.05 (-37.4%) | 19.70 → 13.55 | 59.19 → 29.43 | 11.39 → 7.09 (-37.8%) | 20.10 → 13.60 | 60.90 → 30.70 | 135 → 61 (-54.8%) |

| Preset and task | n per build | Mean CPU, ms | P50 CPU | P95 CPU | P99 CPU | Elapsed >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced · Turn | 2,880 | 12.53 → 7.04 (-43.8%) | 7.68 → 4.62 | 28.02 → 14.15 | 78.23 → 33.55 | 44 → 18 |
| Balanced · Walk | 4,320 | 8.72 → 4.98 (-42.9%) | 6.24 → 3.26 | 15.95 → 9.01 | 39.99 → 21.51 | 33 → 16 |
| Balanced · Cycle | 4,320 | 8.92 → 5.32 (-40.4%) | 5.94 → 3.72 | 14.95 → 9.43 | 54.66 → 25.10 | 48 → 23 |
| Balanced · Stream | 192 | 451.45 → 295.83 (-34.5%) | 140.62 → 87.56 | 2,199.05 → 1,544.50 | 4,443.72 → 3,502.70 | 167 → 134 |
| High · Turn | 2,880 | 13.92 → 7.45 (-46.5%) | 9.16 → 5.33 | 28.79 → 15.17 | 73.26 → 28.39 | 46 → 14 |
| High · Walk | 4,320 | 9.27 → 5.71 (-38.4%) | 7.31 → 4.49 | 15.32 → 10.86 | 29.86 → 19.66 | 26 → 10 |
| High · Cycle | 4,320 | 11.51 → 8.13 (-29.4%) | 7.68 → 5.28 | 18.17 → 14.87 | 92.76 → 42.27 | 63 → 37 |
| High · Stream | 192 | 462.76 → 313.56 (-32.2%) | 137.35 → 94.50 | 2,791.15 → 1,580.79 | 3,897.46 → 3,297.24 | 175 → 152 |

#### Balanced by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 12.31 → 7.28 (-40.9%) | 10.67 → 9.26 (-13.2%) | 9.64 → 5.80 (-39.8%) | 718.47 → 509.82 (-29.0%) |
| Lakeshore Path | 14.34 → 8.38 (-41.6%) | 5.05 → 3.76 (-25.5%) | 8.14 → 4.02 (-50.6%) | 530.84 → 280.83 (-47.1%) |
| Bascom Hill | 9.73 → 10.23 (+5.1%) | 10.34 → 4.23 (-59.1%) | 8.52 → 4.92 (-42.3%) | 458.36 → 298.20 (-34.9%) |
| State Street | 13.63 → 6.00 (-56.0%) | 8.60 → 3.80 (-55.8%) | 9.41 → 4.72 (-49.8%) | 433.77 → 283.45 (-34.7%) |
| Lake Mendota | 8.91 → 2.69 (-69.8%) | 5.28 → 4.45 (-15.6%) | 6.98 → 4.42 (-36.6%) | 227.91 → 128.04 (-43.8%) |
| University Avenue | 16.28 → 7.66 (-52.9%) | 12.39 → 4.39 (-64.6%) | 10.86 → 8.01 (-26.2%) | 339.36 → 274.67 (-19.1%) |

#### High by route

| Location | Turn CPU | Walk CPU | Cycle CPU | Stream CPU |
| --- | ---: | ---: | ---: | ---: |
| Terrace | 14.82 → 11.57 (-22.0%) | 9.76 → 6.35 (-35.0%) | 10.93 → 6.52 (-40.4%) | 623.19 → 496.93 (-20.3%) |
| Lakeshore Path | 11.59 → 4.69 (-59.6%) | 6.74 → 4.64 (-31.2%) | 11.92 → 8.86 (-25.7%) | 505.90 → 357.22 (-29.4%) |
| Bascom Hill | 14.39 → 8.03 (-44.2%) | 10.38 → 7.07 (-31.9%) | 10.56 → 8.07 (-23.5%) | 448.77 → 328.07 (-26.9%) |
| State Street | 15.05 → 5.91 (-60.7%) | 9.71 → 5.20 (-46.4%) | 11.91 → 7.70 (-35.4%) | 450.15 → 271.82 (-39.6%) |
| Lake Mendota | 12.02 → 4.14 (-65.6%) | 7.56 → 4.37 (-42.2%) | 10.02 → 7.38 (-26.3%) | 243.64 → 143.45 (-41.1%) |
| University Avenue | 15.66 → 10.38 (-33.7%) | 11.47 → 6.66 (-41.9%) | 13.71 → 10.24 (-25.3%) | 504.93 → 283.89 (-43.8%) |

#### Round-to-round variation

| Preset and task | Runs faster | Least reduction or largest increase | Largest reduction |
| --- | ---: | ---: | ---: |
| Balanced · Turn | 4/4 | -29.7% | -60.5% |
| Balanced · Walk | 4/4 | -31.6% | -56.7% |
| Balanced · Cycle | 4/4 | -31.5% | -45.7% |
| Balanced · Stream | 4/4 | -20.7% | -40.4% |
| High · Turn | 4/4 | -36.6% | -56.0% |
| High · Walk | 4/4 | -19.1% | -51.7% |
| High · Cycle | 4/4 | -12.0% | -41.1% |
| High · Stream | 4/4 | -20.1% | -39.5% |

### Bascom Hill repeat

The initial four mixed-route rounds had a slower mean turn at Bascom Hill. A second six-round Balanced run on `29d8478` made one full turn at that location over 240 samples per round. This is a sensitivity check, with a different sample rate and code revision. It does not replace the first run.

[bascom.json.gz](bascom.json.gz)

Mean CPU 9.60 → 6.51 (-32.2%) ms, elapsed samples above 50 ms 12 → 3 of 1,440.

## District worker

The 46 packets in each sweep include 76,262,506 bytes of typed arrays. Mean, P50 and P95 refer to each complete group per round. The mixed run had a slower medium building group, and the near building group had a worse CPU P95. An 80-round isolated repeat on ten medium building jobs had a lower mean, but CPU P95 still rose. The other optimizations and scheduling can influence the differences.

### Initial mixed run

`174c319` → `2add507`, 12 rounds. [worker-final.json.gz](worker-final.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 46 | 1,969.27 → 1,066.32 (-45.9%) | 1,949.93 → 988.65 | 2,861.32 → 1,732.92 | 2,185.27 → 1,247.47 (-42.9%) |
| Lake maps | 1 | 253.78 → 132.49 (-47.8%) | 192.23 → 118.48 | 615.53 → 221.05 | 293.67 → 170.63 (-41.9%) |
| Near buildings | 11 | 456.47 → 358.45 (-21.5%) | 412.73 → 249.87 | 646.13 → 793.19 | 497.33 → 399.56 (-19.7%) |
| Medium buildings | 10 | 47.33 → 49.50 (+4.6%) | 40.43 → 47.72 | 91.89 → 94.01 | 60.47 → 80.58 (+33.3%) |
| Near trees | 12 | 973.03 → 444.23 (-54.3%) | 947.44 → 383.85 | 1,794.69 → 809.97 | 1,050.67 → 498.39 (-52.6%) |
| Medium trees | 12 | 238.66 → 81.65 (-65.8%) | 176.01 → 73.53 | 655.35 → 115.86 | 283.12 → 98.31 (-65.3%) |

### Same build with WASM off and on

`64cb23d` → `64cb23d`, 12 rounds. [same-worker.json.gz](same-worker.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 46 | 1,545.36 → 940.83 (-39.1%) | 1,524.96 → 920.44 | 1,988.92 → 1,305.37 | 1,715.25 → 1,084.85 (-36.8%) |
| Lake maps | 1 | 220.56 → 119.23 (-45.9%) | 208.31 → 96.98 | 419.74 → 183.12 | 259.09 → 152.73 (-41.1%) |
| Near buildings | 11 | 384.44 → 311.12 (-19.1%) | 319.02 → 252.61 | 660.21 → 480.50 | 413.53 → 351.30 (-15.0%) |
| Medium buildings | 10 | 40.65 → 39.75 (-2.2%) | 37.17 → 37.71 | 80.52 → 60.30 | 58.03 → 51.62 (-11.1%) |
| Near trees | 12 | 728.05 → 399.89 (-45.1%) | 671.56 → 317.57 | 1,007.60 → 594.85 | 784.92 → 445.23 (-43.3%) |
| Medium trees | 12 | 171.65 → 70.84 (-58.7%) | 143.68 → 59.04 | 313.43 → 102.85 | 199.67 → 83.97 (-57.9%) |

### Isolated medium buildings

`174c319` → `64cb23d`, 80 rounds. [medium.json.gz](medium.json.gz)

| Packet group | Jobs | Mean CPU, ms | P50 CPU | P95 CPU | Mean round trip, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole sweep | 10 | 40.60 → 37.20 (-8.4%) | 34.31 → 30.97 | 75.18 → 78.58 | 54.11 → 49.05 (-9.4%) |
| Medium buildings | 10 | 40.60 → 37.20 (-8.4%) | 34.31 → 30.97 | 75.18 → 78.58 | 54.11 → 49.05 (-9.4%) |

## Individual operations

Each table entry compares matching JS and Rust work within a single checkout. The initial run used `2add507` (17 rounds). Cycling and bus profiles used `29d8478` (71 rounds). Times include the bridge and result copies required by that operation. Rows are different workloads and cannot be added or converted to FPS. Some paths, such as separate lawn tint and extended grass uploads, were measured to inform defaults. They are not all enabled at once.

The independent grass tint pass was slower. The full-size scalar woodland result was also slower. The full-size default uses SIMD when available. The compact scalar result varied across runs. In particular, the 17-round table below includes a regression. The setup-only rows have no JS counterpart and are excluded here.

[early-kernels.json.gz](early-kernels.json.gz) [transport.json.gz](transport.json.gz)

| Benchmark | Pairs | P50 CPU, ms | P95 CPU | P50 elapsed, ms |
| --- | ---: | ---: | ---: | ---: |
| `footprints` | 17 | 75.350 → 74.803 (-0.7%) | 661.740 → 532.976 | 75.400 → 74.800 |
| `roads` | 17 | 123.770 → 31.548 (-74.5%) | 515.459 → 60.271 | 123.800 → 31.500 |
| `props` | 17 | 109.739 → 95.082 (-13.4%) | 606.216 → 387.655 | 109.800 → 94.900 |
| `instances` | 17 | 43.105 → 2.689 (-93.8%) | 71.269 → 9.040 | 62.700 → 2.700 |
| `turf` | 17 | 1.299 → 1.001 (-22.9%) | 3.428 → 3.154 | 1.200 → 1.000 |
| `turf-near` | 17 | 4.372 → 2.565 (-41.3%) | 8.085 → 5.608 | 4.600 → 2.500 |
| `meadow-1` | 17 | 27.385 → 25.826 (-5.7%) | 88.766 → 164.541 | 27.400 → 25.900 |
| `meadow-2` | 17 | 34.837 → 30.029 (-13.8%) | 53.470 → 42.671 | 34.800 → 30.100 |
| `litter` | 17 | 121.944 → 48.036 (-60.6%) | 210.741 → 87.567 | 122.600 → 48.000 |
| `pockets` | 17 | 117.153 → 83.143 (-29.0%) | 550.385 → 153.917 | 119.000 → 83.400 |
| `path` | 17 | 6.988 → 5.264 (-24.7%) | 24.508 → 38.819 | 7.100 → 5.200 |
| `grass-field` | 17 | 2.997 → 1.158 (-61.4%) | 6.316 → 2.052 | 2.600 → 1.100 |
| `transpose-canopy-256` | 17 | 3.420 → 2.479 (-27.5%) | 6.304 → 4.625 | 3.300 → 2.500 |
| `transpose-natural-256` | 17 | 2.135 → 1.393 (-34.8%) | 3.547 → 2.053 | 2.000 → 1.400 |
| `transpose-perennials-256` | 17 | 0.242 → 0.191 (-21.1%) | 0.480 → 0.653 | 0.300 → 0.200 |
| `transpose-close-256` | 17 | 3.073 → 2.829 (-7.9%) | 5.534 → 6.622 | 2.900 → 2.700 |
| `transpose-canopy-512` | 17 | 12.174 → 8.725 (-28.3%) | 19.139 → 11.870 | 12.100 → 8.700 |
| `transpose-natural-512` | 17 | 8.781 → 7.561 (-13.9%) | 12.600 → 9.295 | 8.700 → 7.600 |
| `transpose-perennials-512` | 17 | 2.585 → 1.419 (-45.1%) | 4.938 → 4.338 | 2.500 → 1.400 |
| `transpose-close-512` | 17 | 10.069 → 8.563 (-15.0%) | 14.761 → 12.014 | 9.400 → 8.600 |
| `alpha-256` | 17 | 10.610 → 1.774 (-83.3%) | 17.343 → 4.089 | 10.600 → 1.800 |
| `canopy-sheet-256` | 17 | 33.669 → 24.531 (-27.1%) | 102.777 → 52.449 | 34.100 → 24.700 |
| `alpha-512` | 17 | 94.015 → 16.799 (-82.1%) | 123.676 → 45.962 | 96.800 → 16.700 |
| `canopy-sheet-512` | 17 | 102.758 → 52.147 (-49.3%) | 260.714 → 132.286 | 102.800 → 52.200 |
| `light-list-terrace` | 17 | 2.014 → 0.377 (-81.3%) | 5.592 → 1.331 | 1.900 → 0.400 |
| `light-list-state` | 17 | 2.329 → 0.486 (-79.1%) | 6.509 → 1.871 | 2.300 → 0.500 |
| `lamps` | 17 | 132.648 → 114.287 (-13.8%) | 235.310 → 307.424 | 132.700 → 114.800 |
| `lighting` | 17 | 42.153 → 27.458 (-34.9%) | 131.692 → 191.277 | 42.000 → 27.400 |
| `tree-grid` | 17 | 17.552 → 13.533 (-22.9%) | 23.678 → 18.235 | 17.400 → 13.400 |
| `wall-grid` | 17 | 21.252 → 17.724 (-16.6%) | 35.661 → 195.343 | 21.200 → 17.700 |
| `district-terrace` | 17 | 1.379 → 0.623 (-54.8%) | 3.103 → 2.827 | 1.400 → 0.700 |
| `district-state` | 17 | 2.312 → 1.265 (-45.3%) | 7.819 → 197.518 | 2.200 → 1.300 |
| `district-bascom` | 17 | 0.704 → 0.262 (-62.8%) | 1.438 → 0.963 | 0.700 → 0.300 |
| `curbs-far` | 17 | 48.040 → 34.478 (-28.2%) | 78.145 → 97.325 | 48.100 → 36.200 |
| `curbs-near` | 17 | 100.571 → 73.553 (-26.9%) | 404.220 → 112.262 | 103.200 → 74.100 |
| `indoor-union` | 17 | 73.936 → 67.690 (-8.4%) | 349.178 → 132.352 | 74.000 → 67.600 |
| `upload-union` | 17 | 91.576 → 16.010 (-82.5%) | 524.363 → 616.378 | 91.600 → 16.100 |
| `indoor-gym` | 17 | 49.451 → 44.227 (-10.6%) | 341.427 → 311.256 | 49.400 → 50.200 |
| `upload-gym` | 17 | 61.192 → 10.826 (-82.3%) | 194.859 → 18.561 | 61.300 → 10.900 |
| `indoor-college` | 17 | 104.873 → 75.088 (-28.4%) | 399.755 → 319.821 | 104.900 → 76.200 |
| `upload-college` | 17 | 139.113 → 28.184 (-79.7%) | 424.057 → 78.871 | 138.500 → 28.200 |
| `indoor-upper` | 17 | 92.943 → 48.829 (-47.5%) | 124.529 → 81.535 | 95.900 → 48.800 |
| `upload-upper` | 17 | 41.222 → 8.040 (-80.5%) | 56.567 → 16.864 | 40.500 → 8.000 |
| `sparks-normal` | 17 | 7.612 → 2.439 (-68.0%) | 17.119 → 4.253 | 7.900 → 2.400 |
| `sparks-finale` | 17 | 23.756 → 8.668 (-63.5%) | 36.846 → 19.649 | 23.800 → 8.600 |
| `motion` | 17 | 13.656 → 7.247 (-46.9%) | 20.429 → 11.648 | 13.600 → 7.200 |
| `bus-lines` | 17 | 79.419 → 37.503 (-52.8%) | 123.094 → 53.462 | 79.700 → 37.500 |
| `lake-compact` | 17 | 63.679 → 25.039 (-60.7%) | 86.669 → 34.765 | 63.600 → 24.800 |
| `woodland-simd-compact` | 17 | 14.081 → 10.190 (-27.6%) | 240.159 → 51.511 | 13.900 → 10.200 |
| `woodland-compact` | 17 | 15.037 → 15.360 (+2.1%) | 107.553 → 77.198 | 15.000 → 15.300 |
| `tissue-compact` | 17 | 18.259 → 12.771 (-30.1%) | 24.612 → 15.449 | 18.200 → 12.700 |
| `shoots-compact` | 17 | 24.158 → 15.006 (-37.9%) | 95.768 → 47.863 | 24.100 → 15.100 |
| `lake-full` | 17 | 82.066 → 44.058 (-46.3%) | 230.743 → 86.396 | 82.000 → 44.100 |
| `woodland-simd-full` | 17 | 37.998 → 33.120 (-12.8%) | 445.050 → 248.434 | 38.300 → 33.200 |
| `woodland-full` | 17 | 113.110 → 134.322 (+18.8%) | 187.963 → 468.057 | 118.700 → 134.200 |
| `tissue-full` | 17 | 47.987 → 29.457 (-38.6%) | 142.788 → 79.505 | 48.000 → 29.500 |
| `shoots-full` | 17 | 79.924 → 55.090 (-31.1%) | 188.262 → 111.584 | 80.300 → 55.000 |
| `terrain-0` | 17 | 18.979 → 3.651 (-80.8%) | 310.504 → 56.728 | 19.600 → 3.600 |
| `terrain-1` | 17 | 7.559 → 1.647 (-78.2%) | 13.287 → 8.210 | 7.500 → 1.500 |
| `terrain-2` | 17 | 1.677 → 0.510 (-69.6%) | 3.909 → 1.277 | 1.600 → 0.500 |
| `terrain-3` | 17 | 1.025 → 0.318 (-69.0%) | 6.679 → 0.706 | 1.000 → 0.300 |
| `terrain-morph` | 17 | 6.080 → 2.580 (-57.6%) | 12.374 → 5.222 | 6.000 → 2.500 |
| `shadows` | 17 | 20.354 → 13.700 (-32.7%) | 441.254 → 67.699 | 20.400 → 13.600 |
| `mesh-eye` | 17 | 174.352 → 23.918 (-86.3%) | 771.995 → 541.172 | 175.200 → 23.900 |
| `mesh-cutout` | 17 | 47.351 → 6.356 (-86.6%) | 849.798 → 15.875 | 47.300 → 6.300 |
| `panels-0` | 17 | 252.570 → 200.921 (-20.4%) | 956.213 → 1,116.622 | 254.800 → 200.900 |
| `panels-1` | 17 | 39.881 → 29.296 (-26.5%) | 63.682 → 57.809 | 39.900 → 29.300 |
| `panels-2` | 17 | 16.503 → 13.118 (-20.5%) | 423.238 → 54.915 | 16.400 → 13.100 |
| `near-broadleaf` | 17 | 203.824 → 70.729 (-65.3%) | 903.165 → 634.153 | 207.400 → 73.300 |
| `sprays-broadleaf` | 17 | 59.527 → 18.191 (-69.4%) | 144.532 → 155.879 | 63.800 → 18.200 |
| `near-mixed` | 17 | 594.816 → 223.417 (-62.4%) | 1,848.177 → 376.707 | 607.600 → 223.700 |
| `sprays-mixed` | 17 | 95.226 → 40.792 (-57.2%) | 186.241 → 74.757 | 98.100 → 41.100 |
| `near-shore` | 17 | 545.754 → 219.643 (-59.8%) | 1,416.924 → 933.809 | 546.700 → 222.000 |
| `sprays-shore` | 17 | 89.570 → 34.804 (-61.1%) | 646.056 → 446.461 | 90.700 → 35.400 |
| `ground-1-lakeshore` | 17 | 24.329 → 19.485 (-19.9%) | 28.014 → 29.001 | 24.100 → 19.300 |
| `ground-1-bascom` | 17 | 13.814 → 11.882 (-14.0%) | 18.154 → 23.065 | 13.300 → 11.800 |
| `ground-1-terrace` | 17 | 9.565 → 7.849 (-17.9%) | 28.931 → 17.036 | 10.000 → 8.300 |
| `ground-1-state` | 17 | 10.702 → 8.308 (-22.4%) | 15.990 → 15.957 | 10.700 → 7.700 |
| `ground-1-avenue` | 17 | 9.210 → 8.726 (-5.3%) | 12.183 → 11.454 | 8.700 → 8.200 |
| `ground-2-lakeshore` | 17 | 33.277 → 27.472 (-17.4%) | 96.793 → 362.922 | 33.100 → 26.800 |
| `ground-2-bascom` | 17 | 22.220 → 17.347 (-21.9%) | 274.940 → 218.816 | 21.800 → 17.200 |
| `ground-2-terrace` | 17 | 11.441 → 9.778 (-14.5%) | 19.188 → 18.942 | 11.400 → 9.700 |
| `ground-2-state` | 17 | 11.462 → 8.906 (-22.3%) | 200.410 → 47.423 | 11.300 → 8.900 |
| `ground-2-avenue` | 17 | 12.522 → 11.612 (-7.3%) | 38.449 → 26.830 | 12.300 → 11.600 |
| `grass` | 17 | 2.567 → 3.286 (+28.0%) | 8.746 → 6.043 | 2.500 → 3.200 |
| `riding-courses` | 71 | 49.751 → 18.275 (-63.3%) | 117.015 → 66.967 | 51.300 → 18.400 |
| `bus-drive` | 71 | 16.177 → 10.573 (-34.6%) | 28.239 → 17.546 | 16.000 → 10.600 |
