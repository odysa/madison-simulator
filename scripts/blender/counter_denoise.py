"""CPU denoise for Cycles builds that do not bundle Open Image Denoise.

Blender writes the training-appropriate noisy-color, albedo and normal passes.
Denoise those in scene-linear space, then let Blender apply its view transform.
"""
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
import bpy
import numpy as np


def pfm_write(path, image):
    data = np.empty((image.size[1], image.size[0], 4), dtype=np.float32)
    image.pixels.foreach_get(data.ravel())
    with path.open('wb') as f:
        f.write(f'PF\n{image.size[0]} {image.size[1]}\n-1.0\n'.encode('ascii'))
        data[:, :, :3].astype('<f4').tofile(f)
    return data


def pfm_read(path, shape):
    with path.open('rb') as f:
        assert f.readline().strip() == b'PF'
        assert tuple(int(n) for n in f.readline().split()) == (shape[1], shape[0])
        assert float(f.readline()) < 0.
        return np.fromfile(f, dtype='<f4').reshape(shape[0], shape[1], 3)


def expose(scene, target):
    program = os.getenv('OIDN') or shutil.which('oidnDenoise')
    if not program:
        import _cycles
        scene.cycles.use_denoising = bool(_cycles.with_openimagedenoise)
        if not scene.cycles.use_denoising:
            print('Open Image Denoise not found, exporting the raw render.', flush=True)
        bpy.ops.render.render(write_still=True)
        return
    with tempfile.TemporaryDirectory(dir=target.parent, prefix='passes-') as where:
        temp = Path(where)
        scene.view_layers[0].cycles.denoising_store_passes = True
        scene.use_nodes = True
        tree = scene.node_tree
        tree.nodes.clear()
        passes = tree.nodes.new('CompositorNodeRLayers')
        out = tree.nodes.new('CompositorNodeOutputFile')
        out.base_path = where
        out.format.file_format = 'OPEN_EXR'
        out.format.color_mode = 'RGB'
        out.format.color_depth = '16'
        out.format.exr_codec = 'NONE'
        keys = ('Image', 'Denoising Albedo', 'Denoising Normal')
        labels = ('hdr','alb','nrm')
        for i, label in enumerate(labels):
            if i:
                out.file_slots.new(label)
            out.file_slots[i].path = label
            tree.links.new(passes.outputs[keys[i]], out.inputs[i])
        bpy.ops.render.render()
        command = [program, '--device', 'cpu', '--quality', 'high',
                   '--threads', os.getenv('MENU_THREADS','1'), '--affinity', '0']
        for label in labels:
            image = bpy.data.images.load(str(temp / (label + '0001.exr')))
            path = temp / (label+'.pfm')
            data = pfm_write(path, image)
            if label == 'hdr':
                color = data
            bpy.data.images.remove(image)
            command.extend(['--'+label,str(path)])
        result = temp / 'clean.pfm'
        subprocess.run(command + ['-o',str(result)], check=True)
        clean = pfm_read(result,color.shape)
        residual = .08 if scene.cycles.samples >= 20 else .048
        color[:, :, :3] = color[:, :, :3]*residual + (1-residual)*clean
        color[:, :, 3] = 1.
        plate = bpy.data.images.new('Final plate', width=color.shape[1],
                                     height=color.shape[0], alpha=False, float_buffer=True)
        plate.pixels.foreach_set(color.ravel())
        plate.update()
        plate.save_render(str(target),scene=scene)
        bpy.data.images.remove(plate)
        print(f'Saved {target}',flush=True)
