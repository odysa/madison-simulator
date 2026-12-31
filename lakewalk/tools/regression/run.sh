#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
root=$PWD
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
base=8b44083bbce98b278444c7fa1ac68bb8a7756ad1
expected=8d89c973ab1b07b2030ea1229a05964f8d7bb7ff
prefix=$(git rev-parse --show-prefix)
if ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  base=417fd7e5d2f383629e492c4c1bffd7daf573b51e
fi
if [[ "$(git rev-parse "$base:${prefix}engine" 2>/dev/null || true)" != "$expected" ]]; then
  echo "Missing engine baseline. Fetch the full candong/dev history." >&2
  exit 1
fi
node tools/regression/verify-gpu-fixture.mjs
node tools/regression/verify-pigments.mjs
node tools/console/verify-landings.mjs
node engine/tests/stadium.mjs
node engine/tests/slope-windows.mjs --v22
node engine/tests/west-shore.mjs --v22
mkdir -p "$tmp/original"
git -C "$(git rev-parse --show-toplevel)" archive "$expected" src package.json | tar -xf - -C "$tmp/original"
ln -s "$root/engine" "$tmp/candidate"
ln -s "$root" "$tmp/stage"
ln -s "${ENGINE_MODULES:-$root/engine/node_modules}" "$tmp/original/node_modules"
cp tools/regression/*.mjs tools/console/active.json "$tmp/"
cd "$tmp"
node verify-roof.mjs
node verify-ground.mjs
node gasket.mjs
if [[ ${1:-} = --shader ]]; then
 mkdir -p baseline/game/assets baseline/lab/assets shader-check
 cp "$root"/tools/regression/shader-check/{test.mjs,fade.mjs,run.sh} shader-check/
 cp "$root/dist/assets/index-20697bbab992.js" baseline/game/assets/
 cp "$root/dist/assets/lab-a31d6c3d2af6.js" baseline/lab/assets/
 cd shader-check
 ln -s "${SHADER_MODULES:-$root/tools/regression/shader-check/node_modules}" node_modules
 mkdir sw
 node -e "process.stdout.write(require('zlib').brotliDecompressSync(require('fs').readFileSync('node_modules/@sparticuz/chromium/bin/swiftshader.tar.br')))" | tar -xf - -C sw
 bash run.sh
fi
