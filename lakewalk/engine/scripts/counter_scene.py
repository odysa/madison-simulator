"""Blender-side entry point for scripts/counter.py."""
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from counter_studio import *
from counter_denoise import expose

PLATES = {
    'coffee': ('drinks', 71134, 36),
    'beer': ('drinks', 34110, 32),
    'brat': ('grill', 54601, 32),
    'burger': ('grill', 52093, 32),
    'smoke': ('grill', 14982, 32),
    'curds': ('fryer', 72561, 32),
    'chicken': ('fryer', 16132, 32),
    'fish': ('fryer', 77830, 32),
    'pizza': ('bakes', 42951, 32),
    'cream': ('bakes', 52812, 40),
    'store': ('store', 18921, 40),
    'dumplings': ('momo', 69178, 36),
}


def render():
    source, path, width, samples, tag, *names = sys.argv[sys.argv.index('--') + 1:]
    for name in names:
        module, seed, budget = PLATES[name]
        build = getattr(__import__('counter_' + module), name)
        setup(Path(source), int(width), int(samples) or budget, seed)
        print('Staging', name, flush=True)
        build()
        sc = bpy.context.scene
        sc.render.filepath = str(Path(path) / (tag + name + '.png'))
        print('Rendering', tag + name, len(sc.objects), 'objects', flush=True)
        expose(sc, Path(sc.render.filepath))


render()
