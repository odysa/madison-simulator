"""Check V13 against matched 416 x 360 V12 and WebGL captures.

Run after render-report.py. Thresholds apply only to the seeded QA route
and the same SwiftShader build. They supplement visual review.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

gl, old, new = map(Path, sys.argv[1:4])


def frame(folder, name):
    with Image.open(folder / (name + '.png')) as image:
        assert image.size == (416, 360)
        return np.asarray(image.convert('RGB'), dtype=np.float32)


def brightness(folder, name, rect):
    x, y, w, h = rect
    return frame(folder, name)[y:y+h, x:x+w] @ [.2126, .7152, .0722]


for name in ['lawn', 'lake', 'street', 'tree', 'tree65', 'tree100']:
    for suffix in (['', '-still', '-move'] if not name.startswith('tree') else ['']):
        key = name + suffix
        assert np.array_equal(frame(old, key), frame(new, key)), key

# The new grass cull must not leave isolated dark tips on white turf.
patch = brightness(new, 'snow', (0, 186, 43, 51))
assert (patch < 90).sum() <= 2, 'dark tips in snow'

# Preserve visibility of the cabin. A bright sky patch previously pushed
# the glass above 82, and solid dark glass would also be a regression.
window = brightness(new, 'car', (222, 161, 47, 23)).mean()
assert 25 < window < 65, ('windshield', window)

for name in ['rain', 'snow', 'kayak', 'union', 'redgym', 'college', 'night']:
    ref = frame(gl, name)
    before, after = [np.abs(frame(folder, name) - ref).mean() for folder in (old, new)]
    assert after < before - .5, (name, before, after)

print('Native anchors, turf tips, windshield, weather, cockpit and rooms passed')
