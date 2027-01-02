"""State Street apparel, original Cycles model in cm.

Rally House Madison State Street, 639 State St
https://www.rallyhouse.com/stores/madison/639-state-st
Slatted walls, tiers of hats, clothing rails, black track lights
and merchandise colours informed by the shop's photos. Window layout,
cloth patterns, dimensions and lighting are estimates. Seed 52744.
"""
from math import cos, exp, pi, sin, sqrt
from window_stage import (TAU, add, affine, area, block, bpy, choice, clamp,
                          cloud, cylinder, group, lathe, lerp, line, material,
                          oval, plug, powr, ramp, relief, ring, rod, saved,
                          shader, smooth, surface, tint, tube, uniform)
from window_fixtures import bounce, bright, metal, plain, timber

SCARLET, RED, CLARET = 'c50921', 'e11c25', '8b1423'
IVORY, WHITE, ASH = 'f1e6cd', 'f5f4ef', 'a8adb0'
CHARCOAL, INK, PINE, GOLD = '404144', '1e2631', '153c32', 'e6a421'


def cloth(tone):
    """A soft finish with a few lighter threads and a fine cross grain."""
    def make():
        m = material('Cotton '+tone, rough=.792, spec=.257, sheen=.126)
        t, p = shader(m)
        fibre = cloud(t, (.97, 2.34, 4.53), 2, .46)
        knit = cloud(t, (3.41, 1.88, .854), 2, .62)
        grain = add(t, affine(t, fibre, .64), affine(t, knit, .36))
        light = tint(tone, 'f5efd9', .218 if tone == ASH else .026)
        streaks = ramp(t, grain, [(.28, tint(tone, '130f11', .262)),
                                  (.52, tone), (.76, light)])
        plug(t, streaks, p['Base Color'])
        plug(t, relief(t, grain, .071, .42), p['Normal'])
        return m
    return saved(('jersey', tone), make)


def _bands(obj, steps, bands):
    """A woven stripe belongs to the same folded surface as the knit."""
    mesh = obj.data
    for lo, hi, tone in bands:
        mesh.materials.append(cloth(tone))
        for i in range(lo*steps, hi*steps):
            mesh.polygons[i].material_index = len(mesh.materials)-1


def _hanger(parent, wood):
    # Origin on the rail. The shoulder of the hanger sits 11 cm below.
    hook = [(2.16, 0, -.53), (1.33, 0, 1.84), (-1.5, 0, 1.68),
            (-1.95, 0, -.6), (-.43, 0, -3.12), (0, 0, -8.7)]
    line('Wire hook', hook, .302, metal('steel'), parent=parent, seg=3)
    cylinder(0,0,-7.72,.395,2.91,metal('dark'),res=8,parent=parent)
    colour = timber('maple') if wood else plain('222222')
    tube('Hanger', [(-20.5, 0, -14.7), (-15, 0, -13.7), (-4, 0, -10.1),
                    (0, 0, -9.8), (4, 0, -10.1), (15, 0, -13.7), (20.5, 0, -14.7)],
         [1.06, 1.44, 1.64, 1.7, 1.64, 1.44, 1.06], colour,
         squash=.848, sides=7, parent=parent)


def _garment(x, y, z, body, contrast, style='tee', size=1., yaw=0., *, stock=False):
    """Tops hang from shoulder seams. Folds gather near the cuffs and hem."""
    coat, hood = style == 'varsity', style == 'hood'
    long = style in ('varsity', 'hood', 'crew', 'hockey')
    jersey = style in ('hockey', 'football')
    item = group('Hanging '+style, (x, y, z), (0, uniform(-.038, .038), yaw))
    item.scale = (size, size*(.61 if stock else 1.), size)
    _hanger(item, wood=long or jersey)
    home = group('Shoulder', (0, 0, -8.7), parent=item)
    half = uniform(24.4, 27.6) + 1.08*long
    height = uniform(67.4, 71.2) + 4.4*jersey - 3.3*coat
    phase = uniform(-pi, pi)
    skew = uniform(-2.24, 1.96)
    arm = uniform(1.6, 2.44)
    drift = uniform(-.04, .048)
    base, trim = cloth(body), cloth(contrast)
    steps, rows = (16, 12) if stock else (60, 32)

    def panel(u, v, front=True):
        # The neck bends around the hanger at the back, with a lower
        # ribbed crescent or V at the front and a tag visible through it.
        q = 2*u-1
        edge = abs(q)
        neck = clamp(1-edge/.36)
        scoop = neck if jersey else sqrt(neck*(2-neck))
        dip = scoop*((10 if jersey else 7.6) if front else .75)
        width = half*(.867+.115*smooth(.05, .41, v)+.024*sin(7*v+phase)
                      -.078*smooth(.84, 1., v)*long)
        d = q*(1.04-.16*v)+drift+sin(6*v+phase)*.038
        root = .54+.16*exp(-((v-.2)/.12)**2)
        # The strongest folds spring from the underarms and continue
        # into the hem. Each side falls at a slightly different angle.
        channel = abs(d)-root
        tuck = -2.82*exp(-(channel/.062)**2)+1.45*exp(-((channel-.09)/.093)**2)
        fall = (sin(13.13*d+phase)+.62*sin(27.4*d+phase+1.45*v)
                +.83*sin(7.7*q-3.6*v+phase))
        knit = smooth(.67, .87, v)*(1-smooth(.89, .96, v))*long
        tuck += knit*(1.26*sin(54*v-4*q+phase)+.56*cos(69*v+7*q+phase))
        r = (2.17+2.36*smooth(0,.36,v)+.51*long+.67*front*scoop*(1-v)**9
             +smooth(0,.27,v)*(.82*tuck+fall*(.49+.52*v)))
        depth = (1-edge**6)**.59
        sway = .69*sin(6*q+phase+3*v)*v
        bottom = .89*sin(3.52*q+phase)+.52*fall-.56*long*edge
        shoulder = -.18+5.74*max(0, edge-.36)/.64+dip
        # Keep shoulder stripes and raglan piping from sagging into
        # the neck. The yoke covers the hanger, not the bottom hem.
        drop = (height+bottom)*v+shoulder*(1-smooth(0.,.361,v))
        return (q*width+skew*v, (-1 if front else 1)*max(1.19,r)*depth+sway, -drop)

    # Join the front and back panels over the shoulders.
    # Stop at the binding on both sides of the open neck.
    if not stock:
        for side in (0., .682):
            def shoulder(u,v):
                p, q = panel(side+u*.318,0), panel(side+u*.318,0,False)
                return tuple(lerp(a,b,v) for a,b in zip(p,q))
            surface('Shoulder seam', shoulder, 21, 3, base, wrap=False, parent=home)

    for front in (True, False):
        face = surface('Sweatshirt' if long else 'Shirt',
                       lambda u,v: panel(u,v,front), steps+1, rows+1, base,
                       reverse=front, wrap=False, parent=home)
        if not stock and front:
            if style == 'hockey':
                _bands(face, steps, [(8, 12, contrast), (13, 14, contrast),
                                     (26, 29, contrast), (30, 31, contrast)])
            elif style in ('rugby','crew'):
                _bands(face, steps, [(9, 13, contrast), (14, 15, contrast)])
            elif style == 'football':
                _bands(face, steps, [(0, 2, contrast), (9,10, contrast)])
            elif coat:
                _bands(face, steps, [(30, 31, contrast)])

    for sign in (-1, 1):
        def sleeve(u, t):
            a = u*TAU
            outer = cos(a)
            h = 66.1+1.92*sign*drift if long else (32.3 if jersey else 25.7)
            stretch = 1-(1-t)**(5.11 if long else 1.45)
            fold = smooth(.62,.86,t)*(1-smooth(.9,.97,t))*long
            radius = 2.67+4.64*stretch-long*(1.55*t+.64*smooth(.83,.97,t))
            bow = arm*sin(pi*(t+.09*sign))
            centre = lerp(.793*half, half+(2.49 if long else 6.71), stretch)+bow
            wrinkle = .58*sin(4*a+phase+sign*t*1.84)+.37*sin(13.6*t-3*a)
            elbow = sin(48*t-3*a+phase)*fold
            return (sign*(centre+(radius+.38*elbow)*outer+.34*wrinkle)+skew*t,
                    sin(a)*(1.48+1.72*stretch+.84*wrinkle+.83*elbow)-t*1.43,
                    -lerp(5.3, h, t)+outer*lerp(-1.91, 1.21 if long else 4.4, t)
                    +.47*wrinkle+.29*elbow)
        sides, levels = (10, 10) if stock else (24, 22)
        part = surface('Sleeve', sleeve, sides, levels+1, trim if coat else base,
                       reverse=sign > 0, parent=home)
        # Stitch the inside edge of a short sleeve to the underarm.
        if not long:
            k = 1 if sign>0 else 0
            def seam(u,v):
                p = panel(k,v*.306)
                q = sleeve(.5,v*.78)
                return tuple(lerp(a,b,u) for a,b in zip(p,q))
            surface('Underarm',seam,2,13,base,wrap=False,reverse=sign>0,parent=home)
        if stock:
            if coat:
                _bands(part, sides, [(8,9,body)])
            elif jersey or style=='rugby':
                _bands(part, sides, [(5,7,contrast)])
            continue
        if coat:
            _bands(part, sides, [(18,20,body),(21,22,body)])
        elif jersey or style == 'rugby':
            _bands(part, sides, [(11,14,contrast),(15,17,contrast)])
        elif style == 'crew':
            _bands(part, sides, [(8,10,contrast),(11,12,contrast)])
        elif hood and body==RED:
            _bands(part, sides, [(6,7,contrast),(8,9,contrast)])
        line('Cuff', [sleeve(k/18, 1.) for k in range(18)], .37, base,
             parent=home, loop=True, seg=2)
    if stock:
        return

    def stitch(name, path, width, mat, forward=.32):
        pts = [(a,b-forward,c) for a,b,c in (panel(u,v) for u,v in path)]
        line(name, pts, width, mat, parent=home, seg=3)

    seam = [(.32+.36*i/16, 0.) for i in range(17)]
    stitch('Ribbed neck', seam, 1.24 if long else 1.08, base if hood else trim, .25)
    stitch('Neck stitch', [(u,.021) for u,_ in seam], .184, base)
    stitch('Lower binding', [(i/28, .995) for i in range(29)], .56, base)
    stitch('Turned hem', [(i/28, .923 if long else .971) for i in range(29)],
           .22, base)
    block((0, .18, -4.31), (5.91, .25, 3.34), plain('312e2c'), .1, parent=home)
    if hood:
        _hood(home, panel, stitch, base, trim)
    if coat:
        stitch('Placket', [(.49,i/18) for i in range(19)], 1.64, base, .59)
        for k in range(7):
            a,b,c = panel(.49, .068+k*.142)
            oval('Snap', (a,b-2.06,c), (.74,.46,.74), metal('steel'),
                 res=9, parent=home)
        for side in (-1, 1):
            stitch('Welt', [(.5+side*(.344-.093*i/7), .64+.163*i/7)
                            for i in range(8)], .87, trim)
    if style in ('football', 'crew'):
        for side in (-1, 1):
            stitch('Raglan piping', [(.5+side*(.168+.319*i/10), .009+.29*i/10)
                                      for i in range(11)], .48, trim)
    # A few blank hang tags make the seams and relative scale legible.
    if style in ('tee', 'football', 'crew', 'hockey'):
        a,b,c = panel(.62, .09)
        line('Cotton loop', [(a,b-.63,c), (a+1,b-2.71,c-2), (a+.77,-7.95,c-6)],
             .149, plain('3e3731'), parent=home)
        block((a+.684,-7.86,c-9.58), (4.7,.29,8.42), plain('d1b595'), .13,
              rot=(.05,.109,.19), parent=home)
        cylinder(a+.77,-8.12,c-6.36,.391,.34,metal('brass'),axis='y',res=8,parent=home)


def _hood(home, panel, stitch, base, trim):
    # Compressed fleece folds flare behind the neckline on a hanger.
    points = [(-1.7,-5.27,-9),(-14,-3.3,-3),(-16,.6,.7),(-10,3.5,3.6),
              (-1,4.68,1.72),(10,3.16,2.4),(15.6,1.3,1.2),(14,-3.5,-3),
              (1.6,-5.54,-9.5)]
    widths = [1.8,3.2,4.2,4.4,3.6,4.54,4.34,3.21,1.7]
    tube('Fleece hood', points, widths, base, sides=13, parent=home, subsurf=1)
    line('Bound edge', [(x*.89,y-1.85,z-.89) for x,y,z in points],
         .72, base, parent=home, seg=4)
    for s in (-1,1):
        tip = (s*5.2,-8.45,-30.8+1.6*s)
        line('Drawstring', [(s*8,-6.7,-5.7),(s*5.2,-8,-9.1),
                            (s*5.84,-8.7,-17.82),tip],
             .37, trim, parent=home)
        cylinder(*tip,.42,1.84,metal('steel'),res=9,parent=home)

    def pocket(u,v):
        k = .22 + .127*smooth(0,.72,v)
        return .5+(2*u-1)*k, .569+.334*v

    def patch(u,v):
        a,b,c=panel(*pocket(u,v))
        return a,b-.93-1.4*sin(pi*u)*sin(pi*v),c

    surface('Pouch', patch, 21, 12, base, wrap=False, reverse=True, parent=home)
    for i in (0,1):
        stitch('Pocket edging', [pocket(i,j/9) for j in range(10)], .62, base, 1.14)
        stitch('Pocket seam', [pocket(j/15,i) for j in range(16)], .21, base, 1.09)


def _stack(x, y, z, colours, width=32., thick=4.4):
    """Folded tops have a rounded front and a second fold tucked underneath."""
    for i,tone in enumerate(colours):
        h = thick*uniform(.81,1.14)
        w = width*uniform(.47,.526)
        offset = uniform(-.62,.63)
        depth = uniform(15.1,16.7)
        phase = uniform(-pi, pi)
        pose = group('Fold', (x+uniform(-1.5,1.5), y+uniform(-1.6,1.7), z),
                     (0,uniform(-.02,.02),uniform(-.083,.082)))
        cotton = cloth(tone)
        def roll(u,v):
            p = (v-.5)*pi
            t = TAU*u
            a = w*powr(cos(t), .262)*powr(cos(p), .49)
            b = depth*powr(sin(t), .272)*powr(cos(p), .387)
            b += .47*sin(7*a/w+phase)+.86*cos(4*a/w-1.2*phase)+offset
            c = h*(.5+.54*sin(p))+.29*sin(5*a/w+phase)+.184*cos(a-2*phase)
            return a,b,c
        surface('Rolled fold', roll, 24, 9, cotton, parent=pose)
        line('Fold line', [roll(.5625+k*.375/18,.39) for k in range(19)],
             .236, cotton, parent=pose, seg=2)
        if i % 3 == 2:
            block((.47*w,-depth-.55,h*.47),(3.29,.49,h*.62),
                  plain('f4eacb'),.19,parent=pose)
        z += h*.944
    return z


def _cap(x, y, z, tone, peak, yaw=0., tilt=0., scale=1.):
    """Six stitched crown panels, a bent visor and a cloth button."""
    cap = group('Ball cap', (x,y,z), (tilt,0,yaw))
    cap.scale = (scale,)*3
    base = cloth(tone)
    thread = cloth(peak)
    def crown(u,v):
        a = TAU*u
        p = v*pi/2
        r = cos(p)**.71*(1-.022*cos(6*a))
        return (9.91*r*sin(a), -11.58*r*cos(a)+.797*v,
                12.27*sin(p)+(.84+.68*cos(a))*(1-v))
    shell = surface('Cap crown', crown, 36, 10, base, parent=cap)
    if tone != peak:
        shell.data.materials.append(thread)
        for polygon in shell.data.polygons:
            if 9 <= polygon.index % 36 < 27:
                polygon.material_index = 1
    bottom = [crown(k/30,0) for k in range(30)]
    line('Sweat band', bottom, .52, base, parent=cap, loop=True, seg=2)
    line('Panel seams', [[crown(i/6, j/8) for j in range(9)] for i in range(6)],
         .154, base, parent=cap, seg=2)
    oval('Top button',(0,.798,12.25),(.889,.889,.46),thread,res=10,parent=cap)
    for j in (-1,1):
        x0,y0,z0=crown(j/12,.45)
        oval('Vent', (x0,y0-.16,z0), (.395,.323,.368), plain('342921'),
             res=8, parent=cap)

    def visor(u,v):
        q = 2*u-1
        span = max(0.,1-q*q)
        return (q*(9.58+.46*sin(pi*v)), -4.72-5.37*span-v*(4.26+4.91*span**.73),
                1.92-2.33*q*q-.73*v-.165*v*q*q)
    surface('Curved visor', visor, 17, 6, thread, wrap=False, thick=.401,
            reverse=True, parent=cap)
    line('Visor binding', [visor(k/18,1) for k in range(19)], .342,
         base if tone!=peak else thread, parent=cap, seg=2)
    line('Topstitch', [(a,b,c+.221) for a,b,c in (visor(k/18,.79) for k in range(19))],
         .08,thread,parent=cap,seg=2)


def _knit_hat(x, y, z, tone, stripe, puff):
    """A wool hat with a turn-up and a loose pompom."""
    home = group('Knit cap', (x,y,z), (0,uniform(-.134,.117),uniform(-.14,.09)))
    wool = cloth(tone)
    profile = [(10,.4),(11,1),(11,5.5),(10.46,6.53),(10.24,8.67),(10.13,10.1),
               (10,11.2),(9.78,12.8),(9.47,14.3),(8.8,15.86),(7.18,17.6),
               (4.46,19.1),(1.37,19.94),(.03,20)]
    def rib(r,h,a,j):
        w = r*(1.+.018*cos(a*18)) + .26*sin(a*5+h*.27)
        return w*cos(a)+.079*h, w*.796*sin(a), h+.25*sin(a*3)
    hat = lathe('Rib knit', profile, wool, warp=rib, resolution=40, parent=home)
    _bands(hat,40,[(3,4,stripe),(5,7,stripe),(8,9,stripe)])
    line('Folded cuff', [rib(10.59,6.17,k*TAU/40,2) for k in range(40)],
         .52, wool, loop=True, parent=home, seg=2)
    pom = cloth(puff)
    oval('Pom',(1.52,0,23.1),4.71,pom,res=15,parent=home)
    for j in range(13):
        a=j*TAU/13
        oval('Tuft',(1.52+4.47*cos(a),uniform(-1.8,1.1),23.1+4.47*sin(a)),
             (1.15,1.46,1.68),pom,res=7,parent=home)


def _scarf(x,y,z,tone,band):
    """Two hanging ends with separate cotton tassels."""
    main, trim = cloth(tone), cloth(band)
    for end in (0,1):
        h = 82.-end*19.+(2 if tone==SCARLET else -7 if tone==CHARCOAL else 0)
        phase = uniform(0,TAU)
        def fabric(u,v):
            return (x+16.9*(u-.5)+1.35*sin(6.*v+phase)+3.2*end,
                    y-3.1*end+1.3*cos(13*u+2*v)+sin(v*7.+phase),
                    z-v*h+.65*sin(5*u+phase))
        skirt = surface('Team scarf',fabric,19,23,main,wrap=False,reverse=True)
        _bands(skirt,18,[(1,2,band),(3,6,band),(10,12,band),(15,16,band),(17,20,band)])
        cords = []
        for i in range(16):
            x0,y0,z0 = fabric(i/15,1)
            cords.append([(x0,y0,z0),(x0+.24,y0,z0-2),
                          (x0+uniform(-.76,.9),y0-.52,z0-uniform(4.3,7.5))])
        line('Fringe', cords, .285, trim if end else main, seg=2)


def _display_wall():
    iron = metal('iron')
    posts = timber('maple', True)
    block((0,5,170), (890,11,352), plain('302a29'))
    for x in (-421,-237,103,216,421):
        w = 21 if abs(x)>410 else 11
        block((x,-11,158), (w,26,321), posts, .72)
        block((x,-25,155), (w-3.6,3,300), timber('oak', True), .58)
    for i in range(35):
        mat = timber('walnut') if i<3 else plain('71675e')
        block((0,-1.72,4+i*8), (828,2.6,7.31), mat, .184)
        if 24<i<32:
            block((-67,-3.31,4+i*8), (329,.96,7.31),
                  plain('ac2228' if i in (26,29) else 'e9ddc5'), .19)
    for x,w in ((-326,168),(-66,330),(159,102),(316,190)):
        block((x,-19,269), (w,38,6.3), timber('maple'), .58)
        block((x,-6,277), (w,9,12.6), timber('oak'), .54)
        block((x,-36,265.8), (w,1.77,1.33), iron, .11)
        block((x,-38,265), (w-6,.97,.85), bright('ffdfa9',2.17), .26)
        for side in (-1, 1):
            dx=x+side*(w/2-3.68)
            block((dx,-10,264.7),(2.8,15,2.18),iron,.23)
            rod((dx,-4.1,249),(dx,-28.2,265),1.158,iron,sides=7)
        block((x,-19,38), (w,45,76), timber('ebonized'), .94)
        block((x,-24,77.4), (w,50,4.13), timber('maple'), .48)
        n=round(w/51)
        for k in range(n):
            a=x+(k-(n-1)*.5)*w/n
            block((a,-42,39), (w/n-1.,3,65), timber('walnut',True), .86)
            cylinder(a,-44.7,61,1.6,3,iron,axis='y',edge=.36)
    # The brims overlap the leading shelf edges, turned toward the aisle.
    for i,tones in enumerate(((ASH, RED, RED, INK, IVORY, CLARET),
                             (WHITE, WHITE, SCARLET, RED, ASH, INK),
                             (CHARCOAL, SCARLET, IVORY, IVORY, PINE, GOLD),
                             (RED, RED, WHITE, WHITE, INK, ASH),
                             (ASH, IVORY, RED, RED, RED, ASH))):
        z=98+23.7*i
        block((-326,-16.8,z),(168,27,2.38),timber('oak'),.39)
        for j,tone in enumerate(tones):
            angle = (.894 if i in (1, 3) else -.931)+uniform(-.164,.167)
            _cap(-391+26*j,-22.85,z+2.06,tone,
                 choice([tone, tone, SCARLET, INK]),angle,-.081,1.07)
    for j,tone in enumerate((SCARLET,IVORY,RED,CHARCOAL,ASH,SCARLET)):
        _knit_hat(-391+26*j,-17.5,220.7,tone,
                  IVORY if j%2==0 else SCARLET, tone)
    block((-326,-16.8,219.7),(168,27,2.4),timber('maple'),.39)
    cylinder(159,-20,247,1.79,103,metal('steel'),axis='x',edge=.42)
    for k,tone in enumerate((SCARLET, IVORY, CHARCOAL, RED)):
        _scarf(120+24*k,-23.2,248,tone, IVORY if k in (0,2) else SCARLET)
    for i in range(3):
        z=85+i*26.4
        block((159,-23,z),(101,41,2.4),timber('maple'),.37)
        for j,tone in enumerate((ASH, RED, IVORY)):
            _stack(125+34*j,-21,z+1.3,[tone]*int(uniform(3.1,5.75)),31.2,4.48)

    # Pegs give each garment a little stand-off from the back wall.
    shirts = [(-190,SCARLET,WHITE,'hockey'),(-107,IVORY,RED,'varsity'),
              (-25,RED,WHITE,'hood'),(56,ASH,SCARLET,'football'),
              (270,PINE,GOLD,'crew'),(360,SCARLET,IVORY,'football')]
    for i,(x,tone,trim,style) in enumerate(shirts):
        for tier in range(2):
            z = 254.5-tier*90.8 + (1.7,-4.8,1.0,-3.9,1.8,-.9)[i]
            cylinder(x,-25.1,z,1.39,44,metal('nickel'),axis='y',edge=.36)
            cylinder(x,-46.64,z+.28,2.31,1.3,metal('steel'),axis='y',edge=.26)
            if tier:
                tone, trim = trim, tone
                style = ('tee','hood','rugby','crew','rugby','varsity')[i]
                if i == 2:
                    tone,trim = CHARCOAL,IVORY
            size = (1.008,.932,1.014,.912,.968,.982)[i] if not tier else .934
            _garment(x,-42.8,z,tone,trim,style,size,uniform(-.126,.163))
    for x in (-327,-150,28,171,303):
        area('Warm display wash',(x-53,-92,271),(x+8,-18,193),(49,19),8.7,'ffdfae')


def _rack(x,y,z,angle,tones,accent,style):
    """A run of hangers extends back from the featured colour."""
    a,b = -sin(angle), cos(angle)
    span = len(tones)*6.51+7.
    mid = span*.54
    iron = metal('iron')
    rod((x-a*4,y-b*4,z),(x+a*span,y+b*span,z),1.29,metal('steel'),sides=12)
    oval('Rail stop',(x-a*4,y-b*4,z+.364),1.824,metal('zinc'),res=12)
    # An end bracket on the rear of the rack clears the shoulders.
    post = x+a*span, y+b*span
    block((*post,z/2),(3.51,3.51,z),iron,.491)
    centre = x+a*mid,y+b*mid
    block((*centre,7.82),(47.5,span+6,8.21),timber('oak'),1.21,rot=(0,0,angle))
    block((*centre,3.6),(48.2,span+7,4.88),iron,.72,rot=(0,0,angle))
    for i,tone in enumerate(tones):
        step = i*6.51
        yaw = angle+uniform(-.066,.055)
        sizing = uniform(.911, .989) if i else 1.039
        if i>0 and tones[i-1]!=tone:
            # A small unmarked size divider separates two runs of stock.
            block((x+a*(step-3.6),y+b*(step-3.6),z+1.75),(6.49,.78,6.49),
                  plain('e4dcc4'),.39,rot=(0,.046,angle))
        _garment(x+a*step,y+b*step,z,tone,accent,style,sizing,yaw,stock=i>0)


def _table(x,y,wide,high,piles,hats):
    """Thick maple tiers and hand-folded shirts under the front light."""
    steel = metal('dark')
    for s in (-1,1):
        for v in (-1,1):
            block((x+s*(wide/2-5),y+v*22,high*.5),(3.6,3.6,high),steel,.34)
    for z in (high,high-32.6):
        block((x,y,z-4.56),(wide-2,53,3.8),steel,.73)
        block((x,y,z-1.8),(wide,54,3.6),timber('maple'),.72)
        n=len(piles)
        for i,(tone,count) in enumerate(piles):
            loc = x+(i-(n-1)*.5)*(wide-6)/n
            if z<high:
                _stack(loc,y-5.52,z,[piles[i-1][0]]*5,width=wide/n-5)
                continue
            top = _stack(loc,y-6,z,[tone]*count, width=wide/n-5,thick=4.39)
            if i in hats:
                _cap(loc,y-7.41,top+2.06,hats[i],tone,
                     .92 if i else -1.02, -.106, 1.12)


def _overhead():
    dark, steel = metal('iron'), metal('dark')
    block((0,-1.21,312.8), (884,11,60.1),timber('ebonized'))
    cylinder(0,-33.28,322.37,16.3,890,steel,axis='x')
    for x in range(-390,418,91):
        ring('Duct seam', (x,-33.28,322.37),16.3,.69,dark,rot=(0,pi/2,0),sides=5)
    block((0,-118,304),(852,3.6,3.73),dark,.337)
    for i,x in enumerate((-352,-282,-173,-106,46,89,208,287,340)):
        cylinder(x,-118,298,1.16,11.9,steel,res=10)
        angle = (-.29 if i%2 else .326)
        body = group('Track spot',(x,-118,288),(-.39,angle,0))
        cylinder(0,0,0,5.18,12.83,dark,edge=.43,parent=body)
        cylinder(0,0,-6.49,4.3,.88,bright('ffe6c8',5.85),edge=.23,parent=body)
        ring('Retainer',(0,0,-6.74),4.79,.49,steel,seg=20,sides=5,parent=body)


def build():
    """Set up with window_stage.setup(width, samples, 52744) first."""
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.131
    bpy.context.scene.view_settings.exposure=-.165
    bounce(.361)
    _display_wall()
    _overhead()
    _rack(-345,-191,143,-.951,[SCARLET]*5+[ASH]*4,IVORY,'tee')
    _rack(-210,-242,155,.934,[IVORY]*4+[RED]*5,SCARLET,'football')
    _rack(-143,-151,156,-.811,[ASH]*4+[IVORY]*5,IVORY,'hood')
    _rack(-39,-234,176,.427,[SCARLET]*5+[CLARET]*4,IVORY,'varsity')
    _rack(75,-164,164,-.948,[IVORY]*4+[SCARLET]*6,SCARLET,'crew')
    _rack(258,-171,164,.869,[RED]*4+[IVORY]*4,WHITE,'football')
    _rack(366,-204,165,.736,[RED]*5+[ASH]*4,IVORY,'hood')
    _table(-336,-304,155,83,[(RED,4),(IVORY,5),(ASH,5),(SCARLET,3)],
           {0:IVORY, 3:SCARLET})
    _table(152,-265,174,87,[(RED,4),(ASH,6),(WHITE,4),(SCARLET,5),(IVORY,3)],
           {0:IVORY,2:SCARLET})
    _rack(-121,-309,121,-1.088,[RED]*4+[CLARET]*2+[ASH]*3,IVORY,'tee')
    _rack(17,-349,130,.697,[IVORY]*4+[ASH]*4,SCARLET,'rugby')
    area('Left table',(-387,-347,161),(-302,-299,92),(44,25),8.54,'ffdcac')
    area('Window spots',(-179,-356,207),(-156,-239,99),(69,23),13.2,'ffe5c8')
    area('Front display',(43,-303,191),(-61,-228,107),(61,24),14.4,'fff0de')
    area('Right table',(146,-318,219),(234,-233,114),(81,29),16.03,'ffdfbd')
    area('Front row',(-46,-392,143),(20,-338,93),(52,24),9.86,'ffeecf')
    area('Backlight',(321,-274,209),(366,-206,133),(41,24),6.62,'ffe7ce')
