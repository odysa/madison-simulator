"""Materials and fitted details shared by the original interiors."""
from window_stage import *


def plain(color, rough=.486, *, coat=0., metal=0., emit=0.):
    key = ('plain', color, rough, coat, metal, emit)
    return saved(key, lambda: material('Finish '+color, color, rough, coat=coat,
                                       metal=metal, radiance=emit))


def bright(color, intensity=3.):
    return saved(('light', color, intensity),
                 lambda: material('Light', color, flat=True, radiance=intensity))


def porcelain(color):
    def make():
        m = material('Gloss-finished stoneware', color, .229, spec=.417, coat=.196)
        t, p = shader(m)
        speck = cloud(t, 3.142, 3)
        ivory = mix(t, color, '46301e', affine(t, speck, 3.95, -3.033, True))
        plug(t, ivory, p['Base Color'])
        plug(t, relief(t, speck, .028, .483), p['Normal'])
        return m
    return saved(('porcelain', color), make)


def timber(kind='walnut', vertical=False):
    colors = {
        'walnut': ['2f150c','452215','592915','6d3014','995129','ad673e'],
        'ebonized': ['110c09','23170f','2a1a12','321c16','48281c','563824'],
        'cherry': ['451906','733617','883b18','a95227','c57442','e4ac76'],
        'oak': ['653513','8d4c22','b16931','c67e3f','d59754','f3c886'],
        'maple': ['935526','bf803c','d58e54','dcaa69','eec388','ffdeab'],
    }
    def make():
        m = material('Oiled '+kind, rough=.393, spec=.343, coat=.083, cr=.283)
        t, p = shader(m)
        info = new(t, 'ObjectInfo')
        source = vm(t, 'ADD', coord(t), mult(t, info.outputs['Random'], 93.39))
        if vertical:
            direction, fine = (.284,.181,.027), (1.37,.621,.113)
        else:
            direction, fine = (.022,.171,.26), (.097,.679,1.475)
        growth = cloud(t, direction, 3, .529, .393, v=source)
        pores = cloud(t, fine, 3, .62, .772, v=source)
        swirls = mathnode(t, 'SINE', mult(t, growth, 42.3))
        wood = add(t, add(t, mult(t, pores, .448), mult(t, growth, .623)),
                   mult(t, swirls, .047))
        grain = ramp(t, wood, list(zip((.178,.313,.457,.584,.721,.882), colors[kind])))
        plug(t, grain, p['Base Color'])
        plug(t, relief(t, wood, .048, .469), p['Normal'])
        plug(t, affine(t, pores, .288, .219), p['Roughness'])
        return m
    return saved(('timber',kind,vertical), make)


def metal(kind='steel'):
    def make():
        a, b, rough, spec = {
            'steel': ('929894','d7ded9',.295,.867),
            'dark': ('161816','555451',.388,.794),
            'iron': ('191716','373432',.527,.642),
            'nickel': ('bac3ca','f6fbfc',.097,.982),
            'brass': ('985423','f5c06a',.263,.901),
            'gilt': ('cd862f','fee7a2',.129,.953),
            'bronze': ('392118','a76135',.368,.847),
            'copper': ('b04419','f9b582',.231,.911),
            'zinc': ('303330','757d7c',.456,.711)
        }[kind]
        m = material('Hand-finished '+kind, rough=rough, metal=spec)
        t, p = shader(m)
        streak = cloud(t, (.257,.416,2.649), 3, .578, .121)
        oxide = cloud(t, .126, 3, .629, .512)
        grain = add(t, mult(t, streak, .691), mult(t, oxide, .337))
        plug(t, mix(t, a, b, grain), p['Base Color'])
        plug(t, affine(t, grain, .162, rough-.086), p['Roughness'])
        depth = .005 if kind in ('gilt','nickel') else .013
        plug(t, relief(t, streak, depth, .448), p['Normal'])
        return m
    return saved(('metal',kind), make)


def ceramic_tiles(*, warm=False, brick=False, galley=False):
    """A continuous tile course with a low bevel at every joint."""
    period = 48 if galley else (40 if brick else 60)
    size = 850./period
    height = size*.5 if galley else (size*.446 if brick else size)
    gap = .657 if brick else .339
    if warm:
        tones = ['804329','ae7143','d48e5a']
    else:
        tones = ['a2978b','dbd4c3','fff8e4']
    ranges = (tones, ['6b0709','9d0609','bb1c0f'], ['70060a','931313','ab170b'])
    if galley:
        ranges = (['918d7f','d1c9b0','eeead4'], ['174139','276253','477461'],
                  ['14302f','1d3938','324640'])
    backing = plain('675344' if warm else 'a19284',.782)
    block((0,2.1,170), (918,4,351), backing)
    pieces = [([],[],[]) for _ in ranges]
    for i in range(-1, ceil(340/height)+1):
        z = (i+.5)*height
        shift = .5*size if (i%2 and (brick or galley)) else 0.
        zone = 0 if warm else (1 if i in (12,13) else (2 if i==11 else 0))
        if galley:
            zone = 1 if i in (18,19,20) else (2 if i in (17,21,36) else 0)
        verts, triangles, colors = pieces[zone]
        for j in range(-period//2-2, period//2+2):
            x = (j+.5)*size+shift
            start = len(verts)
            glaze = uniform(.233,.869) if brick else uniform(.379,.718)
            front = uniform(-.586, -.331)
            for inward, y in ((0,.087), (.211,front*.626), (.398,front)):
                w, h = .5*(size-gap)-inward, .5*(height-gap)-inward
                for dx, dz in ((-1,-1),(1,-1),(1,1),(-1,1)):
                    verts.append((x+dx*w,y+uniform(-.051,.051),z+dz*h))
                    colors.append(glaze+uniform(-.027,.022))
            for r in [start,start+4]:
                for k in range(4):
                    a, b = r+k, r+(k+1)%4
                    triangles.append((a,b,b+4,a+4))
            triangles.append(tuple(range(start+8,start+12)))
    for i, (v,f,g) in enumerate(pieces):
        if not v:
            continue
        shade = material('Glazed tile', rough=.587 if brick else .331, spec=.5 if brick else .241,
                         coat=.036 if brick else .064, cr=.158)
        t, p = shader(shade)
        crackle = cloud(t, .834 if brick else .355, 4, .626, .169)
        hue = add(t, mult(t, field(t), .497 if brick else .852),
                  mult(t, crackle, .548 if brick else .183))
        plug(t, ramp(t, hue, ranges[i]), p['Base Color'])
        plug(t, relief(t, crackle, .159 if brick else .043, .561), p['Normal'])
        geometry('Laid tile',v,f,shade,pigments=g,smooth=False)


def shade_card(p, size, tint_, power):
    """Reflection outside the room from a soft, distant light source."""
    obj = block(p, size, bright(tint_, power))
    obj.visible_camera = False
    obj.visible_shadow = False
    obj.visible_diffuse = False
    return obj


def bounce(daylight=1.):
    # Large, separated apertures make the stainless steel and glass readable.
    area('Window left', (-223,-431,236), (-125,-23,123), (338,236),
         184.*daylight, 'fff2dc')
    area('Window right', (241,-438,187), (121,-19,142), (269,192),
         154.*daylight, 'e8f1ff')
    area('Ceiling light', (7,-197,358), (0,-62,96), (565,115),
         103.*daylight, 'ffe5c4')
    shade_card((-237,-518,174), (194,5,228), 'ecf7ff', 1.041*daylight)
    shade_card((-109,-518,176), (28,5,232), 'fff2e4', 1.416*daylight)
    shade_card((53,-518,196), (122,5,198), 'edfdff', 1.226*daylight)
    shade_card((279,-518,195), (175,5,203), 'fff8db', 1.071*daylight)
    shade_card((389,-518,189), (15,5,204), 'fcf4d4', 1.123*daylight)
    for x in (-511,511):
        shade_card((x,-208,171), (5,13,224), 'fff1c8', 2.6)
        shade_card((x,-113,188), (5,67,266), 'e8f9ff', 1.146)
    block((0,-310,-3), (920,720,6), timber('walnut'), .23)


def rail(start, end, y, z, mat, radius=1.6, clearance=6.3, posts=2):
    cylinder(.5*(start+end),y,z,radius,end-start,mat,axis='x',edge=.231,res=16)
    for i in range(posts):
        x = lerp(start+2.63,end-2.63,i/(posts-1))
        cylinder(x,y+clearance*.5,z,.831*radius,clearance,mat,axis='y',res=12)
        cylinder(x,y+clearance-.466,z,1.431*radius,.937,mat,axis='y',res=14,edge=.166)


def vent(x, y, z, width, height, rows=7, *, parent=None):
    block((x,y,z),(width,1.31,height),metal('iron'),.247,parent=parent)
    for i in range(rows):
        q = lerp(z-height*.41, z+height*.41, i/(rows-1))
        block((x,y-.709,q),(width-1.07,.99,height*.48/rows),metal('zinc'),.135,
              rot=(-.413,0,0),parent=parent)


def pendant(x, y, bottom, width=43., color='b4290e', watts=16):
    """Spun enamel, opal diffuser, adjustment rings, cord and ceiling cup."""
    iron = metal('iron')
    brass = metal('brass')
    paint = plain(color,.248,coat=.286)
    r = width*.5
    stem = 357.-bottom-r*.883
    cylinder(x,y,357.-stem/2.,.687,stem,iron,res=10)
    cylinder(x,y,bottom+r*.837,3.572,10.71,brass,edge=.892)
    for i in range(4):
        ring('Collar',(x,y,bottom+r*.853+1.183*i),3.694,.366,iron,sides=6)
    shade = [(1.,.033), (.992,.079), (.864,.172), (.663,.284), (.529,.393),
             (.468,.525), (.412,.653), (.299,.723), (.261,.784), (.081,.797)]
    lathe('Enamel shade',[(u*r,v*r) for u,v in shade],paint,resolution=44,
          pos=(x,y,bottom),thick=.418)
    ring('Wired lip',(x,y,bottom+.941),r,.714,iron,sides=8,seg=51)
    oval('Opal glass',(x,y,bottom+1.033),(r*.841,r*.841,r*.316),
         bright('ffe4bb',3.87),res=31)
    area('Downlight',(x,y,bottom-5.69),(x,y+38,bottom-81),
         (width*.723,width*.476), watts,'ffcb89')


def glass(which='flint'):
    def make():
        color, light, trans = {
            'flint': ('e6f3f0','f9ffff',.986),
            'ice': ('91ccd3','d3e6ec',.721),
            'wine': ('2d3f18','a6a371',.487),
            'green': ('38692c','9cbc6c',.639),
            'ale': ('64240a','e29551',.641),
            'teal': ('14554b','73b588',.53),
            'rye': ('bb5613','eba73b',.71),
            'porter': ('210e06','ab5e28',.391),
            'garnet': ('5e0a13','cb371a',.466),
        }[which]
        m = material('Bottle glass '+which, color, rough=.082, coat=.126, cr=.099,
                     trans=trans, ior=1.48)
        tree = m.node_tree
        bsdf = tree.nodes.get('Principled BSDF')
        out = tree.nodes.get('Material Output')
        thin = new(tree, 'BsdfTransparent')
        thin.inputs[0].default_value = col(light)
        mask = new(tree, 'LightPath')
        pair = new(tree, 'MixShader')
        tree.links.new(mask.outputs['Is Shadow Ray'], pair.inputs[0])
        tree.links.new(bsdf.outputs[0], pair.inputs[1])
        tree.links.new(thin.outputs[0], pair.inputs[2])
        tree.links.new(pair.outputs[0], out.inputs[0])
        return m
    return saved(('glass',which), make)


def crock(pos, rad, high, mat, taper=.827, *, parent=None):
    profile = [(0,.026),(rad*taper,.026),(rad*taper+.166,.613),
               (rad,high-.342),(rad,high-.059),(rad-.169,high),
               (rad-.438,high-.158),(rad-.504,high-1),(rad*taper-.316,.937),(0,.93)]
    return lathe('Earthenware',profile,mat,pos=pos,resolution=29,parent=parent)


def foliage(x,y,z, size, pot='bb512a', cascade=False):
    """A glazed pot and individually cupped, bent leaves."""
    home = group('Planter',(x,y,z))
    home.scale = (size,)*3
    crock((0,0,0),11.23,16.2,porcelain(pot),parent=home)
    ring('Rim',(0,0,15.381),11.24,.78,plain('dca06e'),parent=home)
    cylinder(0,0,14.661,10.121,.887,plain('281609',.847),parent=home)
    leaf = saved('herb-green', lambda: material('Foliage',['174316','396727','729b36'],
                                              rough=.448,spec=.197,bump=(2.4,.041)))
    vein = plain('75943f')
    paths = []
    for i in range(39):
        a = i*2.417 + uniform(0,.469)
        length = uniform(16.,32.)
        arc = uniform(.31,1.347)
        high = uniform(16.52,24.372)
        width = uniform(2.138,4.81)
        d = uniform(-.663,.814)
        falling = cascade and i < 12
        if falling:
            a = uniform(-2.336,-.943)
            arc = 1.287
            length = uniform(30,55)
        def shape(u,v):
            t = v**.8
            tilt = arc*.522 + .438*t + .671*t*t
            distance = length*(.144 + .87*t)*sin(tilt)
            height = high + length*.982*t*cos(tilt)
            if falling:
                distance = length*.211 + (.875*t-.311*t*t)*30
                height = high + 4*sin(3.141*t)-length*t**1.5
            b = a+d*t*.371
            q = (2*u-1)
            spread = width*q*max(.001,sin(v*pi))**.694
            return (distance*cos(b)-spread*sin(b), distance*sin(b)+spread*cos(b),
                    height + .433*abs(spread) + .527*sin(v*9 + q + a))
        surface('Fresh leaf', shape, 5, 12, leaf, wrap=False, parent=home,reverse=True)
        paths.append([(0.,0.,14.702,1)] + [(*shape(.5,v/7), .731-v*.091) for v in range(8)])
    line('Leaf ribs',paths,.16,vein,parent=home,seg=2)
    return home


def bottle(x,y,z, *, kind=None, tone=None, height=None, radius=None, label=None, grouped=False):
    """A turned vessel with an unlettered paper band and optional neck seal."""
    kind = kind or choice(['rye','tall','porter','wine','gin','ale'])
    dims = dict(rye=(4.94,27.64),tall=(3.487,34.362),porter=(3.31,23.311),
                wine=(3.783,32.477),gin=(4.731,27.07),ale=(3.791,25.431))
    r,h = dims[kind]
    radius = radius or r*uniform(.931,1.081)
    height = height or h*uniform(.916,1.053)
    if tone is None:
        tone = dict(rye='rye',tall='green',porter='porter',wine='wine',
                    gin=choice(['teal','ice','flint']),ale='ale')[kind]
    ink = choice(['6e1611','201710','231a1a','90341b','183e34','264154'])
    body = glass(tone)
    home = group('Bottle', (x,y,z),(0,0,uniform(-.529,.518)))
    home.scale = (radius/r,radius/r,height/h)
    shoulder = {'tall':.644,'wine':.633,'gin':.628,'rye':.586,'ale':.467,'porter':.519}[kind]
    neck = (1.449 if kind in ('gin','rye') else 1.193)
    cut = shoulder*h
    profile = [(.001,.202), (.75*r,.176), (.881*r,.029), (.94*r,.051),
               (.993*r,.451),(r,.999),(r,cut-.821)]
    if kind in ('gin','rye'):
        profile.extend([(r,cut),(.982*r,cut+.638),(.81*r,cut+1.479),
                        (neck+.413,cut+2.252),(neck,cut+3.079)])
    if kind == 'wine':
        profile.extend([(.982*r,cut+.52),(.89*r,cut+1.489),(.702*r,cut+2.517),
                        (neck+.276,cut+3.692),(neck,cut+4.321)])
    if kind in ('tall','porter','ale'):
        profile.extend([(.99*r,cut),(.94*r,cut+1.28),(.693*r,cut+2.962),
                        (.483*r,cut+4.613),(neck+.221,h-3.867)])
    profile.extend([(neck,h-1.751),(neck+.206,h-1.417),(neck+.184,h),(.001,h)])
    angles = None
    if kind == 'gin':
        def angles(rad,d,a,j):
            p = .653 if d <= cut else 1.
            return rad*powr(cos(a),p),rad*powr(sin(a),p),d
    lathe('Shoulder',profile,body,resolution=22,warp=angles,parent=home)
    closure = choice([ink,ink,'b1260f','b78c49','dfc387','241513','2d261b'])
    sleeve = .746 if kind in ('porter','ale') else uniform(1.587,4.768)
    cylinder(0,0,h-.357*sleeve,neck+.321,sleeve,plain(closure,.249,metal=.217),
             edge=.113,res=15,parent=home)
    if not grouped or random() > .547:
        ring('Neck detail',(0,0,h-.664*sleeve),neck+.268,.119,
             metal('brass'),seg=15,sides=5,parent=home)
    if label is False:
        return home
    paper = label or choice(['d8bf87','f5dfb5','f1e9cd','f1d194','a82810',
                              'c68139','25201a','dbceb6','dec79c','e6bc65'])
    if paper in ('25201a','a82810'):
        ink = choice(['f4c978','f6e7c9'])
    height = cut*uniform(.483,.782)
    base = uniform(1.238,max(1.411,cut-height-.728))
    span = uniform(.967,1.84)
    def wrap(lo,hi,tint,offset=.069,extension=1.):
        def curve(u,v):
            a = (2*u-1)*span*extension
            p = .653 if angles else 1.
            return (r+offset)*powr(sin(a),p),-(r+offset)*powr(cos(a),p),lerp(lo,hi,v)
        surface('Bottle paper',curve,15,2,plain(tint,.411),wrap=False,parent=home)
    wrap(base,base+height,paper)
    wrap(base+.25,base+.597,ink,.154)
    if grouped:
        return home
    wrap(base+height-.771,base+height-.223,ink,.157)
    wrap(base+.391*height,base+.548*height,ink,.159,.682)
    if random()<.671:
        color = choice(['913c1f','ae0908','1f3f22','be8649'])
        cylinder(0,-r-.086,base+.703*height,.389*r,.418,plain(color,.319),
                 axis='y',edge=.122,res=13,parent=home)
    return home
