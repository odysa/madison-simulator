"""Pub burger, smoked pork and grilled bratwurst."""
from counter_food import *


def bakery(key='brioche'):
    """Model browning across a roll, from cut crumb to the glossy baked dome."""
    def dough():
        m = material('Fresh '+key,rough=.413,spec=.31,sss=.048)
        t,p = shader(m)
        bubbles = cells(t, 8.15)
        holes = affine(t,bubbles,-7.41,1.38,True)
        splits = cells(t, .909,feature='DISTANCE_TO_EDGE')
        rip = affine(t,splits,-81,1.04,True)
        pore = cloud(t,17.4,3,.572)
        crease = cloud(t,(2.13,2.75,7.57),3,.62,.89)
        toast = cloud(t,1.12,4,.662,.46)
        base = field(t)
        crumb = affine(t,base,4.27,-2.09,True)
        # The denser skin has tiny blisters. The exposed inside is matte and porous.
        darken = add(t,mult(t,holes,.275),mult(t,rip,.09))
        peak = add(t,add(t,mult(t,pore,.187),mult(t,crease,.211)),mult(t,toast,.32))
        pig = add(t, mult(t,base,.787), mult(t,peak,.658))
        pig = add(t, pig,mult(t,darken,-.42))
        palette = [(.023,'290d06'),(.206,'591a07'),(.337,'933508'),(.459,'b54f0c'),
                   (.58,'d58027'),(.661,'efad54'),(.757,'f8c579'),(.832,'ffdb9b'),
                   (.92,'ffeac1'),(.991,'ffeecb')]
        plug(t,ramp(t,pig,palette),p['Base Color'])
        gloss = add(t,affine(t,pore,.34,.144),mult(t,crumb,.31))
        plug(t,add(t,gloss,.064),p['Roughness'])
        plug(t,affine(t,crumb,-.057,.06),p['Coat Weight'])
        shape = add(t,mult(t,peak,1.81),mult(t,darken,-2.395))
        plug(t,relief(t,shape,.041,.744),p['Normal'])
        return m
    return saved(('bakery',key),dough)


def bun(pos, radius=5.554, height=3.94, *, bottom=False, rotation=(0,0,0),
        seed_count=117, dark=0, parent=None):
    root = group('Toasted brioche',pos,rotation,parent=parent)
    m = bakery()
    bias = uniform(1,17)
    def at(u,v):
        a = TAU*u
        c,s = cos(a),sin(a)
        if bottom:
            p = (v-.5)*pi
            r = max(.0001,cos(p))**.377*(1+.052*sin(p))
            z = height*(.5+.5*powr(sin(p),.63))
            shade = .442+.13*cos(4*p)-.136*smooth(.0,-.64,p)+.29*smooth(.325,.94,p)
            if p>.644:
                shade -= .201*exp(-22*(p-.674)**2)
        elif v<.166:
            f = v/.166
            r = lerp(.001,.871,f)
            z = .061+.011*f
            shade = .71-.236*f
        elif v<.336:
            f = (v-.166)/.17
            r = .871+.129*sin(f*pi*.5)
            z = height*(.019+.189*(1-cos(f*pi*.5)))
            shade = .531+.184*sin(f*pi)-.196*f
        else:
            f = pi*.5*(v-.336)/.664
            r = max(.0001,cos(f))**.927
            z = height*(.208+.792*sin(f))
            shade = .329-.139*sin(f)**2+.078*cos(f*4)+.042*sin(f)
        x,y = r*radius*c,r*radius*s
        tilt = n(.377*x,.452*y,bias+.273*z)
        aging = n(x*2.19,y*1.971,bias+.919*z)
        crumbs_ = n(8*x,8*y,3.337*z+bias)
        amount = .15*tilt+.043*aging+.028*crumbs_
        pleat = max(0,n(x*3.01,y*3.3,z*1.703+bias))
        k = smooth(.66,.996,r)
        side = k*(.103*n(x,y,bias)+.03*sin(24*a+4.728*z+2*tilt)+.023*sin(79*a+6.454*z+aging)-
                  .268*pleat**2.11)
        radial = (amount+side)*smooth(.04,.7,r)
        x += radial*c
        y += radial*s
        z += (.061*tilt+.022*aging+.014*crumbs_+.65*amount)*smooth(0.,.41,z)
        shade += .174*tilt+.106*aging+.073*crumbs_+k*.095*pleat
        return x,y,z,shade-dark
    surface('Bun heel' if bottom else 'Brioche crown',at,288,87,m,parent=root)
    if not bottom and seed_count:
        flakes = Scatter()
        centers = []
        for _ in range(seed_count*2):
            a = TAU*random()
            r = sqrt(random())*.94
            v = .336+(.664*2/pi)*acos(max(.012,r)**(1/.927))
            cx,cy,cz,_ = at(a/TAU,v)
            if any((x-cx)**2+(y-cy)**2 < .27**2 for x,y in centers):
                continue
            centers.append((cx,cy))
            normal = V((cx/radius,cy/radius,
                        sqrt(1-r*r)*radius/(height*.79))).normalized()
            orient = normal.to_track_quat('Z','X')
            orient = orient @ Euler((uniform(-.131,.13),uniform(-.137,.127),
                                      uniform(0,pi))).to_quaternion()
            length = uniform(.148,.201)
            flakes.add(V((cx,cy,cz))+normal*.028,
                       (length,length*uniform(.432,.59),.051),orient,uniform(.19,1))
            if len(centers)>=seed_count:
                break
        flakes.mesh('Sesame seeds',salted_spice('sesame'),2,.046,parent=root)
    return root


def grill_beef(pos,parent):
    m=material('Chargrilled ground chuck',rough=.428,spec=.375,coat=.129,cr=.244)
    t,p=shader(m)
    low=cloud(t,1.882,4,.621,.744)
    grit=cloud(t,11.44,3,.71,.31)
    juice=cloud(t,5.7,4,.598)
    ash=affine(t,juice,4.44,-2.412,True)
    fiber=add(t,add(t,mult(t,low,.429),mult(t,grit,.398)),mult(t,field(t),.247))
    color=ramp(t,fiber,[(.184,'080403'),(.376,'24110a'),(.452,'401f10'),
                        (.527,'5f2816'),(.611,'843c1a'),(.725,'b86231'),(.814,'cf9553')])
    plug(t,mix(t,color,'190b05',mult(t,ash,.57)),p['Base Color'])
    plug(t,affine(t,grit,.415,.147),p['Roughness'])
    plug(t,relief(t,add(t,add(t,grit,low),ash),.069,.884),p['Normal'])
    root=group('Beef patty',pos,parent=parent)
    root.scale.z=1.063
    def meat(u,v):
        a,phi=TAU*u,(v-.5)*pi
        r=5.521*max(.0004,cos(phi))**.447
        z=1.069*powr(sin(phi),.572)
        x,y=r*cos(a),r*sin(a)
        surface_noise=n(1.645*x,1.88*y,2.3*z)
        meat_noise=n(5.2*x,4.66*y,5.3*z)
        rad= .259*n(.762*x,.811*y,z*.377)+.2*surface_noise+.178*meat_noise
        rad+= .102*n(10.4*x,10.5*y,12.341*z)+.097*cos(11*a)*r/5.53
        rad=min(5.583-.251*smooth(.251,.86,z),r+rad)
        h=z+.057*n(1.3*x,1.6*y,5*z)+.16*meat_noise+.071*n(x*.469,y*.36,z)
        return rad*cos(a),rad*sin(a),h,.288+.32*meat_noise+.37*surface_noise+.21*(1-abs(z))
    surface('Seared meat',meat,348,83,m,parent=root)
    ground=Scatter()
    for i in range(2924):
        u = uniform(.409,1.091)
        v = clamp(gauss(.5,.223),.224,.772)
        x,y,z,light=meat(u,v)
        w=uniform(.052,.163)*(1-.59*smooth(.32,.975,z))
        ground.add((x,y,z),(w,w*uniform(.58,1.7),w*uniform(.718,1.443)),
                   (uniform(0,2.6),uniform(0,3),u*TAU),
                   shade=clamp(light+uniform(-.23,.286)))
    ground.mesh('Charred edges',m,1,.312,parent=root)
    return root


def melty(pos, theta, *, orange=True,parent=None):
    hue = ('b24e01','f18503','ffba16','ffd956') if orange else ('d39745','e9c46d','ffdf99','ffeabe')
    m=material('Melted cheddar' if orange else 'Melted Swiss',rough=.295,
               coat=.156,cr=.192,spec=.393,sss=.097)
    t,p=shader(m)
    cheese=cloud(t,3.12,3,.51,.42)
    stretch=cloud(t, (.864,1.15,3.84),2,.49)
    c=add(t,mult(t,cheese,.32),mult(t,stretch,.672))
    plug(t,ramp(t,c,hue),p['Base Color'])
    plug(t,relief(t,cheese,.025,.596),p['Normal'])
    phase = uniform(.01,5)
    half = 5.294 if orange else 4.986
    def cheese_surf(u,v):
        a = TAU*u
        x,y = cos(a),sin(a)
        b = a-theta
        distance = half / (abs(cos(b))**11+abs(sin(b))**11)**(1/11)
        distance += .138*sin(7*a+phase)+.048*n(x*9.14,y*8,phase)+.061*sin(a*14.617+phase)
        d = max(.0001,v)*distance
        # Rounded bend over the beef instead of a sharp horizontal brim.
        delta = max(0,d-4.869)
        wrap = 1.-exp(-1.668*delta)
        radius = min(d,4.869)+(1.271 if orange else 1.143)*wrap
        drape = (delta-.593*wrap)*(.856+.078*sin(7*a+phase))
        slope = wrap*.072*n(8.42*x,8*y,d)
        r = radius+.035*n(5*x,4*y,2.51*d)+slope
        z = .061*cos(5*a+d)+.107*n(x*d,y*d,phase)+.048*n(2.62*x*d,2*y*d,phase)
        z -= drape+.198*smooth(4.875,5.743,d)
        z += .096*sin(a*16)*smooth(4.21,5.9,d)
        z -= .243*exp(-31*(a-4.356)**2)*(v**7)
        return r*x,r*y,z
    return surface('Draped cheese',cheese_surf,234,64,m,reverse=True,pos=pos,
                   parent=parent,thick=.105,bevel=.023,steps=2)


def rashers(pos, theta, *, parent):
    m = material('Crispy bacon',rough=.319,spec=.37,coat=.138,cr=.17,sss=.046)
    tree,p=shader(m)
    steak = cloud(tree,(.589,4.321,3.04),4,.65,.349)
    grain = cloud(tree,(2.411,17.822,3.14),3,.562)
    v = add(tree,add(tree,mult(tree,steak,.462),mult(tree,grain,.242)),mult(tree,field(tree),.394))
    color = ramp(tree,v,[(.242,'341105'),(.379,'651604'),(.474,'973718'),
                          (.55,'b64618'),(.668,'ea8e47'),(.76,'efb477'),(.889,'f7c88e')])
    plug(tree,color,p['Base Color'])
    plug(tree,relief(tree,add(tree,steak,grain),.062,.76),p['Normal'])
    for index, (dx,dy,angle,length) in enumerate([
        (-.34,-2.395,theta,10.814),(.621,-.318,-theta*1.417,11.09),
        (.372,2.614,theta*1.23,9.81)
    ]):
        phase=uniform(0,TAU)
        def shape(u,v):
            x = (u-.5)*length
            y = (v-.5)*(2.247+.32*n(x,u,phase))
            wavy = 2.843*x+phase+.82*n(x*.921,y,.7)
            z = (.128*sin(wavy)+.058*cos(2.3*wavy+v)+.053*n(5*x,5*y,phase)+
                 .111*sin(4.633*v+x)+.121*n(x*.812,y,phase))
            x -= .139*sin(4*v+phase)
            y += .206*cos(wavy*.59)+.107*n(u*17,phase,v)
            z -= .212*abs(2*u-1)**6
            light = .32+.497*cos(15.3*v+1.08*cos(x*1.43)+phase)+.145*n(x,3*y,phase)
            return x,y,z,clamp(light+.13)
        surface('Bacon',shape,104,24,m,wrap=False,parent=parent,pos=(pos[0]+dx,pos[1]+dy,pos[2]+index*.063),
                rot=(0,0,angle),thick=.139,bevel=.043)


def aioli(height, radius, parent):
    sauce = dressing('mayo')
    def ripple(r,z,a,j):
        k = r/radius
        drip = k*(.241*cos(a*8+.83)+.175*sin(17*a))
        f = 1+(.051*sin(12*a)+.021*cos(28*a))*k
        if height>4:
            trail = .261*exp(-114*(a-4.721)**2)+.436*exp(-188*(a-5.191)**2)
            trail += .226*exp(-103*(a-3.921)**2)
            f += k*(.052+.116*trail)
            drip -= trail*smooth(.59,.979,k)
        return r*f*cos(a),r*f*sin(a),z+min(.0,drip)*k-.038*sin(7*a)
    lathe('Garlic aioli',[(0,-.07),(.74*radius,-.087),(.957*radius,-.114),
           (radius,-.026),(1.014*radius,.086),(.966*radius,.191),(.8*radius,.199),(0,.23)],
           sauce,pos=(0,0,height),parent=parent,resolution=186,subsurf=1,warp=ripple)


def burger():
    daylight(exposure=-.253, direction=(-1.44,.715,1.031),power=5.91,fill=1.24,softness=6.8)
    table(.217,end=25.05,dark=.42)
    autumn(chair=20.83,shade=.714)
    bpy.data.materials['Water glints'].node_tree.nodes.get('Emission').inputs[1].default_value=2.381
    napkin((-9.328,.541,0),-.31,width=11.11,depth=29.18,color='6d2530',plain=True)
    maple((7.98,7.91,.071),1.018,-.326,1)
    plate(11.718,rim='25423f',tone='eee4c4')
    paper(angle=-.302,sides=(20.48,18.51),plain=True,cup=1.37)
    fries((4.38,4.728,.689),.53,crinkle=False,mound=4,scale=.89,length=7.036)
    ramekin((-5.796,4.069,.625),'ketchup',2.623,height=2.644,metal=True)
    root=group('The pub stack',(-.312,-1.017,.583))
    bun((.024,0,0),radius=5.326,height=1.798,bottom=True,parent=root)
    aioli(1.657,4.81,root)
    lettuce((0,0,1.844),6.369,count=8,parent=root)
    lettuce((-.15,0,2.023),6.044,count=9,depth=.914,parent=root)
    for x,y,z,t in [(-2.172,-1.479,2.259,-.09),(2.06,-1.673,2.398,.081),
                    (.243,2.141,2.38,.09)]:
        tomato((x,y,z),(.023,t,.196),3.267,root)
    onion((.16,-1.287,2.657),(.04,.049,.12),4.258,parent=root)
    grill_beef((-.032,-.055,3.646),root)
    melty((-.07,-.047,4.903),-.416,orange=False,parent=root)
    melty((.05,-.08,4.995),.312,parent=root)
    rashers((0,-.293,5.145),.438,parent=root)
    onion((-.433,-.719,5.397),(.011,.046,.124),4.673,parent=root)
    onion((1.36,-2.359,5.467),(-.046,-.021,.21),2.897,parent=root)
    pickle((-2.471,-2.987,5.632),.474,tilt=(.091,.026),parent=root)
    pickle((.517,-3.248,5.712),.106,tilt=(.051,-.138),parent=root)
    aioli(5.831,5.147,root)
    bun((.102,.16,5.873),radius=5.746,height=3.846,rotation=(.032,.027,.1),
        seed_count=154,parent=root)
    crumbs((-.55,-2.167,.557),(7.45,6.614),156,size=.068,inner=.75)
    crumbs((-.47,-2.166,.564),(7.023,6.671),42,size=.056,kind='sesame',inner=.75)
    camera(17.68,(-.303,-1.068,5.021),18.49,focal=62,fstop=10.76,shift=-4.01)


def pork_material():
    m = material('Pulled pork',rough=.361,coat=.178,cr=.236,sss=.046,spec=.376)
    t,p=shader(m)
    end=cloud(t,(3.1,3.1,10.53),3,.743,.639)
    shine=cloud(t,1.13,4,.66,.66)
    f=add(t,mult(t,field(t),.813),add(t,mult(t,end,.232),mult(t,shine,.125)))
    pigment=ramp(t,f,[(.098,'1b0b04'),(.226,'441004'),(.337,'721607'),(.435,'912306'),
                      (.544,'a93b0d'),(.621,'b74a25'),(.72,'d16c3d'),(.798,'e79466'),
                      (.916,'e7a484'),(.98,'f0c79f')])
    plug(t,pigment,p['Base Color'])
    plug(t,affine(t,shine,.44,.128),p['Roughness'])
    plug(t,relief(t,end,.054,.713),p['Normal'])
    return m


def pulled_pork(home):
    root=group('Smoked pork',(0,0,3.353),parent=home)
    meat=pork_material()
    def base(x,y,z):
        coarse = n(1.766*x,1.32*y,2.57*z)
        glaze = n(.716*x,.81*y,.5*z)
        crack = n(x*6,y*6,z*6)
        rr = 1+.103*coarse+.078*glaze+.026*crack
        return x*rr,y*rr,z*rr,.163+.293*coarse+.118*glaze
    oval('Shoulder', (0,0,0),(5.288,5.392,1.985),meat,shape=base,res=212,bands=91,parent=root)
    # Bent, tapering strips. Some split lengthwise into pale muscle fibres.
    points,faces,values=[],[],[]
    ends = Scatter()
    for j in range(254):
        a=uniform(2.18,7.16)
        core_z=uniform(-1.45,1.44)
        scale=.857+.143*sqrt(1-(core_z/1.77)**2)
        base_radius=uniform(4.917,5.566)*scale
        width=uniform(.106,.367)
        length=uniform(1.37,4.694)
        slope=uniform(-.493,.58)
        phase=uniform(-3.19,3.84)
        shade=uniform(.072,.811)
        bark=(random()>.46)
        def strand(t, v):
            lengthwise = (t-.5)
            direction = a+lengthwise*length/5.285
            radial = base_radius+.278*cos(6.67*t+phase)+.296*abs(1-2*t)**3
            if t<.12:
                radial -= .318*(1.-t/.12)
            rr=.098*n(t*11,v*3,phase)+.048*sin(t*7+v*5)
            edge=sin(t*pi)**.318+.21
            w=width*(edge+.128*n(t*21,phase))
            b=v*TAU+.54*t
            upwards=(.068*sin(10*t+phase)+.119*n(t*7,phase,core_z)+
                     .084*cos(5*b+t)+w*sin(b)*.651)
            s=core_z+slope*length*lengthwise+upwards-.276*powr(t,.61)
            s=clamp(s,-1.758,1.828)
            r=radial+.831*w*cos(b)+rr
            c=shade-.191*smooth(.77,1,t)*bark+.06*sin(7*b+phase)+.118*n(15*v,phase)
            return (r*cos(direction),r*sin(direction),s),c
        start=len(points)
        nw,nh=12,19
        for i in range(nh):
            for k in range(nw):
                pt,c=strand(i/(nh-1),k/nw)
                points.append(pt)
                values.append(c)
        faces.extend(tuple(start+i for i in f) for f in grid_faces(nw,nh,reverse=True))
        faces.append(tuple(range(start,start+nw)))
        faces.append(tuple(reversed(range(len(points)-nw,len(points)))))
        if j%4==0:
            pt,_=strand(1,.969)
            ends.add(pt,(width*.787,width*.85,width*.531),(slope,phase,a),shade=max(.031,shade-.299))
        if j%3==1:
            for extra in range(3):
                after,off=uniform(-.113,.164),uniform(.032,.153)
                route=[]
                for step in range(21):
                    u=.194+.04*step
                    pt,val=strand(u,off)
                    r=after+off*.21
                    route.append((pt[0]+r*cos(a),pt[1]+r*sin(a),pt[2]+.058*extra*u))
                size=uniform(.021,.062)
                strand_color=clamp(shade+.107+extra*.03)
                def ridge(i,p,b,s,t,w):
                    return (*tuple(p+s*w*cos(b)+t*w*sin(b)),strand_color)
                tube('Fine shredded ends',route,[size*(1-.746*i/20) for i in range(21)],meat,
                     sides=5,wave=ridge,parent=root)
    geometry('Ribbons of barbecue',points,faces,meat,pigments=values,parent=root)
    ends.mesh('Smoke ring and bark',meat,2,.317,parent=root)
    return root


def smoke():
    daylight(direction=(1.03,1.028,1.072),softness=6.46,exposure=-.268,power=5.698,fill=1.236)
    table(-.372,end=23.8,dark=.513)
    autumn(chair=-17.9,shade=.92)
    bpy.data.materials['Water glints'].node_tree.nodes.get('Emission').inputs[1].default_value=3.813
    napkin((9.853,.374,0),.27,width=10.851,depth=31.62,color='17645a',plain=True)
    maple((-7.81,4.64,.051),1.,.769,0)
    plate(11.574,rim='944128',tone='ede5cb')
    paper(angle=.329,sides=(19.204,18.243),cup=1.011,color='8e1b0c')
    ramekin((5.815,4.625,.594),'barbecue',2.751,color='f7ece1',height=3.308)
    pickle((6.643,-2.983,1.091),.624,radius=1.795,tilt=(-.159,-.162))
    pickle((7.065,-.743,1.261),-.397,radius=1.866,tilt=(-.116,-.119))
    root=group('KC sandwich',(-.631,-.825,.57))
    bun((.081,.134,.016),5.405,1.742,bottom=True,parent=root)
    pickle((3.09,-2.368,1.763),.104,radius=1.972,tilt=(-.16,-.142),parent=root)
    pickle((-1.475,-3.579,1.704),.44,radius=1.891,tilt=(.146,.099),parent=root)
    pulled_pork(root)
    slaw((.121,-.313,5.212),radius=4.931,height=1.304,count=312,parent=root)
    for a in ((-2.427,-3.449,5.041),(.944,-3.712,5.293),(3.49,-1.214,5.112)):
        slaw(a,radius=1.61,height=.786,count=31,parent=root)
    bun((.101,.55,5.821),5.868,3.692,rotation=(-.075,.096,.23),seed_count=0,
        dark=.034,parent=root)
    crumbs((-.82,-2.53,.555),(7.29,5.702),78,size=.081,inner=.836)
    camera(18.427,(-.21,-.763,5.018),22.165,focal=63,fstop=12.1,shift=-4.064)


def sub_roll(home):
    crust=bakery()
    # One sliced torpedo roll. The cut stays open at the top and the two
    # rounded heels join just below the sausage.
    side = [(0.012,.311,.62),(.646,.056,.56),(1.731,.023,.488),
            (2.231,.061,.462),(2.996,.389,.508),(3.592,1.086,.642),
            (3.881,1.943,.573),(3.973,2.552,.449),(3.829,3.236,.324),
            (3.584,3.702,.263),(3.109,4.036,.207),(2.571,4.168,.245),
            (2.131,4.157,.337),(1.892,4.076,.443),(1.791,3.997,.677),
            (1.759,3.797,.831),(1.623,3.291,.762),(1.443,2.619,.826),
            (1.163,2.166,.847),(.651,1.806,.679),(.002,1.714,.795)]
    profile = side+[(-x,z,f) for x,z,f in side[-2:0:-1]]
    def shape(u,v):
        i = int(round(u*len(profile))) % len(profile)
        x = -8.031+16.062*v
        y,z,q = profile[i]
        close = abs(2*v-1)
        radius = max(.002,1-close**4.753)**.484
        tilt = n(x*.221,y*.39,z*.47)
        rough = .091*n(1.75*x,2*y,z*2.798)+.051*n(x*5,y*7.021,z*7.6)
        edge = smooth(1.28,1.867,abs(y))*smooth(2.86,4.02,z)
        rise = smooth(.0,.61,z)
        px=x+.09*sin(y*1.49+.49)+.132*tilt*close+.049*n(.978*x,y*.518,3.08*z)
        py=y*radius+.162*tilt+rough+.156*sin(x*.417)-.037*edge*sgn(y)*cos(5.31*x+1.7*sin(x))
        pz=1.98+(z-1.98)*radius+.062*cos(1.48*x)+rise*(.135*tilt+rough)
        mx=q+.071*sin(8*v+.6)-.063*n(3*x,2*y,z)-.049*n(x,3*y,6*z)
        return px,py,pz,mx
    surface('Split-top roll',shape,len(profile),193,crust,parent=home,subsurf=1)


def brat_skin():
    m = material('Grilled pork casing',rough=.391,spec=.359,coat=.136,cr=.199,sss=.041)
    t,p=shader(m)
    specks = cloud(t,5.16,3,.686,.641)
    pores = cloud(t,18.35,3,.71,.39)
    caramel = add(t, mult(t,field(t),.781), add(t,mult(t,specks,.32),mult(t,pores,.121)))
    base = ramp(t,caramel,[(.043,'120603'),(.163,'271007'),(.26,'431203'),(.362,'681909'),
                  (.464,'852108'),(.575,'a9360b'),(.689,'cb5417'),(.812,'df732c'),
                  (.951,'efa559')])
    plug(t,base,p['Base Color'])
    plug(t,affine(t,specks,.39,.178),p['Roughness'])
    plug(t,relief(t,add(t,pores,specks),.032,.634),p['Normal'])
    return m


def sausage(home):
    skin=brat_skin()
    # Irregular broad contact bands from the bars of a charcoal grate.
    grate=[(-8.067,.177),(-6.232,.109),(-4.658,.156),(-3.328,.113),
           (-1.692,.146),(.226,.169),(1.993,.131),(3.877,.152),
           (5.51,.127),(7.191,.145),(8.521,.158)]
    length,radius=9.721,1.744
    def axis(x):
        return .22*sin(.369*x)-.124,3.614+.262*cos(x*.288)+.034*sin(x*1.4)
    def flesh(x,a):
        ca,sa=cos(a),sin(a)
        cy,cz=axis(x)
        cap=max(0,abs(x)-8.052)/1.67
        rr=radius*sqrt(max(.000005,1.-cap**2.563))
        charring, groove = 0.,0.
        f=n(x*2.31,ca*4.184,sa*4.03)
        spot=n(7.21*x,ca*8.26,sa*9.194)
        for j,(loc,w) in enumerate(grate):
            if abs(loc-x)>1.711:
                continue
            d=abs(x-loc-.743*ca-.082*sin(a*2+loc)+.052*f+.027*spot)
            feather=.712+.177*sin(a*3.72+1.551*j)+.221*f
            hot=(.691+.321*sin(2.18*a+loc*.82))*(.826+.47*spot+.21*cos(loc))*smooth(-.194,.241,sa)
            mark=(1-smooth(.36*w,1.65*w,d))*feather*hot
            charring+=mark+.271*hot*(1-smooth(1.1*w,3.81*w,d))
            groove+=mark*.063
        q=rr+.047*n(.827*x,ca*2.54,sa*2.13)+.022*f+.013*spot-groove
        q+=.051*sin(12.0*a+x)*smooth(.456,.987,cap)
        q+=.023*sin(3.042*x+ca*.468)
        pyrolysis=.129*n(x*.778,ca*2,sa*3)+.106*f+.065*spot
        light=.492+pyrolysis-.681*charring-.081*cap-.049*sa
        return x,cy+q*ca,cz+q*sa,light
    def skin_point(u,v):
        # Denser rings at the tied ends.
        x = length*sin(pi*(v-.5))
        return flesh(x,TAU*u)
    surface('Grill marks',skin_point,138,370,skin,parent=home)
    for ds in (-1,1):
        x = length*ds
        y,z = axis(x)
        tie = material('Crisp knot',['2d0902','621c06','882b09'],.437,coat=.116)
        def knot(u,v):
            b=u*TAU
            rad=(.197+.061*sin(b*7+v)+.029*cos(b*11-v*2))*(.86-.38*v)
            return x+ds*(.279*v-.088+.048*sin(3*b)),y+rad*cos(b),z+rad*sin(b)
        surface('Twisted end',knot,38,9,tie,parent=home,reverse=ds<0)
    # A hand-squeezed trail follows the actual radius of the grilled skin.
    trail, sizes=[],[]
    for j in range(314):
        v=j/313
        x=-7.775+15.563*v
        flow=2.536*x+.38*sin(.745*x)+.44
        wobble=1.076*sin(flow)+.083*cos(3*flow)+.112*sin(5.9*x)
        center=axis(x)
        a=acos(clamp((wobble-center[0])/1.789,-.92,.92))
        px,y,z,_=flesh(x,a)
        q=.178+.032*sin(3.37*x)+.014*sin(6*x)+.061*sin(flow)**4
        q+=.048*exp(-37*(x+7.548)**2)
        q*=.041+.959*smooth(.0,.013,min(v,1-v))**.37
        trail.append((px,y+q*.49*cos(a),z+q*.58*sin(a)))
        sizes.append(q)
    tube('Brown mustard',trail,sizes,dressing('mustard'),sides=12,squash=.926,parent=home)
    return axis


def onion_relish(home,axis):
    diced = Scatter()
    toasted = Scatter()
    for i in range(331):
        x=uniform(-7.16,7.354)
        y,z=axis(x)
        side=1 if i<163 else -1
        r=uniform(1.288,1.756)
        px=x+uniform(-.164,.173)
        h=z+sqrt(max(0.,1.763**2-(r-.056)**2)) + uniform(-.041,.12)
        size=uniform(.064,.159)
        drop=toasted if i%3==0 else diced
        drop.add((px,y+side*r,h),(size*1.831,size,size*.731),
                 (uniform(-.22,.38),uniform(-.41,.381),uniform(-.816,.73)),random())
    m=material('Sweet onion','fff2c9',rough=.367,coat=.071,sss=.176)
    t,p=shader(m)
    plug(t,ramp(t,field(t),['c7945e','f9d78d','ffefc3','ffeaca']),p['Base Color'])
    diced.mesh('Diced onion',m,1,.229,parent=home,smooth=False)
    relish=material('Fresh pickle relish','7a740d',rough=.285,coat=.17)
    t,p=shader(relish)
    plug(t,ramp(t,field(t),['384208','72800d','adaa19','dda638']),p['Base Color'])
    toasted.mesh('Relish',relish,1,.181,parent=home)
    for j in range(22):
        start=uniform(-6.35,6.45)
        phase=uniform(1,7)
        span=uniform(1.23,3.162)
        points=[]
        for k in range(24):
            u=k/23
            x=start+span*(u-.5)+.176*cos(6*u)
            y,z=axis(x)
            d=.169*sin(7.84*u+phase)
            across=1.573+d
            h=z+sqrt(max(.01,1.77**2-across*across))+.062*sin(6.231*u+phase)
            points.append((x,y+across*(1 if j<10 else -1),h))
        tube('Soft onions',points,[.119*(.22+.78*sin(k*pi/23)**.56) for k in range(24)],
             m,sides=7,squash=.63,parent=home)


def brat():
    daylight(direction=(-1.151,.839,1.087),power=5.289,fill=1.067,exposure=-.338,softness=5.835)
    table(-.237,end=46.173,dark=.534)
    napkin((-9.713,.379,.005),.133,width=9.99,depth=33,color='b32b20',plain=True)
    maple((8.88,9.06,.067),1.164,.146,1)
    maple((-6.122,11.003,.438),1.237,-.73,0)
    plate(12.451,rim='395869',tone='f9efd8')
    paper(angle=.167,sides=(21.361,20.648),cup=1.334,color='982b1f',plate_radius=12.451)
    fries((-5.429,5.235,.648),.053,mound=3,crinkle=False,scale=1.034,length=6.698)
    for j,(x,y,h,turn) in enumerate([(4.05,-6.689,1.069,-.365),
                                    (5.123,-4.971,1.171,.48),(6.403,-3.449,1.237,.143)]):
        pickle((x,y,h),turn,radius=1.847,tilt=[(-.144,-.184),(-.137,.106),(-.251,-.075)][j])
    roll=group('Bratwurst',(-.184,-.084,.563),(0,0,.918))
    sub_roll(roll)
    axis=sausage(roll)
    onion_relish(roll,axis)
    crumbs((.49,-1.06,.568),(8.09,7.92),89,size=.052,inner=.731)
    camera(21.986,(-.23,-.19,2.961),40.31,focal=67,fstop=13.54,shift=-1.747)
