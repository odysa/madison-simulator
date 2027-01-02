"""Cycles workshop for the landscape interiors. Units in centimetres and radians."""
from math import *
from random import random, uniform, randint, choice
from functools import lru_cache
import random as rng
import bpy
import numpy as np
from mathutils import Vector, noise

CM = .01
TAU = 2 * pi
V = Vector
SHARED = {}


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


def relief(tree, value, distance, strength=.56, normal=None):
    q = new(tree, 'Bump', invert=distance < 0)
    q.inputs['Strength'].default_value = strength
    q.inputs['Distance'].default_value = abs(distance)*CM
    plug(tree, value, q.inputs['Height'])
    plug(tree, normal, q.inputs['Normal'])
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
    if key not in SHARED:
        SHARED[key] = create()
    return SHARED[key]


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


def lathe(name, profile, mat, *, resolution=28, closed=False, warp=None, **options):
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


def oval(name, pos, radius, mat, *, res=22, bands=None, shape=None, **options):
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


def ring(name, center, radius, wire, mat, *, seg=28, sides=10, **options):
    prof = [(radius + wire*cos(TAU*i/sides), wire*sin(TAU*i/sides)) for i in range(sides)]
    return lathe(name, prof, mat, resolution=seg, closed=True, pos=center, **options)


def line(name, pts, wire, mat, *, smooth=True, loop=False, seg=4, **options):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = wire
    data.bevel_resolution = 1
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


def lookat(obj, target):
    obj.rotation_euler = (V(tuple(x*CM for x in target))-obj.location).to_track_quat('-Z','Y').to_euler()


def area(name, xyz, target, size, energy, color='ffffff'):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    light.size, light.size_y = size[0]*CM, size[1]*CM
    light.energy = energy
    light.color = col(color)[:3]
    ob = link(name, light, xyz)
    lookat(ob, target)
    return ob


def point_light(label, pos, watts, tone, softness=9):
    lamp = bpy.data.lights.new(label, 'POINT')
    lamp.energy = watts
    lamp.shadow_soft_size = softness*CM
    lamp.color = col(tone)[:3]
    return link(label, lamp, pos)


def block(p, size, mat, edge=0, **kw):
    return box(mat.name, p, size, mat, edge, **kw)


def cylinder(x, y, z, r, length, mat, *, axis='z', res=20, edge=0., **kw):
    h = .5*length
    path = [(.001, -h)]
    if edge and edge <= min(r, h):
        path += [(r-edge, -h), (r-.23*edge, -h+.22*edge), (r, -h+edge),
                 (r, h-edge), (r-.23*edge, h-.22*edge), (r-edge, h)]
    else:
        path += [(r, -h), (r, h)]
    path.append((.001, h))
    rot = {'z': (0, 0, 0), 'x': (0, pi/2, 0), 'y': (pi/2, 0, 0)}[axis]
    return lathe(mat.name, path, mat, resolution=res, pos=(x, y, z), rot=rot, **kw)


def rod(p, q, thickness, mat, **kw):
    return tube(mat.name, [p, q], thickness, mat, **kw)


def setup(width, samples, seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SHARED.clear()
    rng.seed(seed)
    np.random.seed(seed)
    noise.seed_set(seed)
    scene = bpy.context.scene
    r = scene.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = width, int(width*2/5)
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.compression = 8
    r.film_transparent = False
    r.filter_size = 1.069
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .11
    c = scene.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_denoising = False
    c.use_adaptive_sampling = samples >= 18
    c.adaptive_min_samples = min(14, samples//2)
    c.adaptive_threshold = .043
    c.max_bounces = 7
    c.diffuse_bounces = 2
    c.glossy_bounces = 4
    c.transmission_bounces = 6
    c.transparent_max_bounces = 12
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = .808
    c.sample_clamp_indirect = 5
    c.sample_clamp_direct = 24
    c.seed = seed
    # A true-size, level back plate. The live shader supplies perspective.
    camera = bpy.data.cameras.new('Square elevation')
    camera.type = 'ORTHO'
    camera.ortho_scale = 8.5
    camera.sensor_fit = 'HORIZONTAL'
    camera.clip_start = .1
    camera.clip_end = 42
    scene.camera = link('Straight on', camera, (0, -1476, 170), (pi/2, 0, 0))
    scene.world = bpy.data.worlds.new('Interior bounce')
    scene.world.use_nodes = True
    t = scene.world.node_tree
    bg = t.nodes.get('Background')
    bg.inputs[0].default_value = col('dde6fa')
    bg.inputs[1].default_value = .437
    return scene
