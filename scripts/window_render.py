"""Render original tavern, food and dessert back plates with Blender Cycles."""
import argparse
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work'
WINDOWS = ROOT / 'public' / 'art' / 'windows'
PRESET = dict(tavern=80, kitchen=80, galley=80, cream=80, cookies=80, outfitter=80)
SIZE = (1600, 640)


def balance_ends(image):
    """Match the bare meeting stile or tile, a 7 cm return on either end.

    The geometry is mirrored at these boundaries. A tapered light blend
    lets the panels repeat without a jump in the two pools of illumination.
    """
    from PIL import Image, ImageOps
    w, h = image.size
    end = round(w * 7 / 850)
    left = image.crop((0, 0, end, h))
    right = ImageOps.mirror(image.crop((w - end, 0, w, h)))
    common = Image.blend(left, right, .5)
    weight = Image.new('L', (end, 1))
    u = [i / (end - 1) for i in range(end)]
    weight.putdata([round(255 * (1 - v*v*(3 - 2*v))) for v in u])
    weight = weight.resize((end, h), Image.Resampling.NEAREST)
    image.paste(common, (0, 0), weight)
    image.paste(ImageOps.mirror(common), (w-end, 0), ImageOps.mirror(weight))
    return image


def encode(keys):
    from PIL import Image
    WINDOWS.mkdir(exist_ok=True, parents=True)
    for name in keys:
        with Image.open(WORK / (name + '.png')) as image:
            if image.size != SIZE:
                raise ValueError(f'Unexpected full-size plate for {name}')
            plate = balance_ends(image.convert('RGB'))
            plate.save(WINDOWS / (name+'.webp'), format='WEBP',
                       quality=PRESET[name], method=6, exact=True)


def check(keys):
    from PIL import Image
    total = 0
    for name in keys:
        path = WINDOWS / (name+'.webp')
        with Image.open(path) as im:
            im.load()
            if (im.format, im.size, im.mode, getattr(im, 'n_frames', 1)) != ('WEBP', SIZE, 'RGB', 1):
                raise ValueError('Expected a single opaque 1600 × 640 WebP in ' + str(path))
        size = path.stat().st_size
        total += size
        print(f'{path.name:14} {size:>8,} bytes')
    print(f'{len(keys)} plates, {total:,} bytes')


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('plates', nargs='*', help=', '.join(PRESET))
    p.add_argument('--preview', metavar='WIDTH', type=int, default=0, help='Only write a PNG under work/')
    p.add_argument('--samples', type=int, default=0)
    p.add_argument('--threads', type=int, choices=(1, 2), default=1)
    p.add_argument('--tag', default='proof-', help='Prefix used only for previews')
    p.add_argument('--blender', default='blender')
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--encode-only', action='store_true')
    opt = p.parse_args()
    keys = opt.plates or list(PRESET)
    if not set(keys) <= set(PRESET):
        p.error('Unknown plate. Choose from ' + ', '.join(PRESET))
    if opt.preview < 0 or opt.preview % 5 or opt.samples < 0:
        p.error('Use a positive multiple of 5 for the width and a nonnegative sample count.')
    if opt.preview and (opt.encode_only or opt.check):
        p.error('Previews are kept separate from the finished images.')
    if not opt.tag or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-_' for c in opt.tag):
        p.error('Use a nonempty filename prefix with only lowercase letters, digits, dashes and underscores.')
    if opt.check:
        check(keys)
        return
    WORK.mkdir(exist_ok=True)
    if not opt.encode_only:
        cmd = [opt.blender, '-b', '--factory-startup', '-t', str(opt.threads),
               '--python-exit-code', '2', '--python', str(ROOT/'scripts'/'blender'/'window_scene.py'),
               '--', str(WORK), str(opt.preview or SIZE[0]), str(opt.samples or (9 if opt.preview else 0)),
               opt.tag if opt.preview else '', *keys]
        env = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1',
                   NUMEXPR_NUM_THREADS='1', WINDOW_THREADS=str(opt.threads),
                   PYTHONDONTWRITEBYTECODE='1',
                   BLENDER_USER_CONFIG=str(WORK/'blender'/'config'),
                   BLENDER_USER_EXTENSIONS=str(WORK/'blender'/'extensions'))
        subprocess.run(cmd, cwd=ROOT, env=env, check=True)
    if not opt.preview:
        encode(keys)
        check(keys)


if __name__ == '__main__':
    run()
