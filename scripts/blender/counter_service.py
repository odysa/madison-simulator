"""Natural light terrace set, table dressings and ceramic service."""
from counter_studio import *


def wood(i, dark=.18):
    """Growth rings from a warped section through a near-horizontal log."""
    warm = uniform(.15, .85)
    light = tint('dfaa79', 'a45c34', warm)
    middle = tint('a95e30', '7e4220', warm)
    darkline = tint('663515', '562813', warm)
    albedo = material('Oiled ash '+str(i), rough=.46, coat=.106, cr=.34)
    tree, p = shader(albedo)
    xyz = vm(tree, 'ADD', coord(tree), (uniform(-30, 30), uniform(-12, 12), 3.37))
    # Elongated growth lines, occasional streaks and a fractured corky seam.
    lateral = vm(tree, 'MULTIPLY', xyz, (.022, .46, .41))
    grain = cloud(tree, 1, 5, .60, .35, lateral)
    knot = cloud(tree, (.038, .22, .20), 2, .45, .6, xyz)
    x, y, z = axes(tree, xyz)
    warp = add(tree, y, add(tree, mult(tree, grain, .92), mult(tree, knot, 1.55)))
    vein = mathnode(tree, 'SINE', mult(tree, warp, 22.))
    lines = affine(tree, vein, .5, .5)
    co = new(tree, 'CombineXYZ')
    for j, v in enumerate((x, warp, z)):
        plug(tree, v, co.inputs[j])
    surface_pos = co.outputs[0]
    pores = cloud(tree, (.65, 18, 13), 2.7, .55, 0, surface_pos)
    roughness = cloud(tree, 23, 1)
    core = add(tree, add(tree, mult(tree, grain, .44), mult(tree, lines, .105)), mult(tree, pores, .49))
    core = add(tree, core, mult(tree, roughness, .063))
    color = ramp(tree, core, [(.286,'35190e'),(.441,darkline),(.50,middle),(.683,light),(.81,'e4b98b')])
    plug(tree, mix(tree, color, '170e0b', dark), p['Base Color'])
    plug(tree, affine(tree, pores, .43, .23), p['Roughness'])
    normal = relief(tree, core, .038, .55)
    plug(tree, relief(tree, roughness, .011, .48, normal), p['Normal'])
    return albedo


def table(angle=-.14, end=25, dark=.22, gap=.125, width=8.75):
    group_ = group('Teak picnic tabletop', rot=(0, 0, angle))
    for i in range(9):
        y = end - width*(i+.5)
        box('Oiled plank', (uniform(-2, 2), y, -1.355), (110, width-gap, 2.71), wood(i, dark),
            .096, steps=4, parent=group_)
    box('Under the boards', (0, end-4.5*width, -3.5), (110, 9*width, 1.25),
        material('Table void','150d06',.94), parent=group_)
    return group_


def autumn(distance=1., chair=0, shade=1.):
    """A distant vignette, only visible through lens blur in low-angle portraits."""
    anchor = group('Campus fall')
    anchor.scale = (distance,)*3
    lake = material('Lake beyond the Terrace', '407a87', .31, radiance=.4)
    t, p = shader(lake)
    grain = cloud(t, (.038,.28,.72), 2)
    water = ramp(t, grain, [(.23,'214153'),(.42,'436977'),(.68,'76a7af'),(.8,'dfefe6')])
    plug(t, water, p['Base Color'])
    plug(t, water, p['Emission Color'])
    box('Lake', (0,140,-28), (310,2,81), lake, parent=anchor, shadow=False)
    horizon = material('Sky', 'acc9d8', .96, radiance=1.6, flat=True)
    box('Horizon', (0,146,64), (310,2,129), horizon, parent=anchor, shadow=False)

    # A few bright ripples beyond the tabletop. Geometry, not composited circles.
    silver = Scatter()
    for j in range(240):
        x = uniform(-65,61)
        z = uniform(-18,10)
        silver.add((x, 137, z), (uniform(.16,1.42), .08, uniform(.03,.24)))
    obj = silver.mesh('Specular streaks', material('Water glints','fff6df',radiance=17,
                                                flat=True), parent=anchor, shadow=False)
    obj.visible_diffuse = obj.visible_glossy = False
    gold = ['422812','a03110','d65308','ed8c0b','ffbc28','ffdc56','fff2ac']
    russet = ['211914','5f1910','921804','c4300c','ef6222','f7a329','f8d564']
    forest = ['17241b','37462a','656531','88852d','aa9824','c7af43','fff392']
    for k,(x, y, z, r, palette) in enumerate([
        (-35,83,24,28,gold),(27,73,18,17,russet),(-17,111,20,16,forest),
        (8,94,34,28,gold), (31,101,26,28,forest),(-26,92,10,13,russet)
    ]):
        marks = Scatter()
        for j in range(22):
            a = TAU*random()
            q = sqrt(random())*r
            cx, cz = x + q*cos(a), z + .77*q*sin(a)
            radius = uniform(.11,.38)*r
            phase = uniform(.13,.85)
            for _ in range(48):
                b = TAU*random()
                dd = radius*sqrt(random())
                bright = clamp(phase + gauss(0,.16) + .09*sin(b))
                sz = uniform(.31, 1.6)*r/18
                marks.add((cx+dd*cos(b),y+uniform(-4,4),cz+dd*sin(b)),
                    (sz, .25*sz, .81*sz), (0,b,0), bright)
        m = material('Blurred maple canopy',radiance=.98*shade,flat=True)
        tr, _ = shader(m)
        em = tr.nodes.get('Emission')
        plug(tr, ramp(tr, field(tr), palette), em.inputs[0])
        obj = marks.mesh('Maple bough', m, smooth=False, parent=anchor, shadow=False)
        obj.visible_diffuse = obj.visible_glossy = False
    if chair:
        terrace_chair((chair, 37, -.8), anchor, orange=chair<0)


def terrace_chair(location, anchor, orange=False):
    """Small out-of-focus enameled sunburst backrest past the table edge."""
    mount = group('Lakeside seating', location, (radians(81), 0, -.2), parent=anchor)
    paint = material('Autumn enamel', 'd54209' if orange else 'e6a20e', .32,
                     coat=.5, radiance=.28)
    R = 11.8
    for r, wire in ((R,.48),(R-1.23,.69),(3.55,.36)):
        ring('Seat bead',(0,0,0),r,wire,paint, parent=mount)
    oval('Stamped center',(0,0,0),(3.45,3.45,.36),paint,parent=mount)
    for j in range(16):
        a = j*TAU/16
        def sunray(u, v):
            r = 2.75+7.83*v
            b = a+(u-.5)*(.27+.056*sin(pi*v))
            return (r*cos(b), r*sin(b), .26*sin(pi*v))
        surface('Pressed petal',sunray,5,10,paint,wrap=False,thick=.17,parent=mount)
    for sign in [-1,1]:
        box('Seat spar',(7.8*sign,-13,0),(1.04,12,.5),paint,.14,parent=mount)


def maple(pos, scale=1., angle=0., hue=0):
    """A dry curling maple leaf with a palmate, serrated perimeter."""
    root = group('Sugar maple', pos, (0, 0, angle))
    root.scale = (scale,)*3
    skeleton = [(0,.98),(.053,.686),(.12,.69),(.137,.549),(.23,.629),
                (.173,.302),(.224,.287),(.415,.46),(.433,.362),(.706,.497),
                (.622,.285),(.77,.285),(.497,.035),(.741,-.077),(.562,-.122),
                (.637,-.314),(.322,-.292),(.393,-.402),(.275,-.379),(.045,-.341),(0,-.454)]
    axis = [(x, y + .357) for x,y in skeleton]
    outline = axis + [(-x,y) for x,y in axis[-2:0:-1]]
    tracks = [(0,1.335),(.69,.852),(.753,.291),(.627,.066),(-.64,.061),(-.741,.275),(-.714,.871)]
    skin = [('721807','bc3409','eb8113','fec337'),
            ('99540c','db8b09','ffba12','ffe368'),
            ('530707','8e0c07','ca1e06','fc611b')][hue]
    m = material('Dry autumn cuticle', rough=.58, spec=.26, bump=(11,.012))
    t, p = shader(m)
    patches = cloud(t, 1.27, 6, .69, 1.84)
    v = add(t, mult(t, field(t),.36), mult(t, patches,.71))
    pigment = ramp(t, v, [(.15,skin[0]),(.39,skin[1]),(.61,skin[2]),(.87,skin[3])])
    plug(t, pigment, p['Base Color'])
    nodes = material('Leaf veins', tint(skin[2],skin[3],.36),.68)
    phase = uniform(-1.2,1.2)
    def fold(x,y):
        return .025 + .43*abs(x)**1.6 + .049*cos(y*11+phase)*clamp(y+.23) + .064*y**2 + .058*max(0.,y-.8)
    def leaf(u, v):
        i = u*len(outline)
        a, b = outline[int(i)], outline[(int(i)+1)%len(outline)]
        f = i % 1
        x = lerp(a[0], b[0], f)
        y = lerp(a[1], b[1], f)
        q = max(.001,v*(.98+.027*sin(i*TAU*1.31)))
        x *= q
        y *= q
        value = clamp(.43+.26*sin(8*x+phase)+.17*cos(4*y)+.12*n(7*x,13*y))
        return (4.9*x, 4.6*y, fold(x,y), value)
    surface('Lobed blade', leaf, 240, 22, m, parent=root, reverse=False)
    traces = []
    for x,y in tracks:
        curve = [(4.9*x*t,4.6*y*t,.009+fold(x*t,y*t),max(.052,1-t**.73))
                 for t in (0,.22,.47,.71,.94)]
        traces.append(curve)
        for j in range(2,8):
            f = j/10
            dx,dy = (y,-x) if j%2==0 else (-y,x)
            p0 = (x*f, y*f)
            p1 = (x*(f+.09)+dx*.071, y*(f+.09)+dy*.071)
            traces.append([(4.9*px,4.6*py,fold(px,py)+.009,q)
                           for (px,py),q in ((p0,.32),(p1,.045))])
    line('Pale ribs', traces,.028,nodes,parent=root)
    line('Petiole',[(0,.18,.021,.82),(0,-.91,.035,1),(.09,-1.81,.084,.8),
                     (.02,-2.54,.16,.79)],.055,nodes,parent=root)
    return root


def textile(color='c94025', light='f2e7d2', step=1.1, *, plain=False):
    m = material('Woven cotton', rough=.83, spec=.25, sheen=.13)
    t, p = shader(m)
    x,y,z = axes(t)
    if plain:
        base = color
    else:
        u = mathnode(t, 'GREATER_THAN',mathnode(t, 'SINE', mult(t,x,pi/step)),0)
        v = mathnode(t, 'GREATER_THAN',mathnode(t, 'SINE', mult(t,y,pi/step)),0)
        base = mix(t, light, color, mult(t, add(t,u,v), .5))
    weft = cloud(t, (33,5,16),2)
    warp = cloud(t, (5,34,16),2)
    height = add(t, weft, warp)
    plug(t, mix(t, base, height, .45, 'MULTIPLY'), p['Base Color'])
    plug(t, relief(t, height, .027, .8), p['Normal'])
    return m


def napkin(pos, angle, *, color='b22a23', light='ffefd9', plain=False, width=12., depth=22.):
    m = textile(color,light,plain=plain)
    edge = material('Hem thread',tint(color,light,.6),.91)
    home = group('Folded napkin',pos,(0,0,angle))
    def cloth(u,v):
        x,y = width*(u-.5), depth*(v-.5)
        return x+.119*sin(8*v), y+.082*sin(5*u), .089+.068*n(.35*x,.5*y) + .093*abs(2*u-1)**12+.045*sin(37*u+7*v)
    for i in [0,1]:
        surface('Café linen',cloth,49,85,m,wrap=False,parent=home,thick=.126,
                pos=(-i*.086, -i*.129, i*.169),rot=(0,0,.031*i))
    for f in (.024,.978):
        pts = [[cloth(f,(i+t)/72) for t in (.12,.76)] for i in range(72)]
        line('Running stitch',pts,.019,edge,parent=home,rot=(0,0,.031),
             pos=(-.086,-.129,.238),smooth=False)
    return home


def porcelain(tone='f8f1df'):
    def glaze():
        m = material('Satin glaze', tone, .253, coat=.36, cr=.156, bump=(7,.004,.67))
        t,p = shader(m)
        dust = cloud(t, 8.6, 1)
        shade = affine(t,dust, 19, -15.53, True)
        plug(t, mix(t,tone,'674d3b',shade), p['Base Color'])
        return m
    return saved(('porcelain',tone),glaze)


def steel():
    return saved('silver',lambda:material('Brushed silver','d2d5da',.186,metal=1,bump=((2,42,8),.0015)))


def plate(radius=11., *, rim='3e596b', tone='fbf2dc', pos=(0,0,0), cup=False, height=1.):
    root = group('Dish',pos)
    r = radius
    h = height
    profile = [(0,.11),(.34*r,.11),(.37*r,.093),(.38*r,.017),
               (.406*r,.004),(.444*r,.024),(.45*r,.124),(.53*r,.18),
               (.68*r,.289),(.86*r,h*.71),(.972*r,h*1.113),(r-.047,h*1.168),
               (r+.012,h*1.239),(r-.039,h*1.314),(r-.16,h*1.359),
               (.965*r,h*1.341),(.917*r,h*1.216),(.76*r,h*.70),
               (.68*r,.537),(.57*r,.447),(.413*r,.433)]
    profile += [(.37*r,.423),(.34*r,.343),(0,.343)] if cup else [(.28*r,.424),(0,.424)]
    lathe('Glazed rim',profile,porcelain(tone),parent=root,resolution=132,subsurf=2)
    if rim:
        enamel = porcelain(rim)
        ring('Painted lip',(0,0,h*1.269),r-.086,.092,enamel,parent=root)
    return root


def spoon(pos, angle=0):
    """A hollow bowl and a gently arched stamped handle sharing the same ridge."""
    metal = steel()
    root = group('Demitasse spoon', pos, (0, 0, angle))
    def bowl(u,v):
        b = TAU*u
        q = .001+.999*v
        x,y = q*cos(b), q*sin(b)
        return 1.14*x*(1-.19*y), 1.763*y, .492*q**2+.172*y
    surface('Stainless bowl',bowl,78,26,metal,reverse=True,parent=root,thick=.047,bevel=.014)
    def grip(u,v):
        a = TAU*u
        w = .25+.18*smooth(.23,.97,v)+.116*smooth(.81,.936,v)
        w *= max(.02,sqrt(1-smooth(.937,1,v)**2))
        z = .602 + .427*sin(pi*v)+.039*v+.24*smooth(0,.126,v)
        return w*cos(a), 1.51+9.72*v, z-w*.14*sin(a)
    surface('Tapered handle',grip,18,64,metal,parent=root)
    return root


def paper(pos=(0,0,.443), angle=0, *, sides=(21.6,16.82), color=None, plain=False,
          cup=1.5, salt=.44, plate_radius=11.6):
    """Soft crinkled sandwich wrap, with an irregular upturn at each end."""
    m = material('Waxed paper', rough=.507, bump=(34,.018,.43), spec=.289)
    t, p = shader(m)
    x,y,z = axes(t)
    tinting = cloud(t, .584, 5)
    stain = ramp(t,tinting,[(.225,'a2724b'),(.421,'e6ceaa'),(.648,'fff6e7')])
    if not plain:
        # Keylines in the warp and weft cross a warm, irregular paper base.
        size = 1.39
        u = mult(t,mathnode(t,'SINE',mult(t,x,pi/size)),32)
        v = mult(t,mathnode(t,'SINE',mult(t,y,pi/size)),32)
        checker = affine(t,mult(t,u,v),-1,.5,True)
        ink = mix(t,stain,color or 'a4130c',.93)
        stain = mix(t,stain,ink,checker)
    plug(t,stain,p['Base Color'])
    root = group('Deli sheet',pos,(0,0,angle))
    stretch = uniform(.3,1.3)
    def fold(u,v):
        sx,sy = 2*u-1,2*v-1
        x,y = sides[0]*.5*sx,sides[1]*.5*sy
        wrinkle = n(x*1.47,y*1.39,stretch)
        crack = abs(n(2.02*x,.45*y,4.67))
        ridge = abs(n(.645*x,.53*y,stretch))
        lift = clamp(hypot(sx,sy)-.72,0,1)
        z = .047+.063*ridge+.018*wrinkle+lift*.44*crack
        z += cup * (abs(sx)**7+abs(sy)**7)*(.688+.55*n(x*.45,y*.53,salt)+.14*wrinkle)
        if plate_radius:
            d = hypot(x,y)/plate_radius
            lip = .129*smooth(.514,.683,d)+.819*smooth(.644,.942,d)
            z = max(z,lip+.107+.063*ridge+.107*crack+.021*wrinkle)
        x -= .097*z*sx
        y -= .117*z*sy
        return x,y,z
    surface('Creased corners',fold,110,93,m,wrap=False,parent=root)
    return root


def dressing(kind):
    colors = {
        'ketchup': ('760d04','bc1609','dd330e'),
        'mayo': ('ddb96e','ffe6ad','fff5da'),
        'barbecue': ('260701','651305','a72e09'),
        'ranch': ('e4d4ad','f2e6c4','fff9ec'),
        'tartar': ('dec692','fcf1cd','fffae7'),
        'rath': ('b0572d','ea925a','ffe6aa'),
        'mustard': ('cd7500','faa706','ffc629'),
    }
    def prepare():
        sauce = material('Glossy '+kind, rough=.272, spec=.358, coat=.134,
                         cr=.22, sss=.057, bump=(27,.0041))
        t,p = shader(sauce)
        whirl = cloud(t,4.1,3,.45,1.3)
        plug(t,ramp(t,whirl,colors[kind]),p['Base Color'])
        return sauce
    return saved(('dressing',kind),prepare)


def ramekin(pos, kind, radius=2.94, *, color='f7efda', height=2.982, metal=False):
    base = group('Side of '+kind,pos)
    r,h = radius,height
    body = steel() if metal else porcelain(color)
    profile = [(0,.03),(.755*r,.03),(.774*r,.04),(.802*r,.117),(.92*r,h*.73),
               (.97*r,h-.27),(r-.055,h-.174),(r,h-.134),(r+.005,h-.062),
               (r-.063,h),(r-.136,h+.009),(r-.211,h-.062),(.823*r,.484),(0,.453)]
    lathe('Tasting cup',profile,body,resolution=80,subsurf=1,parent=base)
    if not metal:
        for j in range(46):
            a = TAU*j/46
            tube('Fluted porcelain',[(.793*r*cos(a),.793*r*sin(a),.127),
                (.952*r*cos(a),.952*r*sin(a),h-.239)],.072,body,sides=7,parent=base)
    sauce = dressing(kind)
    def top(x,y):
        q = hypot(x,y)/r
        a = atan2(y,x)
        return (h-.314+.117*(1-q*q)+(.121*cos(22*q-2*a)+.075*sin(9*q+3*a))*smooth(.02,.4,q)
                *smooth(.956,.48,q) + .019*n(7*x,7*y)+.102*exp(-17*q*q)+.082*smooth(.79,.928,q))
    def swirl(u,v):
        x,y = v*(r-.157)*cos(TAU*u), v*(r-.157)*sin(TAU*u)
        return x,y,top(x,y)
    surface('Dip swirl',swirl,96,42,sauce,reverse=True,parent=base)
    if kind in ['ranch','tartar','rath']:
        bits = Scatter()
        for i in range(108):
            distance = (r-.29)*sqrt(random())
            a = TAU*random()
            x,y = distance*cos(a),distance*sin(a)
            sz = .018+.038*random()**2
            if kind=='tartar' and i%7==0:
                sz += .113
            if kind in ('rath','ranch'):
                sz *= 1.515
            bits.add((x,y,top(x,y)+.031*sz),(sz,sz*.75,sz*.49),
                     (uniform(-.21,.32),uniform(-.14,.26),a),shade=random())
        spice = material('Pepper and herbs', rough=.479, spec=.28)
        t,sh = shader(spice)
        plug(t,ramp(t,field(t),['28170b','3b3d16','657231','b4975a']),sh['Base Color'])
        bits.mesh('Green herbs',spice,1,.28,parent=base,smooth=False)
    return base
