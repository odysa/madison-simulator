"""Battered cod, Wisconsin curds and Southern-style fried chicken."""
from counter_food import *


def plate_contact(m, radius, amount):
    """Soft, short occlusion between food and a reflective light-colored dish."""
    tree, inputs = shader(m)
    base = inputs['Base Color']
    source = base.links[0].from_socket
    ambient = new(tree, 'AmbientOcclusion', samples=4)
    ambient.inputs['Distance'].default_value = radius*CM
    shade = affine(tree, ambient.outputs['AO'], amount, 1.-amount)
    plug(tree, mix(tree, source, shade, 1., 'MULTIPLY'), base)


def crunchy(kind):
    """Dry ridges, dark pockets and toasted fines, with brighter exposed edges."""
    def prepare():
        m=material(kind+' crust',rough=.513,coat=.048 if kind=='cod' else .037,
                   cr=.396,spec=.204 if kind=='curd' else .261,sss=.016 if kind!='tender' else .032)
        t,p=shader(m)
        co=cloud(t,4.27,4,.642,1.18)
        grain=cloud(t,18.3,2,.74)
        blister=cells(t,10.31)
        air=affine(t,blister,-4.766,1.238,True)
        tintval=add(t,mult(t,field(t),.582),mult(t,co,.32))
        tintval=add(t,tintval,add(t,mult(t,grain,.223),mult(t,air,-.181)))
        palette = {
            'tender':['3a1707','602104','8d3706','ac5009','cf7712','e8931f','eeb84e','ffdc8f'],
            'cod':['391507','5e2805','893a04','af5305','d17205','dfa01a','eab73a','ffdfa1'],
            'curd':['391706','632803','904007','b65c0a','d17d17','ed9e22','f6bc43','ffda82'],
        }[kind]
        color=ramp(t,tintval,list(zip((.044,.227,.36,.466,.579,.697,.795,.976),palette)))
        plug(t,color,p['Base Color'])
        roughness=add(t,affine(t,grain,.399,.203),mult(t,field(t),.161))
        plug(t,roughness,p['Roughness'])
        relief_map=add(t,add(t,grain,mult(t,co,1.076)),mult(t,air,-.536))
        plug(t,relief(t,relief_map,.035,.756),p['Normal'])
        return m
    return saved(('fried',kind),prepare)


def crust_flakes(parent, at, kind, span, phase, dark, broken, count):
    """Scatter raised, irregular folded flakes instead of a uniform crumb shell."""
    material_=crunchy(kind)
    vertices,faces,tone=[],[],[]
    tiny=Scatter()
    pepper=Scatter()
    amp={'tender':1.053,'cod':.67,'curd':.54}[kind]
    for j in range(count):
        u,v=uniform(.0,.72),uniform(.074,.941)
        if j%6==0:
            u = random()
        # The visible front and upper quadrants carry the most flakes.
        if j%3:
            u = uniform(.046,.604)
        x,y,z,value=at(u,v)
        a = u*TAU
        side = 2*v-1
        along = .873*side**5
        if broken*side>0:
            along *= .053
        normal = V((along,cos(a),1.158*sin(a))).normalized()
        p=V((x,y,z))
        scale = (.055+.173*random()**2)*amp
        tintvalue=clamp(value+uniform(-.093,.193))
        if j%2==0:
            tiny.add(p,(scale*1.24,scale,.921*scale),
                     (uniform(-.9,.941),uniform(-.73,.721),uniform(-3,3)),tintvalue)
        if j%67==0:
            pepper.add(p+normal*.031,(.037,.044,.03),shade=random())
        if kind!='tender' and j%3:
            continue
        # Fold the top of the shard away from the bed of batter.
        length=scale*uniform(.88,1.675)
        width=scale*uniform(.619,1.012)
        angle=uniform(-pi,pi)
        side=normal.cross(V((1,0,0))).normalized()
        long=side.cross(normal)
        vx=long*cos(angle)+side*sin(angle)
        vy=side*cos(angle)-long*sin(angle)
        rise=uniform(.27,.885)*scale
        origin=len(vertices)
        vertices.append(tuple(p+normal*rise))
        tone.append(clamp(tintvalue-.063))
        size=randint(5,8)
        pitch=uniform(-.824,.836)
        for k in range(size):
            b=(k+uniform(-.218,.27))*TAU/size
            f=uniform(.68,1.33)
            flap = .516*cos(2*b+phase)+pitch*sin(b)+uniform(-.394,.464)
            tip = p+vx*(length*f*cos(b))+vy*(width*f*sin(b))+normal*(scale*flap)
            vertices.append(tuple(tip))
            tone.append(clamp(tintvalue+.23*flap+uniform(-.073,.098)))
            faces.append((origin,origin+k+1,origin+1+(k+1)%size))
    if vertices:
        geometry('Lifted corners',vertices,faces,material_,parent=parent,pigments=tone,smooth=False)
    tiny.mesh('Blistered crust',material_,1,.417,parent=parent,smooth=kind!='tender')
    pepper.mesh('Cracked pepper',salted_spice('pepper'),1,.332,parent=parent,smooth=False)


def fried(pos, dims, rot, kind='tender', *, parent=None, broken=0, toasted=0):
    """A perturbed superellipse winding around a gently irregular centerline."""
    mount=group('Fried '+kind,pos,rot,parent=parent)
    m=crunchy(kind)
    length,wide,tall=dims
    phase=uniform(-17.,18.)
    skew=uniform(-.388,.355)
    incline=uniform(-.268,.37)
    curt=kind=='curd'
    tender=kind=='tender'
    taper=uniform(-.19,.173) if not tender else uniform(.161,.338)
    kind_factor=.88 if curt else (1 if tender else .731)
    def axis(q):
        arch = .172*cos(3.727*q+phase)+.198*n(q*1.621,phase)
        y = (skew*q*q+.142*sin(3*q+phase)+.081*n(q*4.36,phase))*(.56 if curt else 1.)
        return y,arch*(.64 if curt else 1.)
    def batter(u,v):
        a = TAU*u
        c,s=cos(a), sin(a)
        q = 2*v-1
        q = sin(q*pi*.5) if q*broken<=0 else q
        x = .5*length*q
        y0,z0 = axis(q)
        d = abs(q)*(.398 if broken*q>0 else 1.)
        taper_end = max(.000003,1-d**(2.48 if curt else 3.064))**.471
        widest = (.5*wide)*(1+taper*q+.089*n(3*q,4+phase))
        thick = .5*tall*(1+.09*cos(q*6+phase))
        y = widest*powr(c,.872)*taper_end
        z = thick*powr(s,.85)*taper_end
        dents = n(x*.617,y*.723+phase,z*.972)
        skin = n(2.39*x+phase,2.88*y,2.46*z+3.07)
        grit = n(6.586*x,6.14*y+phase,z*6.763)
        pits = n(11.82*x+phase,14.36*y,z*13.333)
        delta = (dents*.339+skin*.255+grit*.161+pits*.091)*kind_factor
        delta *= smooth(.002,.54,taper_end)
        a1 = (q+.06*sin(u*13))*3.46
        dx = kind_factor*(.142*skin+.067*grit+.03*pits)+.155*dents
        if broken*q>0:
            dx += smooth(.7,1,abs(q))*(.183*sin(3.43*y+.546)+.218*n(phase,y*3.1,z*2))
        dz = delta*s+.041*cos(3*a+a1)
        if not curt and not tender:
            dz += .065*sin(y*13.37+1.036*x+3*dents)+.11*skin
        shade = (.459+.213*skin+.184*grit+.141*pits+.164*dents+.059*cos(a1)+
                 .11*n(x*.867,phase,y*.471)-toasted)
        if broken*q>0 and abs(q)>.91:
            shade += .134
        return x+dx,y+y0+delta*c,z+z0+dz,shade
    resolution = 94 if not curt else 53
    steps=max(43,round(length*11.8))
    surface('Dipped batter',batter,resolution,steps,m,parent=mount)
    crust_flakes(mount,batter,kind,dims,phase,toasted,broken,
                 round(length*wide*(48 if tender else (23 if curt else 15))))
    if broken:
        face=1 if broken>0 else 0
        cy,cz=axis(broken)
        if curt:
            center=cheese()
        else:
            center=whitefish()
        def core(u,v):
            x,y,z,_=batter(u,face)
            r=.951*v
            x = x*r + .5*length*broken*(1-r)
            mask=max(.0,1-r**2.21)
            wiggle=.144*n(3.78*r*y,4*r*z,phase)+.041*n(16*r*y,13*r*z,phase)
            relief=(.413 if curt else .487)*mask**.622+wiggle
            if not curt:
                relief += .124*cos(9.681*r*y+5.13*r*z+phase)*v
            return x+broken*relief,cy+(y-cy)*r,cz+(z-cz)*r
        surface('Torn open',core,resolution,36,center,parent=mount,reverse=broken>0,thick=.028)
        def edge(u,v):
            x,y,z,s=batter(u,face)
            w=1-.153*v
            return (x+broken*(.057*sin(pi*v)+.073*v),cy+(y-cy)*w,
                    cz+(z-cz)*w,s+.129*v)
        surface('Golden rim of batter',edge,resolution,5,m,reverse=broken<0,parent=mount)
        if not curt:
            flake_fish(mount,core)
    return mount


def cheese():
    return saved('hot cheddar',lambda:material('Molten Wisconsin cheddar','ffdf91',rough=.278,
                       spec=.409,coat=.194,cr=.269,sss=.148,bump=(18,.006)))


def strand(a,b,r,sag,root):
    cheese_=cheese()
    points,radii=[],[]
    for i in range(57):
        u=i/56.
        q=lerp(V(a),V(b),u)
        q.z-=sag*sin(pi*u)**.875
        q.y+=.076*sin(5*u)*sin(pi*u)
        q.x+=.043*cos(6.2*u)
        points.append(q)
        radii.append(r*(.68+1.474*abs(2*u-1)**3+.152*sin(7*u)))
    tube('Drawn cheese',points,radii,cheese_,sides=13,parent=root)


def whitefish():
    return saved('cod white',lambda:material('White flaky cod',['dfc99e','fff4d9','fffaea'],
                rough=.472,spec=.32,sss=.154,bump=((3,8,21),.017,.605)))


def flake_fish(root,core):
    m=whitefish()
    # Delicate layers of white cod break unevenly below the batter.
    for j in range(69):
        u=uniform(.029,.81)
        v=uniform(.029,.876)
        x,y,z=core(u,v)
        extent=uniform(.356,.871)
        angle=uniform(-.371,.291)
        def scale(a,b):
            off=a-.5
            return (.079*cos(5*a)+.138*b+.057*cos(6*b+a),
                    off*extent, .159*b+.127*n(a*2,b*3,j*.44)+off*off*.166)
        surface('Cooked flake',scale,11,5,m,wrap=False,pos=(x-.159,y,z),
                rot=(angle,uniform(-.846,.398),uniform(-.672,.69)),thick=.066,parent=root)


def chicken():
    daylight(direction=(-1.294,.94,1.271),power=5.193,softness=7.42,exposure=-.336,fill=1.095)
    table(.169,end=42.18,dark=.527)
    napkin((10.387,.271,.017),.32,width=12.38,depth=32,color='abc3ae',plain=True)
    maple((-8.26,10.183,.06),1.147,.604,2)
    plate(12.86,rim='46505d',tone='364341')
    liner=paper(angle=-.203,sides=(21.387,20.234),cup=1.361,plain=False,
          color='244936',plate_radius=12.86)
    plate_contact(liner.children[0].active_material, 1.106, .473)
    fries((2.138,5.931,.693),-.227,mound=4,crinkle=True,scale=1.165,length=7.529)
    ramekin((5.769,-3.686,.674),'rath',2.846,color='ece0cd',height=2.84)
    fried((-2.061,-4.533,1.811),(12.105,3.244,2.598),(.118,-.051,.321))
    fried((-1.772,-.674,1.919),(13.116,3.46,2.752),(-.12,-.007,.199),toasted=.066)
    fried((-1.638,.747,3.836),(12.768,3.488,2.534),(-.102,-.136,-.146),toasted=-.041)
    crumbs((.21,-1.394,.672),(7.838,6.741),321,size=.093,inner=.617)
    crumbs((-.248,-1.774,.693),(7.665,6.278),101,size=.048,inner=.731,kind='salt')
    camera(21.115,(-.481,-.498,2.614),44.39,focal=61,fstop=12.87,shift=-2.135)


def curds():
    daylight(direction=(1.311,.83,1.388),power=5.711,softness=5.817,exposure=-.342,fill=1.173)
    table(-.228,end=41.48,dark=.542)
    napkin((-7.618,-.81,.012),-.294,width=11.85,depth=27.66,color='7c2520',plain=True)
    maple((6.109,7.89,.038),.928,-.387,1)
    plate(9.83,rim='20313e',tone='f0e6ce',height=1.023)
    liner=paper(angle=.271,sides=(17.991,16.817),cup=1.716,plain=False,color='a51c13',plate_radius=9.576)
    plate_contact(liner.children[0].active_material, .859, .526)
    ramekin((-3.897,4.372,.717),'ranch',2.816,metal=True,height=3.666)
    base = group('Fresh curds',(0,0,.514))
    layout=[
        (-5.457,-2.015,1.259,3.33,2.677,2.478,.799),
        (-4.812,.328,1.371,3.521,2.497,2.381,-.641),
        (-2.725,-1.692,1.376,3.03,2.693,2.67,-.86),
        (-.651,-2.156,1.146,3.057,2.36,2.141,.51),
        (1.727,-2.113,1.265,3.489,2.422,2.411,.046),
        (4.468,-2.741,1.415,3.764,2.765,2.643,.949),
        (5.412,-.146,1.377,3.512,2.428,2.361,1.649),
        (4.348,2.378,1.49,3.926,2.712,2.324,.139),
        (1.863,4.365,1.281,3.663,2.507,2.267,.429),
        (1.944,1.397,1.305,3.436,2.597,2.632,.123),
        (-.372,.066,1.41,3.371,2.728,2.57,-.191),
        (-4.521,-1.639,3.246,3.373,2.148,2.143,.427),
        (-2.151,-.847,3.551,3.878,2.246,2.396,1.731),
        (.884,-1.465,3.235,3.794,2.263,2.173,.684),
        (3.904,-1.874,3.457,3.173,2.434,2.012,1.891),
        (3.257,1.862,3.434,3.888,2.267,2.496,2.716),
        (.541,1.478,3.451,3.681,2.381,2.18,.103),
        (-.445,.296,5.063,3.853,2.13,2.224,.697),
        (2.062,.193,5.122,3.374,2.18,2.047,1.517),
    ]
    for x,y,z,length,width,thick,yaw in layout:
        fried((x,y,z),(length,width,thick),(uniform(-.48,.55),uniform(-.33,.327),yaw),
              'curd',parent=base,toasted=uniform(-.108,.167))
    # One curd pulled open in the foreground. Both halves rest on the bed.
    a = fried((-2.818,-4.906,1.562),(3.52,2.767,2.579),(.118,.03,-.58),
             'curd',parent=base,broken=1)
    b = fried((2.395,-4.777,1.487),(3.777,2.89,2.589),(-.238,.057,.591),
             'curd',parent=base,broken=-1)
    for j in range(6):
        y,z = -.135+.237*cos(j*2.69),.326*sin(j*2.844)
        left = a.location/CM + a.rotation_euler.to_matrix()@V((1.851,y,z+.054))
        right= b.location/CM + b.rotation_euler.to_matrix()@V((-1.985,y,z-.151))
        strand(left,right,[.137,.198,.066,.047,.058,.088][j],.123+.077*j,base)
    crumbs((0.,-1.732,.641),(5.89,4.945),254,size=.057,inner=.625)
    camera(16.591,(0,-1.141,2.832),36.54,focal=63,fstop=14.73,shift=-3.405)


def lemon(pos, rot):
    home=group('Lemon wedge',pos,rot)
    peel=material('Lemon zest',['d89000','f7bb00','ffe118'],rough=.373,sss=.059,bump=(16,.038,.51))
    pith=material('Pith',['f2d188','ffeeb8','ffefbd'],rough=.528,sss=.157,bump=(12,.039))
    flesh=material('Fresh pulp',rough=.262,spec=.363,sss=.178,coat=.169,cr=.229)
    t,p=shader(flesh)
    segments=cells(t,4.93)
    grain=cloud(t,17)
    pattern=add(t,mult(t,segments,.257),mult(t,grain,.851))
    juice=ramp(t,pattern,[(.17,'e29505'),(.376,'f6b807'),(.613,'ffdc27'),(.742,'ffea78'),(.94,'fff2a6')])
    plug(t,juice,p['Base Color'])
    plug(t,relief(t,pattern,.029,.716),p['Normal'])
    # Eight radial pulp segments, a pale rind and the outer yellow skin.
    radius=3.387
    lobes = (0., .381, .783, 1.127, 1.528, 1.987, 2.419, 2.761, pi)
    sacs = Scatter()
    local = rng.Random(42901)
    vesicle = material('Cut citrus vesicles', rough=.221, spec=.402, sss=.141,
                       coat=.182, cr=.158, bump=(12.47,.009,.537))
    t,s = shader(vesicle)
    yellow = ramp(t, field(t), ['e3a10e','f5bb11','ffdb36','ffeb7b','fff0b9'])
    plug(t, yellow, s['Base Color'])
    def shell(u,v):
        a=u*pi
        q=(v-.5)*1.143
        r=radius+.019*n(28*u,5*v)
        return 1.097*r*cos(a),r*sin(a)*sin(q),-r*sin(a)*cos(q)
    surface('Zest',shell,92,18,peel,wrap=False,thick=.072,parent=home)
    for sign in (-1,1):
        def edge(u,v):
            a=u*pi
            q=sign*.546
            r=radius*(1-v*.161+.009*sin(52*u)+.006*n(49*u,4*v))
            return 1.097*r*cos(a),r*sin(a)*sin(q),-r*sin(a)*cos(q)
        surface('White rim',edge,142,14,pith,wrap=False,thick=.093,parent=home)
        def zest(u,v):
            a=u*pi
            q=sign*.573
            r=radius*(1.011-.043*v+.008*cos(41*u)+.006*n(48*u,v*2))
            return 1.097*r*cos(a),r*sin(a)*sin(q),-r*sin(a)*cos(q)
        surface('Yellow rind',zest,144,7,peel,wrap=False,thick=.051,parent=home)
        for j in range(8):
            def wedge(u,v):
                theta=lerp(lobes[j],lobes[j+1],.011+.978*u)
                theta+=.009*sin(6*v+1.712*j)+.003*n(19*v,j)
                ang=sign*.572
                r=radius*(.048+.861*v-.041*abs(2*u-1)**7*v**5+.005*n(3*u,31*v))
                bump=.043*sin(pi*u)*sin(v*pi)+.016*n(12*u,12*v,j)
                return (1.097*r*cos(theta),r*sin(theta)*sin(ang)+bump*sign,
                        -r*sin(theta)*cos(ang)+.274*bump)
            surface('Pulp segment',wedge,29,44,flesh,wrap=False,
                    thick=.051,parent=home,reverse=sign>0)
            if sign == -1:
                # Each short strand points along its own segment of the wedge.
                # Scatter more strands at the wide, outer end of each segment.
                for k in range(84):
                    u=local.uniform(.066,.934)
                    v=.079+.883*sqrt(local.random())
                    wave=local.uniform(-.077,.077)
                    p=V(wedge(u,v))
                    direction=V(wedge(u+wave,v+.032))-V(wedge(u-wave,v-.032))
                    p.y-=local.uniform(.013,.031)
                    extent=local.uniform(.051,.129)*min(1.,(1-v)*23.)
                    r=local.uniform(.029,.057)*min(1.,v*3.166)
                    sacs.add(p,(r,.691*r,extent),direction.to_track_quat('Z','Y'),
                             local.uniform(.09,.921))
        def membrane(u,v):
            a=pi*u
            q=sign*.514
            d=3.21*v
            return d*cos(a),d*sin(a)*sin(q),-d*sin(a)*cos(q)
        surface('Juice sacs',membrane,87,24,pith,wrap=False,parent=home)
    sacs.mesh('Lemon juice sacs',vesicle,2,parent=home)
    box('Center membrane',(0,0,-.036),(7.374,.162,.126),pith,.054,parent=home)
    return home


def fish():
    from counter_grill import bun
    daylight(direction=(1.275,.916,1.094),power=5.573,softness=7.19,fill=1.115,exposure=-.329)
    table(.249,end=45.44,dark=.473)
    napkin((-10.315,1.841,.012),-.16,width=10.738,depth=33.948,color='366075')
    maple((10.33,10.386,.063),.988,-.89,2)
    plate(13.463,rim='264d69',tone='f4eddf')
    plate_contact(porcelain('f4eddf'), 1.337, .676)
    fries((3.835,4.346,.669),.197,mound=4,crinkle=True,scale=1.158,length=7.53)
    bun((-4.086,7.18,.554),3.257,4.052,rotation=(.075,-.049,.53),dark=.094,seed_count=27)
    ramekin((6.438,-3.658,.542),'tartar',2.981,height=3.091,color='f6ebd6')
    slaw((-7.274,3.373,1.017),radius=2.327,height=2.323,count=149)
    fried((-2.118,1.523,1.816),(12.907,4.384,3.162),(-.114,-.054,.133),'cod',toasted=.026)
    fried((-1.632,-3.323,1.806),(11.844,4.377,3.149),(.036,.013,.507),'cod',broken=-1,toasted=-.029)
    wedge=lemon((1.315,-7.486,3.074),(-.139,-.017,.212))
    wedge.scale=(.829,)*3
    flat_parsley((3.164,-6.978,.551),.288,1.073)
    crumbs((-.615,-1.411,.489),(8.43,7.29),164,size=.089,inner=.541)
    crumbs((-.817,-2.351,.497),(8.13,6.461),52,size=.061,inner=.643,kind='herb')
    camera(22.681,(-.262,-.602,2.236),43.46,focal=62,fstop=15.65,shift=-2.118)
