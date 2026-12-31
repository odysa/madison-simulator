# V11 renderer checks

WebGL 2 is the default while hardware acceptance is pending. Use
`?renderer=webgpu&quality=high&rt=off&scale=1&stats=1` and
`?renderer=webgl&quality=high&rt=off&scale=1&stats=1` on the same device.
Confirm the actual API in the meter. A missing WebGPU adapter can select
WebGL. Check scene and canvas pixel counts, especially on a phone with
a high device pixel ratio. The optional ray path is excluded here.

## Repeat the visual check

Start a dev server for the V10 checkout on port 5173 and the candidate on
5174. Both need installed dependencies. The scripted cameras use the dev
build's tour interface. Use the candidate's tests for all three runs, with
the same Chromium binary and no other clients controlling the game.

```sh
export URL=http://127.0.0.1:5173/
OUT=../qa/gl BACKEND=webgl node tests/render-parity.mjs
OUT=../qa/old BACKEND=native node tests/render-parity.mjs
export URL=http://127.0.0.1:5174/
OUT=../qa/new BACKEND=native node tests/render-parity.mjs
python3 tests/render-report.py ../qa/gl ../qa/old ../qa/new --strict
node tests/native-shadow.mjs
```

The report needs Pillow and NumPy. Keep the PNGs and samples.json together.
DPR defaults to 1. Use the same DPR on every run. The checked-in local
thresholds are calibrated for 416 × 360 at DPR 1. A different viewport or
camera requires a fresh reference. Check for regressions at rest and after
a short step. Inspect the moving edges and the foliage at multiple distances.
Repeated poses contribute once to the 19-scene mean. Strict mode flags
even one increase in RGB MAE relative to the old native renderer.
Lower error can hide missing details and does not establish approval.
See [the independent review](art-direction.md) for visual findings.

## Compare cost separately

Use the same candidate server and browser, with no other tests running.
The following quick check samples three moving views. The first three
iterations in each are warmup. A GL fence and a WebGPU work-done promise
wait for completion after every step. Polling and JS overhead are included.
This prevents pipelining and is unsuitable for measuring display FPS.

```sh
export URL=http://127.0.0.1:5174/
export BENCH=1 ONLY='lawn pier night' SAMPLES=6
OUT=../qa/benchGL BACKEND=webgl node tests/render-parity.mjs
OUT=../qa/benchGPU BACKEND=native node tests/render-parity.mjs
node tests/render-benchmark.mjs ../qa/benchGL ../qa/benchGPU
```

The default Chromium launch explicitly selects SwiftShader. For a hardware
latency check set HARDWARE=1, SAMPLES=120 or more and pass --strict to
render-benchmark. Verify the reported adapter and use a separate phone test
for frame pacing. Do not promote WebGPU automatically until real devices
hold the native-resolution frame budget (16.67 ms at 60 Hz), including on
a warm ride past the lake, grass, traffic, snow and night lighting. Record
p50, p95, slow-frame fraction and thermal drift. Recheck background/resume.

## V11 software results

The three-way visual gate passed, with remaining visual differences
recorded in the [review](art-direction.md). The speed gate did not pass.
The following medians were measured serially on SwiftShader (6 samples per
view after 3 warmup steps, 416 × 360). Hardware performance is unknown.

| Scene | WebGL 2 ms | WebGPU ms | Extra time |
| --- | ---: | ---: | ---: |
| Bascom lawn | 2443.6 | 2819.4 | 15.4% |
| Goodspeed Pier | 1227.9 | 1414.0 | 15.2% |
| Night | 2131.6 | 2564.5 | 20.3% |

The last lawn sample reported 441,053 WebGL and 586,699 native triangles.
At the pier and after dark the native path submitted fewer triangles but
took longer. Backend counters cover different passes. Check shadow and
surface bandwidth alongside draw counts when profiling physical devices.

## V12 profiling

Use the candidate's test harness against two separate Vite servers. Run
one browser at a time. Start with the untouched V11 commit e78a86d on
port 5173 and the candidate on 5174. The URL must point to a dev server.
The browser needs timestamp-query for the two diagnostic modes. A missing
feature aborts this diagnostic only. It does not block normal play.

```sh
export BACKEND=native ONLY='lawn pier night' SAMPLES=3
for mode in passes split
do
  PROFILE=$mode URL=http://127.0.0.1:5173 OUT=../qa/v11-$mode node tests/render-parity.mjs
  PROFILE=$mode URL=http://127.0.0.1:5174 OUT=../qa/v12-$mode node tests/render-parity.mjs
done
export BENCH=1 SAMPLES=6
URL=http://127.0.0.1:5174 OUT=../qa/b12 node tests/render-parity.mjs
URL=http://127.0.0.1:5173 OUT=../qa/b11 node tests/render-parity.mjs
node tests/native-cost.mjs ../qa/b11 ../qa/b12
unset BENCH ONLY SAMPLES
URL=http://127.0.0.1:5173 OUT=../qa/v11 node tests/render-parity.mjs
URL=http://127.0.0.1:5174 OUT=../qa/v12 node tests/render-parity.mjs
python3 tests/render-report.py ../qa/gl ../qa/v11 ../qa/v12 --preserve --strict
node tests/native-timing.mjs
```

The profile files expose each sampled frame in results[].trace. CPU covers
the synchronous render call. Wait spans submission to queue completion and
includes scheduling. GPU timestamps in ms bound individual render/compute
passes. These overlap the other intervals, so do not sum them with CPU/wait.
The split mode inserts extra attachment stores/loads at consecutive runs
of material IDs. It preserves order, but can be especially costly on tiled
hardware. Use it for attribution only. k1 is terrain, k2 grass, k3 trees,
k4 distant crowns, k5 horizon, k12 facade and k25 marine props. Compare
overall latency using BENCH without PROFILE, stats or split passes.

Use ?renderer=webgpu&stats=1 during normal play to inspect asynchronous
pass samples. Encode starts at the native renderer's begin call and ends
after queue submission, excluding prior game simulation. Readback measures
elapsed time to the map callback including earlier queued work. Every
30th rendered frame is eligible. At most one readback is in flight. The HUD
keeps the latest completed sample. Missing timestamps show n/a. On screens
without the stats panel no query resources or diagnostic passes are created.
The stats view must report WebGPU as the active backend for this check.

### V12 measured outcome

Separate SwiftShader capture, high quality, native scale 416 × 360.
The repeated V11 run followed V12. Six samples after three warmup steps.

| View | V11 median ms | V12 median ms | Time saved |
| --- | ---: | ---: | ---: |
| Lawn | 2792.65 | 1116.25 | 60.0% |
| Pier | 1422.60 | 642.60 | 54.8% |
| Night | 2489.45 | 1114.90 | 55.2% |

The repeated V11 night test briefly overlapped non-rendering unit tests.
Using the original V11 samples above instead gives 60.4%, 54.6% and 56.5%
respectively. These are short software samples only. There is no phone
power, sustained throughput or cold-start conclusion. Seven additional
pipeline variants carry startup and driver memory costs worth checking on
the target device. The release retains the existing WebGL default.

### V13 performance and material review

Use the V12 procedure above with milestone/v12-webgpu-profile as the
control. For the art pass, use the original WebGL reference and the two
native folders with `--strict`. Do not use `--preserve` on the material
changes. Separately compare the lawn, lake, street and tree images to V12,
including the frozen and moved samples. Run `node tests/native-lawn.mjs`
to check conservative fade limits, color/instance alignment and fringe roots.

On Chromium with the Google SwiftShader fallback, High, 416 × 360 at
scale 1 and optional RT off, the non-profiled queue-completion benchmark
gave the following results in milliseconds. Each row is a separate view
with three warmup frames and eight measured 4 cm steps per version.

| Route | V12 median | V13 median | V12 P95 | V13 P95 |
| --- | ---: | ---: | ---: | ---: |
| Bascom Hill | 1312.3 | 1084.8 | 1465.8 | 1232.4 |
| Goodspeed Pier | 703.5 | 546.4 | 930.4 | 629.1 |
| State Street | 1377.8 | 1123.2 | 1506.9 | 1294.1 |

These small samples include browser scheduling and the serial fence.
P95 here is the maximum. The software results are unsuitable for a device
rollout decision. Keep WebGL as default pending hardware profiling. Include
cool and warm starts when measuring the two extra pipeline variants,
and record thermal behavior on the target phone. The packed grass pool
adds up to 320 KiB each of CPU staging and GPU vertex memory. It falls
back to ordinary cached instances when the next cell exceeds the pool.

For the fixed software captures, run the new material checks after the
general gate.

```sh
python3 tests/render-report.py ../qa/gl ../qa/v12 ../qa/v13 --strict
python3 tests/native-material-review.py ../qa/gl ../qa/v12 ../qa/v13
```

Split timestamp attribution with three samples per view showed lower
generic-prop time in all three views. The lawn group submitted 123,999
triangles in place of 177,603 in its first frame. Its median split time
increased from 373 to 400 ms. Trees at Bascom and masonry on State Street
also took longer in that split replay. Do not attribute the full-frame
change to grass alone. Split mode introduces pass stores, and neither
set of software numbers measures phone GPU execution.

Final image gate for the V13 release passed against both V10 and V12.
All 25 pose/clock/quality records matched across WebGL and the two native
sets. Against V12, 16 native images were pixel-identical and nine moved
closer to the WebGL reference. Mean absolute RGB8 error across the 19
primary poses moved from 15.307 to 13.205. The three repeated native views
had zero changed pixels. A short repeated view does not rule out shimmer
along a longer ride.

A second run reversed the order, starting V13 before V12. Median
queue-completion time at the pier went from 629.9 to 556.5 ms and on
State Street from 1472.8 to 1032.7 ms. Bascom regressed from 1152.5 to
1215.7 ms (+5.5%), with P95 rising from 1296.6 to 1342.1 ms. The
reduced turf submission count is reproducible, but a consistent lawn
speedup is not established. Measure tree shading, turf coverage and
instance packing separately on hardware before tuning the next revision.
