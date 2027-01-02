"""Fresh garnishes shared by the griddle and the fish-fry plates."""
from counter_service import *


def salted_spice(key='crumb'):
    def food():
        grain = material(key,rough=.564,spec=.32)
        tr,p = shader(grain)
        palette = {
            'crumb':['60220a','ad5015','df8324','f8ba5e','ffe3a4'],
            'herb':['164202','3e6e07','5a861c','96ad30'],
            'salt':['a3916f','ddce9e','f6ebca','fff3d8'],
            'pepper':['1b0d06','3b1d08','5e3717','ad7646'],
            'sesame':['c89043','ebb461','f6d396','ffedbd'],
            'flour':['b27836','e9c790','f9e7ba','ffefd4'],
        }[key]
        plug(tr,ramp(tr, field(tr),palette),p['Base Color'])
        return grain
    return saved(('spice',key),food)


def crumbs(center, extents, count=72, *, size=.057, kind='crumb', inner=.43, parent=None):
    pieces = Scatter()
    x,y,z = center
    for i in range(count):
        a = TAU*random()
        r = sqrt(uniform(inner**2,1))
        dx,dy = extents[0]*r*cos(a), extents[1]*r*sin(a)
        q = uniform(.22,1.7)*size
        pieces.add((x+dx,y+dy,z+.32*q),(q,.58*q,.64*q),
                   (uniform(-.56,.56),uniform(-.42,.42),a),shade=random())
    return pieces.mesh('A pinch of '+kind,salted_spice(kind),1,.34,parent=parent,smooth=False)


def fries_material(crinkle):
    def make():
        m = material('Potato and crisp edges',rough=.52,spec=.28,sss=.066,coat=.041,cr=.326)
        t,p = shader(m)
        toasted = cloud(t,2.8,4,.69,.61)
        grit = cloud(t,17,2)
        base = add(t,add(t,mult(t,toasted,.44),mult(t,field(t),.64)),mult(t,grit,.135))
        if crinkle:
            base = affine(t,base,.974,-.071)
        plate = ramp(t,base,[(.21,'602309'),(.368,'ad5414'),(.482,'db7c17'),(.569,'efa330'),
                           (.688,'fbbe50'),(.805,'f7d781'),(.95,'ffe49c')])
        plug(t,plate,p['Base Color'])
        plug(t,affine(t,grit,.42,.236),p['Roughness'])
        plug(t,relief(t,add(t,grit,toasted),.027,.71),p['Normal'])
        return m
    return saved(('fried potato',crinkle),make)


def fry(parent, pos, rot, length, *, crinkle=True, width=.92):
    """Hand-cut square potato with soft corners, flattened tips and periodic corrugations."""
    phase, wave = uniform(0,TAU), uniform(.83,1.12)
    sx, sz = uniform(-.095,.095),uniform(-.15,.15)
    toast = uniform(.43,.72)
    wr = uniform(.28,.548)
    sy = uniform(.79,1.05)*width
    def shape(u,v):
        x = length*(v-.5)
        a = TAU*u
        q = min(v,1-v)*length
        y = powr(cos(a),wr)
        z = powr(sin(a),wr)
        corrugation = cos(6.28*x/wave+.173*y+phase+.16*n(x,phase,z)) if crinkle else 0
        cut = .08*n(x*1.733,phase,4*z)
        center = (1.-.24*(2*v-1)**16)+.08*n(x*.471,phase,z)
        w = .5*sy*(center+cut)
        thick = .5*width*(center+.27*corrugation+cut)
        fine = .029*n(6*x+phase,y*2,z*2)
        px = x+.093*y+.084*z+.051*n(phase+y,z,x)
        py = y*(w+fine)+sx*(x/length)**2*5+.11*n(x*.53,phase)
        pz = z*(thick+fine)+sz*cos(v*pi*1.652)+.038*n(x*.612,0,phase)
        shade = toast+.052*n(x*5,phase,3*z)-.139*corrugation-.24*(1-smooth(.04,.47,q))-.044*abs(y*z)
        return px,py,pz,shade
    resolution = max(20,round(length*(13.61 if crinkle else 4.7)))
    ob = surface('Crinkle cut' if crinkle else 'Shoestring',shape,20,resolution,fries_material(crinkle),
                 pos=pos,rot=rot,parent=parent)
    # Close the two cut faces without smoothing them into the long edges.
    verts,faces,pigments = [],[],[]
    for end in (0,1):
        k=len(verts)
        for j in range(20):
            x,y,z,value = shape(j/20,end)
            verts.append((x,y,z))
            pigments.append(value+.06)
        faces.append(tuple(range(k,k+20)) if end else tuple(reversed(range(k,k+20))))
    geometry('Sliced ends',verts,faces,fries_material(crinkle),pos=pos,rot=rot,parent=parent,
             pigments=pigments,smooth=False)
    return ob


def fries(pos, angle, *, crinkle=True, mound=4, parent=None, length=7., scale=1.):
    group_ = group('A side of fries',pos,(0,0,angle),parent=parent)
    group_.scale=(scale,)*3
    size = .984 if crinkle else .769
    j=0
    for layer in range(mound):
        slices = max(1,7-layer)
        for i in range(slices):
            span = (i-(slices-1)*.5)*size
            x,y = uniform(-1.31,1.39),span+uniform(-.24,.24)
            yaw = .051*y+uniform(-.365,.365) + (.53 if layer%2 else -.31)
            roll,pitch = uniform(-.721,.721),uniform(-.147,.127)
            if layer>1:
                yaw += uniform(-.69,.61)
                pitch += uniform(-.23,.201)
            z = size*(.52+layer*.854)+uniform(-.08,.11)
            if layer==0:
                pitch *= .49
            fry(group_, (x,y,z), (roll,pitch,yaw), length*uniform(.72,1.244),
                crinkle=crinkle,width=size*uniform(.793,1.03))
            j+=1
    crumbs((0,0,.06),(5.5,4.24),45,size=.036,kind='salt',inner=.71,parent=group_)
    return group_


def pickle_mat():
    def make():
        mat = material('Dill pickle',rough=.34,spec=.414,sss=.093,coat=.146,cr=.21)
        t,p = shader(mat)
        vein = cloud(t,4.71,3,.515,1.1)
        mask = add(t,mult(t,field(t),.719),mult(t,vein,.29))
        shade = ramp(t,mask,[(0,'182407'),(.235,'374807'),(.357,'748012'),(.541,'939927'),
                           (.681,'b1ad3d'),(.83,'cec75e'),(.986,'ded878')])
        plug(t,shade,p['Base Color'])
        plug(t,relief(t,vein,.042),p['Normal'])
        return mat
    return saved('pickle',make)


def pickle(pos, angle=0, *, radius=1.944, tilt=(0,0), parent=None):
    root=group('Ripple pickle',pos,(*tilt,angle),parent=parent)
    phase=uniform(1,12)
    sy=uniform(.905,1.147)
    def wrinkle(x,y):
        return .073*cos(y*6.341+x*.31)+.017*n(11*x,11*y,phase)+.033*n(x*4,y*3)
    profile = [(0,-.204),(.76,-.218),(.931,-.204),(.997,-.195),(1.,-.111),
               (1.,.167),(.996,.196),(.936,.216),(.921,.222)]
    profile.extend((.917*(1-j/33),.222) for j in range(34))
    def face(r,z,a,j):
        base = r*radius*(1+.05*n(phase,2*cos(a),2*sin(a)))
        x,y = base*cos(a), base*sy*sin(a)
        value = (.786+.132*sin(3*a+.4)*smooth(.61,.245,r)+.137*cos(r*8.461)
                 if j<2 or j>7 else .098+.071*n(x*2,y*2,phase))
        side = (abs(z)<.198)
        if side:
            x+=.023*n(4*x,3*y,z)
            y+=.023*n(3*x,4*y,z)
        return x,y,z+wrinkle(x,y),value
    lathe('Cucumber and rind',profile,pickle_mat(),resolution=102,warp=face,parent=root)
    seeds = Scatter()
    for j in range(3):
        a = j*TAU/3+phase
        for k in range(5):
            u = (k-2)*.109
            d = uniform(.625,.857)
            x, y = d*cos(a)+u*sin(a),d*sin(a)-u*cos(a)
            seeds.add((x, y, .222+wrinkle(x,y)),(.178,.057,.031),
                      (0,0,a+u*1.148),shade=random())
    seeds.mesh('Pale dill seeds',saved('dill seeds',lambda:material('Pickled pips','d9cb70',.285)),
               2,parent=root)
    return root


def tomato(pos, rot, r, parent):
    m = saved('tomato',lambda:material('Juicy tomato',['8b0602','cc1704','f73608'],.273,spec=.425,
               sss=.138,coat=.17,cr=.22,bump=(15,.0085)))
    def face(radius,z,a,j):
        radius *= 1+.016*sin(5*a)+.012*n(4*cos(a),4*sin(a))
        return radius*cos(a), radius*sin(a), z+.041*sin(a*3)+.047*sin(5*a+1)*radius/r
    lathe('Vine tomato',[(0,-.25),(r*.935,-.305),(r*.975,-.292),(r,-.244),
        (1.01*r,.02),(1.001*r,.251),(.979*r,.289),(.92*r,.307),(0,.218)],
        m,warp=face,pos=pos,rot=rot,parent=parent,resolution=135,subsurf=1)


def onion(pos, rot, radius, *, width=.418, parent=None, red=True):
    over='8c1439' if red else 'bd7d2d'
    m = saved(('onion', red),lambda:material('Onion skin',over,.285,sss=.119,bump=(4.9,.018)))
    inner = saved(('onion inner', red),lambda:material('Onion flesh',
        ['ecc1bd','fce6dd','ffefdd'] if red else ['f6c36a','ffe29d','fbecc1'],.302,sss=.13))
    phase = uniform(1,12)
    def warp(r,z,a,j):
        r += .070*sin(4*a+phase)+.049*n(7*cos(a),7*sin(a),phase)
        return r*cos(a),r*sin(a)*1.02,z+.078*sin(2*a+phase)+.028*sin(7*a)
    profile = [(radius-width,-.118),(radius-.036,-.114),(radius,-.09),(radius,.058),
               (radius-.069,.128),(radius-width,.135),(radius-width-.015,.042)]
    ob=lathe('Fine red onion',profile,m,closed=True,warp=warp,
             pos=pos,rot=rot,parent=parent,resolution=98)
    ob.data.materials.append(inner)
    for p in ob.data.polygons:
        if p.index//98 not in (1,2,3):
            p.material_index=1


def lettuce(pos, radius, parent=None, *, depth=.862, count=8):
    """A curled leaf with a serrated, wave-buckled margin and hints of ribs."""
    def new_leaf():
        m = material('Green leaf',rough=.419,spec=.281,sss=.073,coat=.046)
        t,p = shader(m)
        color = add(t, mult(t, field(t),.515),mult(t,cloud(t,1.753,4,.539,1.394),.57))
        plug(t,ramp(t,color,[(.131,'bed759'),(.319,'9dc72b'),(.466,'6fa80c'),(.627,'4a8606'),
                              (.702,'297108'),(.824,'1f4f04'),(.951,'213f06')]), p['Base Color'])
        plug(t,relief(t,cloud(t,13.5,2),.018),p['Normal'])
        return m
    m = saved('lettuce',new_leaf)
    bunch=group('Frilly lettuce',pos,parent=parent)
    for j in range(count):
        a, phase = TAU*j/count, uniform(-4,4)
        sweep = TAU/count*uniform(1.19,1.62)
        h=uniform(-.14,.096)
        def shape(u,v):
            q = 2*u-1
            b = a+q*sweep*.5
            r = lerp(radius*.42,radius,v)
            r -= .483*abs(q)**4
            r += v*(.275*sin(23*u+phase)+.379*sin(11*u+phase)+.121*n(u*42,phase,8*v))
            r += v**3*.096*sin(86*u+phase)
            fold = (v**2.48*(.462*sin(24*u+phase+v)+.216*cos(41*u-7*v+phase)+
                    .267*sin(12*u+phase)+.16*n(29*u,13*v,phase))+.204*v*sin(v*6.3+q+phase))
            z = depth*(h+fold+.048*n(17*u,14*v,phase)+.037*cos(u*86-9*v)+.036*cos(v*13.9+q))
            return r*cos(b),r*sin(b),z,v*.63+.283*n(9*u,6*v,phase)
        surface('Ruffled lettuce',shape,88,22,m,reverse=True,thick=.022,parent=bunch)
    return bunch


def slaw(pos, *, parent=None, radius=4.15, height=1.1, count=139):
    """Shredded green and purple cabbage, carrot and light dressing."""
    group_ = group('Slaw',pos,parent=parent)
    colors = ('e1e69c','f7eac2','a3b957','fa7314','922347','f4e6bd')
    for i in range(count):
        a,r=TAU*random(),radius*sqrt(random())
        rad = r/radius
        x,y=r*cos(a),r*sin(a)
        length=uniform(1.52,3.74)
        thick=uniform(.172,.498)
        # Outer shreds follow the rim. At the center they cross at random.
        theta = (a+pi*.5+uniform(-.32,.32)) if rad>.695 else TAU*random()
        z=height*(1-.734*rad**2)*(.249+.671*(i/count)) + uniform(-.129,.196)
        color = colors[choice((0,0,0,1,1,1,1,2,3,3,4,5,5))]
        m = saved(('slaw',color),lambda:material('Dressed vegetable',color,.371,coat=.123,
                  cr=.234,sss=.036,bump=(17,.013)))
        phase = uniform(.6,6.21)
        def curl(u,v):
            return ((u-.5)*length,(v-.49)*thick+.269*sin(5*u+phase),
                    .105*sin(7*u+phase)+.127*cos(4*u-phase+v*1.7)+.064*cos(v*6.36))
        surface('Shred',curl,10,4,m,wrap=False,pos=(x,y,z),rot=(uniform(-1.03,1.051),
                uniform(-.312,.317),theta),thick=uniform(.039,.076),parent=group_)
    return group_


def flat_parsley(pos, angle, size=1., parent=None):
    stem=material('Celery stem','769722',.458)
    leaf=material('Young parsley',rough=.451,spec=.251,sss=.042)
    t,p=shader(leaf)
    c=add(t,mult(t,field(t),.57),mult(t,cloud(t,10.84),.517))
    plug(t,ramp(t,c,['123505','236109','528516','96aa3a']),p['Base Color'])
    plug(t,relief(t,cloud(t,14.47),.011),p['Normal'])
    mount=group('Flat-leaf parsley',pos,(0,0,angle),parent=parent)
    mount.scale=(size,)*3
    root=(0,0,.025)
    traces=[]
    for i in range(6):
        theta=(i-2.5)*.596+.071*sin(1.971*i)
        length=uniform(1.213,1.978)
        x,y=length*cos(theta),length*sin(theta)
        h=uniform(.195,.419)
        traces.append([(*root,1),(.67*x,.67*y,.084,.636),(x,y,h,.34)])
        for j in range(-1,2):
            az=theta+.725*j
            width=uniform(.373,.547)
            span=uniform(1.143,1.707)
            def lobe(u,v):
                q=2*u-1
                outline=max(.0,sin(v*pi))**.716
                toothed=1+(.182*cos(29*v+1.381*j)-.118*q*sin(39*v))*v
                ax=span*(v-.059)
                ay=width*q*outline*toothed
                lift=.12*abs(q)*outline+.078*sin(v*3.141)+.05*sin(8*v+theta+q)+.136*j*v
                return (x+ax*cos(az)-ay*sin(az),y+ay*cos(az)+ax*sin(az),
                        h+lift+.013*n(v*19,u*8),.33+.21*cos(q*14)*v+.29*abs(q))
            surface('Fresh herb',lobe,12,37,leaf,wrap=False,parent=mount,reverse=True,thick=.017)
    line('Parsley veins',traces,.038,stem,parent=mount)
    return mount
