# Rendering workflow

Read [project instructions](../AGENTS.md), [realism priorities](docs/realism.md),
[art direction](../docs/art-direction.md) and [mobile budgets](../docs/mobile-art-budget.md).
Use this directory for reusable workflows, tools and test definitions.
Run commands from the development checkout root.

1. Restore the last verified private checkpoint before editing an ephemeral
   checkout. Identify the exact base commit and compare the live working tree.
   If it is not clean, compare the candidate before applying anything. Never
   overwrite other edits. Do not modify the separate full survey or its VM.
2. Read `local workspace/handoff.md`, `backlog.md` and `docs/qa-decisions.md`
   inside that workspace. Continue an unfinished check before starting
   another one. Choose one visible defect, establish the metric and capture
   the original. Keep the original image, camera and build identity.
3. Make a small reversible change in an isolated copy. Repeat the exact
   camera, weather, backend, time and quality. Include a second distance
   and an unaffected control. Test moving and resting frames for temporal
   changes. Inspect material and lighting inputs as needed. Capture relevant
   outputs for both backends when changing shared code. Check device budgets.
4. Run the relevant scene and geometry tests and a production build. Assign
   an independent art reviewer to inspect matched original and candidate
   frames plus controls. Record what was actually visible. A missing view,
   skipped test, software adapter or unavailable reviewer is a coverage
   gap. Do not claim acceptance from a build or metric alone.
5. Keep only the candidate that passes the tests and review in the accepted
   patch. Preserve interrupted work separately for review or revision. Write
   results to the local register, update the next action and save a verified
   private checkpoint. Check the previous checkpoint identity immediately
   before publishing another one. Never merge concurrent results blindly.

## Reproduce local checks

Set CHROME to a local Chromium binary. Each run requires a fresh name.

```bash
mkdir -p "local workspace"/{logs,runs,docs,tmp,reports}
export TMPDIR="$PWD/local workspace/tmp"
node "agent workspace/tests/crossing-apron.mjs"
ONLY="crossing crossingMid crossingControl" bash "agent workspace/tools/render-check.sh" candidate
node tests/native-shadow.mjs
node tests/v10-road-audit.mjs
node tests/roadside.mjs
node tests/roadside-surfaces.mjs
node scripts/prop-audit.mjs > "local workspace/logs/props.log"
node scripts/asset-audit.mjs > "local workspace/logs/assets.log"
node scripts/geometry-audit.mjs > "local workspace/logs/geometry.log"
node node_modules/vite/bin/vite.js build --outDir "$PWD/local workspace/runs/build-candidate"
```

Use `local workspace/runs/` for captures and checksums, `logs/` for console
output, `tmp/` for disposable copies and `reports/` for comparisons. Keep
these out of shared archives. Each local handoff should link to this guide.

## Private checkpoint format

Use `python3 "agent workspace/tools/checkpoint.py" --help` to package
a cumulative patch against the same base. Supply all previously reviewed
paths plus the paths reviewed in this iteration. Include a small selection
of current evidence, never keys, credentials or unrelated working files.
The active Git index is untouched. Keep the original base, sequence,
previous archive SHA-256 and tree identity. If a candidate failed, restore
the last accepted source in a disposable checkout and attach only the
candidate diff and decision to the local evidence. Never reset a user tree.

Verify the archive, its file hashes, the expected base and changed paths.
Apply the diff in a clean, isolated checkout and verify the resulting tree
with a temporary Git index. Recover only the private notebook and selected
evidence into the ignored local workspace. Never execute unreviewed code
from a downloaded archive. Do not modify a published checkpoint in place.
