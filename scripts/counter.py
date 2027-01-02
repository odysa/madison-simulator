"""Rebuild original menu still lifes, one CPU scene at a time.

Call with the system Python. The child Blender process renders in Cycles.
Pillow is used only for the final PNG to WebP conversion.
"""
import argparse
import os
import subprocess
from pathlib import Path

ITEMS = 'brat beer chicken smoke burger curds fish cream pizza coffee store dumplings'.split()
ROOT = Path(__file__).resolve().parents[1]
# One quality preset per plate keeps the set below the shared byte budget.
QUALITY = dict(brat=88, beer=87, chicken=88, smoke=88, burger=88,
               curds=88, fish=88, cream=88, pizza=88, coffee=88, store=88, dumplings=88)


def encode(names, folder, destination):
    from PIL import Image
    destination.mkdir(exist_ok=True, parents=True)
    for name in names:
        source = folder / (name + '.png')
        with Image.open(source) as image:
            if image.size != (760, 820):
                raise ValueError(f'Expected 760 × 820 for {name}')
            target = destination / f'{name}.webp'
            quality = QUALITY[name]
            image.convert('RGB').save(target, 'WEBP', method=6, quality=quality,
                                      exact=True, sharp_yuv=True)
            print(f'{target.name}  Q{quality}  {target.stat().st_size:,} bytes')
    total = sum((destination / (name + '.webp')).stat().st_size
                for name in ITEMS if (destination / (name + '.webp')).is_file())
    print(f'Current counter art   {total:,} bytes')


def check(names, destination):
    """Read and fully decode the packaged artwork. No Blender process is needed."""
    from PIL import Image
    total = 0
    for name in names:
        path = destination / f'{name}.webp'
        with Image.open(path) as image:
            image.load()
            if (image.format, image.mode, image.size) != ('WEBP', 'RGB', (760, 820)):
                raise ValueError(f'Expected one opaque 760 × 820 WebP in {path}')
            if getattr(image, 'n_frames', 1) != 1:
                raise ValueError(f'Expected one still frame in {path}')
        size = path.stat().st_size
        print(f'{path.name:15} {size:>8,} bytes')
        total += size
    print(f'{len(names)} illustrations, {total:,} bytes')
    if total > 1_100_000:
        print('Above the target size of 1.1 MB. Review the per-plate quality settings.')


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('items', nargs='*', help=', '.join(ITEMS))
    p.add_argument('--preview', type=int, default=0, metavar='WIDTH',
                   help='Test render to work/ only, never replaces the full images.')
    p.add_argument('--samples', type=int, default=0)
    p.add_argument('--threads', type=int, default=1, choices=[1, 2])
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--encode-only', action='store_true')
    mode.add_argument('--check', action='store_true', help='Decode and check packaged WebPs.')
    p.add_argument('--tag', default='', help='Preview filename prefix (default proof-)')
    p.add_argument('--blender', default='blender')
    p.add_argument('--sources', type=Path, default=ROOT.parent / 'sources')
    args = p.parse_args()
    names = args.items or ITEMS
    if not set(names) <= set(ITEMS):
        p.error('Unknown still. Available names: ' + ', '.join(ITEMS))
    if args.tag and not args.preview:
        p.error('Use --tag only with --preview WIDTH.')
    if args.preview and (args.encode_only or args.check):
        p.error('Previews are kept out of public/.')
    if args.samples < 0 or args.preview < 0:
        p.error('Sample counts and preview dimensions must be nonnegative.')
    if any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789_-' for c in args.tag):
        p.error('Bad preview tag.')
    if args.preview and not args.tag:
        args.tag = 'proof-'
    packaged = ROOT / 'public' / 'art' / 'counters'
    if args.check:
        check(names, packaged)
        return
    output = ROOT / 'work'
    output.mkdir(exist_ok=True)
    if not args.encode_only:
        sky = args.sources / 'kloofendal_38d_partly_cloudy_puresky_1k.hdr'
        if not sky.is_file():
            p.error(f'Missing {sky}. See docs/counter-art.md or set --sources.')
        width = args.preview or 760
        command = [
            args.blender, '-b', '--factory-startup', '-t', str(args.threads),
            '--python-exit-code', '2', '--python', str(ROOT / 'scripts' / 'blender' / 'counter_scene.py'),
            '--', str(args.sources.resolve()), str(output), str(width),
            str(args.samples or (10 if args.preview else 0)), args.tag, *names
        ]
        env = dict(os.environ, OPENBLAS_NUM_THREADS='1', OMP_NUM_THREADS='1',
                   BLENDER_USER_CONFIG=str(output / 'blender' / 'config'),
                   BLENDER_USER_EXTENSIONS=str(output / 'blender' / 'extensions'),
                   MENU_THREADS=str(args.threads),
                   NUMEXPR_NUM_THREADS='1', PYTHONDONTWRITEBYTECODE='1')
        subprocess.run(command, env=env, check=True, cwd=ROOT)
    if not args.preview:
        encode(names, output, packaged)


if __name__ == '__main__':
    run()
