"""A ceramic cappuccino and a backlit pint of Wisconsin amber beer."""
from counter_service import *


def froth_map():
    """Procedural milk pour on the surface of the espresso. Local XY in cup radii."""
    N = 1024
    j = np.linspace(-1.,1.,N,dtype=np.float32)
    x,y = np.meshgrid(j,j)
    r = np.hypot(x,y)
    a = np.arctan2(y,x)
    # Thin crema marbling, stretched by swirling around the perimeter.
    bend = a + .38*r + .032*np.sin(39*r+2*a) + .043*np.cos(26*r-6*a)
    swirl = r + .018*np.sin(3*a)+.006*np.sin(9*bend-7*r)+.006*np.sin(8*bend)
    currents = (.55*np.sin(25*swirl+4*np.cos(a*3)) + .185*np.sin(81*swirl+7*bend)
                + .274*np.cos(14*swirl-3*a)+.26*np.sin(172*swirl-2*bend))
    film = (.59-.433*r**1.25+.186*currents+.083*np.cos(4*a) +
            .374*np.exp(-((swirl-.817)/.06)**2)-.18*np.exp(-((swirl-.945)/.05)**2))
    film += .18*np.exp(-((r-.989)/.005)**2)
    film += np.random.normal(0.,.044,r.shape)
    coffee = np.array([.454,.192,.043]) + np.clip(film,0.,1.174)[:,:,None]*np.array([.455,.511,.397])
    # A rosetta, slightly out of axis with the handle. Vary the curl of
    # each fern and the gaps at the center as the pitcher is pulled back.
    u = (x*.9165+y*.4)
    v = (-x*.4+y*.9165)
    u += .015*np.sin(10*v+1.)+.004*np.sin(27*v+14*u)+.003*np.sin(61*u+3*v)+.02
    v += .03*np.sin(6*u-.3)+.005*np.cos(36*u-v*11)+.017
    q = np.abs(u)
    milk = np.zeros_like(x)
    blend = np.zeros_like(x)
    for i,(base,width,height,bow) in enumerate([
        (-.762,.721,.052,.643),(-.66,.708,.066,.583),(-.551,.671,.064,.482),
        (-.443,.624,.061,.435),(-.336,.592,.074,.401),(-.231,.549,.068,.333),
        (-.117,.49,.061,.284),(-.015,.439,.062,.274),(.088,.373,.06,.219),
        (.184,.316,.056,.197),(.266,.265,.047,.162)
    ]):
        h = q/(width*(1+.027*np.sin(74*base+7*u)))
        center = base+bow*(.30*h + .12*h**2+.58*h**4)+.074*np.exp(-q*12.)
        thick = height*np.maximum(.008,1-h*h)**.68*(.59+.52*np.sin(np.minimum(1,h)*pi))
        d = np.maximum(np.abs(v-center)-thick, q-width)
        blend = np.maximum(blend,np.exp(-np.maximum(0,d)*44))
        milk = np.maximum(milk, np.clip(.46-(d+.011)*74,0,1))
    d = np.hypot(u/.285, (v-.496-.086*np.sqrt(np.minimum(1,q)*5)+.135*np.maximum(0,.5-v))/.19)-1
    tip = np.maximum(.277-v, np.maximum(q-.276, np.maximum(v-.52,q-(v-.277)*1.23)))
    d = np.minimum(d*.19,tip)
    milk = np.maximum(milk,np.clip(.5-87*d,0,1))
    center = np.maximum(np.maximum(-.869-v,v-.451),np.abs(u+.013*np.sin(12*v))-.018-.019*(v+.8))
    milk = np.maximum(milk,np.clip(.5-93*center,0,1))
    tone = np.array([1.,.975,.855]) + np.random.normal(0,.031,(N,N,1))
    white = (.806*milk+.155*blend)[:,:,None]
    return image_data('Poured rosetta', coffee*(1.-white)+tone*white)


def espresso(parent):
    foam = material('Velvet microfoam', rough=.38, spec=.36, bump=(38,.005,.5))
    tree,p = shader(foam)
    image = stamp(tree, froth_map(), (8.70,8.70,1),extension='EXTEND')
    plug(tree,image,p['Base Color'])
    lathe('Cappuccino',[(.001,6.584),(3.88,6.585),(4.195,6.59),(4.28,6.643),
        (4.279,6.683),(4.239,6.636),(4.13,6.632),(3.96,6.64),(1,6.663),(.001,6.668)],
        foam,parent=parent,resolution=176,subsurf=1)
    # Patches of a coarser foam near the sides.
    bubbles = Scatter()
    for i in range(2100):
        a = uniform(0,TAU)
        r = 4.234-min(.88,abs(gauss(0,.121+.132*(.5+.5*sin(7*a)))))
        if i<135:
            r = uniform(2.7,4.15)
        size = min(.081,.009+random()**3*.038 + (.034 if i % 28 == 0 else 0))
        z = 6.635+.048*max(0,r-4.18)+.009*(4.19-r)
        bubbles.add((r*cos(a),r*sin(a),z),(size,size,.66*size),shade=random())
    pop = material('Corner bubbles', rough=.23, coat=.14)
    tree,p = shader(pop)
    plug(tree,ramp(tree,field(tree),['692e12','ae612c','e39849','eece95']),p['Base Color'])
    bubbles.mesh('Foam bubbles',pop,level=1,parent=parent)
    # The dry rim just above the meniscus where a little crema has receded.
    rim = material('Crema mark', ['ad5922','df9e54','f0cf92'],.48)
    def edge(u,v):
        a = TAU*u
        h = 6.617+.013*sin(14*a)+v*(.081+.077*n(17*cos(a),17*sin(a)))
        r = 4.243+.122*(h-6.617)
        return r*cos(a),r*sin(a),h
    surface('Crema at lip',edge,282,2,rim,reverse=True,parent=parent)


def cup():
    body = porcelain('a11518')
    cream = porcelain('fffbec')
    handle = group('Café au lait',(-.36,.14,.346),(0,0,.31))
    profile = [(0,.162),(1.64,.15),(2.02,.123),(2.145,.091),(2.16,.017),
        (2.22,.009),(2.52,.01),(2.57,.021),(2.61,.16),(2.65,.262),
        (3.13,.554),(3.59,1.194),(4.02,2.235),(4.324,3.51),
        (4.466,4.84),(4.55,6.168),(4.587,6.84),(4.58,6.921),
        (4.533,6.983),(4.479,7.007),(4.367,7.012),(4.314,6.971),
        (4.271,6.914),(4.236,6.035),(4.091,4.568),(3.741,3.122),
        (3.235,1.553),(2.035,.657),(0,.577)]
    ob = lathe('Warm red stoneware',profile,body,resolution=164,parent=handle,subsurf=2)
    ob.data.materials.append(cream)
    for p in ob.data.polygons:
        if p.index//164>=18:
            p.material_index=1
    # A flattened loop, swelling where the wet clay meets the thrown body.
    points = [(4.38,0,5.68),(4.69,0,5.815),(5.138,0,5.979),(5.565,0,6.048),
        (6.156,0,5.934),(6.543,0,5.628),(6.787,0,5.098),(6.751,0,4.502),
        (6.514,0,3.879),(6.182,0,3.391),(5.774,0,3.009),(5.141,0,2.595),
        (4.67,0,2.359),(4.166,0,2.094),(3.879,0,1.912)]
    radii = [.622,.575,.491,.461,.436,.417,.399,.392,.37,.356,.352,.336,.342,.426,.54]
    tube('Loop handle',points,radii,body,sides=22,
         wave=lambda i,p,a,x,y,w:p+x*(cos(a)*w)+y*(sin(a)*w*1.27),
         parent=handle,subsurf=2)
    espresso(handle)
    return handle


def bean(pos, angle, size=1):
    def make_mat():
        m = material('Dark roast', rough=.38, spec=.32, coat=.11, cr=.32,bump=(21,.018,.63))
        tr,p = shader(m)
        grain = add(tr, mult(tr, cloud(tr,(3,12,16),4), .37),mult(tr,field(tr),.67))
        plug(tr,ramp(tr,grain,['0c0603','200e07','3a190a','6b3416','bc8149']),p['Base Color'])
        return m
    phase = uniform(-.9,1.2)
    tone = uniform(.35,.73)
    def bean_form(x,y,z):
        y += .03*sin(x*6+phase)
        q = 1+.081*n(7*x,8*y,phase+4*z)
        k = y-.041*sin(7*x+phase)
        crack = exp(-34*abs(k))*smooth(-.018,.061,z)
        return x*q,y*q,(z*q-.153*crack)*(.92+.13*phase),.98*tone-.51*crack+.27*abs(z)
    return oval('Coffee bean',pos,(.559*size,.371*size,.232*size),
         saved('roast',make_mat),res=48,bands=26,shape=bean_form,
         rot=(uniform(-.44,.44),uniform(-.19,.19),angle))


def coffee():
    daylight(power=5.48, exposure=-.43, direction=(-1.25,.94,1.23), softness=5.86)
    table(angle=.235, end=36., dark=.305)
    napkin((8.91,-1.482,.008),-.149,width=9.48,depth=26,plain=False,
           color='86322b',light='fbe3b9')
    maple((-7.71,4.082,.025),1.028,.371,0)
    maple((-12.51,-8.813,.025),.906,-.82,1)
    maple((6.62,14.89,.029),1.18,-1.138,2)
    plate(8.22,cup=True,rim='802625',height=.986)
    cup()
    spoon((3.414,-4.516,.654),-1.774)
    for x,y,alpha in [(-7.15,-5.611,-.793),(-8.563,-5.363,.378),(-8.710,-3.24,1.89),
                      (-6.785,-6.705,-.22),(-5.912,-7.851,1.58),(-9.88,-4.781,.918),
                      (-7.452,-8.654,-.438),(5.14,7.91,-.651),(6.071,8.417,.784),
                      (-4.3,-8.63,-.594),(-3.106,-9.311,.621)]:
        bean((x,y,.537 if x>0 else .217),alpha,uniform(.882,1.168))
    # A few flecks of ground roast from the morning grinder.
    grounds = Scatter()
    for _ in range(87):
        x,y = gauss(-7.1,1.2),gauss(-6.8,1.3)
        if hypot(x,y)>8.48:
            r = uniform(.014,.064)
            grounds.add((x,y,.016),(r,r*.82,r*.581),shade=random())
    grounds.mesh('Espresso crumbs',material('Ground roast','412111',.72),jitter=.33)
    camera(17.91,(-.24,.01,3.671),45.8,focal=64,fstop=9.7,shift=-1.56)


def clear(name, ior, rough, *, shadow='fffdfb', absorption=None, depth=9):
    """A polished dielectric. Shadow and deep paths use a cheap attenuator."""
    m = material(name, 'ffffff', rough, trans=1, ior=ior)
    tree, p = shader(m)
    lp = new(tree,'LightPath')
    through = new(tree, 'BsdfTransparent')
    through.inputs[0].default_value = col(shadow)
    skip = mathnode(tree, 'GREATER_THAN', lp.outputs['Transmission Depth'], depth)
    skip = mathnode(tree,'MAXIMUM',skip,lp.outputs['Is Shadow Ray'])
    shader_mix = new(tree, 'MixShader')
    for i, value in enumerate((skip, p[0].node.outputs[0], through.outputs[0])):
        plug(tree, value, shader_mix.inputs[i])
    out = tree.nodes.get('Material Output')
    plug(tree, shader_mix.outputs[0], out.inputs['Surface'])
    if absorption is not None:
        att, density = absorption
        vol = new(tree, 'VolumeAbsorption')
        vol.inputs['Density'].default_value = density
        vol.inputs['Color'].default_value = col(att)
        plug(tree, vol.outputs[0], out.inputs['Volume'])
    return m


def pint_radius(z):
    return 3.19 + .067*z + .198*exp(-((z-12.6)/.686)**2)-.058*exp(-((z-13.86)/.667)**2)


def pint_glass(home):
    glass = clear('Cold blown glass',1.518,.014)
    ale = clear('Amber ale',1.337,.008,shadow='fed489',
                absorption=((.992,.819,.018),66.))
    coords = [.421+i*(15.57-.421)/91 for i in range(92)]
    r = pint_radius
    wall = [(0,.199),(1.763,.199),(2.103,.194),(2.381,.141),
            (2.486,.055),(2.574,.023),(2.708,.004),(2.986,.021),(3.127,.062),
            (3.186,.134),(3.197,.242)]
    wall += [(r(z),z) for z in coords]
    wall += [(r(15.62),15.614),(r(15.6)-.024,15.664),
             (r(15.6)-.081,15.687),(r(15.6)-.129,15.665),(r(15.6)-.16,15.613)]
    wall += [(r(z)-.164,z) for z in coords[::-1] if z>1.27]
    wall += [(3.108,1.243),(3.074,1.162),(3.012,1.083),(2.856,1.006),
             (2.461,.919),(1.749,.87),(.896,.884),(.001,.895)]
    lathe('Pint',wall,glass,resolution=188,parent=home)
    body = [(0,.91),(.9,.898),(1.746,.884),(2.461,.934),(2.856,1.025),
            (3.001,1.09),(3.061,1.17)]
    body += [(r(z)-.177,z) for z in coords if z>1.17 and z<14.417]
    body += [(r(14.472)-.177,14.472),(2.061,14.512),(0,14.492)]
    lathe('Local amber',body,ale,resolution=164,parent=home)


def head(home):
    foam = material('Creamy head', 'fff0d8', .379, spec=.28, sss=.135,radiance=.412)
    t, p = shader(foam)
    nests = cloud(t,3.1,4)
    froth = cells(t,20)
    color = mix(t,'e7c49b','fffbe3',affine(t,nests,1.5,.043))
    plug(t,mix(t,color,'af7e49',affine(t,froth,3.96,-2.82,True)),p['Base Color'])
    plug(t,relief(t,froth,.034,.70),p['Normal'])
    def top(x,y):
        r = hypot(x,y)
        return (16.04+.071*n(1.38*x,1.38*y)+.173*n(.49*x,.49*y)+
                .028*n(5*x,5*y)+.177*n(.193*x,.193*y)-.376*smooth(3.46,4.02,r))
    def shell(u,v):
        a = TAU*u
        x, y = cos(a),sin(a)
        z = lerp(14.183+.128*n(x*5,y*5)+.081*n(39*x,39*y),15.642,v)
        r = pint_radius(z)-.17
        return x*r,y*r,z
    surface('Fine side foam',shell,360,32,foam,parent=home)
    def peak(u,v):
        a = TAU*u
        r = 4.084*max(v,.0001)
        x, y = r*cos(a),r*sin(a)
        return x,y,top(x,y)
    surface('Softly mounded head',peak,348,86,foam,reverse=True,parent=home)
    airy = material('Bubble rims','eecea1',.19,coat=.4)
    tr,pp = shader(airy)
    plug(tr,ramp(tr,field(tr),['a77a3e','e2ba84','f3dfc5','fff8ea','fffbed']),pp['Base Color'])
    bubbles = Scatter()
    for _ in range(2400):
        angle = uniform(-pi,0)
        a,b = cos(angle),sin(angle)
        z = 14.184+.14*n(a*5,b*5)+.081*n(39*a,39*b)+uniform(-.23,1.38)
        if z>15.62:
            continue
        size = .014+random()**6*.066
        r = pint_radius(z)-.172-.65*size
        dark = .52+.21*gauss(0,1)+.18*(z-14.8)-2.6*(size-.034)
        bubbles.add((r*a,r*b,z),(size,size,size*.91),shade=clamp(dark))
    for _ in range(1930):
        a,r = uniform(-pi,pi), sqrt(random())*4.046
        x,y = r*cos(a),r*sin(a)
        size = uniform(.012,.057) + .082*random()**11
        bubbles.add((x,y,top(x,y)-.16*size),size,shade=uniform(.31,1))
    bubbles.mesh('Foam pockets',airy,2,parent=home)


def carbonation(home):
    air = clear('CO₂ pockets',.755,.04,depth=7)
    # Trails of small bubbles growing on the way up the glass.
    rising = Scatter()
    for i in range(72):
        x,y = uniform(-2.8,2.8),uniform(-2.6,1.4)
        if hypot(x,y)>2.83:
            continue
        z = uniform(1.13,8)
        while z<14.3:
            size = uniform(.009,.026)*(.71+.071*z)
            x += gauss(0,.015)
            y += gauss(0,.015)
            rising.add((x+.047*sin(z*.775),y,z),(size,size,.965*size))
            z += uniform(.108,.58)
    rising.mesh('Bubbles rising',air,1,parent=home)
    # Larger trapped bubbles adhere to the inside wall.
    stuck = Scatter()
    for i in range(519):
        a,z = uniform(-pi,-.05),uniform(1.4,14.11)
        size = uniform(.011,.046)+.047*random()**12
        r = pint_radius(z)-.186-size*.72
        stuck.add((r*cos(a),r*sin(a),z), size)
    stuck.mesh('Small nucleation sites',air,2,parent=home)


def dew(home):
    beads = Scatter()
    centers = []
    water = clear('Condensation',1.333,.044,depth=8)
    for i in range(1710):
        a = uniform(-pi,.14)
        z = uniform(.36,14.28)
        radius = pint_radius(z)
        size = .016+.088*random()**3.4
        if i<148:
            size += uniform(.047,.087)
        if i<17:
            size += .031
        if any((4*(a-b))**2+(z-w)**2 < (size+s)**2 for b,w,s in centers):
            continue
        if size>.034:
            centers.append((a,z,size))
        factor = uniform(.45,.782)
        r = radius+float(size)*.091
        stretch = uniform(.97,1.31)+1.97*size
        beads.add((r*cos(a),r*sin(a),z), (factor*size,size,size*stretch),
                  (0,.072,a))
        if i<17 and size>.129:
            for j in range(5):
                zz = z+size*(1+.28*j)
                rr = pint_radius(zz)
                v = size*(.63-.107*j)
                beads.add((rr*cos(a),rr*sin(a),zz),(v*.256,v,v*1.38),(0,.072,a))
    beads.mesh('Cool mist',water,level=2,parent=home)


def beer():
    s = bpy.context.scene
    s.cycles.max_bounces = 13
    s.cycles.transmission_bounces = 12
    s.cycles.diffuse_bounces = 2
    daylight(direction=(-.841,1.698,1.229), power=5.34, strength=.63, exposure=-.46,softness=4.11,fill=.24)
    table(-.144, end=20.7, dark=.56)
    autumn(chair=-16.96,shade=.83)
    bpy.data.materials['Water glints'].node_tree.nodes.get('Emission').inputs[1].default_value=9.133
    # White and dark reflection flags beyond the crop define the glass edge.
    area('Tall reflection',(-24,-4,12.5),(0,0,8),(3.23,32),3.42,'fffafa')
    area('Thin reflection',(21,2.12,10.5),(0,0,8),(1.81,30),2.49,'ffefe1')
    # Keep continuous backlight on the glass without imaging a studio panel through it.
    back = area('Golden back light',(0,24,7.4),(0,0,8),(16,11),1.6,'ffdb99')
    back.visible_transmission = back.visible_glossy = False
    for flag in ('White card', 'Skylight'):
        bpy.data.objects[flag].visible_glossy = False
        bpy.data.objects[flag].visible_transmission = False
    # A vertical strip of white translucent stock behind the pint, with the
    # strongest transmitted light at the bottom. It is a refraction flag,
    # visible to the liquid but kept out of direct and mirror sightlines.
    diffuse = material('Frosted back-light','fff2cd',radiance=1.18,flat=True)
    tree,_ = shader(diffuse)
    x,y,z = axes(tree)
    factor = add(tree,affine(tree,z,.049,.47),mult(tree,x,.009))
    tone = ramp(tree,factor,[(.026,'5b2906'),(.224,'f0cd53'),(.367,'ffeb70'),
                              (.571,'f3b322'),(.738,'a56213'),(.898,'652207')])
    ray = new(tree,'NewGeometry').outputs['Incoming']
    vx,_,_ = axes(tree,ray)
    across = mathnode(tree,'ABSOLUTE',add(tree,vx,.027))
    intensity = ramp(tree,across,[(.014,'ffffff'),(.188,'ffc569'),(.358,'7d4d2a'),
                                  (.53,'471a07'),(.68,'110503')])
    plug(tree,mix(tree,tone,intensity,1.,'MULTIPLY'),tree.nodes.get('Emission').inputs[0])
    flag = box('Refraction card',(0,7.19,8.9),(21,.05,20.59),diffuse,shadow=False)
    flag.visible_camera = flag.visible_glossy = flag.visible_diffuse = False
    for sign in (-1,1):
        box('Dark flag',(16.3*sign,3,11),(.13,7,27),material('Flag velvet','080706',.96))
    maple((-6.42,.161,.059),.95,.539,0)
    maple((5.481,-4.071,.036),.823,-1.34,2)
    maple((-.615,8.64,.046),1.06,2.158,1)
    cork = material('Pressed paper coaster','ffe3b1',.83,bump=(26,.037))
    lathe('Beer mat',[(.001,.015),(4.959,.015),(4.989,.025),(5.,.04),(5.,.187),
                      (4.98,.218),(.001,.218)],cork,resolution=128)
    for radius,wire in ((4.66,.068),(4.471,.018),(4.783,.017)):
        ring('Coaster pinstripe',(0,0,.219),radius,wire,
             saved('red',lambda:material('Coaster ink','872218',.78)))
    home = group('Cold pint',(0,0,.22))
    pint_glass(home)
    head(home)
    carbonation(home)
    dew(home)
    camera(19.096,(0,0,7.886),11.81,focal=71,fstop=8.18,shift=-3.57)
