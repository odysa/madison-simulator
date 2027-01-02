"""Steamed Tibetan momos pinched by hand, a bowl of red chili and fresh herbs."""
from counter_food import *


def wrapper():
    """Wet flour with faint translucent patches above the filling."""
    def make():
        m = material('Steamed dough', rough=.367, spec=.41, sss=.228,
                     coat=.171, cr=.182)
        t, p = shader(m)
        damp = cloud(t, (1.273, 1.559, 1.96), 4, .642, 1.317)
        flour = cloud(t, 8.146, 4, .676, .673)
        grain = cloud(t, 27.681, 2)
        pits = affine(t, cells(t, 12.436), -7.672, 1.297, True)
        shine = affine(t, damp, -.512, .553)
        surface = add(t, mult(t, flour, .522), mult(t, grain, .368))
        surface = add(t, surface, mult(t, pits, -.237))
        value = add(t, mult(t, field(t), .672), mult(t, damp, .341))
        value = add(t, value, affine(t, surface, .169, -.036))
        tone = ramp(t, value, [
            (.193, '523517'), (.29, 'a26322'), (.438, 'dcab62'),
            (.522, 'edbd73'), (.639, 'f9d08a'), (.757, 'ffe39e'),
            (.859, 'ffebbd'), (1., 'fff1cf')
        ])
        plug(t, tone, p['Base Color'])
        plug(t, shine, p['Roughness'])
        plug(t, relief(t, surface, .047, .778), p['Normal'])
        return m
    return saved('Dumpling skin', make)


@lru_cache(maxsize=2048)
def profile(v):
    """Cubic interpolation from the center under the pouch to the crimped lip."""
    pairs = [
        (.001, .019), (1.227, .019), (1.84, .061), (2.194, .241),
        (2.416, .577), (2.486, 1.151), (2.428, 1.738), (2.246, 2.258),
        (1.905, 2.746), (1.481, 3.082), (1.087, 3.331), (.772, 3.598),
        (.513, 3.717), (.339, 3.684), (.193, 3.554), (.009, 3.386)
    ]
    p = v * (len(pairs) - 1)
    i = min(len(pairs) - 2, max(0, floor(p)))
    t = p - i
    a, b, c, d = (pairs[clamp(j, 0, len(pairs) - 1)] for j in range(i - 1, i + 3))
    def curve(k):
        e = .5 * (c[k] - a[k])
        f = .5 * (d[k] - b[k])
        w = t * (1 - t)
        return lerp(b[k], c[k], t*t*(3-2*t)) + w * lerp(e, -f, t)
    return curve(0), curve(1)


def momo(pos, yaw, size, folds, twist):
    pouch = group('Momo', pos, (.023*sin(yaw), .037*cos(yaw), yaw))
    pouch.scale = size
    seed = uniform(-13., 17.)
    hand_x, hand_y = uniform(-.455, .383), uniform(-.432, .409)
    lip = uniform(-.169, .194)
    # Vary each pleat's length. Each folded rim curls back over the prior
    # rim. The pleats taper naturally into the body and the small top opening.
    def point(u, v):
        angle = TAU*u
        warp = .287 * sin(4*angle + seed) + .318 * cos(2*angle - seed)
        start = .451 + .076*sin(angle*3 + seed) + .063*cos(8*angle - seed)
        pressure = smooth(start - .156, start + .183, v)
        pressure *= smooth(1., .847, v)
        a = angle + twist*smooth(.372, .904, v) + .115*warp
        direction = 1 if twist > 0 else -1
        finger = .811 + .307*sin(7*angle + seed) + .163*cos(3*angle - seed)
        fold_phase = angle*folds + warp + .691*cos(3*angle + 6*v + seed)
        wave = .213*sin(fold_phase) - .041*sin(2*fold_phase)
        a += pressure * TAU * wave / folds
        lift = -direction*(.906*sin(fold_phase) - .092*sin(2*fold_phase))
        lift += .149*cos(fold_phase)
        r, z = profile(v)
        spread = (.327 - .127*smooth(.631, .849, v)) * pressure
        pinch = lift*spread*finger
        upper = smooth(.28, .779, v)
        r += pinch*(.833 + .167*cos(TAU*v)) - lip*smooth(.43, .81, v)*smooth(1, .916, v)
        z += (.473*upper + .091)*pinch
        z += pressure * (.142*cos(5*angle + seed) + .049*sin(9*angle))
        x, y = r*cos(a), r*sin(a)
        form = n(.841*x, .801*y, seed + .711*z)
        grain = n(4.1*x, 3.477*y, seed + 3.956*z)
        skin = n(11.961*x, 13.487*y, seed + 14.127*z)
        wrinkle = cos(9.147*z + 7*a + 4*form) * smooth(.19, .417, v) * smooth(.671, .41, v)
        surface = (.204*form + .063*grain + .026*skin + .034*wrinkle) * smooth(.107, .237, v)
        surface *= smooth(1., .871, v)
        x += cos(a)*surface + hand_x*upper
        y += sin(a)*surface + hand_y*upper
        z += (.276 + .163*upper)*surface + .041*upper*sin(2.77*x + 2.918*y + seed)
        translucence = .577 + .146*form + .091*grain + .064*skin
        translucence += .152*upper + .097*lift*pressure - .123*smooth(.917, 1., v)
        return x, y, z, translucence
    surface('Folded wrapper', point, 22*folds, 98, wrapper(), parent=pouch)
    # Small translucent blisters left by the steamer.
    steam = Scatter()
    for j in range(197):
        u, v = random(), uniform(.264, .691)
        x, y, z, tint_ = point(u, v)
        diameter = uniform(.018, .043) + .043 * random()**5
        steam.add((x, y, z), (diameter*.99, diameter*.67, diameter*.497),
                  (uniform(-1., 1.), uniform(-.762, .822), TAU*u),
                  clamp(tint_ + uniform(-.112, .194)))
    steam.mesh('Steam bubbles', wrapper(), 1, .191, parent=pouch)
    return pouch


def blue_glaze():
    g = material('Kiln speckle', spec=.421, rough=.318, coat=.179, cr=.253)
    t, p = shader(g)
    x, y, z = axes(t)
    radius = mathnode(t, 'SQRT', add(t, mult(t, x, x), mult(t, y, y)))
    tree = cloud(t, 1.231, 4, .712, 1.34)
    grit = cloud(t, 11.34, 3, .626, .381)
    flecks = affine(t, cells(t, 4.917), -5.377, .993, True)
    wheel = mathnode(t, 'SINE', add(t, mult(t, radius, 16.17), mult(t, tree, 2.47)))
    slip = add(t, mult(t, field(t), .679), mult(t, tree, .323))
    value = add(t, slip, add(t, mult(t, flecks, -.354), mult(t, wheel, .022)))
    tone = ramp(t, value, [
        (.036, '150e0d'), (.152, '341a0d'), (.222, '8c592d'), (.326, '232827'),
        (.47, '1e393c'), (.572, '274f51'), (.666, '46706e'),
        (.738, '678885'), (.856, '82aba0'), (.986, 'aec6b5')
    ])
    surface = add(t, mult(t, grit, .723), mult(t, wheel, .073))
    plug(t, tone, p['Base Color'])
    plug(t, affine(t, grit, .247, .206), p['Roughness'])
    plug(t, relief(t, surface, .013, .646), p['Normal'])
    return g


def place_setting():
    wheel = blue_glaze()
    # A modestly raised lip. The four flat, damp bases sit directly on the well.
    rim = [
        (.01, .154, .291), (4.618, .154, .289), (4.901, .112, .331),
        (5.091, .006, .148), (5.508, .016, .326), (5.683, .132, .477),
        (7.714, .241, .553), (8.682, .372, .579), (9.684, .535, .438),
        (10.357, .861, .33), (10.632, 1.078, .176), (10.778, 1.267, .073),
        (10.763, 1.347, .194), (10.676, 1.418, .088), (10.526, 1.411, .186),
        (10.286, 1.247, .366), (9.819, 1.004, .582), (9.206, .762, .794),
        (8.211, .557, .742), (7.862, .452, .631), (7.559, .433, .673),
        (7.346, .446, .529), (7.175, .421, .629), (6.534, .411, .672),
        (4.128, .411, .619), (1.692, .411, .643), (.001, .411, .702)
    ]
    lathe('Celadon', rim, wheel, resolution=163, subsurf=2)


def chili(pos):
    root = group('Red chili sauce', pos)
    bowl = material('Salt-fired porcelain', ['958575', 'ded6bd', 'fff3d9'],
                    rough=.242, spec=.401, coat=.131, cr=.212, bump=(14, .011))
    profile = [
        (0, .086), (1.34, .081), (1.439, .021), (1.683, .017), (1.829, .079),
        (1.943, .416), (2.375, 1.561), (2.561, 2.245), (2.643, 2.438),
        (2.634, 2.561), (2.561, 2.63), (2.467, 2.604), (2.405, 2.43),
        (2.37, 2.079), (1.884, .733), (1.721, .383), (1.311, .291), (0, .318)
    ]
    lathe('Small well', profile, bowl, resolution=117, subsurf=2, parent=root)
    rim = material('Brown rim', ['49180a', '643114', 'b48042'], .276, spec=.36, coat=.187)
    ring('Brushed rim', (0, 0, 2.588), 2.562, .031, rim, seg=135, parent=root)
    sauce = material('Red chili relish', rough=.277, coat=.221, cr=.211, sss=.056)
    t, p = shader(sauce)
    peppers = cloud(t, 4.18, 4, .714, .813)
    pulp = cloud(t, 14.953, 4, .679, .726)
    body = add(t, mult(t, peppers, .661), mult(t, pulp, .373))
    mix_ = ramp(t, body, [
        (.164, '290c03'), (.329, '601907'), (.491, '9a1901'), (.594, 'c52203'),
        (.711, 'e44009'), (.793, 'ee690f'), (.934, 'fdad40')
    ])
    plug(t, mix_, p['Base Color'])
    plug(t, affine(t, pulp, .309, .173), p['Roughness'])
    plug(t, relief(t, body, .044, .634), p['Normal'])
    def level(x, y):
        r = hypot(x, y)
        a = atan2(y, x)
        return (2.18 + .097*smooth(2.171, 2.413, r) + .104*n(3.272*x, 3.147*y)
                + .024*n(12*x, 12*y) + .033*cos(6.3*r - 2*a))
    def surface_(u, v):
        x, y = 2.444*v*cos(TAU*u), 2.444*v*sin(TAU*u)
        return x, y, level(x, y)
    surface('Tomato and chili', surface_, 161, 61, sauce, reverse=True, parent=root)
    flakes, garlic, spice = Scatter(), Scatter(), Scatter()
    for i in range(413):
        u, r = TAU*random(), sqrt(random())*2.327
        x, y = r*cos(u), r*sin(u)
        q = uniform(.033, .112)
        a = uniform(-.24, .35), uniform(-.29, .31), uniform(-pi, pi)
        center = x, y, level(x, y) + .029*q
        if i % 12 == 6:
            garlic.add(center, (1.22*q, .843*q, .524*q), a, random())
        elif i % 6 == 3:
            spice.add(center, (.988*q, .74*q, .58*q), a, random())
        else:
            flakes.add(center, (1.771*q, .913*q, .717*q), a, random())
    flakes.mesh('Hot pepper', sauce, 2, .472, parent=root)
    garlic.mesh('Garlic', salted_spice('sesame'), 1, .254, parent=root)
    spice.mesh('Toasted chili seeds', salted_spice('pepper'), 1, .214, parent=root)
    return root


def green_onion(pos, a, scale):
    leaf = saved('Scallion', lambda: material('Green onion',
        ['184704', '477611', '88b641'], rough=.434, spec=.364, sss=.06,
        bump=((16, 7, 4), .017, .372)))
    cut = saved('Scallion white', lambda: material('Cut outer skin',
        ['87b453', 'c1dd81', 'd5e6af'], rough=.369, sss=.078))
    ring_ = group('Scallion curl', pos, (.099, -.143, a))
    ring_.scale = (scale,)*3
    def onion(u, t):
        q = TAU*u
        r = .189 + .011*sin(3*q + a) - .037*t
        x, y = 1.399*r*cos(q), .813*r*sin(q)
        return x, y, .039 - .161*x + .177*t + .017*cos(2*q)
    surface('Scallion skin', lambda u, v:onion(u, .873*v), 43, 5,
            leaf, parent=ring_, thick=.063)
    def lip(u, v):
        x, y, z = onion(u, .89)
        t = .227 * (1. - 2.*v)
        return (x*(1.+t), y*(1.+t), z + .021*sin(pi*v) + .022*v)
    surface('Pale cut surface', lip, 43, 6, cut, parent=ring_, thick=.028)
    return ring_


def dumplings():
    daylight(direction=(-1.226, .947, 1.19), power=5.748,
             softness=6.79, exposure=-.364, fill=.961)
    table(.269, end=41.415, dark=.539)
    napkin((11.133, 1.838, -.131), -.31, plain=True, color='b5331e',
           width=10.418, depth=32.436)
    maple((-7.739, 7.396, .039), .972, -.387, 1)
    maple((8.458, 8.633, .223), 1.271, -.471, 0)
    place_setting()
    momo((-1.413, -4.576, .396), -.391, (1.104, 1.064, 1.084), 12, .632)
    momo((4.067, -1.641, .398), -1.133, (1.063, 1.063, .951), 11, .841)
    momo((-3.623, .543, .393), 1.271, (1.031, 1.113, .916), 13, -.883)
    momo((1.584, 3.691, .397), 2.023, (1.11, 1.124, 1.072), 14, .684)
    chili((-3.864, 6.577, .449))
    flat_parsley((-4.411, -2.326, .439), -2.449, .891)
    for x, y in [
        (-5.814, -3.731), (-3.724, -3.111), (-3.912, -2.82), (.084, -.381), (.511, -.314), (.228, .1),
        (1.347, -4.757), (1.689, -5.061), (1.836, -6.152), (2.013, -5.637),
        (2.421, -5.899), (2.528, -5.322), (3.477, -5.011), (4.361, 1.468),
        (3.896, 1.219), (5.567, 2.166), (1.471, -2.573)
    ]:
        green_onion((x, y, .441), uniform(0, pi), uniform(.797, 1.179))
    camera(20.692, (-.131, -.231, 1.856), 43.941,
           focal=68, fstop=13.836, shift=-1.784)
