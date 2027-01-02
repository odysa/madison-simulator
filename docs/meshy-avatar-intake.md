# Staging rigged Meshy avatars

All 13 Meshy presets in this branch were generated from synthetic reference images or text prompts. The original source exports stay outside the public bundle. These SHA-256 values identify the inputs tested in Blender 4.3.2.

| Profile | Rigged source | SHA-256 | Runtime key |
| --- | --- | --- | --- |
| f14 | hero_f_v2_rigged.glb | `147b0c1aef3d92a50b0ad44baead353f8b240af337386ab1cce8104bcecb350f` | hero-f |
| m16 | hero_m_v3_rigged.glb | `7e3c7721f1aa46023b744c43dd9fd7dba40e1072e044a4447f5c1f1e82bf5350` | hero-m |
| m04 | hero_m_rigged.glb | `bb63b8c146cdae530d769cf4ae65f6fd78e4d3bc86f22e9d5404ad4ecb434dd4` | m04 |
| f09 | f09_rigged.glb | `69578068bd15e1fbe7aa9bf1d1c9ab7b069a5b6ee02c715c9476d06a60d5e775` | f09 |
| m11 | m11_rigged.glb | `2fd1715946d1c328a9748bf3be174853d4293cc277e56ae9d966fd66c31d43cf` | m11 |
| f07 | f07_rigged.glb | `ff45f73a3374238234e175449b9544c6e1eff58aa15922ebec4afa580b4f26d0` | f07 |
| m17 | m17_rigged.glb | `c8924426b1131a436ec5f9b3d8e19860f11bdc50464bb5506e7d4def7fb746eb` | m17 |
| f04 | f04_rigged.glb | `4610c2a00cb12d1bfffe2fef18d285ddfe597e26ada22757cec15c7703d538f7` | f04 |
| f05 | f05_rigged.glb | `01cc57ce177fba7bcbdfad88661783a52f99ed4ece9e0978c353f517192b5243` | f05 |
| m06 | m06_rigged.glb | `6feff17c93b0dcec27c18ca81543f4376ee6f64ec900526fe42dd2cb240d7a3c` | m06 |
| m07 | m07_rigged.glb | `853a819c68707df7a968647d9c74040c5e6e7a89c9dba620e3a04edae03cc471` | m07 |
| m09 | m09_rigged.glb | `589990246bb6e6eb53d5bc57a6cc8d1b6e56460689a6d1fe8ebc22d4297f2e8b` | m09 |
| m20 | m20_rigged.glb | `be67d1607a26d03e4d95ab3f60ea4e4352462d4517d9e6ad6ddf0c636e95161b` | m20 |

The older packed visitor fallback comes from Microsoft Rocketbox. See [credits](../public/credits.txt) for attribution. The commands below run locally with an existing export and make no generation requests.

## Stage a new preset

Use a clothed adult character with a single UV-mapped skinned mesh, a neutral A-pose or T-pose and Meshy's humanoid bone names. Check front and side silhouettes, hands, hairline, visible eyes and garment layering before baking. If the rig includes separate skin or clothing meshes, consolidate those and preserve their weights and material maps first. The importer resolves base color, metallic/roughness and tangent-space normal maps from the material's Principled BSDF links (with `Image_0`, `Image_1`, `normal`/`Image_2` fallbacks) and downsamples 4K color maps cleanly to 2048².

Record the original file checksum and usage terms with the export. Use distinct synthetic characters across the cast, with a range of skin tones, face shapes, hair textures, builds and clothing. Review the actual face and hair under outdoor and interior lighting. The visitor palette leaves the baked complexion intact.

Set HERO_SRC_DIR to the export directory. For an example using the f04 slot, name the input f04_rigged.glb. Blender, NumPy bundled with Blender, cwebp, dwebp and the repository's Node dependencies are required.

```sh
stage=$(mktemp -d)
export HERO_OUT_DIR="$stage/packed" HERO_DEBUG_DIR="$stage/diagnostics"
blender -b --factory-startup -t 4 --python-exit-code 1 \
  -P scripts/blender/pack-meshy-hero.py -- --profile f04 hero-f 1.70
node scripts/hero-avatar-lod.mjs "$stage/packed/f04.glb" \
  "$stage/f04.glb" "$stage/f04-low.glb"
```

Choose the closest starting fit from hero-f, hero-m or m04. The last argument is standing height in metres. Check elbow bend, wrist height and fingers after retargeting. Adjust the fit in Blender when proportions differ. For a dense or poorly deforming input, retopologize around the eyelids, sleeve cuffs, shoulders, elbows and knees, transfer skin weights and reproject the maps before using the packer. Mesh simplification alone cannot recover missing features.

The packer converts the pose to the game's 15 channels, bakes ambient occlusion and writes a full-resolution master. The second command simplifies each tier with skin and UV constraints. The compact model carries a second index stream for reflections. Preserve the full master for portraits.

## Rebuild existing tiers

Use the original filenames in the table and pass `-- hero-f hero-m m04` to Blender in place of the profile arguments. The two Terrace profiles use the full-resolution masters. The jacket uses the reduced near mesh. The checked-in hero-m has additional hand-adjusted underarm weights. Use it as the source for the m16 compact rebuild to retain those edits.

```sh
node scripts/hero-avatar-lod.mjs --compact \
  public/art/hero-avatars/hero-m.glb "$stage/m16-low.glb"
```

The m16 reduction reserves samples along both sides of the sleeve boundary, the front of each sleeve and the face. Its 480 px color atlas and 96 px surface atlas keep the file below 200 KiB. The compact limits are 2,700 visible triangles and 2,000 reflection triangles.

## Check a candidate

Test in an isolated checkout with the corresponding model IDs and picker portrait. Run `node tests/hero-avatars.mjs`, `node tests/room-wave.mjs`, `node tests/room-dance.mjs` and `node tests/visitor-arrival.mjs`. Watch complete motions in both renderers on desktop and a low-memory phone. Check the same camera at mid-lift, maximum reach and lowering. Inspect both sides of the cuff, shoulder attachment, hands, soles, rider helmets and transitions between models. Update the asset cache revision for changed files and verify the offline package before promotion.
