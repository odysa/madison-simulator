"""Compare the unmodified PNGs and camera records from webgpu-views.mjs.

Usage: python3 tests/webgpu-compare.py path/to/webgl [path/to/webgpu]
Requires numpy, Pillow and scipy. No resizing, alignment or image masking.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def compare(a, b):
    # Luminance SSIM, Gaussian 11 x 11 window, population covariance. Ignore
    # only the 5-pixel filter boundary for SSIM. All other metrics include it.
    y = np.array([.299, .587, .114])
    l, r = a @ y, b @ y
    def blur(x):
        return gaussian_filter(x, sigma=1.5, truncate=3.5)
    u, v = blur(l), blur(r)
    ss = (2*u*v + 6.5025) * (2*(blur(l*r)-u*v) + 58.5225)
    ss /= (u*u+v*v + 6.5025) * (blur(l*l)+blur(r*r)-u*u-v*v + 58.5225)
    d = np.abs(a-b)
    rms = np.sqrt(np.mean(d*d))
    return dict(ssim=round(ss[5:-5, 5:-5].mean(), 6),
                mae=round(d.mean(), 4), rmse=round(rms, 4),
                psnr=round(20*math.log10(255/rms), 3) if rms else None,
                p95_max=round(np.percentile(d.max(axis=-1), 95), 2),
                over16_pct=round(100*np.mean(d.max(axis=-1)>16), 3),
                mean_luma_delta=round((r-l).mean(), 3))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path)
    parser.add_argument('candidate', type=Path, nargs='?')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--reference-mode', choices=['webgl','webgpu'], default='webgl')
    parser.add_argument('--candidate-mode', choices=['webgl','webgpu'], default='webgpu')
    args = parser.parse_args()
    dirs = [args.reference, args.candidate or args.reference]
    modes = [args.reference_mode, args.candidate_mode]
    pair = [(directory,mode,json.loads((directory/(mode+'.json')).read_text()))
            for directory,mode in zip(dirs, modes)]
    for _, mode, data in pair:
        assert data['mode'] == mode and not data['errors'] and data['stops'], mode
    ref, current = [data for _,_,data in pair]
    for field in ('width','height','quality','light','browser'):
        assert ref[field] == current[field], field
    assert ref.get('rt','auto') == current.get('rt','auto'), 'rt'
    for data in (ref, current):
        ids = [s['id'] for s in data['stops']]
        assert len(ids) == len(set(ids)), 'Duplicate stop'
    assert [s['id'] for s in ref['stops']] == [s['id'] for s in current['stops']], 'Stop or ordering mismatch'
    results = {}
    for now in current['stops']:
        key = now['id']
        before = next(s for s in ref['stops'] if s['id'] == key)
        for name in ('shops','season','weather','light','samples','wide','tiles'):
            assert before.get(name)==now.get(name), (key,name,before.get(name),now.get(name))
        for name in ('eye','orientation','fov','drawingBuffer','time','quality',
                     'exposure','summerPiers','sun','pending','mirror','rays','software'):
            assert np.allclose(before[name],now[name],rtol=0,atol=1e-6), (key,name,before[name],now[name])
        images = []
        for directory,mode,data in pair:
            f = directory/(mode+'-'+key+'.png')
            rgb = np.array(Image.open(f).convert('RGB'), dtype=np.float64)
            assert rgb.shape == (data['height'],data['width'],3) and rgb.std()>2, f
            images.append(rgb)
        results[key] = compare(*images)
        print(key, ' '.join(f'{k}={v}' for k,v in results[key].items()))
    if args.output:
        args.output.write_text(json.dumps(results,indent=2)+'\n')


if __name__ == '__main__':
    main()
