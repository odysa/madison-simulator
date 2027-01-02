"""Original State Street interiors for the Gilman corner, in centimetres."""
from math import atan2
from window_stage import (TAU, area, block, bpy, choice, col, cylinder, cos,
                          cloud, geometry, group, lathe, line, material, n, new,
                          oval, pi, plug, ramp, randint, relief, ring, rod,
                          saved, shader, sin, surface, tube, uniform)
from window_fixtures import (bounce, bright, crock, metal, plain,
                             porcelain, timber, vent)


def _pane():
    """Thin coated display glass with grazing-angle reflections."""
    def make():
        m = material('Case reflection', 'd7edf1', .107, coat=.241)
        t, _ = shader(m)
        edge = new(t, 'Fresnel')
        edge.inputs[0].default_value = 1.32
        split = new(t, 'MixShader')
        through = new(t, 'BsdfTransparent')
        through.inputs[0].default_value = col('f1faf9')
        t.links.new(edge.outputs[0], split.inputs[0])
        t.links.new(through.outputs[0], split.inputs[1])
        t.links.new(t.nodes['Principled BSDF'].outputs[0], split.inputs[2])
        t.links.new(split.outputs[0], t.nodes['Material Output'].inputs[0])
        return m
    return saved('sweets window', make)


def _cup_stack(x, y, z, r, h, count, tone):
    rim = plain('fcf4e3', .488)
    t = z + h + (count-1)*1.22
    lathe('Nested paper cups', [(0,z),(.78*r,z),(r,z+h),(r,t),(0,t)],
          plain(tone, .528), pos=(x,y,0), resolution=19)
    for i in range(count):
        ring('Paper curl', (x, y, z+h+i*1.22), r, .254, rim, sides=5, seg=17)


def _pos(x, y, z):
    dark, band = plain('17181b',.317), metal('zinc')
    block((x,y,z+1.2),(31,25,2.4),band,1.11)
    block((x,y,z+8),(8,6.7,15),dark,.82)
    frame = group('Register swivel', (x,y,z+23), (.219,0,-.26))
    block((0,0,0),(39,3.92,25),dark,1.66,parent=frame)
    block((0,-1.9,-.22),(34.5,.39,20.3),plain('272d32',.184,coat=.65),.36,parent=frame)
    cylinder(0,-2.26,-11.1,.32,.2,bright('84ef9b',1.1),axis='y',parent=frame)
    line('Power cord',[(x,y,z+18),(x+4,y-7,z+12),(x+10,y-10,z+.5),
                       (x+15,y+4,z+.35),(x+32,y+6,z+.32)],.39,dark)
    block((x+32,y+6,z+4.2),(12,12,8.3),dark,.7)
    reader = group('Card reader',(x+32,y+4,z+11),(-.701,0,.065))
    block((0,0,0),(12.6,3.8,18.5),band,1.18,parent=reader)
    block((0,-2.02,3),(10.4,.4,9.1),plain('56859d',.2,emit=.5),.2,parent=reader)
    for i in range(4):
        for j in range(3):
            block((-3.7+2.46*i,-2.13,-3.18-1.96*j),(1.98,.63,1.44),
                  dark if i<3 else plain('6daf8a' if j==0 else 'c46152'),.25,parent=reader)


def _foil(x, y, z, width, tone, top='fcf4ed'):
    # A blank price card held by a sprung clip.
    block((x,y,z),(width,.58,5.6),plain(tone),.23)
    block((x,y-.322,z+2),(width-.35,.13,1.49),plain(top))
    block((x,y-.356,z-2.42),(width+1,.68,.96),metal('steel'),.174)


def _duct(height, color):
    cylinder(0,-33,height,20.25,910,plain(color,.433),axis='x',res=44)
    for x in range(-390,411,131):
        cylinder(x,-33,height,20.72,1.76,metal('steel'),axis='x',res=44,edge=.407)
    for x in (-259,117,326):
        vent(x,-53.16,height,48,15,5)


def _disc(x,y,z,r):
    """Rolled chrome rings, opal lens and the suspended yoke."""
    plate, wire = metal('nickel'),metal('zinc')
    for dx in (-r*.68,r*.68):
        rod((x+dx,y,z+3.2),(x+dx*.47,y,z+27),.197,wire,sides=6)
        rod((x+dx*.47,y,z+27),(x+dx*.47,y,353),.193,wire,sides=6)
    cylinder(x,y,(z+358)/2,.733,358-z,plate,res=12)
    cylinder(x,y,z+8.2,4.68,10.77,metal('steel'),edge=1.3)
    head = group('Opal suspension',(x,y,z),(.126,0,0))
    for h,rad in ((-2.1,r),(.73,r+.36),(3.5,r+.21)):
        ring('Chrome',(0,0,h),rad,1.047,plate,seg=47,sides=10,parent=head)
    for i in range(7):
        a=i*TAU/7
        cylinder((r-1)*cos(a),(r-1)*sin(a),.68,.39,7.41,wire,res=8,parent=head)
    oval('Diffuser',(0,0,.3),(r-1.66,r-1.66,5.48),bright('fff4d8',4.61),
         res=38,parent=head)
    area('Case pendant',(x,y,z-8),(x,y+49,z-101),(r*1.67,r*1.48),16.5,'ffe5c0')


def _sprinkles(x0,x1,z0,z1,count):
    for i in range(count):
        x=uniform(x0,x1)
        z=uniform(z0,z1)
        a=uniform(.17,pi-.18)
        dx,dz=5.8*cos(a),5.8*sin(a)
        shade=plain(choice(['c80e6a','39b4be','357fc2','ffbc48','f66a6d','ebf6ef']))
        rod((x-dx,-.55,z-dz),(x+dx,-.55,z+dz),1.38,shade,sides=10)
        for sign in (-1,1):
            oval('Rounded dash',(x+sign*dx,-.55,z+sign*dz),1.37,shade,res=10)


def _dairy_wall():
    mint = material('Mint plaster','6acfc8',.742,bump=(.93,.051))
    dark = plain('15444a')
    pink = plain('d00568',.298,coat=.176)
    block((0,2.1,170),(932,4.2,355),mint)
    for side in (-1,1):
        block((side*419,-21,170),(13.1,46,349),dark,.791)
        block((side*421,-44,170),(9,2.2,349),metal('zinc'),.53)
        _sprinkles(side*300,side*393,152,276,24)
    for h in (153.9,275.3):
        block((0,-3,h),(825,5.3,4.21),pink,.47)
        block((0,-2.7,h-2.62),(825,4.7,1.03),plain('962553'),.28)
    _sprinkles(-292,-169,249,272,16)
    _sprinkles(-159,283,252,273,42)
    _duct(299.6,'f7f5ea')
    block((0,-35,50),(836,67,100),plain('b1d5c9'),.77)
    block((0,-34,101),(836,68,4.05),porcelain('f5efe8'),.611)
    block((0,-3.86,106.8),(816,7,9.2),metal('steel'),.51)
    # Staggered jamb and transom of the deeper prep area.
    block((-193,-5.64,114.5),(94,1.5,229),plain('173d41'),.12)
    block((-211,-8.7,155),(50,5,107),plain('396b6b'),.296)
    for dx in (-46,46):
        block((-193+dx,-10,115),(6,18,230),dark,.38)
        block((-193+dx,-19,116),(3,1.93,227),plain('719c94'),.42)
    block((-193,-10,228.5),(99,18,6.39),dark,.61)
    block((-190,-7,196),(75,7,3.39),metal('steel'),.16)
    cylinder(-173,-12,204,7.7,13.2,porcelain('ded2ae'),edge=.71)


def _neon_cone(x,y,z):
    # Pink light on a standoff above the prep bench, with a fresh, original
    # silhouette in place of the wall lettering in the shop.
    bent = [[(-16,1),(-10,-16),(0,-33),(10,-16),(16,1),(-16,1)],
            [(-12,0),(-4,-12),(5,-18)],[(12,0),(4,-12),(-5,-18)],
            [(-16,2),(-19,6),(-17,11),(-15,12),(-13,20),(-6,26),(3,27),
             (12,22),(15,13),(19,8),(16,2)]]
    for path in bent:
        pts=[(x+a,y+1.9,z+b) for a,b in path]
        line('Tube shadow',pts,1.32,plain('833f5b'),smooth=len(path)>7)
        pts=[(x+a,y,z+b) for a,b in path]
        line('Bent neon',pts,.886,bright('ff48aa',5.3),smooth=len(path)>7)
    area('Neon glow',(x,y+2.7,z),(x,0,z),(32,55),8.61,'ff65ad')


def _fountain(x,y,z):
    # Twin spindle mixer, polished cups and inlaid mixer noses.
    steel,black=metal('steel'),metal('iron')
    block((x,y,z+2.26),(43,23,4.51),steel,1.7)
    block((x,y+7.1,z+30.1),(38,6.22,53),black,1.52)
    for side in (-1,1):
        t=x+10.1*side
        cylinder(t,y-2,z+33,1.13,32,metal('nickel'),res=12)
        block((t,y,z+51.36),(16.42,21.76,16.34),steel,3.81)
        block((t,y-10.93,z+51.36),(7.82,1.47,5.88),black,.602)
        cylinder(t,y-12,z+51.36,.842,1.22,bright('eb9452',1.62),axis='y',res=9)
        crock((t,y-3,z+6),7.8,22.68,metal('nickel'),taper=.65)
        ring('Mixer cup rim',(t,y-3,z+28.68),7.8,.43,steel,seg=18,sides=6)


def _paper_sleeves(x,y,z):
    for i,shade in enumerate(('c82470','fdf1ec','88d8d5','db4383')):
        _cup_stack(x+i*13.6,y+uniform(-1,1),z,5.9,9.8,randint(7,19),shade)


def _syrups(x,y,z,number):
    for i in range(number):
        r=3.77
        h=uniform(19.6,24.7)
        ink=choice(['d3622d','86422b','a94f53','bba667','fcde92','7d5331'])
        px=x+i*9.5
        lathe('Sundae syrup',[(0,0),(r,0),(r,h-4),(r-.6,h-2),(2,h),(2,h+2)],
              plain(ink,.238,coat=.383),resolution=14,pos=(px,y,z))
        cylinder(px,y,z+h+2,2,3.13,plain('f3efdd'),res=12,edge=.26)
        cylinder(px,y,z+9,r+.091,8.71,plain('e3d9b7'),res=14)
        cylinder(px,y,z+h+5,.69,5.73,plain('eceae1'),res=9)
        block((px+1.43,y,z+h+8.17),(6.97,1.9,1.58),plain('271f20'),.36)


def _jar(x,y,z,r,h,tone,fill=.68):
    """Clear rolled rim, separate fill and aluminium lid."""
    lathe('Topping jar',[(0,.101),(r-.82,.1),(r,.74),(r,h-3.2),(r-.65,h-1.1),
                         (r-.7,h),(r-1.29,h),(r-.46,h-4),(r-.46,1),(0,1)],
          _pane(),pos=(x,y,z),resolution=21)
    mixin=saved(('jar',tone),lambda: material('Toppings',tone,.557,bump=(1.83,.188)))
    cylinder(x,y,z+1+h*fill*.5,r-.63,h*fill,mixin,res=17,edge=.66)
    cylinder(x,y,z+h,r-.38,2.16,metal('steel'),res=21,edge=.49)
    ring('Foot',(x,y,z+.64),r-.18,.441,metal('nickel'),sides=6,seg=22)
    block((x,y-r-.061,z+7.27),(8.7,.176,4.32),plain('2c3135'),.137)


def _waffles(x,y,z,count=6):
    """Inverted stack of tapered cones with raised waffle ribs."""
    wafer=plain('bd7133',.59)
    rib=plain('e6a653',.55)
    for i in range(count):
        high=z+i*2.78
        lathe('Wafer',[(.001,0),(5.5,0),(5.57,.34),(.209,16.89),(.001,16.99)],
              wafer,resolution=21,pos=(x,y,high))
        ring('Cone rim',(x,y,high+.18),5.49,.197,rib,sides=5,seg=20)
    # Only the outermost cone exposes its full pattern.
    paths=[]
    for i in range(12):
        for s in (-1,1):
            path=[]
            for k in range(10):
                t=k/10.
                a=i*TAU/12+s*3.22*t
                r=5.679-5.51*t
                path.append((x+r*cos(a),y+r*sin(a),high+.13+16.84*t))
            paths.append(path)
    line('Waffle ribs',paths,.146,rib,smooth=False)


def _cone_box(x,y,z,width=61):
    frame=metal('steel')
    block((x,y,z+1.27),(width,19.6,2.54),frame,.46)
    block((x,y,z+36.7),(width,19.6,1.82),frame,.42)
    for dx in (-1,1):
        block((x+dx*(width/2-.53),y,z+19.12),(.94,18.68,34),frame,.28)
    block((x,y-9.72,z+19),(width,.37,34.48),_pane())
    for i in range(5):
        _waffles(x+(i-2)*11.51,y,z+2.54,randint(3,7))


# Base color, darker swirl and inclusion for each flavor.
_ICE = [('f2d896','dfad57','8a492b'), ('69331c','21131a','341c17'),
        ('f58697','d33667','992b3e'), ('8ad6ab','439879','432521'),
        ('72cbe1','2495c1','fbdee4'), ('f8d584','eaa14d','ac692f'),
        ('eae4ce','997666','41241c'), ('bb84c7','613678','512a55'),
        ('dcc3a9','946135','613122'), ('f7ebd4','d7c4ab','fff3eb')]


def _pan(x,y,z,width,flavor):
    light, dark, inclusion = _ICE[flavor]
    def make():
        base=material('Ripple ice cream',light,.48,coat=.062)
        t,p=shader(base)
        waves=cloud(t,(.23,.16,.36),2,.478,.543)
        plug(t,ramp(t,waves,[(.18,dark),(.445,light),(.573,light),(.662,dark),(.84,light)]),
             p['Base Color'])
        plug(t,relief(t,cloud(t,.71,3),.174),p['Normal'])
        return base
    cream=saved(('ice',flavor),make)
    block((x,y,z+2.31),(width,22.5,4.62),metal('steel'),.81)
    block((x,y,z+4.6),(width+.64,23.7,1.21),metal('nickel'),.58)
    block((x,y,z+5.2),(width-1.37,21.39,2.28),cream,1.049)
    h=uniform(5.1,7.2)
    for dx in (-.26,.02,.25):
        px=x+dx*width
        def mound(a,b,c):
            q=n(a*.31,b*.19,c*.39)
            return (a,b,c+q*.77+sin(a*.883+b*.41)*.74)
        oval('Spade mark',(px,y-1.5,z+5.97),(width*.232,9.17,h*uniform(.79,1.19)),
             cream,shape=mound,res=20)
    for i in range(8):
        dx=uniform(-.326,.326)*width
        oval('Topping',(x+dx,y-uniform(5,9),z+uniform(6.72,9.83)),
             (uniform(.57,1.14),1,.673),plain(inclusion),res=8)


def _dip_case(x,width,offset):
    """Raked two-row display with a rolled curved guard and pink kick strip."""
    nickel,steel=metal('nickel'),metal('steel')
    pink=plain('d81268',.28,coat=.187)
    mint=plain('a3e6df',.362)
    block((x,-185,39),(width,83,78),mint,.719)
    block((x,-225.8,63.4),(width-1.76,3.9,21.3),pink,.732)
    for i,h in enumerate((47,51.3,54.1,70)):
        block((x,-227.91,h),(width-1.76,.41,.82+i*.55),
              plain(['ee86ad','f8ecdd','8b2e5b','fab6d0'][i]),.119)
    # Printed scoops barely showing above the kick plate. Match the mixed
    # sizes and wavy outlines of an uneven row of frozen flavors.
    for i in range(6):
        px=x+(i-2.5)*32.6
        r=22.8+2.41*sin(i*4.14+offset)
        z=12.4+6.17*sin(i*2.48+offset)
        tone=_ICE[(2*i+offset)%10]
        paint=saved(('print',tone),lambda: material('Ripple ink',list(tone),.542))
        def ripple(a,b,c):
            q=n(a*.184,c*.122,i*.863)*2.97
            return a+q,b,c+q
        oval('Scoop graphic',(px,-226.88-.61*(i%2),z),
             (r,1.47,r),paint,res=24,shape=ripple)
    block((x,-229.36,4.18),(width,3.37,8.33),metal('zinc'),.49)
    block((x,-187,77.95),(width,85,5.62),steel,1.)
    block((x,-224.84,81.2),(width-1,7.86,1.37),nickel,.36)
    block((x,-146,107),(width-3,4,56),plain('b4ced0'),.63)
    block((x,-168,89.21),(width-3,39,18.1),porcelain('eff8f2'),.33)
    lane=(width-8)/9.
    for row in range(2):
        for i in range(9):
            u=x+(i-4)*lane
            _pan(u,-207+row*31,80.85+17.37*row,lane-1.14,(i+row*3+offset)%10)
            if row:
                block((u,-203,129.16),(2.3,6.3,.844),steel,.229)
                _foil(u,-206.1,127.3,16.4,'c71666')
    def curve(t):
        a=t*1.24
        return -226.9+44.7*(1-cos(a)),81+52.9*sin(a)
    def sheet(u,v):
        y,z=curve(v)
        return x+(u-.5)*width,y,z
    surface('Curved anti-fog shield',sheet,2,22,_pane(),wrap=False)
    for s in (-1,1):
        pts=[(x+s*(width/2-1.4),*curve(i/22)) for i in range(23)]
        tube('Stainless arc',pts,1.81,steel,sides=12)
        tube('Outer trim',[(u,y-1.71,z+.26) for u,y,z in pts],.52,nickel,sides=8)
        block((x+s*(width/2-1.4),-176,106.32),(2.53,49,51.4),steel,.616)
    block((x,-174,132.72),(width,51.9,4),steel,1.068)
    block((x,-174,135.12),(width,51.9,1.28),porcelain('f4f3e9'),.49)
    cylinder(x,-200.91,132.3,1.42,width,nickel,axis='x')
    block((x,-192,130.54),(width-6,4,1.07),bright('e3ffff',3.1),.36)
    area('Case strip',(x,-192,129.2),(x,-196,89),(width-12,4),8.84,'e1f5ff')


def _cold_drinks(x,width):
    iron=metal('iron')
    block((x,-23,117),(width,44,228),iron,1.35)
    block((x,-47,217),(width-3,8,24),plain('ddd9c9',emit=.391),1.18)
    block((x,-47.5,118),(width-4,7,168),plain('2d373e'),.58)
    for k in range(4):
        z=117+21.4*k
        for j in range(7):
            u=x+width*(j-3)*.112
            tone=['aa7952','a35825','cea746','983835','9ed3d2','6b9270','b5b8b2'][j]
            cylinder(u,-58,z+8,4.04,16,plain(tone,.226,coat=.2),res=13,edge=.83)
            cylinder(u,-58,z+16,3.64,.57,metal('steel'),res=13)
            cylinder(u,-58,z+9.24,4.08,4.51,plain('e6e2d1' if k%2 else '3c6d69'),res=13)
        block((x,-57,z),(width-7,16,1.51),metal('steel'),.28)
    for s in (-1,1):
        block((x+s*(width/2-3),-57,119),(5.4,30,170),iron,.86)
    block((x,-64.48,118),(width-5,.66,166),_pane())
    cylinder(x+.374*width,-68,147,1.73,42,metal('steel'),edge=.519)
    area('Cooler light',(x,-67,202),(x,-60,142),(width-7,3.21),4.6,'c6eaff')


def _scoop_menu(x,y,z,w,which):
    # Original, unlettered product reliefs on backlit hanging boards.
    board=group('Hanging menu',(x,y,z),(-.076,0,.028 if which else -.05))
    block((0,0,0),(w,4.3,54.3),metal('iron'),1.05,parent=board)
    block((0,-2.2,0),(w-3,.46,51.4),plain('357c82' if which else '3e242e',emit=.172),
          .419,parent=board)
    for sign in (-1,1):
        cylinder(x+sign*14,y,.5*(z+343),.77,343-z,metal('zinc'),res=10)
    for j in range(3):
        px=(j-1)*w*.301
        tone=['e73f80','38847d','78442b'][j]
        if which:
            verts=[(px-7,-2.71,3),(px+7,-2.71,3),(px,-2.71,-16)]
            geometry('Cone icon',verts,[(0,2,1)],plain('cd873e'),parent=board)
        else:
            block((px,-2.81,-5.33),(12.93,1,17.2),plain(tone),1.,parent=board)
            block((px,-3.2,.12),(14.86,.78,2.55),plain('ffffff'),.43,parent=board)
            rod((px+3,-3,8),(px+6,-3,20),.838,plain('d43e76'),parent=board)
        for i in range(3):
            oval('Serving',(px+(i-1)*4.52,-3.3,6+(i%2)*4.21),(4.78,1.64,5.64),
                 plain(_ICE[(i+j*3+which)%10][0],emit=.33),res=16,parent=board)
        block((px,-3,-19),(13,.67,2.13),plain(tone),.39,parent=board)


def build_cream():
    """468 State. Mint wall, round pendants and paired dip freezers."""
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.161
    bpy.context.scene.view_settings.exposure=-.218
    bounce(.72)
    _dairy_wall()
    _cold_drinks(276,85)
    vent(276,-51.59,217,64,13,6)
    _neon_cone(-294,-14,199)
    _fountain(193,-42,103.03)
    _paper_sleeves(-331,-41,103.03)
    _paper_sleeves(-117,-42,103.03)
    _syrups(77,-42,103.03,9)
    block((15,-16,149),(231,24,3.8),metal('steel'),.56)
    for i in range(11):
        color=['de9865','e5d6a1','623529','c74d65','834724','98a784'][i%6]
        _jar(-80+i*18.9,-16,150.96,8.3,uniform(21,29),color,uniform(.42,.84))
    _scoop_menu(-82,-106,221,106,False)
    _scoop_menu(90,-109,225,108,True)
    for side in (-1,1):
        t=side*319
        block((t,-181,51.36),(211,83,102.72),plain('7ccbc9'),.84)
        block((t,-183,102.32),(211,86,5.52),porcelain('e3ede7'),1.18)
        for dx in (-69,69):
            block((t+dx,-223,57.72),(2.2,3.2,84.58),metal('steel'),.48)
    _pos(-295,-196,105.09)
    _syrups(237,-197,105.09,6)
    _paper_sleeves(303,-185,105.09)
    _paper_sleeves(-399,-175,105.09)
    for x,flavor in [(-106.58,0),(106.58,5)]:
        _dip_case(x,212.96,flavor)
    _cone_box(-130,-173,135.76)
    _cone_box(162,-173,135.76)
    _paper_sleeves(44,-176,135.76)
    # A darker open section beside the till, with a few bright metal holders.
    _cone_box(-361,-206,105.09)
    for side in (-1,1):
        for q in (-1,1):
            vent(319*side+42*q,-224,58,49,14,4)
    for i,color in enumerate(('ed4c88','69a69d','244c53')):
        x=-31+i*15.6
        crock((x,-181,135.76),6.56,12.62,porcelain(color))
        for j in range(8):
            px=x+uniform(-4,4)
            rod((px,-181,143),(px+uniform(-4,4),-181+uniform(-5,5),uniform(155,161)),
                .559,plain(choice(['d92f68','e9e4d3','f5aac7'])),sides=7)
    for x,y,z,r in [(-315,-121,244,24),(-181,-248,216,27),(-2,-201,249,24),
                    (184,-241,221,27),(322,-131,262,24)]:
        _disc(x,y,z,r)
    area('Mint cove',(-106,-87,269),(-31,-16,170),(267,32),19.5,'f9f6ee')
    area('Pickup wash',(174,-122,249),(133,-55,124),(116,49),14.1,'fff0dc')


# Base dough, toasted edge, chocolate or white chunk.
_DOUGH = [('d9994e','844421','321b16'), ('753624','3e1f1a','381c14'),
          ('e4b872','ad6129','f7ddb2'), ('a33427','741922','f7d6a7'),
          ('ca8040','a96030','e6b160'), ('52302a','40261f','edc695')]


def _cookie(x,y,z,style,r,angle=.907,yaw=0):
    """Raised chocolate chunks, scalloped rims and a slightly sunken middle."""
    dough, toast, chunk = _DOUGH[style]
    def baked():
        m=material('Baked crumb',dough,.658)
        t,p=shader(m)
        marbling=cloud(t,.47,3,.514,.076)
        plug(t,ramp(t,marbling,[(.17,toast),(.538,dough),(.76,dough),(.91,toast)]),
             p['Base Color'])
        plug(t,relief(t,cloud(t,1.91,2),.148,.703),p['Normal'])
        return m
    bake=saved(('baked',style),baked)
    turn=uniform(-pi,pi)
    pivot=group('Cookie',(x,y,z),(angle,0,yaw))
    def variation(rad,h,a,i):
        u=rad*(1+.047*sin(3*a+turn)+.043*cos(5*a-turn)+.019*cos(11*a))
        ripple=sin(a*3-1.4)*.063 + .18*n(.52*rad*cos(a),.46*rad*sin(a),turn)
        return u*cos(a),u*sin(a),h+ripple
    lathe('Cookie crust', [(0,-.89),(.81*r,-.91),(.96*r,-.69),(r,-.27),(r,.19),
                           (.94*r,.82),(.75*r,1.042),(.54*r,.97),(.23*r,1.086),(0,1.021)],
          bake, resolution=22, pos=(0,0,0), parent=pivot, warp=variation)
    # Combine all chips on a cookie into one mesh.
    vertices, faces = [], []
    for j in range(randint(8,13)):
        a=turn+j*2.399
        d=.22+.13*(j%5)
        u,v=d*r*cos(a),d*r*sin(a)
        s=uniform(.37,.84)
        base=len(vertices)
        top=uniform(1.18,1.64)
        for h,size in ((.62,s),(top-.164,s*.83),(top,s*.65)):
            for k in range(5):
                q=TAU*k/5+a
                vertices.append((u+size*cos(q),v+.74*size*sin(q),h+.076*sin(q)))
        for start in (base,base+5):
            for k in range(5):
                f,g=start+k,start+(k+1)%5
                faces.append((f,g,g+5,f+5))
        faces.append(tuple(range(base+10,base+15)))
    geometry('Chocolate chunks',vertices,faces,plain(chunk,.232,coat=.218),
             smooth=False, parent=pivot)


def _cookie_tray(x,y,z,w,style):
    frame=metal('steel')
    block((x,y,z),(w,27,2.15),frame,.399)
    block((x,y,z+1.6),(w-1.3,24.4,.741),plain('ddd1b2'),.235)
    # A bent ledge arrests the tilted sample cookies.
    block((x,y-10,z+2.05),(w-1.4,1.66,2.937),metal('zinc'),.346)
    for j in range(3):
        u=x+(j-1)*w*.314
        r=uniform(6.1,6.94)
        _cookie(u,y+5.4,z+3.57,style,r,.12,uniform(-.171,.161))
        _cookie(u+uniform(-.51,.61),y-4,z+7.77,style,r,uniform(.93,1.21),
                uniform(-.191,.211))


def _showcase(x,y,z,width,count):
    """Heated samples in a shallow three-tier countertop vitrine."""
    black,steel=metal('iron'),metal('steel')
    block((x,y,z+2.156),(width,51,4.3),black,.747)
    block((x,y+23,z+32.82),(width,2.31,56.4),plain('35232a'),.72)
    for s in (-1,1):
        dx=s*(width/2-1.66)
        block((x+dx,y,z+32),(2.67,47.72,62),steel,.872)
        block((x+dx,y-24.3,z+32),(2.93,2.61,62),black,.48)
    lane=(width-8)/count
    for row in range(3):
        h=z+row*18.64+4.637
        block((x,y,h),(width-4,46.7,1.12),metal('steel'),.222)
        block((x,y-22.74,h),(width-5,1.923,2.71),black,.373)
        for j in range(count):
            u=x+(j-(count-1)*.5)*lane
            _cookie_tray(u,y-4,h+1.551,lane-1.84,(row*2+j)%6)
            _foil(u,y-23.8,h,21.1,'544272','e5d5bd')
        area('Pastry warmer',(x,y-18.9,h+17.15),(x,y-6,h+6.6),
             (width-8,4.61),4.98,'ffda99')
    block((x,y-25,z+32.2),(width-4,.41,60),_pane())
    block((x,y,z+62.2),(width,52,4.33),black,.646)
    block((x,y-25.75,z+61),(width-3,1.14,.63),metal('nickel'),.166)
    block((x,y-24,z+59.7),(width-8,.9,.71),bright('ffe5bf',2.4),.16)


def _cartons(x,y,z,size,count):
    """Individual folded purple pickup boxes with raised lids and thumb notches."""
    for i in range(count):
        h=size*.141
        pivot=group('Takeaway carton',(x+uniform(-1.56,1.47),y,z+i*(h+.12)),
                    (0,0,uniform(-.109,.119)))
        purple=plain(choice(('483582','4c3a87','513782','3a2b70')),.62)
        block((0,0,h*.474),(size,.663*size,h*.948),purple,.29,parent=pivot)
        block((0,0,h-.409),(size+.413,size*.67,.83),
              plain('574188'),.28,parent=pivot)
        for s in (-1,1):
            block((s*size*.458,-.335*size,h*.476),(1.76,.27,h*.847),
                  plain('5b468f'),.083,parent=pivot)
        oval('Notch',(0,-.331*size,h-.91),(1.9,.262,.782),plain('281f3d'),
             res=9,parent=pivot)
        if i%3==1:
            block((.258*size,-.333*size,h*.512),(6.76,.29,h*.812),
                  plain('f1e4db'),.163,parent=pivot)


def _oven(x,y,z,w,h):
    """A split-door convection oven. Fan shields, baking rails and a pilot panel."""
    steel,black=metal('steel'),metal('iron')
    bronze=plain('68301d',.264,metal=.23,emit=.13)
    block((x,y,z),(w,41,h),steel,1.229)
    block((x-9,y-21,z),(w-23,6,h-7),black,.7)
    panel=x+.5*w-9
    block((panel,y-21,z),(13.8,5.98,h-9),plain('27242e'),.85)
    for i in range(2):
        k=z-13.9+i*10.5
        cylinder(panel,y-25,k,3.32,3.01,black,axis='y',edge=.61)
        cylinder(panel,y-26.77,k,2.41,1.57,steel,axis='y',edge=.34)
        block((panel+.36,y-27.48,k+1.24),(.53,.251,1.88),plain('2c191b'),.08)
    block((panel,y-24.12,z+13.72),(10.1,.9,6.6),plain('121820'),.34)
    for i in range(3):
        block((panel+(i-1)*2.25,y-24.61,z+13.9),(1.3,.49,2.63),
              bright('f55228',1.76),.21)
    for side in (-1,1):
        u=x-9+side*(w-23)*.245
        width=(w-25)*.5
        block((u,y-24,z),(width,3.95,h-7.97),metal('zinc'),.844)
        block((u,y-26,z),(width-6.5,2.3,h-15.8),bronze,.659)
        for r in (3.3,5.1,7,9,11.2):
            rim=ring('Rear fan vent',(u,y-27.58,z),r,.371,black,seg=24,sides=5)
            rim.rotation_euler[0]=pi/2
        for i in range(4):
            height=z-12.55+8.11*i
            block((u,y-30,height),(width-7.9,3.24,1.64),steel,.46)
            for j in range(3):
                oval('Oven batch',(u+(j-1)*9.09,y-29.77,height+1.89),
                     (4.41,2.1,1.652),plain('be7034',emit=.201),res=11)
        block((u,y-32,z),(width-6.5,.72,h-15.8),_pane())
        block((u,y-32.5,z+(h-18)*.5),(width-8,.63,.82),bright('ffad51',2.17),.153)
        handle=x-9+5.2*side
        for s in (-1,1):
            cylinder(handle,y-31,z+s*14.77,1.073,12.84,steel,axis='y',res=10)
        cylinder(handle,y-37,z,1.26,34.53,metal('nickel'),edge=.61)


def _kitchen(x):
    steel=metal('steel')
    for s in (-1,1):
        block((x+s*54,-31,88),(5,55,176),steel,.68)
    _oven(x,-21,130,113,58)
    _oven(x,-21,189.3,113,58)
    block((x,-31,226.7),(125,58,16.6),steel,1.21)
    vent(x,-60.6,226.7,104,12,5)
    block((x,-32,245.7),(128,49,23),metal('zinc'),1.1)
    # The canopy joins the overhead extraction line behind the front grille.
    block((x,-29,294),(89,38,85),metal('zinc'),.942)
    for side in (-1,1):
        block((x+side*41.9,-49.55,288),(2.76,3.77,61.4),steel,.642)
    for h in (267.7,301.1):
        block((x,-51,h),(91.33,5.41,3.66),steel,.492)
    vent(x,-50.66,284.3,65,16.87,6)
    for i in range(5):
        cylinder(x+20.7*(i-2),-61.6,241.3,1.24,2.3,metal('nickel'),axis='y',res=12)
    block((x,-59.4,244.64),(123.14,6.42,1.62),metal('dark'),.321)
    # Tray trolley alongside the oven, with a mixture of loaded and empty slots.
    for s in (-1,1):
        block((x+100+35*s,-47,112),(3,22,190),steel,.491)
    for j in range(8):
        k=118+12.33*j
        block((x+100,-47,k),(71,23,2.33),metal('zinc'),.521)
        if j in (2,5,7):
            continue
        block((x+100,-52,k+1.74),(65,16,1.6),steel,.48)
        for i in range(5):
            oval('Fresh tray',(x+100+(i-2)*12.4,-52,k+3.94),
                 (5.2,4.62,1.69),plain('bd7736' if j%2 else '703924'),res=12)


def _larder(x,w):
    wood=timber('oak')
    frame=timber('walnut',True)
    block((x,-3,169),(w,4,146),timber('ebonized'),.43)
    for side in (-1,1):
        block((x+(w-5)*.5*side,-21,169),(5,42,146),frame,.71)
    for i in range(4):
        z=98.35+i*45.3
        block((x,-23,z),(w+1.36,45,4.45),wood,.671)
        block((x,-44.2,z-.61),(w-2,2,.681),metal('brass'),.178)
        if i>0:
            block((x,-42,z-2.61),(w-9,2,.83),bright('ffe3b1',1.6))
            area('Shelf strip',(x,-39,z-4),(x,-17,z-36),(w-12,3.9),3.57,'ffddac')


def _lantern(x,y,z,diameter):
    """Hanging brass canopy and softly luminous ribbed globe."""
    brass=metal('brass')
    wire=metal('iron')
    r=.5*diameter
    cylinder(x,y,(358+z)/2,.771,358-z,wire,res=10)
    cylinder(x,y,z+r+3.7,4.51,9.43,brass,edge=1.269)
    cylinder(x,y,z+r-.83,6.41,3.89,brass,edge=.86)
    def flutes(u,v,h):
        a=.028*cos(28*atan2(u,v))
        return u*(1+a),v*(1+a),h
    oval('Fluted opal',(x,y,z),(r,r,r*1.07),plain('ffedd0',.35,emit=2.38),
         res=92,bands=24,shape=flutes)
    ring('Lamp band',(x,y,z),r+.153,.621,brass,seg=43,sides=7)
    lathe('Lamp cap',[(r,0),(r-.21,.91),(.879*r,.55*r),(.615*r,.91*r),
                       (.35*r,1.11*r),(.21*r,1.18*r)],metal('bronze'),
          resolution=43,pos=(x,y,z),thick=.319)
    area('Warm pool',(x,y,z-r-2),(x,y+43,116),(r*1.58,r*1.58),17.11,'ffd2a6')


def _pastry_wall():
    plaster=material('Blueberry plaster','403468',.713,bump=(.89,.061))
    trim=timber('walnut')
    block((0,2.1,171),(907,4.2,347),plaster)
    block((0,-42,343),(880,155,7),timber('ebonized'),.82)
    # Pilasters hide the meet when the plate is used behind adjacent panes.
    for side in (-1,1):
        block((side*420,-12,170),(14,28,355),timber('ebonized',True),.76)
    for i in range(-10,11):
        block((i*39.41,-1.6,272),(37.8,2.66,91),plain('392954'),.519)
    for z in (232,306):
        block((0,-5,z),(831,8.3,7.8),trim,.87)
        block((0,-5,z-5.4),(828,8.1,2.93),metal('brass'),.54)
    _duct(326,'262139')
    block((0,-36,50.4),(823,68,100.8),timber('ebonized'),.731)
    block((0,-37,101),(823,72,4.8),porcelain('d2c8b7'),.76)
    # A short tiled backsplash. Offset courses and independent glazes.
    for i in range(8):
        z=109.4+i*10.65
        for j in range(-5,6):
            x=275.43+j*24.9+(12.45 if i%2 else 0)
            block((x,-1.6,z),(24.57,2.43,10.48),
                  porcelain(choice(['b9bbb0','c1c5ba','d4d1cb','bababa'])),.49)
    block((290,-4.5,192.47),(245.31,9,4.3),trim,.47)
    block((290,-6,189.77),(245.31,8,.94),metal('brass'),.23)
    # Dark chamfered doors and a recessed pickup pass at the left.
    block((-308,-5,167),(151,8,134),plain('181625'),1.)
    for s in (-1,1):
        block((-308+s*74.5,-14,165),(7,22,137),trim,.88)
    block((-308,-14,231),(158,22,9),trim,.78)
    for i in range(2):
        k=125+47.2*i
        block((-308,-18,k),(146,34,4),timber('maple'),.41)
        _cartons(-347,-17,k+2,41,randint(2,5))
        _cartons(-300,-17,k+2,41,randint(1,6))
        _cartons(-258,-17,k+2,29,randint(2,6))
        area('Pickup light',(-309,-38,k+36),(-311,-12,k+8),(137,11),5.11,'ffd09c')


def _planetary(x,y,z):
    # Stand mixer with a lifting bowl and an off-centre planetary beater.
    pearl=plain('d0c5ad',.284,coat=.223)
    bowl=metal('nickel')
    dark=metal('dark')
    block((x,y,z+2.13),(53,33,4.26),dark,1.55)
    block((x-18.66,y+5.5,z+32.1),(16.22,20.3,56.8),pearl,4.34)
    block((x,y,z+58.3),(53.57,25.2,20.17),pearl,6.02)
    block((x,y-12.44,z+58.3),(43.29,1.41,3.47),dark,.51)
    cylinder(x+8,y,z+46.8,7.65,4.67,dark,edge=.66)
    cylinder(x+8,y,z+42,2.22,6.6,bowl)
    rod((x+8,y,z+43),(x+10,y,z+23),.94,bowl,sides=8)
    line('Dough hook',[(x+7,y,z+42),(x+3,y,z+38),(x+18,y,z+31),
                       (x+9,y,z+21)],1.23,bowl)
    cylinder(x+9,y,z+6,10.13,4.6,bowl,edge=.84)
    crock((x+9,y,z+8),17.55,23.7,bowl,taper=.528)
    ring('Bowl rim',(x+9,y,z+31.61),17.85,.779,bowl,seg=28,sides=7)
    cylinder(x-18.7,y-5.38,z+37.9,3.44,6.7,dark,axis='y',edge=.74)
    rod((x-18.7,y-8.63,z+37.9),(x-23.7,y-8.63,z+29.61),.89,bowl)
    oval('Speed lever',(x-23.7,y-8.63,z+29.61),1.91,dark,res=14)


def _bags(x,y,z):
    kraft=plain('b98347',.718)
    for k in range(3):
        u=x+8.31*k
        v=y-7.4*k
        h=33.9+k*4.38
        block((u,v,z+.5*h),(25.81,6.85,h),kraft,.631)
        block((u,v-2.75,z+h-.55),(25.82,1.8,3.33),plain('996a39'),.367)
        line('Paper loop',[(u-5.5,v,z+h-1),(u-4.16,v,z+h+9.7),(u+4.16,v,z+h+9.7),
                           (u+5.5,v,z+h-1)],.591,kraft)


def _counter():
    block((0,-182,44),(855,88,88),timber('walnut'),.84)
    for k in range(-5,6):
        x=k*77.2
        block((x,-226.9,47),(76.08,2.74,77.5),timber('oak',True),.43)
        block((x,-228.41,48),(70.61,2.5,71.17),plain('39265d'),.56)
        for i in range(-5,6):
            finish=timber('walnut',True) if k%3!=1 else plain('443369')
            block((x+i*6.2,-229.3,48),(4.89,2.79,70),finish,.51)
    for z,h in ((12.4,5.6),(82.7,3.38)):
        block((0,-230.65,z),(852,3,h),metal('brass'),.4)
    block((0,-185,89.2),(852,98,5.87),timber('maple'),1.1)
    block((0,-185,93.4),(852,98,2.53),porcelain('ece3d1'),.47)
    for dx in (-196,27,250):
        for side in (-1,1):
            cylinder(dx+side*72,-233,64,1.95,11,metal('zinc'),axis='y',res=12)
        cylinder(dx,-239.57,64,1.47,148,metal('brass'),axis='x',edge=.43)
    area('Toe kick',(0,-235.3,84.6),(0,-229.6,63),(832,3.42),3.43,'f9cfad')


def build_cookies():
    """Gilman bakery. Estimated equipment layout behind the purple awning."""
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.216
    bpy.context.scene.view_settings.exposure=-.136
    bounce(.597)
    _pastry_wall()
    _kitchen(-139)
    _larder(94,147)
    for k in range(3):
        x=46+46.3*k
        _cartons(x,-22,100.6,37.2,5+k)
        _cartons(x,-22,145.9,38.5,6-k)
    for k,shade in enumerate(('815235','b78342','724331','daaf74','945536','7f5b48','aa7945')):
        _jar(36+k*19.29,-24,191.2,8.651,uniform(24,30),shade,uniform(.4,.84))
    _cold_drinks(329,82)
    _syrups(177,-41,103.4,4)
    _planetary(240,-39,103.4)
    _counter()
    _showcase(-33,-191,94.7,204,4)
    _bags(-309,-189,94.68)
    _bags(381,-193,94.68)
    _pos(119,-195,94.67)
    _cartons(203,-192,94.69,48.3,4)
    _cartons(249,-193,94.69,34.4,2)
    _cartons(-192,-170,94.69,38.62,6)
    _cartons(-231,-184,94.69,33.63,4)
    # Paper hot-chocolate cups and a trio of ingredient jars.
    for i,tone in enumerate(('e8d8c7','624291','483771')):
        _cup_stack(-164+i*11,-204,94.69,4.513,12.741,randint(8,19),tone)
    for i,color in enumerate(('8d573b','dbb081','593524')):
        _jar(287+i*27.14,-181,94.69,11.7,uniform(26,37),color)
    for x,y,z,d in ((-296,-178,222,28),(-191,-226,256,30),(-48,-193,256,29),
                    (194,-215,210,33),(295,-242,241,28)):
        _lantern(x,y,z,d)
    for x in (-282,94,288):
        area('Twilight cove',(x,-39,294),(x,-5,251),(147,17),7.5,'c69cff')
    area('Bake bench',(-116,-119,239),(-76,-91,119),(164,36),19.33,'fed29a')
    area('Pick up',(188,-157,283),(139,-35,131),(152,47),13.64,'ffdfbc')
