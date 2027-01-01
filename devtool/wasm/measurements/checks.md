# Verification

Browser client `7ccea71`, compared with main `5f811ab` · Chromium 156.0.8078.79 · Node 24.22.3 · Rust 1.101.0.

[All seven GitHub Actions jobs passed](https://github.com/odysa/madverse/actions/runs/53140458112). Local tests included additional full-campus checks outside CI. This report separates identical main-branch failures from passing tests.

## Results by group

| Group | Passed | Ran | Failures |
| --- | ---: | ---: | --- |
| Rebuild and entry checks | 9 | 9 | — |
| WASM and related Node tests | 56 | 56 | — |
| Additional campus, renderer and transit checks | 38 | 39 | `building-geometry` |
| Separate baseline checks | 0 | 4 | `canopy`, `tree-far`, `tree-continuity`, `building-geometry` |
| Grass and texture handoff | 2 | 2 | — |
| Full-data runs | 23 | 23 | — |

The building geometry budget test appears in two groups. A repeated run is not another distinct failure. All four modules rebuilt byte-for-byte with the documented toolchain. The release, lighting lab, WGSL compilation and release recovery checks passed. The separate `tests/native-recovery.mjs` and [cross-checkout geometry comparison](tables.md#geometry-checks) also passed.

## Integration after squash

A local checkout matching the complete [merged tree](https://github.com/odysa/madverse/commit/16e9af2ffa20b26129ee8e954641a3fae965ea0d) also passed release recovery, the lighting lab build and the lab shader checks. Both [CI on main](https://github.com/odysa/madverse/actions/runs/53157623965) and the [Pages deployment](https://github.com/odysa/madverse/actions/runs/53157623821) passed. These runs are separate from the pinned A/B runs. The additional tests here do not move the performance baseline forward.

### WebGL 2 and WebGPU on the merged revision

With `REQUIRE_WEBGPU=1`, Chromium and the software adapter, [the renderer test at the merge](https://github.com/odysa/madverse/blob/16e9af2ffa20b26129ee8e954641a3fae965ea0d/tests/renderer-parity.mjs) passed both tiers. The first attempt timed out during WebGPU initialization. I allowed 1,800 s instead of 240 s in a local copy of the test harness and added progress logging. I kept the same scene settings, thresholds and assertions. The retry took about 520 s to initialize WebGPU.

The first tier exercised 48 shader operations covering 38 of the 60 surface kinds. The other 22 require other game modes. The second tier compared nine 640 × 360 views across the two renderers. PSNR measures image similarity in decibels. Higher values indicate a closer match. The final column gives mean absolute channel error on a 0–255 scale.

| View | PSNR | Required minimum | Mean absolute error |
| --- | ---: | ---: | ---: |
| terrace-day | 18.44 dB | 17.5 dB | 21.52/255 |
| bascom-day | 20.71 dB | 17.5 dB | 16.16/255 |
| terrace-sunset | 21.44 dB | 17.5 dB | 13.72/255 |
| library-night | 24.52 dB | 17.5 dB | 10.73/255 |
| indoor-union | 30.68 dB | 22.5 dB | 4.46/255 |
| indoor-college | 25.34 dB | 22.5 dB | 9.43/255 |
| indoor-redgym | 24.04 dB | 22.5 dB | 12.73/255 |
| indoor-fugu | 29.69 dB | 22.5 dB | 4.51/255 |
| indoor-bookstore | 30.34 dB | 22.5 dB | 6.21/255 |

These checks allow differences between renderers. For a direct comparison of main and the Rust revision on each renderer, see [the paired screenshots](README.md#drawing-the-full-game). Neither test measures frame rates on a hardware GPU.

## Existing differences from old budgets and assets

Each failing check produced **identical stdout and stderr** in both checkouts after replacing the directory name. No triangle budget or tree-height assertion changed.

| Test | Result on both revisions |
| --- | --- |
| `canopy` | Tree geometry grew beyond its budget. |
| `tree-far` | Rebake after changing the crown height. |
| `tree-continuity` | Expected 35 and received 35.25. |
| `building-geometry` | The State and Langdon street count was 6,978 triangles. |

Run any of these in either working tree with `node tests/NAME.mjs`.

## Tests

For local checks, each name below is the part after `tests/` and before `.mjs`. Use `--full` only for the last group. Full runs compare generated data against JS and deliberately exercise memory growth or rejected jobs where relevant. The launch and display timings in the measurement report are separate runs.

### WASM and related Node tests

`atlas-wasm`, `blocks-wasm`, `bus-drive-wasm`, `bus-wasm`, `canopy-wasm`, `curbs-wasm`, `distant-wasm`, `district-view-wasm`, `draw-wasm`, `emitters-wasm`, `footprints-wasm`, `forest-wasm`, `ground-view-wasm`, `groundcover-wasm`, `illumination-wasm`, `indoor-wasm`, `instances-wasm`, `lake-wasm`, `lamps-wasm`, `litter-wasm`, `meadow-wasm`, `mesh-wasm`, `motion-wasm`, `near-trees-wasm`, `panels-wasm`, `partition-wasm`, `props-wasm`, `riding-wasm`, `roadway-wasm`, `shrubs-wasm`, `sparks-wasm`, `specimens-wasm`, `sprays-wasm`, `surface-wasm`, `terrain-wasm`, `tree-index-wasm`, `ci`, `walk-surface`, `bookstore`, `roadside-surfaces`, `roadside-signals`, `ride-fast`, `indoor`, `redgym`, `rathskeller`, `college-upper`, `terrain-worker`, `terrain-transition`, `district-buffers`, `window-programs`, `ray-kernel`, `team-voice`, `native-lawn`, `native-vegetation-fade`, `embedded-bytes`, `state-street`.

### Additional campus, renderer and transit checks

`greek-row`, `warf`, `educational-sciences`, `architectural-trim`, `parking-decks`, `picnic-point`, `street-regent-corridor`, `hamel`, `district-nielsen`, `street-luckys`, `porter-facade`, `porter-union-south`, `engineering-centers`, `building-geometry`, `building-morph`, `landmark-shadow`, `lawn-ground`, `shadow-proxy`, `native-contact-mask`, `native-streaming-fade`, `stops`, `lakeshore-phase2`, `frame-trace`, `alumni-park`, `near-groundcover`, `crossing-mask`, `hagenah`, `flamingo-flock`, `flamingo-trail`, `life-cycling`, `life-terrace`, `life-afternoon`, `life-ride`, `life-cache`, `human-visitors`, `human-gait`, `bus-clock`, `bus-plan`, `riding-speeds`.

### Separate baseline checks

`canopy`, `tree-far`, `tree-continuity`, `building-geometry`.

### Grass and texture handoff

`grass-handoff`, `texture-upload`.

### Full-data runs

`tree-index-wasm`, `panels-wasm`, `distant-wasm`, `shrubs-wasm`, `props-wasm`, `groundcover-wasm`, `meadow-wasm`, `litter-wasm`, `sprays-wasm`, `near-trees-wasm`, `blocks-wasm`, `mesh-wasm`, `curbs-wasm`, `indoor-wasm`, `roadway-wasm`, `footprints-wasm`, `sparks-wasm`, `terrain-wasm`, `district-view-wasm`, `lamps-wasm`, `emitters-wasm`, `bus-drive-wasm`, `terrain-worker`.

## Full-data output

Some tests inject exceptions to check recovery in JavaScript. For example, `sparks-wasm` requires exactly one simulated error, and `footprints-wasm` requires one simulated trap. The results above use each test's assertions and exit status.


The following lines are from the full test runs. Injected failure counts describe checks of the fallback.

<details><summary>tree-index-full</summary>

```text
{
  trees: 20151,
  checks: 69352,
  selected: 820258,
  calls: 134186,
  traps: 2
}
```

</details>

<details><summary>panels-full</summary>

```text
┌─────────┬─────┬────────┬────────┬───────┬──────────┬──────────┐
│ (index) │ lod │ blocks │ native │ edits │ vertices │ expanded │
├─────────┼─────┼────────┼────────┼───────┼──────────┼──────────┤
│ 0       │ 0   │ 602    │ 602    │ 0     │ 7588021  │ 7588021  │
│ 1       │ 1   │ 602    │ 602    │ 0     │ 2489642  │ 2489642  │
│ 2       │ 2   │ 602    │ 602    │ 0     │ 853837   │ 853837   │
└─────────┴─────┴────────┴────────┴───────┴──────────┴──────────┘
```

</details>

<details><summary>distant-full</summary>

```text
{ checks: 27, pages: 87, traps: 1, vertices: 193093 }
```

</details>

<details><summary>shrubs-full</summary>

```text
{
  cells: 35137,
  checked: 39530,
  pages: 6913,
  vertices: 8514912,
  instances: 240275,
  traps: 1
}
```

</details>

<details><summary>props-full</summary>

```text
{
  cells: 1114,
  calls: 3123,
  meshes: 3422,
  vertices: 6073125,
  grades: 690,
  downgrades: 4
}
```

</details>

<details><summary>groundcover-full</summary>

```text
{ checks: 52237, calls: 51185, traps: 4, instances: 2208031 }
```

</details>

<details><summary>meadow-full</summary>

```text
{
  cells: 26833,
  checks: 80504,
  calls: 78599,
  tints: 60237,
  roots: 4194286,
  traps: 3
}
```

</details>

<details><summary>litter-full</summary>

```text
{
  cells: 12442,
  checked: 186634,
  leaves: 40444219,
  calls: 183384,
  traps: 1
}
```

</details>

<details><summary>sprays-full</summary>

```text
{
  cells: 3248,
  trees: 20151,
  vertices: 45884221,
  traps: 1,
  branches: 3249
}
```

</details>

<details><summary>near-trees-full</summary>

```text
0 3248 2 5928
500 3248 2575 8242412
1000 3248 7834 28813604
1500 3248 13001 49249464
2000 3248 16021 61086704
2500 3248 18172 69079568
3000 3248 19622 74210444
{
  limbs: 128772,
  budTraps: 0,
  trees: 20151,
  vertices: 75928436,
  wood: 59968127,
  calls: 11973,
  bark: 11468,
  traps: 0,
  barkTraps: 0,
  tipDoubles: 69955643
}
```

</details>

<details><summary>blocks-full</summary>

```text
{
  cells: 3045,
  proxies: 287,
  counts: {
    block_windows: 1902,
    block_normals: 2328,
    shadow_filter: 2248,
    partition_split: 146
  }
}
```

</details>

<details><summary>mesh-full</summary>

```text
{ count: 3744, vertices: 23443433 }
```

</details>

<details><summary>curbs-full</summary>

```text
{
  cells: 7634,
  calls: 5902,
  geometry: 8220,
  meshes: 4384,
  vertices: 5958250,
  traps: 1
}
```

</details>

<details><summary>indoor-full</summary>

```text
{ pages: 93, vertices: 1424184, calls: 378, traps: 3 }
```

</details>

<details><summary>roadway-full</summary>

```text
{ roads: 8174, calls: 287995, checked: 374316 }
```

</details>

<details><summary>footprints-full</summary>

```text
{ polygons: 8382, calls: 595525, checks: 548207, traps: 1 }
```

</details>

<details><summary>sparks-full</summary>

```text
{ frames: 14495, calls: 33034, total: 6041363, peak: 5600, errors: 1 }
```

</details>

<details><summary>terrain-full</summary>

```text
{ tiles: 2120, empty: 1092, handmade: 52, morphs: 1629 }
```

</details>

<details><summary>district-view-full</summary>

```text
{ poses: 5000, calls: 5006, uploads: 6, bad: 1, blocks: 19 }
```

</details>

<details><summary>lamps-full</summary>

```text
{ sources: 18400, bands: 13, bounds: [ -3584, -1792, 768, 1280 ] }
Lamp field, border, overlap, height and trap checks passed
```

</details>

<details><summary>emitters-full</summary>

```text
{
  samples: 6725,
  calls: 6722,
  uploads: 16,
  total: 36632,
  largest: 192,
  traps: 1
}
```

</details>

<details><summary>bus-drive-full</summary>

```text
{
  profiles: 245882,
  all: 245882,
  points: 29117783,
  calls: 245882,
  traps: 2,
  lines: 36
}
```

</details>

<details><summary>terrain-worker-full</summary>

```text
{ checked: 1060, empty: 546, direct: 1658 }
```

</details>
