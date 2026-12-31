"""Small Cycles still-life workshop. Recipes use centimetres, radians and sRGB."""
from math import *
from pathlib import Path
from random import random, uniform, randint, choice, shuffle, gauss, triangular
from functools import lru_cache
import random as rng
import bpy
import numpy as np
from mathutils import Vector, Euler, Matrix, noise

CM = .01
TAU = 2 * pi
V = Vector
ROAST = {}
SEED = {}


def clamp(x, a=0., b=1.):
    return min(b, max(a, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return (3 - 2*t)*t*t


def lerp(a, b, f):
    return a+(b-a)*f


def sgn(x):
    return 1 if x >= 0 else -1


def powr(x, exponent):
    return sgn(x)*abs(x)**exponent


def n(x, y, z=0.):
    return noise.noise((x, y, z), noise_basis='PERLIN_NEW')


def linear(value):
    return value/12.92 if value < .04045 else ((value + .055) / 1.055) ** 2.4


@lru_cache(maxsize=8192)
def col(value):
    if isinstance(value, (tuple, list)):
        return tuple(value) + (1.,)*(4-len(value))
    code = value.lstrip('#')
    if len(code) == 3:
        code = ''.join(c*2 for c in code)
    return tuple(linear(int(code[i:i+2], 16)/255) for i in (0, 2, 4)) + (1.,)


def tint(a, b, f):
    return tuple(lerp(p, q, f) for p, q in zip(col(a), col(b)))


def new(tree, kind, **values):
    q = tree.nodes.new('ShaderNode'+kind)
    for name, value in values.items():
        setattr(q, name, value)
    return q


def plug(tree, value, target):
    if hasattr(value, 'node'):
        tree.links.new(value, target)
    elif value is not None:
        target.default_value = col(value) if isinstance(value, str) else value
    return target


def ramp(tree, inp, palette, interpolation='EASE'):
    q = new(tree, 'ValToRGB')
    q.color_ramp.interpolation = interpolation
    if isinstance(palette[0], str) or len(palette[0]) > 2:
        palette = [(i/(len(palette)-1), c) for i, c in enumerate(palette)]
    for i, (stop, value) in enumerate(palette):
        el = q.color_ramp.elements[i] if i < 2 else q.color_ramp.elements.new(stop)
        el.position = stop
        el.color = col(value)
    plug(tree, inp, q.inputs[0])
    return q.outputs[0]


def mathnode(tree, op, a, b=None, c=None, bounds=False):
    q = new(tree, 'Math', operation=op, use_clamp=bounds)
    for i, x in enumerate((a, b, c)):
        plug(tree, x, q.inputs[i])
    return q.outputs[0]


def mult(tree, a, b):
    return mathnode(tree, 'MULTIPLY', a, b)


def add(tree, a, b):
    return mathnode(tree, 'ADD', a, b)


def affine(tree, a, b, c=0, bounds=False):
    return mathnode(tree, 'MULTIPLY_ADD', a, b, c, bounds=bounds)


def vm(tree, op, a, b):
    q = new(tree, 'VectorMath', operation=op)
    plug(tree, a, q.inputs[0])
    plug(tree, b, q.inputs[1])
    return q.outputs[0]


def coord(tree):
    return new(tree, 'TexCoord').outputs['Object']


def axes(tree, v=None):
    q = new(tree, 'SeparateXYZ')
    plug(tree, v or coord(tree), q.inputs[0])
    return q.outputs


def field(tree, name='pigment', color=False):
    return new(tree, 'Attribute', attribute_name=name).outputs['Color' if color else 'Fac']


def mix(tree, a, b, f=.5, mode='MIX'):
    q = new(tree, 'MixRGB', blend_type=mode)
    for i, val in enumerate((f, a, b)):
        plug(tree, val, q.inputs[i])
    return q.outputs[0]


def cloud(tree, scale, detail=3, grit=.62, warp=0, v=None):
    q = new(tree, 'TexNoise')
    plug(tree, v or coord(tree), q.inputs[0])
    if isinstance(scale, tuple):
        plug(tree, vm(tree, 'MULTIPLY', v or coord(tree), scale), q.inputs[0])
        scale = 1
    q.inputs['Scale'].default_value = scale
    q.inputs['Detail'].default_value = detail
    q.inputs['Roughness'].default_value = grit
    q.inputs['Distortion'].default_value = warp
    return q.outputs['Fac']


def cells(tree, scale, which='Distance', feature='F1', jitter=1, v=None):
    q = new(tree, 'TexVoronoi', feature=feature)
    plug(tree, v or coord(tree), q.inputs[0])
    q.inputs['Scale'].default_value = scale
    q.inputs['Randomness'].default_value = jitter
    return q.outputs[which]


def relief(tree, value, distance, strength=.56, normal=None):
    q = new(tree, 'Bump', invert=distance < 0)
    q.inputs['Strength'].default_value = strength
    q.inputs['Distance'].default_value = abs(distance)*CM
    plug(tree, value, q.inputs['Height'])
    plug(tree, normal, q.inputs['Normal'])
    return q.outputs[0]


def image_data(name, arr, srgb=True):
    if arr.ndim == 2:
        arr = np.repeat(arr[:, :, None], 3, axis=2)
    h, w, bands = arr.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    pixels = np.ones((h, w, 4), dtype=np.float32)
    pixels[:, :, :bands] = np.clip(arr, 0., 1.)
    img.pixels.foreach_set(pixels.ravel())
    img.update()
    return img


def stamp(tree, image, size, offset=(.5, .5, 0), v=None,
          extension='REPEAT', method='Linear'):
    if not isinstance(size, (list, tuple)):
        size = (size, size, 1)
    tc = vm(tree, 'MULTIPLY', v or coord(tree), tuple(1./f for f in size))
    tc = vm(tree, 'ADD', tc, offset)
    q = new(tree, 'TexImage', image=image, interpolation=method, extension=extension)
    plug(tree, tc, q.inputs[0])
    return q.outputs[0]


def material(name, color='ffffff', rough=.45, *, spec=.5, coat=0, cr=.18, sss=0,
             bump=None, metal=0., sheen=0., trans=0., ior=1.46, radiance=0., flat=False):
    """No external maps. 'bump' is a local noise frequency and height in cm."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    p = tree.nodes.get('Principled BSDF')
    if isinstance(color, list):
        color = ramp(tree, cloud(tree, 1.9), color)
    if isinstance(color, str):
        mat.diffuse_color = col(color)
    for key, value in {
        'Base Color': color, 'Roughness': rough, 'Specular IOR Level': spec, 'IOR': ior,
        'Coat Weight': coat, 'Coat Roughness': cr,
        'Subsurface Weight': min(.34, sss*1.9) if sss > 0 else 0.,
        'Subsurface Scale': sss*CM if sss else .0005,
        'Sheen Weight': sheen, 'Metallic': metal, 'Transmission Weight': trans,
        'Emission Color': color if radiance else '000000', 'Emission Strength': radiance
    }.items():
        plug(tree, value, p.inputs[key])
    if sss:
        p.inputs['Subsurface Radius'].default_value = (1., .68, .46)
        p.subsurface_method = 'RANDOM_WALK'
    if bump:
        height = cloud(tree, bump[0], detail=bump[3] if len(bump) > 3 else 2)
        surface = relief(tree, height, bump[1], bump[2] if len(bump) > 2 else .56)
        plug(tree, surface, p.inputs['Normal'])
    if flat:
        em = new(tree, 'Emission')
        plug(tree, color, em.inputs[0])
        plug(tree, radiance, em.inputs[1])
        plug(tree, em.outputs[0], tree.nodes.get('Material Output').inputs[0])
    return mat


def shader(mat):
    return mat.node_tree, mat.node_tree.nodes.get('Principled BSDF').inputs


def saved(key, create):
    if key not in ROAST:
        ROAST[key] = create()
    return ROAST[key]


def place(obj, pos=(0, 0, 0), rot=None, parent=None):
    if parent is not None:
        obj.parent = parent
    obj.location = tuple(CM*x for x in pos)
    if rot is not None:
        obj.rotation_euler = rot
    return obj


def link(name, data, pos=(0, 0, 0), rot=None, parent=None):
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return place(ob, pos, rot, parent)


def group(name, pos=(0, 0, 0), rot=None, parent=None):
    obj = link(name, None, pos, rot, parent)
    obj.empty_display_size = .015
    return obj


def geometry(name, verts, faces, mat, *, pos=(0, 0, 0), rot=None, parent=None,
             smooth=True, pigments=None, attrs=None, bevel=0, steps=3, subsurf=0,
             thick=0, shadow=True):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts, [], faces)
    geo.update()
    if smooth:
        geo.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=np.bool_))
    if mat is not None:
        geo.materials.append(mat)
    if pigments is not None:
        attrs = {**(attrs or {}), 'pigment': pigments}
    for label, values in (attrs or {}).items():
        v = np.asarray(values, dtype=np.float32)
        if v.ndim == 1:
            attribute = geo.attributes.new(label, 'FLOAT', 'POINT')
            attribute.data.foreach_set('value', v)
        else:
            attribute = geo.color_attributes.new(label, 'FLOAT_COLOR', 'POINT')
            attribute.data.foreach_set('color', v.ravel())
    obj = link(name, geo, pos, rot, parent)
    obj.scale = (CM, CM, CM)
    obj.visible_shadow = shadow
    if subsurf:
        sub = obj.modifiers.new('Continuous surface', 'SUBSURF')
        sub.levels = sub.render_levels = subsurf
    if thick:
        s = obj.modifiers.new('Gauge', 'SOLIDIFY')
        s.thickness = thick
        s.offset = 0
    if bevel:
        b = obj.modifiers.new('Rounded edge', 'BEVEL')
        b.width = bevel
        b.segments = steps
        b.harden_normals = True
        b.limit_method = 'ANGLE'
        if not smooth:
            m = obj.modifiers.new('Plane normals', 'WEIGHTED_NORMAL')
            m.keep_sharp = True
    return obj


def grid_faces(w, h, wrap=True, wrap_y=False, reverse=False):
    quads = []
    for j in range(h if wrap_y else h-1):
        top, bottom = w*j, w*((j+1) % h)
        for i in range(w if wrap else w-1):
            k = (i+1) % w
            q = (top+i, top+k, bottom+k, bottom+i)
            quads.append(q[::-1] if reverse else q)
    return quads


def surface(name, func, w, h, mat, *, wrap=True, wrap_y=False, reverse=False,
            **attrs):
    points = [func(i/(w if wrap else w-1), j/(h if wrap_y else h-1))
              for j in range(h) for i in range(w)]
    if len(points[0]) == 4:
        attrs['pigments'] = [p[3] for p in points]
        points = [p[:3] for p in points]
    return geometry(name, points, grid_faces(w, h, wrap, wrap_y, reverse), mat, **attrs)


def lathe(name, profile, mat, *, resolution=112, closed=False, warp=None, **options):
    """Turn a bottom-to-top profile around the local Z axis."""
    count = len(profile)
    def shape(u, v):
        j = round(v * (count if closed else count-1))
        rad, z, *extras = profile[j]
        a = TAU*u
        if warp:
            return warp(rad, z, a, j)
        return (max(rad, .0002)*cos(a), max(rad, .0002)*sin(a), z, *extras)
    return surface(name, shape, resolution, count, mat, wrap_y=closed, **options)


def oval(name, pos, radius, mat, *, res=48, bands=None, shape=None, **options):
    sx, sy, sz = radius if isinstance(radius, (tuple, list, Vector)) else (radius,)*3
    def at(u, v):
        p, a = pi*(v-.5), u*TAU
        c = max(.0001, cos(p))
        pt = sx*c*cos(a), sy*c*sin(a), sz*sin(p)
        return shape(*pt) if shape else pt
    return surface(name, at, res, bands or res//2+1, mat, pos=pos, **options)


def box(name, pos, dims, mat, corner=0, **options):
    x, y, z = (v*.5 for v in dims)
    corners = [(-x,-y), (x,-y), (x,y), (-x,y)]
    verts = [(a,b,c) for c in (-z,z) for a,b in corners]
    faces = [(3,2,1,0), (4,5,6,7)]
    faces += [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    return geometry(name, verts, faces, mat, pos=pos, smooth=False, bevel=corner, **options)


def tube(name, points, radius, mat, *, sides=10, closed=False, squash=1,
         wave=None, cap=True, **options):
    """Parallel transport a section along a polyline. Optional irregular section."""
    points = [V(p) for p in points]
    m = len(points)
    src = []
    last = None
    for i, p in enumerate(points):
        after = points[(i+1) % m] if closed or i < m-1 else p
        before = points[i-1] if closed or i > 0 else p
        forward = (after-before).normalized()
        if last is None:
            last = V((0, 0, 1)) if abs(forward.z) < .90 else V((1, 0, 0))
        s = (last - forward*last.dot(forward)).normalized()
        t = forward.cross(s)
        last = s
        width = radius if isinstance(radius, (float, int)) else radius[i]
        for j in range(sides):
            a = TAU*j/sides
            if wave:
                pt = wave(i, p, a, s, t, width)
            else:
                pt = p + s*(width*cos(a)*squash) + t*(width*sin(a))
            src.append(tuple(pt))
    faces = grid_faces(sides, m, True, closed)
    if not closed and cap:
        faces.append(tuple(reversed(range(sides))))
        faces.append(tuple(range((m-1)*sides, m*sides)))
    if len(src[0]) == 4:
        options['pigments'] = [v[-1] for v in src]
        src = [v[:3] for v in src]
    return geometry(name, src, faces, mat, **options)


def ring(name, center, radius, wire, mat, *, seg=96, sides=10, **options):
    prof = [(radius + wire*cos(TAU*i/sides), wire*sin(TAU*i/sides)) for i in range(sides)]
    return lathe(name, prof, mat, resolution=seg, closed=True, pos=center, **options)


def line(name, pts, wire, mat, *, smooth=True, loop=False, seg=4, **options):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = wire
    data.bevel_resolution = 2
    data.use_fill_caps = True
    data.resolution_u = seg
    if mat is not None:
        data.materials.append(mat)
    paths = pts if isinstance(pts[0][0], (tuple, list, Vector)) else [pts]
    for path in paths:
        spline = data.splines.new('BEZIER' if smooth else 'POLY')
        controls = spline.bezier_points if smooth else spline.points
        controls.add(len(path)-1)
        for node, p in zip(controls, path):
            node.co = p[:3] if smooth else (*p[:3], 1.)
            if len(p) == 4:
                node.radius = p[3]
            if smooth:
                node.handle_left_type = node.handle_right_type = 'AUTO'
        spline.use_cyclic_u = loop
    obj = link(name, data, **options)
    obj.scale = (CM, CM, CM)
    return obj


@lru_cache(maxsize=12)
def kernel(level):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1)
    bm.verts.index_update()
    vertices = np.array([v.co[:] for v in bm.verts])
    faces = np.array([[v.index for v in f.verts] for f in bm.faces], dtype=np.int32)
    bm.free()
    return vertices, faces


class Scatter:
    """A merged mesh of small details, optional tint and irregular faces."""
    def __init__(self):
        self.centers, self.frames, self.colors = [], [], []

    def add(self, center, radius, rot=None, shade=.5):
        self.centers.append(tuple(center))
        scale = radius if isinstance(radius, (tuple, list, Vector)) else (radius,)*3
        m = Matrix.Diagonal(Vector(scale))
        if rot is not None:
            direction = rot.to_matrix() if hasattr(rot, 'to_matrix') else Euler(rot).to_matrix()
            m = direction @ m
        self.frames.append(tuple(v[:] for v in m))
        self.colors.append(shade)

    def mesh(self, name, mat, level=1, jitter=0, **options):
        if not self.centers:
            return None
        vert, idx = kernel(level)
        v = (vert @ np.transpose(self.frames, (0, 2, 1)))
        if jitter:
            v *= np.random.uniform(1-jitter, 1+jitter, v.shape[:2] + (1,))
        v += np.asarray(self.centers)[:, None, :]
        f = idx + len(vert)*np.arange(len(v))[:, None, None]
        tint = np.repeat(np.asarray(self.colors), len(vert), axis=0)
        return geometry(name, v.reshape(-1, 3).tolist(), f.reshape(-1, 3).tolist(),
                        mat, pigments=tint, **options)


def setup(sources, width, samples, seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ROAST.clear()
    SEED.update(sources=sources, seed=seed, width=width, samples=samples)
    rng.seed(seed)
    np.random.seed(seed)
    noise.seed_set(seed)
    s = bpy.context.scene
    r = s.render
    r.engine = 'CYCLES'
    r.resolution_x = width
    r.resolution_y = int(round(820*width/760))
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    r.image_settings.compression = 15
    r.film_transparent = False
    r.filter_size = 1.21
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    c = s.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_denoising = False
    c.use_adaptive_sampling = samples > 20
    c.adaptive_min_samples = min(24, samples//2)
    c.adaptive_threshold = .035
    c.max_bounces = 6
    c.diffuse_bounces = 2
    c.glossy_bounces = 4
    c.transmission_bounces = 5
    c.transparent_max_bounces = 12
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = .74
    c.sample_clamp_indirect = 4
    c.sample_clamp_direct = 24
    c.seed = seed


def lookat(obj, target):
    obj.rotation_euler = (V(tuple(x*CM for x in target))-obj.location).to_track_quat('-Z','Y').to_euler()


def camera(width, target, angle, *, focal=64, fstop=10, shift=0, frame=0, roll=0):
    """Horizontal field at the target, aim downward, shift focus towards the back."""
    pitch = radians(angle)
    d = width*focal/36
    x, y, z = target
    cam = bpy.data.cameras.new('Close focus prime')
    obj = link('Menu stills', cam, (x, y-d*cos(pitch), z+d*sin(pitch)))
    lookat(obj, target)
    if roll:
        obj.rotation_euler.rotate_axis('Z', radians(roll))
    cam.sensor_fit = 'HORIZONTAL'
    cam.lens = focal
    cam.sensor_width = 36
    cam.clip_start = .005
    cam.clip_end = 50
    cam.shift_y = frame
    cam.dof.use_dof = True
    cam.dof.aperture_blades = 9
    cam.dof.aperture_rotation = radians(12)
    cam.dof.aperture_fstop = fstop
    cam.dof.focus_distance = CM*(d+shift)
    bpy.context.scene.camera = obj
    return obj


def sun(direction, energy, color, diameter):
    light = bpy.data.lights.new('Late sun', 'SUN')
    light.energy = energy
    light.color = col(color)[:3]
    light.angle = radians(diameter)
    ob = link('Sunlight', light, direction)
    lookat(ob, (0, 0, 0))
    return ob


def area(name, xyz, target, size, energy, color='ffffff'):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    light.size, light.size_y = size[0]*CM, size[1]*CM
    light.energy = energy
    light.color = col(color)[:3]
    ob = link(name, light, xyz)
    lookat(ob, target)
    return ob


def daylight(*, exposure=0., strength=.66, direction=(-.98, .76, 1.07),
             power=5.25, softness=6.5, warm='ffe4bd', fill=1., rotation=.14):
    scene = bpy.context.scene
    scene.view_settings.exposure = exposure
    scene.world = world = bpy.data.worlds.new('Partly cloudy sky')
    world.use_nodes = True
    t = world.node_tree
    mapping = new(t, 'Mapping')
    mapping.inputs['Rotation'].default_value = (0, 0, rotation)
    plug(t, new(t, 'TexCoord').outputs['Generated'], mapping.inputs[0])
    tex = new(t, 'TexEnvironment')
    tex.image = bpy.data.images.load(str(SEED['sources'] / 'kloofendal_38d_partly_cloudy_puresky_1k.hdr'))
    plug(t, mapping.outputs[0], tex.inputs[0])
    sky = vm(t, 'MINIMUM', tex.outputs[0], (6., 6., 6.))
    bg = t.nodes.get('Background')
    plug(t, sky, bg.inputs[0])
    bg.inputs['Strength'].default_value = strength
    sun(direction, power, warm, softness)
    # Linen bounce from the open side and a high strip for clear edge reflections.
    area('White card', (15, -28, 20), (1, 0, 4), (39, 42), .84*fill, 'fff2e6')
    area('Skylight', (27, 13, 24), (0, 0, 3), (9, 25), .92*fill, 'f5faff')
