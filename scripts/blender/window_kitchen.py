"""Warm pizza kitchen with cream tile, a red belt course and a steel deck oven."""
from window_fixtures import *


def stainless(style='brushed'):
    """Satin metal, small horizontal hairlines and a broad reflection falloff."""
    def make():
        finish = dict(brushed=.267, warm=.321, cold=.291, aged=.354)[style]
        m = material('Brushed nickel '+style, rough=finish, spec=.421, metal=.741)
        t, p = shader(m)
        source = new(t, 'TexCoord')
        x,y,z = axes(t,source.outputs['Generated'])
        brushed = cloud(t,(.051,.573,2.933), 3,.371,.116)
        diffuse = cloud(t,.038, 3,.537,.357)
        hue = add(t, mult(t, brushed, .246), mult(t, diffuse, .128))
        upper = mathnode(t, 'SINE', affine(t, add(t, z, mult(t, x, .186)), 5.18, -.397))
        tint_ = {'brushed': ['51565b','899391','c1c7c8','ecf1ed'],
                 'warm': ['594338','8e8072','c3bdb0','e3e5dc'],
                 'cold': ['394652','79858b','a1b1b6','dce3f1'],
                 'aged': ['433f3a','696861','959c9b','d6d2c1']}[style]
        shade = add(t, hue, affine(t, upper, .181, .294))
        pigment = ramp(t, shade, tint_)
        plug(t, pigment, p['Base Color'])
        plug(t, affine(t, diffuse, .099, finish-.051), p['Roughness'])
        plug(t, relief(t, brushed, .006, .427), p['Normal'])
        return m
    return saved(('stainless',style), make)


def oven_dial(x,y,z):
    black = plain('241e16')
    dial = plain('e5d8b9',.386,coat=.213)
    cylinder(x,y,z,6.231,3.07,metal('iron'),axis='y',res=36,edge=.524)
    cylinder(x,y-1.947,z,5.138,.932,dial,axis='y',res=35,edge=.129)
    ring('Trim',(x,y-2.34,z),5.419,.607,metal('nickel'),rot=(pi/2,0,0),seg=37,sides=7)
    for i in range(9):
        a = (i-4.)*.491
        block((x+3.841*sin(a),y-2.501,z+3.841*cos(a)),(.456,.346,1.446),
              black if i<=6 else plain('b91605'),rot=(0,a,0))
    theta = uniform(-.14,1.413)
    rod((x,y-2.817,z),(x+3.274*sin(theta),y-2.817,z+3.274*cos(theta)),.339,
        plain('ac1309'),sides=6)
    cylinder(x,y-2.941,z,.767,.317,black,axis='y',res=11)


def hearth(x, y, z, fire):
    """Refractory brick inside the oven and incandescent heating elements."""
    firelit = plain('983307',.683,emit=.908) if fire else plain('41301b',.727)
    soot = plain('352318')
    block((x,y+23.377,z),(162.5,4.,19.875),soot)
    for row in range(3):
        for col_ in range(10):
            a = x+(col_-4.5)*16.17 + row*1.276
            c = firelit if random()<.621 else plain('ba410a',.674,emit=.545) if fire else soot
            block((a,y+20.416,z+5.411*(row-1)),(15.819,2.381,5.163),c,.41)
    block((x,y+10.47,z-7.07),(162,23.261,1.21),plain('91441d',emit=.479 if fire else 0.))
    if fire:
        emitter = bright('ff861c',5.739)
        cylinder(x,y+15.432,z+6.048,.749,158.291,emitter,axis='x',res=12)
        area('Hot interior',(x,y+11.94,z+5.336),(x,y+14.,z-6.13),
             (133.2,5.381),2.723,'ff840f')
    for i in range(3):
        cx = x+(i-1)*49.1 + uniform(-3.7,2.8)
        r = uniform(16.128,20.719)
        if random()<.26:
            continue
        crust = plain('b95c0c' if fire else '774215',.543,emit=.271 if fire else .0)
        cylinder(cx,y+20.44,z-4.967,r,2.811,crust,edge=.913,res=31)
        cylinder(cx,y+20.711,z-5.998,r+1.138,.77,metal('iron'),res=31)
        for j in range(11):
            a = (j+.5)*pi/11
            px = cx+r*.831*cos(a)
            py = y+20.19-r*.911*sin(a)
            color = choice(['ce6014','ba3110','d8921a','e1a632'])
            oval('Topping',(px,py,z-3.57),(2.03,1.74,uniform(.61,1.833)),
                 plain(color,.409,emit=.147 if fire else 0.),res=9)


def door(z, fire, opened=False):
    face = stainless()
    edge = metal('nickel')
    dark = metal('iron')
    black = plain('181615')
    # Four shaped strips around the viewing slot leave the hearth open.
    x,y = -14.,-107.
    if opened:
        open_deck(x,y,z)
    else:
        block((x,y,z+16.71),(188.413,8.147,13.214),face,1.174)
        block((x,y,z-16.554),(188.413,8.147,12.951),face,1.111)
        for sign in (-1,1):
            block((x+sign*89.566,y,z),(9.457,8.073,22.876),face,.663)
        for sign in (-1,1):
            block((x,y-1.823,z+sign*9.628),(172.826,4.203,3.511),dark,.461)
            block((x,y-4.336,z+sign*10.866),(169.944,.731,.883),edge,.246)
            block((x+sign*82.577,y-1.816,z),(5.171,4.367,18.781),dark,.894)
        hearth(x,y-2.113,z,fire)
        # Slightly smoked glass in the three long oven doors.
        block((x,y-1.664,z),(161.422,.483,15.782),glass('flint'),.195)
        block((x,y-4.312,z+21.26),(184.16,.999,.747),metal('steel'),.269)
        for side in (-1,1):
            x1=x+side*74.682
            block((x1,y-6.267,z+16.879),(4.348,6.67,7.217),dark,.716)
            block((x1,y-11.436,z+16.346),(2.741,6.21,4.139),edge,.576)
            cylinder(x1,y-15.046,z+16.547,2.139,7.043,edge,axis='x',edge=.729,res=20)
            block((x+side*78.83,y-4.85,z-21.55),(9.821,3.378,3.029),dark,.588)
            cylinder(x+side*78.83,y-6.857,z-21.51,1.51,12.739,metal('steel'),axis='x',edge=.36)
        cylinder(x,y-14.833,z+16.597,1.943,146.643,black,axis='x',res=18,edge=.411)
        for a in range(-5,6):
            block((x+a*12.012,y-4.067,z-17.447),(9.947,.667,1.42),dark,.312)
    block((95.763,y-.292,z),(27.092,7.682,46.631),stainless('aged'),.627)
    block((95.638,y-4.126,z),(23.832,1.216,42.512),dark,.443)
    oven_dial(95.483,y-6.269,z+11.156)
    for side in (-1,1):
        u = 95.472+side*5.437
        cylinder(u,y-6.699,z-3.142,3.184,3.516,black,axis='y',res=15,edge=.361)
        block((u,y-8.874,z-3.128),(1.227,1.368,4.127),plain('c2bcad'),.279,
              rot=(0,side*uniform(.067,1.119),0))
        block((u,y-4.927,z-13.688),(6.771,1.341,4.619),black,.342)
        b = bright('ff390e',3.82) if fire else plain('460b03')
        block((u,y-5.716,z-13.688),(4.811,.713,2.914),b if side<0 else plain('b52714'),.218)


def oven():
    steel = stainless('aged')
    frame = metal('dark')
    # Shelf under the ovens with dark nested screens and raised feet.
    for x in (-104,104):
        for y in (-89,-22):
            block((x,y,28),(8.37,8.28,48.52),steel,.877)
            cylinder(x,y,3.375,4.935,6.71,frame,edge=.613)
    block((0,-52.,14.682),(220.171,93.811,4.741),steel,.834)
    for i in range(-1,2):
        for j in range((5,10,7)[i+1]):
            a = i*59.36+uniform(-.719,.764)
            cylinder(a,-68.117,18.32+j*2.081,25.31,1.874,frame,edge=.311,res=36)
            ring('Sheet pan roll',(a,-68.117,19.133+j*2.081),25.346,.23,
                 metal('steel'),seg=37,sides=6)
    # The chassis stops behind the hot chambers.
    block((0,-37.227,131.528),(227.,74.121,158.476),frame,1.551)
    for x in (-112,112):
        block((x,-54.757,132.821),(6.889,109.476,160.938),stainless('cold'),.847)
    for z in [54.,103.41,152.82,202.23]:
        block((0,-55.3,z),(228.12,109.81,3.463),steel,.961)
    block((0,-56.341,48.711),(229.,107.616,9.119),steel,.742)
    block((0,-54.719,211.317),(231.,109.929,16.727),steel,.899)
    for i in range(3):
        vent((i-1)*71.669,-110.276,210.391,62.283,10.117,rows=4)
    for i in range(3):
        door(78.772+i*49.411,i!=0,opened=i==1)


def hood():
    # Drawn steel chimney, angled baffles and return skirt.
    steel = stainless('brushed')
    zinc = metal('zinc')
    block((0,-36.381,325.733),(145.148,69.749,86.757),stainless('warm'),1.139)
    for i in (-1,0,1):
        block((i*69.73,-71.112,325.681),(1.36,2.111,86.131),metal('steel'),.322)
    for z in (302.1,333.86):
        block((0,-36.495,z),(147.339,72.81,2.134),metal('steel'),.529)
    peak = [(145.931,239.316,-141.272),(144.121,257.671,-139.071),
            (131.116,281.876,-94.138),(117.648,288.967,-76.218)]
    verts,faces=[],[]
    for w,z,y in peak:
        verts.extend([(-w,y,z),(w,y,z),(w,0,z),(-w,0,z)])
    for k in range(3):
        for i in range(4):
            a,b = k*4+i, k*4+(i+1)%4
            faces.append((a,b,b+4,a+4))
    faces += [(3,2,1,0),(12,13,14,15)]
    geometry('Extractor canopy',verts,faces,steel,smooth=False,bevel=1.791)
    for side in (-1,0,1):
        block((side*135.514,-141.13,248.413),(1.039,1.546,18.),zinc,.318)
        rod((side*135.514,-138.19,255.512),(side*128.772,-93.18,282.612),
            .648,metal('steel'))
    block((0,-73.253,238.531),(295.136,145.498,5.684),metal('dark'),.691)
    block((0,-144.928,239.611),(294.84,4.121,4.483),stainless('cold'),.458)
    for i in range(6):
        x=(i-2.5)*45.
        block((x,-142.03,248.081),(40.632,1.747,8.584),zinc,.382)
        for k in range(10):
            block((x+(k-4.5)*3.739,-143.361,248.028),(1.937,1.664,7.844),
                  metal('dark'),.387,rot=(0,.221,0))
        cylinder(x,-125.,235.163,6.778,1.986,metal('iron'),edge=.341)
        oval('Heat lamp',(x,-125.,234.141),(5.674,5.674,2.327),bright('ffe3a8',5.287),res=15)
    for x in (-87,87):
        area('Hood lighting',(x,-126.2,231.1),(x,-102.,177.148),
             (116.71,18.617),18.932,'ffdb97')


def pantry():
    steel = stainless()
    aged = stainless('aged')
    dark = metal('dark')
    for sign in (-1,1):
        cx = 271.441*sign
        # The steel rail and red belt continue through the wrap point.
        block((cx,-29.51,46.163),(311.69,55.,89.463),dark,1.431)
        block((cx,-39.67,9.449),(310.726,46.387,10.229),aged,.975)
        block((cx,-34.819,92.091),(311.419,68.171,5.227),steel,.782)
        block((cx,-69.067,89.167),(311.429,1.341,4.413),metal('dark'),.143)
        block((cx,-69.968,92.932),(311.47,1.631,2.627),metal('nickel'),.411)
        block((cx,-2.913,100.106),(311.087,4.531,12.235),aged,.738)
        for i in range(4):
            x = sign*(155.96+76.722*i)
            if (i==1 and sign==1) or (i==2 and sign<0):
                for j in range(3):
                    h=25.79+23.801*j
                    block((x,-58.231,h),(75.233,9.816,22.733),steel,.976)
                    block((x,-63.681,h+5.288),(58.832,2.723,6.845),dark,.721)
                    block((x,-65.432,h+7.219),(59.327,2.639,3.144),metal('steel'),.653)
            else:
                block((x,-58.751,57.681),(75.229,9.171,56.432),steel,.826)
                block((x,-62.147,19.997),(75.587,4.129,13.383),aged,.674)
                vent(x,-64.693,20.267,64.237,9.167,5)
                rail(x-29.373,x+29.373,-69.432,76.137,dark,1.683,6.123)
                for z in (42,72):
                    block((x+33.96*sign,-64.183,z),(3.256,2.816,6.47),aged,.418)
            if i==0:
                block((x,-66.,53.32),(20.22,4.191,7.699),dark,.377)
                for k in range(4):
                    cylinder(x-6.84+4.497*k,-68.731,53.31,.854,.447,
                             plain('95c139' if k<2 else 'bf180b',emit=.74),axis='y',res=9)
    # Uprights and service gaps at either end of the hot line.
    for sign in (-1,1):
        block((117.671*sign,-18.,175.788),(3.238,34.792,155.188),aged,.521)
        for i in range(2):
            cylinder(sign*(406.112+i*7.168),-4.51,225.221,1.88,242.442,
                     metal('zinc'),res=12)
        for z in (134.1,208.3,288.21):
            block((sign*409.632,-6.539,z),(13.172,6.435,3.321),aged,.872)
        block((sign*409.372,-10.648,197.691),(17.422,10.728,22.193),metal('steel'),1.114)
        for z in (193,202):
            cylinder(sign*409.25,-16.612,z,2.471,1.631,dark,axis='y',res=13)


def wall_shelf(x, z, width, watts=10.641):
    block((x,-23.826,z-2.691),(width,46.179,5.396),stainless('cold'),.621)
    block((x,-47.465,z-1.381),(width+1.173,1.957,3.226),metal('steel'),.436)
    block((x,-34.842,z-5.719),(width-9.93,5.681,1.48),bright('ffde98',4.349),.439)
    for m in (-.426,.023,.426):
        a = x+m*width
        block((a,-3.391,z-14.132),(5.941,5.111,24.769),metal('dark'),.346)
        rod((a,-5.271,z-23.233),(a,-34.,z-6.879),1.429,metal('steel'))
        for h in (z-23.,z-13.):
            cylinder(a,-6.233,h,.83,1.443,metal('nickel'),res=10,axis='y')
    area('Work light',(x,-33.817,z-7.391),(x,-21.,z-51.341),
         (width-12.,12.176),watts,'ffdf9e')


def carton(kind):
    def make():
        shades = (['a26238','bf8954','d6a66d'] if kind=='kraft' else
                  ['b8a382','e2cc9e','f3ebce'])
        m = material('Corrugated board', rough=.701,spec=.238)
        tree,p = shader(m)
        paper = cloud(tree,1.147,3,.531)
        plug(tree,ramp(tree,paper,shades),p['Base Color'])
        plug(tree,relief(tree,paper,.041,.493),p['Normal'])
        return m
    return saved(('takeout box',kind), make)


def stack(x,y,z,count,size=39.,kind='paper',band=True):
    tan = carton(kind)
    edge = plain('b5773d' if kind=='kraft' else 'b59973',.613)
    trim = plain('b12617' if kind=='paper' else '862318',.612)
    port = plain('35180a')
    for k in range(count):
        offset = .714*sin(k*.623)
        high = 4.536
        phi = .033*sin(.238*k) + uniform(-.082,.091)
        root = group('Takeout carton',(x+offset+uniform(-.423,.619),y+uniform(-.683,.753),z+high*k),
                     (0,0,phi))
        block((0,0,2.098),(size,size,4.127),tan,.177,parent=root)
        block((0,0,4.179),(size+.531,size+.597,.661),tan,.123,parent=root)
        block((0,-size*.5-.244,3.711),(size+.579,.611,1.158),edge,.104,parent=root)
        if band:
            block((0,-size*.5-.398,3.825),(size+.491,.543,.853),trim,.076,parent=root)
            for s in (-1,1):
                block((s*(size*.5+.298),0,3.655),(.529,size+.412,1.221),trim,.04,parent=root)
        for s in (-1,1):
            block((s*size*.361,-size*.5-.159,1.899),(2.951,.521,.93),port,.181,parent=root)
        block((0,-size*.5-.488,2.218),(size*.217,.417,1.991),tan,.132,parent=root)
        if band:
            block((0,-size*.5-.692,2.348),(size*.19,.26,.781),trim,.082,parent=root)


def tins(pos, tint='ab170c', rows=1):
    x,y,z = pos
    for i in range(rows):
        axis = z+8.327 + 16.939*i
        cylinder(x,y,axis,7.409,16.421,metal('steel'),res=20,edge=.261)
        cylinder(x,y,axis,7.482,14.116,plain(tint,.551),res=20)
        for s in (-1,1):
            cylinder(x,y,axis+5.779*s,7.615,.754,plain('e7c477'),res=20)
            ring('Can end',(x,y,axis+8.07*s),7.515,.391,metal('nickel'),seg=20,sides=6)
        cylinder(x,y,axis+1.113,7.619,3.042,plain('eac689'),res=20)
        cylinder(x,y,axis-1.412,7.619,.694,plain('eac689'),res=20)
        cylinder(x,y,axis-3.78,7.614,.942,plain('753a21'),res=20)


def plate_stack(x,y,z, layers, radius=14.,dark=False):
    ware = porcelain('f5efcd') if not dark else metal('dark')
    for i in range(layers):
        a = x + uniform(-.523,.447)
        r = radius * uniform(.988,1.011)
        profile = [(0,.24),(.46*r,.123),(.577*r,.88),(.87*r,1.773),
                   (r,3.134),(r-.031,3.677),(.937*r,3.795),
                   (.727*r,2.185),(.641*r,1.463),(.01,1.351)]
        lathe('Plates',profile,ware,resolution=26,pos=(a,y,z+i*2.251))


def squeeze(x,y,z,c):
    shape = [(0,0),(3.107,0),(3.662,.44),(3.864,1.821),(3.862,17.711),
             (3.351,18.423),(1.671,19.073),(1.733,20.328),(.017,20.33)]
    m = plain(c,.384,coat=.18)
    lathe('Squeeze bottle',shape,m,resolution=17,pos=(x,y,z))
    cylinder(x,y,z+20.621,2.566,2.723,plain('f7e8c6'),res=18,edge=.261)
    lathe('Nozzle',[(1.118,0),(.421,4.763),(.478,5.178),(.112,5.189)],
          m,resolution=12,pos=(x,y,z+21.63))


def mixer(x,y,z):
    """Cast red mixer with a steel lift bowl and visible spiral dough hook."""
    h=group('Planetary mixer',(x,y,z))
    red=plain('b11711',.264,coat=.317)
    iron=metal('iron')
    bright_=metal('nickel')
    block((0,0,3.274),(56.,36.,6.548),red,2.841,parent=h,steps=6)
    for dx in (-22.,22.):
        cylinder(dx,-11.4,1.341,3.714,2.416,iron,parent=h,edge=.725)
    block((-18.7,6.241,31.376),(16.9,22.181,56.271),red,6.347,parent=h,steps=6)
    block((-3.411,0,54.345),(52.773,27.9,21.641),red,8.039,parent=h,steps=8)
    cylinder(18.774,0,54.576,10.383,13.417,red,parent=h,res=30,axis='x',edge=1.771)
    cylinder(24.731,0,54.576,7.741,4.611,bright_,parent=h,axis='x',edge=1.241)
    block((-3.31,-13.838,53.3),(41.41,1.928,4.738),metal('steel'),.473,parent=h)
    cylinder(-17,-15.224,53.48,3.451,2.844,iron,axis='y',parent=h,edge=.44)
    block((-17,-16.776,53.481),(1.468,.927,4.926),metal('steel'),.147,rot=(0,-.644,0),parent=h)
    cylinder(8.21,0,44.479,9.333,8.183,iron,parent=h,edge=.761)
    cylinder(8.21,0,39.927,7.752,4.786,bright_,parent=h,edge=.947)
    line('Dough hook',[(8.21,0,40.),(8.21,0,35.),(12.426,-4.,30.72),
                       (8.46,-8.75,24.328),(7.,-7.,19.)],1.536,bright_,parent=h)
    lathe('Mixing bowl',[(.01,.001),(8.371,.003),(11.374,1.891),(13.738,5.141),
                         (16.927,12.667),(18.123,21.24),(18.818,22.83),(17.933,23.71),
                         (17.,21.),(16.,13.),(11.,3.),(.001,2.74)],
          stainless(),resolution=42,pos=(8.,-1.31,6.176),parent=h)
    ring('Lip',(8.,-1.31,29.726),18.772,.913,bright_,parent=h)
    line('Bowl handle',[(24.,-8.,25.),(30.01,-7.,24.),(30.,-7.,18.),(23.,-8.,16.)],
         .981,bright_,parent=h)
    block((-6.,-1.,11.938),(37.,6.117,3.127),iron,.717,parent=h)
    return h


def paddle(x,y,z, wide, tall, angle, shape='board'):
    """Flour boards with a router groove and a narrow hanging neck."""
    a=group('Peel',(x,y,z),(0,angle,0))
    surf=timber('maple' if shape=='board' else 'oak',True)
    edge=timber('oak',True)
    if shape=='board':
        block((0,0,tall*.5),(wide,4.29,tall),surf,1.878,parent=a,steps=4)
        block((0,-2.18,tall*.5),(wide-3.941,.48,tall-3.921),edge,.21,parent=a)
        block((0,-2.392,tall*.5),(wide-5.231,.373,tall-5.4),surf,.12,parent=a)
        neck=tall
    else:
        cylinder(0,0,wide*.51,wide*.5,3.941,surf,res=45,axis='y',edge=1.317,parent=a)
        ring('Routed finish',(0,-1.952,wide*.51),wide*.433,.246,edge,
             rot=(pi/2,0,0),seg=41,parent=a,sides=6)
        neck=wide*.918
    top=tall+12.
    if top>neck:
        block((0,0,.5*(neck+top)),(7.489,3.861,top-neck+3.349),surf,1.59,parent=a)
        cylinder(0,-2.041,top-.633,1.627,.452,plain('4c2c19'),res=16,
                 axis='y',parent=a)
        ring('Leather loop',(0,-2.59,top+1.571),3.272,.431,plain('5c361b'),
             rot=(pi/2,0,0),seg=17,sides=6,parent=a)
    return a


def skillet(x,y,z,r,tilt,style):
    m=metal(style)
    item=group('Hanging pan',(x,y,z),(0,tilt,0))
    reach=2.*r+24.
    center=-reach+r
    block((0,0,(center+r)*.5),(3.669,2.941,-center-r+6.443),metal('iron'),1.287,
          steps=4,parent=item)
    profile=[(0,0),(.588*r,0),(.713*r,.579),(.87*r,1.314),(r,6.471),
             (r-.721,6.77),(.833*r,2.178),(.517*r,1.186),(0,1.187)]
    lathe('Spun pan',profile,m,pos=(0,-1.23,center),rot=(-pi/2,0,0),resolution=38,
          parent=item)
    cylinder(0,-1.317,center,r*.704,.883,stainless('aged'),axis='y',res=36,
             edge=.494,parent=item)
    ring('Base seam',(0,-1.861,center),.621*r,.257,m,rot=(pi/2,0,0),seg=35,
         sides=5,parent=item)
    ring('Hook',(0,0,2.341),1.868,.501,metal('nickel'),rot=(pi/2,0,0),seg=12,
         sides=6,parent=item)


def food_warmers():
    def pizza(x,y,z,r,flavor):
        # The rear edge of each plate rests slightly higher on its display riser.
        base=metal('steel')
        cylinder(x,y,z+1.139,10.218,2.16,base,res=26,edge=.453)
        cylinder(x,y,z+12.1,3.171,22.541,base,edge=.604)
        item=group('Pizza by the slice',(x,y,z+22.446),(.392,0,.063))
        cylinder(0,0,0,r+1.61,1.61,metal('iron'),edge=.296,res=40,parent=item)
        ring('Aluminium tray',(0,0,.332),r+1.598,.569,metal('nickel'),
             seg=42,sides=6,parent=item)
        skin=material('Hot crust',['7a2f11','ce7324','ffc05f'],.521,bump=(1.2,.123))
        cheese=material('Bubbled cheese',['8c2104','c24d08','ec9e38','facc7b'],
                        .388,coat=.14,bump=(.947,.107))
        cylinder(0,0,1.921,r-.799,2.073,skin,res=47,edge=.739,parent=item)
        ring('Crust',(0,0,2.717),r-1.334,1.509,skin,seg=58,sides=9,parent=item)
        cylinder(0,0,3.273,r-2.411,1.431,cheese,res=48,edge=.49,parent=item)
        for i in range(54):
            a=uniform(-pi,pi)
            q=sqrt(random())*(r-5.)
            if flavor=='red':
                color=choice(['691403','a91c04','89210a','b92209'])
                cylinder(q*cos(a),q*sin(a),4.178,uniform(1.917,2.628),.692,
                         plain(color,.346),res=11,parent=item)
            else:
                color=choice(['eab448','d09620','ae410b','fff8ba','dda230'])
                oval('Bubbled top',(q*cos(a),q*sin(a),4.145),
                     (uniform(.941,2.147),1.384,.897),plain(color),res=8,parent=item)
        for j in range(32):
            a=uniform(-pi,pi)
            q=uniform(.37,1.)*(r-4.87)
            color=choice(['325409','536a0f','fff4bf','4e2008','c14f11'])
            oval('Fresh basil',(q*cos(a),q*sin(a),4.648),(.73,1.271,.612),
                 plain(color,.422),res=7,parent=item,rot=(0,.32,a))
        for j in range(4):
            a=j*.785+.129
            x,y=cos(a)*r,sin(a)*r
            rod((-x,-y,4.098),(x,y,4.098),.17,plain('9f4215'),sides=6,parent=item)
    for x,c in [(251.,'cheese'),(315.12,'red')]:
        pizza(x,-46.971,94.612,25.714,c)
    # Heated shelf with a line of small task bulbs.
    for x in (213.,353.):
        cylinder(x,-24.178,128.434,1.867,67.372,metal('nickel'),res=13)
    block((283.,-39.931,160.332),(149.218,49.639,6.317),metal('dark'),.913)
    block((283.,-65.274,160.127),(147.913,3.237,5.211),stainless('cold'),.472)
    for i in range(4):
        x=230.+35.*i
        oval('Hot lamp',(x,-49.417,156.747),(5.631,5.618,1.427),
             bright('ffe197',5.68),res=13)
    area('Pizza warmer',(283.,-52.,153.997),(283.,-42.,108.236),
         (128.,14.762),5.783,'ffd283')


def supplies():
    # Towers of folded cartons fill the upper and the lower packing shelves.
    wall_shelf(-273.41,234.418,274.132)
    wall_shelf(-278.,171.021,262.03)
    for i,(x,r) in enumerate([(-379.,12),(-333.2,9),(-288.9,15),
                              (-244.,14),(-197.71,9),(-155.361,13)]):
        stack(x,-27.68,234.517,r,39.258,'kraft' if i in (0,1,4) else 'paper',i!=1)
    stack(-372.1,-29.11,171.137,10,44.632,'paper')
    stack(-320.93,-28.76,171.137,6,41.362,'kraft',False)
    for i in range(3):
        plate_stack(-276.55+i*45.321,-26.23,171.184,[14,8,16][i],19.467,dark=(i==0))
    # Planetary mixer, conditioning bowls and boards occupy the prep counter.
    mixer(-175.342,-44.629,94.631)
    for i,x in enumerate([-267.624,-236.631,-315.3]):
        paddle(x,-12.541-i*5.32,94.773,38.381,49.479+uniform(-8.13,4.719),
               (i-1)*.108,'pizza' if i==1 else 'board')
    for i in range(3):
        x = -277.+35.172*i
        for j in range(i+2):
            lathe('Nested mixing bowl',[(0,.051),(7.43,.12),(11.833,3.764),
                  (14.148,10.873),(14.861,13.867),(15.227,14.31),
                  (14.612,14.974),(13.116,12.436),(.01,2.141)],
                  stainless(),pos=(x,-51.1,94.71+2.47*j),resolution=24)
    foliage(-364.332,-29.226,94.715,1.173,'a95128')
    for j in range(3):
        squeeze(-346. + j*10.482, -53.271, 94.73, ['bf1912','f2d489','704217'][j])
    # Pepper tins, bowls and bottles on the right hand shelf.
    wall_shelf(274.47,241.973,273.429)
    for i in range(5):
        tins((155.644+16.77*i,-31.273,242.097), 'a22114' if i<3 else '59713a',
             3 if i!=2 else 2)
    plate_stack(251.231,-24.36,242.083,11,15.845)
    for j in range(5):
        bottle(279.041+10.87*j,-17.74+uniform(-4.,4.),242.118,kind='wine',
               tone='wine' if j<3 else 'green',label='d5bf78')
    stack(372.12,-28.,242.04,9,41.358,'paper')
    # Cookware. The hook rail remains above the pass.
    rail(183.841,393.327,-11.231,222.142,metal('steel'),1.846,10.721,posts=4)
    for x,r,t,m in [(212.,13.61,-.141,'copper'),(250.,12.367,.093,'steel'),
                    (288.,16.582,-.073,'dark'),(333.,13.41,.198,'copper'),
                    (371.,14.793,-.198,'steel')]:
        skillet(x,-18.,219.888,r,t,m)
    paddle(153.27,-36.689,94.821,37.478,97.317,-.158,'pizza')
    paddle(186.774,-47.627,94.773,40.377,87.291,.081,'board')
    for i in range(4):
        squeeze(157.+10.4*i,-59.684,94.711,['ba160a','eebc52','e7d8c5','942713'][i])
    food_warmers()
    foliage(384.181,-34.246,94.622,1.327,'a86127')


def build():
    bounce(.762)
    ceramic_tiles()
    pantry()
    oven()
    hood()
    supplies()
    working_kitchen()
    for s in (-1,1):
        pendant(-257.1 if s<0 else 296.6,-186.,207.78,51.268,'9c1308',16.763)
        area('Warm pools',(s*192.,-114.,309.),(s*205.,-26.,253.43),
             (117.,34.),15.711,'ffca81')
    bpy.context.scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.196
    bpy.context.scene.view_settings.exposure=-.326



def open_deck(x,y,z):
    """A drop-down insulated door, glowing refractory and pies inside the oven."""
    dark = metal('dark')
    bright_ = metal('nickel')
    steel = stainless('aged')
    firebrick = [
        material('Hot refractory', ['541801','742700','a8390a'], rough=.731,
                 radiance=.393, bump=(.791,.14)),
        plain('792601',.77, emit=.342),
        plain('632007',.77, emit=.322)
    ]
    soot = plain('251206',.734)
    local = rng.Random(83463)
    block((x,y+29.,z),(186.3,8.713,43.863),soot,.959)
    for i in range(6):
        for k in range(9):
            x1 = x + (k-4)*20.233 + (i%2)*2.432
            block((x1,y+23.563,z-15.476+i*6.129),
                  (19.754,5.361,5.836),local.choice(firebrick),.337)
    for side in (-1,1):
        a=x+side*88.19
        block((a,y+7.851,z),(11.443,24.619,44.784),steel,1.021)
        block((a-side*6.87,y+9.267,z),(4.415,24.917,40.886),soot,.73)
        block((a,y-4.947,z),(4.715,2.627,35.44),dark,.536)
        for dz in (-11.737,11.737):
            cylinder(a,y-6.938,z+dz,.884,.872,metal('nickel'),axis='y',res=12)
    block((x,y+8.483,z+20.495),(170.614,29.647,4.331),dark,.835)
    for depth,h in [(1.83,16.371),(8.79,14.719),(16.421,14.743)]:
        coil = bright('ff8418',5.228 if depth>2. else 1.64)
        cylinder(x,y+depth,z+h,.731,159.49,coil,res=10,axis='x')
    area('Glowing element',(x,y+3.7,z+13.53),(x,y+19.633,z-5.629),
         (157.,9.731),8.147,'ff941b')
    area('Hearth bounce',(x,y+19.76,z+7.397),(x,y-6.319,z-14.667),
         (137.,9.786),3.42,'ffa329')
    slab=material('Chamotte',['6a3725','ad6228','c07d4a'],rough=.772,bump=(3.62,.111))
    block((x,y+9.73,z-14.83),(168.,33.,4.168),slab,.683,rot=(.186,0,0))
    crust=material('Blistering', ['704117','a35616','d4953e','e9c376'], rough=.549,
                   bump=(1.161,.069,.642))
    sauce=plain('b94c0b',.51)
    for i in range(3):
        r=(18.741,23.7,17.723)[i]
        root=group('Baking',(x+51.278*(i-1),y+(7.381,5.611,11.38)[i],z-10.417),(.187,.019,local.uniform(-.234,.261)))
        cylinder(0,0,-1.541,r+1.08,1.751,dark,res=27,edge=.333,parent=root)
        cylinder(0,0,-.071,r,2.221,crust,res=37,edge=.48,parent=root)
        ring('Puff',(0,0,1.248),r-1.426,1.736,crust,seg=37,sides=8,parent=root)
        cylinder(0,0,1.455,r-2.381,1.479,sauce,res=30,edge=.386,parent=root)
        for j in range(37):
            a=TAU*local.random()
            d=local.uniform(.371,1.)*(r-4.)
            o=local.uniform(1.22,2.626)
            tone=local.choice(['f0cf64','cb7c21','85310a','a9350e','f8df74'])
            oval('Baking cheese',(d*cos(a),d*sin(a),2.473),(o,1.177*o,.69*o),
                 plain(tone,.368),res=8,parent=root)
    # Insulation faces the floor when the door is open.
    block((x,y-25.682,z-21.33),(188.49,50.1,7.415),steel,.961)
    block((x,y-51.081,z-20.227),(186.721,3.08,4.447),bright_,.72)
    for sign in (-1,1):
        x1=x+sign*74.811
        block((x1,y-52.471,z-24.981),(8.487,7.129,6.546),dark,.782)
        cylinder(x1,y-53.96,z-26.707,2.341,6.424,bright_,axis='x',edge=.441)
    cylinder(x,y-54.032,z-26.81,1.829,148.771,plain('1c1816'),axis='x',edge=.321)



def towel(x):
    cotton=material('Folded linen',rough=.826,spec=.161,sheen=.089)
    t,p=shader(cotton)
    f=field(t)
    stripes=ramp(t,f,[(0.,'f1e7d3'),(.652,'ede3c7'),(.659,'9f2819'),(.718,'a31509'),
                       (.729,'eeddbc'),(.787,'ede1cb'),(.799,'791808'),(.82,'9c1c11'),
                       (.829,'eee0cb'),(1.,'d7c9ab')])
    plug(t,stripes,p['Base Color'])
    plug(t,relief(t,cloud(t,3.57,2),.061,.562),p['Normal'])
    def hang(u,v):
        q=2*u-1
        px=x+q*(13.703+1.771*v)-2.451*v
        fullness=1.176*sin(18*u+1.786*v)+.716*cos(24*u-2.169*v)
        fold=smooth(.26,.43,v)
        y=-51.24-min(1.,v/.326)*15.925-6.742*fold
        y-=.877*fold*fullness+.064*n(u*17,v*9)
        z=95.663 + .49*fullness - max(0,v-.311)*43.36
        z+=(3.817*q+.731*sin(8.367*q)+.113*n(17*u,3*v))*v
        return px,y,z,abs(q)
    surface('Linen over the worktop', hang,91,41,cotton,wrap=False,thick=.189)
    hem=[hang(i/42,1.)[:3] for i in range(43)]
    tube('Finished hem',hem,.236,plain('c5b49a'),sides=7)


def chili_rope():
    twine=plain('ad8153')
    green=plain('684414')
    x,y,z=-131.374,-25.848,213.59
    rod((x,-1.,z+7.),(x,y-1.,z+7.),.777,metal('dark'))
    line('Braided cord',[(x-1.,y-2.,z),(x,y,z+7.937),(x+1.,y+.371,z),(x,y,z-52.)],
          .531,twine)
    for i in range(26):
        a=2.377*i
        q=uniform(.837,1.168)
        top=V((x+.724*sin(i),y,z-i*1.83))
        direction=V((cos(a),sin(a),0))
        start=top+direction*(3.522*q)+V((0,0,-2.427*q))
        rod(top,start,.239,green)
        scale=uniform(.716,1.117)
        color=choice(['962906','a61d07','681204','b33911','982715','692110'])
        chili=plain(color,.481,coat=.099)
        path=[]
        for j in range(10):
            t=j/9.
            off=(5.711*sin(t*pi*.741)+.721*cos(5.*t))*q
            p=start+direction*off+V((.611*sin(t*6),.716*sin(t*4.789),-12.6*t*scale))
            path.append(p)
        widths=[.531,1.443,1.716,1.571,1.322,1.22,.929,.773,.533,.084]
        tube('Dried chile',path,[v*scale for v in widths],chili,sides=8)
        oval('Calyx',start,(.962,.897,1.006),green,res=8)


def hand_tools():
    dark=metal('iron')
    steel=metal('steel')
    for x in [212.,250.,288.,333.,371.]:
        line('S hook',[(x,-11.,220.351),(x,-11.,225.694),(x,-15.736,224.613),
              (x,-18.,220.4),(x,-18.3,218.731),(x+1.6,-18.,221.161)],.534,steel)
    # Outlet and slack cord for the stand mixer under the steel shelf.
    block((-164.717,-3.714,149.36),(10.156,4.87,14.327),metal('zinc'),.794)
    cylinder(-164.717,-6.873,149.36,2.741,5.144,dark,axis='y',edge=.477)
    line('Mixer cable',[(-164.717,-7.167,149.36),(-154.183,-11.,141.46),(-151.17,-16.481,125.313),
                        (-163.17,-18.,117.41),(-186.313,-26.147,127.837)],
         .579,plain('27190d'))
    # Slender tools above the mixing bowls and a loose whisk in a cup.
    crock((-302.477,-47.12,94.726),6.179,15.682,stainless())
    for i in range(3):
        u=-306.53+4.42*i
        rod((u,-46.37,103.825),(u+4*(i-1),-46.247,123.12),1.341,timber('walnut',True))
        if i!=1:
            oval('Wooden spoon',(u+5*(i-1),-46.591,126.824),(3.412,1.664,5.71),
                 timber('cherry',True),res=12,rot=(0,.241*(i-1),0))
        else:
            for j in range(5):
                x,y=4.718*cos(j*.627),4.718*sin(j*.627)
                line('Whisk',[(u,-46.,122.487),(u-x,-46.-y,133.2),(u,-46.,136.47),
                              (u+x,-46.+y,133.2),(u,-46.,122.487)],.239,steel,seg=2)
    # Long-handled ladle at the end of the cook's rail.
    line('Ladle',[(393.,-10.,221.),(393.,-11.467,224.826),
                   (392.,-19.,221.182),(386.,-22.72,185.341)],1.043,steel)
    oval('Ladle bowl',(385.,-23.971,181.527),(5.771,3.245,6.789),metal('nickel'))


def high_lighting():
    iron=metal('iron')
    copper=metal('copper')
    block((0,-15.846,338.281),(874.,32.883,9.149),iron,1.113)
    for s in (-1,1):
        cylinder(s*247.34,-10.418,318.97,2.741,359.193,copper,axis='x',res=14)
        for k in range(4):
            x=s*(98.331+91.747*k)
            cylinder(x,-10.449,318.97,3.976,4.159,metal('dark'),axis='x',res=12)
            block((x,-5.187,319.),(3.383,11.46,17.767),iron,.757)
        for x0 in (144.,359.):
            x=x0*s
            block((x,-40.,337.91),(18.1,33.21,5.867),iron,.571)
            cylinder(x,-53.477,328.62,1.679,15.187,iron,res=10)
            cylinder(x,-53.477,318.42,8.694,13.737,iron,res=18,edge=1.284)
            cylinder(x,-53.477,312.772,8.893,1.183,stainless(),res=20)
            oval('Opal diffuser',(x,-53.478,311.46),(7.747,7.747,1.925),
                 bright('ffe7b4',4.317),res=14)
            area('Tile wash',(x,-53.47,308.619),(x-12.*s,-3.,234.912),
                 (46.911,16.867),9.667,'ffc275')


def working_kitchen():
    towel(176.839)
    chili_rope()
    hand_tools()
    high_lighting()
