# Campus rendering checks

The night sky now uses the astronomical solar direction. The shadow camera can still point towards the moon. Night lighting, winter foliage, shop materials, the garden mirror and district transitions were checked in [2a48892](https://github.com/odysa/madverse/commit/2a48892b20c64e9b9a38062bd79d6f449b4d83e8). [8cc3979](https://github.com/odysa/madverse/commit/8cc3979c9e6b008a31d1886a819cfb6d2ccb3c00) then reduced WebGL 2 storefront emission and masked it on the window frames.

## Desktop results

[100 measurement windows](campus-quality.csv) on one desktop Chrome session. The first 80 windows used both resolutions and reversed backend order on the second run. The final 20 repeated 4K on the shop correction. Both builds used High, full-size targets, RT off and bloom on. Each window had exactly one context of the selected kind and zero requests for the other kind.

| Build | Target | WebGL 2 FPS | WebGPU FPS | Change | GL2 P95 ms | GPU P95 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2a48892 | 1920 × 1080 | 120.02 | 119.98 | -0.03% | 9.04 | 9.24 |
| 2a48892 | 3840 × 2160 | 94.32 | 119.94 | +27.16% | 12.52 | 9.22 |
| 8cc3979 | 3840 × 2160 | 98.54 | 119.87 | +21.65% | 11.75 | 9.24 |

The rate is the change in the game frame counter divided by elapsed time. Each row averages windows equally. P95 is the mean of the per-window 95th percentiles of observed frame intervals. The display was limited to about 120 Hz. The two 1080p runs reached that ceiling. The reported target sample counts were 2 at 1080p and 4 at 4K on WebGL 2 versus 1 with post-process antialiasing on WebGPU. Lighting, materials and post-processing also differ. These results describe the complete configurations on this machine. GPU-only time and uncapped throughput were not measured.

### 4K by view

| View | GL2 two runs | GPU two runs | Change | GL2 final | GPU final | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Terrace | 120.00 | 119.90 | -0.08% | 120.50 | 120.00 | -0.41% |
| Lakeshore | 95.22 | 119.81 | +25.84% | 98.78 | 120.00 | +21.48% |
| Bascom | 86.27 | 119.99 | +39.09% | 88.41 | 120.00 | +35.73% |
| State Street | 80.16 | 120.10 | +49.83% | 84.32 | 119.60 | +41.84% |
| Mendota | 116.17 | 119.99 | +3.28% | 120.18 | 119.98 | -0.17% |
| State Street at night | 77.28 | 119.85 | +55.10% | 82.18 | 119.31 | +45.18% |
| Shop counter | 67.68 | 119.80 | +77.01% | 71.34 | 119.80 | +67.93% |
| Rain | 120.00 | 120.00 | +0.00% | 120.20 | 120.00 | -0.17% |
| Winter snow | 108.21 | 120.00 | +10.89% | 120.00 | 120.00 | +0.00% |
| Garden pond | 72.22 | 119.95 | +66.09% | 79.46 | 120.02 | +51.04% |

Run `node scripts/build-backend-benchmark.mjs`, serve `dist-benchmark` on localhost or HTTPS and open `compare.html`. Choose the backend, **Both routes** and **1080p + 4K** or **4K**. Start **Play solo** and select **Run ten views**. Keep the tab visible. Each view warms for two seconds and measures the next five. Reload before repeating. The harness rejects background tabs, software devices, incomplete frame counts and unexpected contexts.

## Visual checks

The [frame manifest](campus-frames.json) covers 13 paired 1920 × 1080 Chromium software renders at High with RT off. Each pair used equal camera positions, rotations, FOV, season, weather and time preset. Only the WebGL 2 night street and two storefront views were replaced after 8cc3979. The hashes refer to the source PNGs. The software runs were excluded from desktop timings.

- State Street at night went from RGB 129.2 / 174.8 / 214.7 to 3.4 / 10.6 / 27.6 on WebGPU. The 110 × 80 sample starts at (900, 0). The signed altitude component went from +0.618 to −0.618.
- The winter capture shows bare branches, patchy snow and the entrance of the Red Gym. Tests separate falling snow from snow on the ground.
- The bridge view uses the garden water height, clips submerged geometry and keeps the mirror target out of its own pass.
- The Red Gym district test counted 7,209,928 shared vertex bytes versus 213,676,048 bytes for separate uploads across 25 partitions and 17 proxies. This is an allocation test with a mock device.
- The tree test exercises 15 transition frames. The quay test checks edge alignment, triangle orientation and area across four tiles at four levels of detail.

Cloud shapes, wet surfaces and some window treatments still differ between renderers. The route samples stationary cameras and excludes long traversal, multiplayer and mobile hardware.
