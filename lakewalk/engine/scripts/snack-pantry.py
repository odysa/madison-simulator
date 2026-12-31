"""Pack original, periodic relief fields for the hand-held food materials.

Run offline with Python 3, NumPy, SciPy and Pillow (libwebp). No source images.
The four scalar fields are data. Never color-convert or premultiply the result.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SIZE = 384
RANDOM = np.random.default_rng(241087)
Y, X = np.indices((SIZE, SIZE), dtype=float)


def noise(width):
    count = int(round(SIZE / width))
    values = RANDOM.normal(size=(count, count))
    field = map_coordinates(values, (Y*count/SIZE, X*count/SIZE), order=3, mode='grid-wrap')
    return field / max(.01, field.std())


def patch(x, y, r):
    dy, dx = np.mgrid[-r:r+1, -r:r+1]
    row, col = int(y), int(x)
    return dx + (col-x), dy + (row-y), ((dy+row) % SIZE, (dx+col) % SIZE)


def flakes():
    # Each flattened piece has a different bevel, slope, jagged rim and
    # lobe count. Build several overlapping coats with softer valleys.
    body = .25 + .045 * noise(8)
    for count, low, high, height in [(820, 5, 16, .63), (3200, 2, 7, .78), (7300, .84, 2.8, .81)]:
        layer = np.zeros_like(X)
        for _ in range(count):
            x, y = RANDOM.uniform(0, SIZE, size=2)
            radius = RANDOM.uniform(low, high)
            dx, dy, idx = patch(x, y, math.ceil(1.24*radius))
            angle = RANDOM.uniform(0, 2*math.pi)
            a, b = math.cos(angle)/radius, math.sin(angle)/radius
            u, v = a*dx + b*dy, (-b*dx + a*dy)*RANDOM.uniform(1.04, 2.63)
            phase = np.arctan2(v, u)
            rim = 1 + .172*np.cos(phase*3+angle) + .087*np.cos(phase*5-angle)
            distance = rim - np.hypot(u, v)
            depth = RANDOM.uniform(.47, height) + .147*u - .091*v
            raised = depth * np.clip(6.17*distance, 0, 1)
            layer[idx] = np.maximum(layer[idx], raised)
        body += np.maximum(0,layer-body)*.826 + .205*(layer-layer.mean())
    detail = noise(1.5)
    warp = [Y+.65*noise(3), X+.61*noise(3)]
    field = map_coordinates(body, warp, mode='grid-wrap', order=3)
    return .55+1.16*(field-field.mean())+.052*detail


def pores():
    # Raised, bright rims and softly hollow centres. Tiny pores fill the
    # space left between larger bubbles without flattening their rims.
    field = np.zeros_like(X)
    for count, lo, hi in [(6000, .86, 2.2), (2700, 1.65, 3.8), (224, 4.1, 8.4)]:
        for _ in range(count):
            x, y = RANDOM.uniform(0, SIZE, size=2)
            radius = RANDOM.uniform(lo, hi)
            dx, dy, idx = patch(x, y, math.ceil(radius*1.53))
            t = np.hypot(dx, dy*RANDOM.uniform(.83, 1.21))/radius
            bump = .334*np.exp(-25*(t-1)**2)-.507*np.exp(-2.49*t*t)
            field[idx] = field[idx]*(1-np.clip(3.1*(1.143-t), 0, 1)) + bump
    return .53 + field + .034*noise(1.42)


def condensation():
    # Unequal beads have a tiny gravity tail. Leave a nonzero floor even
    # where dry so that the RGB fields survive browser alpha conversion.
    field = np.zeros_like(X)
    for count, lo, hi in [(16, 4.1, 7.9), (247, 1.62, 4.1), (1006, .73, 1.93)]:
        for _ in range(count):
            x, y = RANDOM.uniform(0, SIZE, size=2)
            radius = RANDOM.uniform(lo, hi)
            dx, dy, idx = patch(x, y, math.ceil(radius*2.23))
            u = dx/radius + .051*np.sin(.432*dy+x)
            v = dy/radius
            if radius>4:
                v *= np.where(v<0, .64, .981)
                u *= 1+.671*np.clip(-v, 0, 1)
            height = np.sqrt(np.maximum(0, 1-u*u-v*v))
            field[idx] = np.maximum(field[idx], height)
    return .286 + .705*gaussian_filter(field, .398, mode='wrap')


def main():
    fine = .49 + sum(noise(scale)*a for scale,a in
                     [(39,.074), (15,.065), (8,.057), (4,.067), (1.69,.065), (1,.051)])
    channels = [fine, flakes(), pores(), condensation()]
    # Use one extra bit for fine grain and transparent beads. The porous
    # fields have steeper gradients. Keep each channel's RMS error below 1%.
    fields = np.clip(np.stack(channels, axis=-1), 0., 1.)
    step = np.array([4, 8, 8, 4])
    data = np.clip(np.round(fields*255/step)*step, 0, 255).astype('uint8')
    assert np.sqrt(((fields-data/255)**2).mean(axis=(0, 1))).max() < .01
    dest = Path(__file__).resolve().parents[1]/'public'/'art'/'snack'/'pantry.webp'
    dest.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(data).save(dest, method=6, lossless=True, exact=True)
    with Image.open(dest) as image:
        assert (np.array(image)==data).all()
    print(f'{dest.name}   {dest.stat().st_size:,} bytes')
    print('Channels (grain, breading, bubbles, condensation)')
    print(np.round(np.quantile(data/255, [.01,.1,.4,.6,.8,.95,.99], axis=(0,1)),2))


if __name__=='__main__':
    main()
