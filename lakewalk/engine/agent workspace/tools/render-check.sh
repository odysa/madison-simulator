#!/usr/bin/env bash
# Run from the checkout root. Keep game requests on this machine.
set -euo pipefail
test -f tests/render-parity.mjs
: "${CHROME:?Set CHROME to the local Chromium executable}"
test -x "$CHROME"
label="${1:?Supply a unique run name}"
[[ "$label" =~ ^[a-zA-Z0-9_-]+$ ]]
export ONLY="${ONLY:-crossing crossingMid crossingControl}" BACKEND="${BACKEND:-native}"
export OUT="$PWD/local workspace/runs/$label"
mkdir -p "local workspace/runs" "local workspace/tmp"
mkdir "$OUT"
export TMPDIR="$PWD/local workspace/tmp"
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 0 --clearScreen false > "$OUT/vite.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
for ((i=0;i<120;i++)); do
  kill -0 "$server" || { cat "$OUT/vite.log"; exit 1; }
  url=$(grep -Eo 'http://127\.0\.0\.1:[0-9]+/' "$OUT/vite.log"|head -1 || :)
  if [[ -n "$url" ]];then break;fi
  sleep .25
done
export URL="${url:?Vite did not start}"
timeout 1200 node tests/render-parity.mjs >"$OUT/capture.log" 2>&1 || { tail -20 "$OUT/capture.log"; exit 1; }
python3 - "$OUT" <<'PY'
from pathlib import Path
import os,sys,json,hashlib
r=Path(sys.argv[1])
data=json.loads((r/'samples.json').read_text())
ids={v['id'] for v in data['results']}
assert set(os.environ['ONLY'].split())<=ids
assert data['backend']==os.environ['BACKEND']
for row in data['results']:
    p=r/(row['id']+'.png')
    assert not row['errs'] and p.read_bytes().startswith(b'\x89PNG')
    row['sha256']=hashlib.sha256(p.read_bytes()).hexdigest()
(r/'receipts.json').write_text(json.dumps(data,indent=2))
print('Verified',len(ids),'images in',r)
PY
