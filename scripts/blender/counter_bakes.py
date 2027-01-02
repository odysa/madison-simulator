"""Macaroni pizza from the hearth and a double turtle sundae."""
from counter_food import *


def pie_materials():
    baked=material('Fire-baked dough',rough=.563,spec=.283,sss=.047)
    t,p=shader(baked)
    toast=cloud(t,1.611,3,.537,.679)
    flour=cloud(t,8.4,3,.691)
    pocket=cells(t,6.677)
    pits=affine(t,pocket,-6.368,1.084,True)
    roasted=add(t,mult(t,field(t),.759),add(t,mult(t,toast,.249),mult(t,flour,.179)))
    roasted=add(t,roasted,mult(t,pits,-.256))
    color=ramp(t,roasted,[(.024,'180703'),(.18,'341006'),(.347,'72320b'),(.432,'95450a'),
        (.532,'c46e15'),(.638,'df9839'),(.72,'eba857'),(.812,'f6ca8c'),(.932,'ffe7bd')])
    plug(t,color,p['Base Color'])
    plug(t,relief(t,add(t,flour,mult(t,pits,-.891)),.046,.763),p['Normal'])

    cheese=material('Melted mozzarella and cheddar',rough=.337,coat=.109,cr=.174,
                    spec=.356,sss=.087)
    t,p=shader(cheese)
    melt=cloud(t,.96,4,.686,.598)
    blister=cloud(t,4.16,3,.66,.187)
    skin=cloud(t,13.9,2)
    dark=affine(t,melt,-3.862,2.892,True)
    cheese_value=add(t,mult(t,field(t),.256),mult(t,blister,.216))
    cheese_value=add(t,cheese_value,add(t,mult(t,melt,.441),mult(t,dark,.325)))
    palette=[(.311,'471904'),(.488,'863503'),(.584,'bb4602'),(.651,'df7104'),
             (.706,'f29507'),(.774,'ffc02d'),(.846,'ffe698'),(.971,'fff5d9')]
    plug(t,ramp(t,cheese_value,palette),p['Base Color'])
    plug(t,relief(t,add(t,mult(t,blister,1.359),skin),.026,.612),p['Normal'])

    mac=material('Elbow macaroni',rough=.353,coat=.056,cr=.247,sss=.071,spec=.311)
    t,p=shader(mac)
    glaze=cloud(t,3.563,3,.64,.593)
    value=add(t,mult(t,field(t),.861),mult(t,glaze,.255))
    color=ramp(t,value,[(.016,'572104'),(.238,'7c2d02'),(.333,'ab4602'),(.487,'db6a04'),
                        (.654,'f89f0b'),(.795,'ffc132'),(.94,'ffe082')])
    plug(t,color,p['Base Color'])
    plug(t,affine(t,glaze,.283,.176),p['Roughness'])
    plug(t,relief(t,glaze,.019,.473),p['Normal'])
    return baked,cheese,mac


def pasta(mount, pieces, height, material_):
    coords,colors,faces=[],[],[]
    for x,y,size in pieces:
        center=V((x,y,height(x,y)+uniform(.112,.231)))
        orient=Euler((uniform(-.633,.695),uniform(-.712,.666),uniform(-pi,pi))).to_matrix()
        width=uniform(.362,.431)*size
        radius=uniform(.731,.824)*size
        arc=uniform(2.21,2.827)
        shade=uniform(.486,.819)
        phase=uniform(0,TAU)
        # Each elbow has an open bore, a small bevel and two cooked cut faces.
        n,m=26,22
        profile=[(0.,.943,.916)]
        profile.extend((i/m,1.,1.) for i in range(1,m))
        profile += [(1.,.938,1.05),(1.,.663,1.21),(.986,.619,.672),
                    (.882,.633,.421),(.694,.644,.19),(.461,.644,.15),
                    (.251,.637,.25),(.118,.624,.443),(.012,.615,.694),(0.,.657,1.204)]
        start=len(coords)
        for v,r,intensity in profile:
            a=(v-.5)*arc
            point=V((radius*sin(a),radius*(.698-cos(a)),.049*sin(3*a+phase)))
            inside=V((-sin(a),cos(a),0))
            stripe = .079*sin(3.26*a+phase)
            for j in range(n):
                b=j*TAU/n
                h=sin(b)
                knob=.031*sin(3*b+phase)+.027*cos(4*v+5*b)+.017*cos(13*b)
                local=width*r*(1+knob)
                q = point+inside*(local*cos(b)) + V((0,0,local*h))
                if v<.041 or v>.957:
                    q.x+=.044*sin(phase+b)
                coords.append(tuple(center+orient@q))
                pigment=(shade+stripe+.036*cos(5*b+phase)+.047*cos(9*a+phase))
                pigment-=.247*exp(-6*(v-.353)**2)*smooth(.32,.931,h)*max(0,cos(phase*2))
                colors.append(pigment*intensity)
        faces.extend(tuple(k+start for k in face) for face in grid_faces(n,len(profile),True,True))
    geometry('Elbow macaroni',coords,faces,material_,parent=mount,pigments=colors)


def pizza_slice(mount, mats, sector):
    baked,cheese,mac=mats
    angle=pi/6-.0058
    phase=sector*2.456
    # Puffy perimeter, flat cut rim and tiny blistered char spots.
    def radial(v):
        a=(2*v-1)*angle
        radius=14.261+.183*sin(14*a+phase)+.113*n(23*a,phase,3.6)
        return a,radius
    def crust(u,v):
        a,max_r=radial(v)
        r=max(.018,u)*max_r
        x,y=r*cos(a),r*sin(a)
        b=n(1.54*x,1.21*y,phase)
        c=n(x*4.779,y*4.744,phase)
        top=n(x*.64,y*.772,phase)
        delta=(max_r-r)
        puff=exp(-((delta-.793-.076*c)/1.081)**2)
        h=.727+.083*b+.041*c+puff*(1.286+.312*b+.411*top)
        lip=smooth(.412,-.017,delta)
        h-=.183*lip
        rad=r+.117*b+.041*c
        if u<.4:
            rad=r
        light=.571-.137*puff+.213*b+.082*c+.119*top
        light-=.359*smooth(.238,.781,top)*puff+.075*lip
        return rad*cos(a),rad*sin(a),h,light
    surface('Puffed lip',crust,109,111,baked,wrap=False,parent=mount)
    def outer(u,v):
        x,y,h,f=crust(1,u)
        dent=n(1.276*x+phase,1.371*y,3.726*v)
        # A round leopard-spotted edge that curls under towards the wood.
        q=.038*sin(pi*v)**.723-.019*(1-v)**4
        q+=sin(pi*v)*(.006*n(3*x,3*y,5*v)+.0082*dent+.0072*n(x*.87,y*.78,phase))
        q=1+q*smooth(0.,.067,min(u,1-u))
        z=lerp(.031,h,.5-.5*cos(pi*v))
        value=.539+.223*dent-.181*smooth(.496,.021,v)+.142*n(.881*x,.623*y,phase)
        value-=.458*smooth(.266,.626,dent)
        return x*q,y*q,z,lerp(value,f,smooth(.574,1,v))
    surface('Oven edge',outer,111,28,baked,wrap=False,parent=mount)
    def melted(x,y):
        return 1.174+.168*n(.723*x,.683*y,phase)+.121*n(2.574*x,2.73*y,phase)+.055*n(7*x,7*y)
    def sheet(u,v):
        a,r=radial(v)
        q=max(.006,u)*(r-1.318+.158*sin(19*a+phase))
        x,y=q*cos(a),q*sin(a)
        z=melted(x,y)+.177*smooth(11.879,12.972,q)
        shade=.487+.154*n(.61*x,.79*y,phase)+.116*cos(1.229*x+.523*y+phase)
        return x,y,z,shade
    surface('Hearth cheese',sheet,98,101,cheese,wrap=False,parent=mount)
    for side in (0,1):
        def cut(u,v):
            x,y,h,f=crust(u,side)
            char=n(3.173*x,4.176*y,13*v)
            bend=.064*char+.045*sin(7*x+phase)
            return x,y+bend*sin(v*pi),h*v,.681+.238*char-.112*cos(v*6.67)-.272*smooth(.869,1.,u)
        surface('Bread crumb',cut,109,13,baked,wrap=False,parent=mount,reverse=side==1)
        def ooze(u,v):
            x,y,h,f=sheet(u,side)
            d=.167+.143*cos(x*2.217+phase)+.072*sin(7*x)+.036*n(y*9,x*12)
            d+=.269*exp(-31*(x-5.812-.65*side)**2)
            return x,y+(-1 if not side else 1)*sin(pi*v)*d,lerp(.593-.741*d,h,v),.472+.238*v
        surface('Sealed edge',ooze,98,8,cheese,wrap=False,parent=mount,reverse=side==1)
    vertices,faces=[],[]
    for k in range(111):
        x,y,_,_=outer(k/110,0)
        vertices.append((x,y,.031))
    vertices.append((.001,0,.031))
    faces.append(tuple(reversed(range(112))))
    geometry('Crisp base',vertices,faces,baked,parent=mount)
    # A shallow, irregular layer of noodles. Leave enough of the sauce
    # between them for small islands of caramelized cheddar.
    pieces=[]
    for j in range(770):
        a=uniform(-angle,angle)
        r=sqrt(random())*12.065
        size=uniform(.912,1.071)
        if sin(angle-abs(a))*r<.581*size:
            continue
        x,y=r*cos(a),r*sin(a)
        if any((x-u)**2+(y-v)**2<(.721*(b+size))**2 for u,v,b in pieces):
            continue
        pieces.append((x,y,size))
        if len(pieces)>=26:
            break
    pasta(mount,pieces,melted,mac)
    blisters=Scatter()
    for j in range(121):
        v=uniform(.014,.986)
        u=uniform(.881,.99)
        x,y,z,f=crust(u,v)
        w=.028+.183*random()**3
        blisters.add((x,y,z-.016), (w,w*.76,w*.671), (0,.336,TAU*u),
                     clamp(f-.153+uniform(-.181,.217)))
    blisters.mesh('Char spots',baked,2,.123,parent=mount)
    islands=Scatter()
    for j in range(39):
        a=uniform(-.447,.459)
        r=uniform(1.7,12.4)
        x,y=r*cos(a),r*sin(a)
        w=uniform(.207,.493)
        z=melted(x,y)+uniform(-.084,.06)
        islands.add((x,y,z),(w,.591*w,.114),(.041,uniform(-.05,.115),uniform(0,pi)),
                    clamp(.29+gauss(0,.181)))
    islands.mesh('Cheese bubbles',cheese,2,.146,parent=mount)


def pizza():
    daylight(direction=(-1.328,1.044,1.267),power=5.583,exposure=-.371,softness=6.51,fill=.91)
    table(-.296,end=45,dark=.562)
    napkin((13.841,-4.1,.008),.384,width=15.224,depth=43.,color='861914',plain=True)
    maple((-13.59,-12.641,.024),1.31,1.371,0)
    root=group('On the board',(0,.126,.347))
    board=wood(1,.192)
    lathe('Pizza paddle',[(0,0),(17.412,0),(17.563,.086),(17.636,.21),
                          (17.658,.764),(17.593,.921),(17.446,.961),(0,.964)],
          board,pos=(0,0,0),parent=root,resolution=164)
    ring('Board edge',(0,0,.91),17.018,.065,wood(1,.726),seg=172,parent=root)
    mats=pie_materials()
    for i in range(6):
        if i==0:
            x,y,angle=.61,-.891,-1.442
        else:
            angle=-1.431+i*pi/3
            x,y=.114*cos(angle),3.276+.096*sin(angle)
        piece=group('Slice', (x,y,.937),rot=(0,0,angle),parent=root)
        pizza_slice(piece,mats,i)
    # A couple of taut strings still joining the pulled slice to the pie.
    for i in range(3):
        q=(.639-.595*i)*.67
        points=[]
        for j in range(18):
            t=j/17
            x=lerp(.526+q,.069+2.19*q,t)-.17*sin(t*pi)
            y=lerp(-1.694,3.799,t)
            z=1.946-(.69-.276*i)*sin(pi*t)+.049*i
            points.append((x,y,z))
        tube('String of cheese',points,[.039+.131*abs(j/8.5-1)**7 for j in range(18)],
             mats[1],sides=7,parent=root)
    crumbs((.31,-6.291,.982),(12.846,8.081),147,size=.074,inner=.441,parent=root)
    camera(20.976,(1.321,-6.216,2.611),40.892,focal=67,fstop=11.328,shift=-2.193)


def dessert_glass(home):
    from counter_drinks import clear
    glass=clear('Pressed sundae glass',1.517,.024,shadow='f7ffff')
    foot=[(.001,.192),(2.004,.137),(2.676,.077),(3.063,.026),(3.282,.022),(3.438,.086),
          (3.456,.203),(3.317,.34),(3.102,.427),(1.723,.514),(1.083,.669),
          (.713,.819),(.604,1.028),(.716,1.347),(.918,1.497),(1.134,1.643),
          (1.141,1.852),(.913,1.971),(.814,2.113),(1.07,2.216),(1.857,2.506),(0,2.518)]
    lathe('Low pedestal',foot,glass,resolution=134,parent=home,subsurf=2)
    body=[(.001,2.429),(1.047,2.183),(1.402,2.16),(1.929,2.341),(2.224,2.549),
          (2.9,2.872),(3.791,3.55),(4.381,4.16),(4.81,4.933),
          (5.11,5.694),(5.242,6.318),(5.328,6.482),(5.508,6.512),(5.564,6.591),
          (5.569,6.691),(5.54,6.77),(5.453,6.813),(5.368,6.787),(5.269,6.729),
          (5.102,6.691),(5.035,6.582),(4.993,6.432),(4.836,5.787),(4.536,5.126),
          (4.073,4.321),(3.366,3.652),(2.503,3.071),(1.269,2.765),(.001,2.76)]
    def flutes(r,z,a,j):
        if 3<=j<=11:
            r+=.161*(sin(16*a)*.5+.5)**2*smooth(6.633,5.446,z)
        return r*cos(a),r*sin(a),z
    lathe('Fluted glass',body,glass,resolution=164,parent=home,warp=flutes,subsurf=1)


def ice_material(vanilla):
    def make():
        m=material('Vanilla bean' if vanilla else 'Dark cocoa',rough=.516,
                   sss=.183 if vanilla else .137, spec=.372,coat=.032)
        t,p=shader(m)
        frost=cloud(t,(5.764,4.741,12.416),5,.657,.68)
        grit=cloud(t,21.3,2)
        cell=cells(t,16)
        crack=affine(t,cell,-7.872,1.146,True)
        grain=add(t,mult(t,frost,.576),mult(t,grit,.44))
        hue=add(t,add(t,mult(t,field(t),.554),mult(t,grain,.519)),mult(t,crack,-.187))
        shades=(['a5672b','c78e47','f0c783','ffdca1','ffedbb','fff6de'] if vanilla else
                ['1e0904','30130a','452110','582f1d','7c5133','986546'])
        plug(t,ramp(t,hue,shades),p['Base Color'])
        plug(t,relief(t,add(t,grain,mult(t,crack,-.438)),.068,.724),p['Normal'])
        plug(t,affine(t,frost,.51,.186),p['Roughness'])
        return m
    return saved(('ice cream',vanilla),make)


def hot_sauce(light=False):
    def make():
        shades=['903606','cb5e08','de8e2b'] if light else ['160605','2d0b03','420e05']
        return material('Caramel' if light else 'Hot fudge',shades,.218,coat=.314,
                        cr=.158,sss=.055 if light else .032,bump=(12,.004,.54))
    return saved(('sundae',light),make)


def sundae_base(home):
    fill = material('Brownie at the bottom',rough=.476,spec=.263,sss=.049)
    t,p=shader(fill)
    churning = cloud(t,.397,4,.684,.761)
    mix_in = ramp(t,churning,[(.18,'391608'),(.328,'6e2609'),(.44,'ad551b'),
                             (.483,'eeae52'),(.519,'ffdd99'),(.658,'ffefc3')])
    plug(t,mix_in,p['Base Color'])
    plug(t,relief(t,cloud(t,13.33,3),.046),p['Normal'])
    profile=[(0,2.802),(1.173,2.841),(2.443,3.106),(3.298,3.714),(4.024,4.291),
             (4.494,5.186),(4.787,5.847),(4.956,6.421),(4.978,6.563),
             (4.712,6.732),(3.91,6.989),(2.995,7.274),(1.71,7.196),(.051,7.152)]
    def contour(r,z,a,j):
        rough=n(r*cos(a)*2.7,r*sin(a)*3.563,z*2.66)
        r+=.1*rough*smooth(5.853,6.714,z)
        z+=.11*rough
        return r*cos(a),r*sin(a),z
    lathe('Under the scoops',profile,fill,warp=contour,resolution=194,parent=home,subsurf=1)
    # Stripes of fudge just below the lip of the glass.
    for j in range(14):
        a = j*TAU/14
        d = uniform(.581,1.789)
        w = uniform(.146,.467)
        pts,radii=[],[]
        for k in range(27):
            v=k/26
            h=6.876-d*v
            b=a+.103*sin(2*v+.5*j)
            r=4.713-.45*max(0,6.3-h)+.097*sin(v*pi)
            pts.append((r*cos(b),r*sin(b),h))
            radii.append(w*(.96-.6*v**6)*(.886+.21*cos(5*v)))
        tube('Swirl',pts,radii,hot_sauce(j%3==1),sides=12,parent=home)


def scoop(pos, radius, vanilla, parent):
    phase=uniform(-4,4)
    m=ice_material(vanilla)
    home=group('Hand scooped',pos,parent=parent)
    def point(a,p,glazed=False):
        k=max(.00007,cos(p))
        dx,dy,dz=k*cos(a),k*sin(a),sin(p)
        x,y,z=dx*radius,dy*radius,dz*radius
        large=n(.671*x,.763*y,phase+.774*z)
        crease=n(x*1.528,z*2.9,phase+3.192*y)
        grit=n(7.38*x+phase,7.4*y,8.048*z)
        ridge=sin(11*z+5.813*x+5.788*y+6.332*large+1.327*crease)
        ridge2=abs(n(5.321*x,4.791*y,11*z+phase))
        skirt=smooth(.289,-.331,dz)
        spread=.197*large+.176*crease+.137*skirt*crease-.031*ridge
        if glazed:
            spread=.241*large+.074*crease-.008*ridge+.154
        else:
            spread+=.067*grit+.087*ridge2
        rad=radius+spread+.273*skirt
        shade=.58+.223*large+.215*crease+.11*grit-.054*ridge
        return (dx*rad,dy*rad,dz*rad*.946,shade)
    def ball(u,v):
        return point(u*TAU,(v-.5)*pi)
    surface('Churned ice cream',ball,233,109,m,parent=home)
    chunks=Scatter()
    seeds=Scatter()
    for j in range(2218):
        a,p=uniform(0,TAU),uniform(-.37,1.411)
        if j<972:
            p=gauss(-.238,.182)
        x,y,z,shade=point(a,p)
        w=uniform(.014,.101)+.121*smooth(.114,-.513,p)*random()**2
        chunks.add((x,y,z),(w*1.51,w,w*.862),
                   (uniform(-.396,.462),uniform(-.487,.369),uniform(-pi,pi)),
                   clamp(shade+uniform(-.237,.194)))
        if vanilla and j%6==1:
            seeds.add((x,y,z),(.014,.023,.018),(0,0,a))
    chunks.mesh('Ice crystals',m,1,.414,parent=home)
    seeds.mesh('Vanilla bean flecks',saved('bean bits',
        lambda:material('Ground vanilla','5d3a21',.624)),1,parent=home)
    # Let the sauce run down the actual surface instead of clipping a flat cap.
    def boundary(a):
        depth=.613+.137*cos(a*4+phase)+.043*sin(a*7+phase)
        for sign,w,d in [(-2.873,.181,.327),(-2.076,.226,.858),(-1.242,.138,.613),
                         (-.631,.211,.744),(.722,.143,.52),(2.374,.178,.697)]:
            q=abs(sin((a-sign-.153*sin(phase))*.5)*2)/w
            depth-=d*(.632*smooth(1.16,.364,q)+.381*exp(-.629*q*q))
        return depth
    def sauce(u,v):
        a=TAU*u+phase*.223
        p=lerp(boundary(a),pi*.5,v**1.437)
        return point(a,p,True)[:3]
    surface('Cascade',sauce,342,46,hot_sauce(not vanilla),parent=home,thick=.106,bevel=.029,steps=2)
    lip=[sauce(i/386,0.) for i in range(386)]
    tube('Glossy edge',lip,.064,hot_sauce(not vanilla),sides=9,closed=True,parent=home)
    caramel=hot_sauce(vanilla)
    for j in range(2):
        pts,radii=[],[]
        for k in range(57):
            v=k/56
            a=-2.52+1.47*v+j*.593
            p=.679+.317*j+.197*sin(4.58*v+phase)
            x,y,z,_=point(a,p,True)
            pts.append((x*1.029,y*1.029,z*1.025))
            radii.append(.019+.086*sin(pi*v)**.527)
        tube('Fudge ribbon',pts,radii,caramel,sides=9,parent=home)
    nuts=Scatter()
    for i in range(67):
        a,p=uniform(-3.63,.47),uniform(.325,1.391)
        x,y,z,_=point(a,p,p>=boundary(a))
        w=uniform(.076,.188)
        nuts.add((x*1.017,y*1.017,z*1.027),(w*1.348,w,.683*w),
                 (p,a,3.15*random()),uniform(.122,1))
    nuts.mesh('Chopped peanuts',salted_spice('sesame'),1,.363,parent=home,smooth=False)
    return home


def whipped(home):
    cream=material('Whipped cream','fffaec',rough=.449,spec=.357,sss=.119,
                   bump=(28,.011,.571))
    points,widths=[],[]
    for j in range(275):
        v=j/274
        a=TAU*(3.066*v+.183)
        radius=1.827*(1-v)**.827+.113+.143*cos(3*a+.861)
        h=9.826+5.031*v-1.046*v*v+.341*smooth(.935,1,v)+.104*cos(2*a+.786)
        points.append((radius*cos(a)-.218*v,.384+radius*sin(a)+.223*v,h))
        widths.append(1.247*(1-.616*v)*smooth(1.003,.884,v)**.583)
    def nozzle(i,p,b,x,y,w):
        flutes=.836+.249*powr(cos(6*b+.099*i+.193*cos(i*.202)),.56)+.053*n(i*.228,8*b)
        return p+(x*cos(b)+y*sin(b))*w*flutes
    oval('Cream core',(0,.417,10.801),(1.756,1.691,1.34),cream,parent=home)
    tube('Piped spiral',points,widths,cream,sides=58,wave=nozzle,parent=home)


def cherry(home):
    child=group('Cherry',(.471,-.664,13.306),rot=(.142,.117,-.23),parent=home)
    glaze=material('Sundae cherry',rough=.212,coat=.476,cr=.121,spec=.43,sss=.141)
    tr,p=shader(glaze)
    shade=add(tr,mult(tr,field(tr),.69),mult(tr,cloud(tr,1.4),.351))
    plug(tr,ramp(tr,shade,['630003','a60609','d90c08','eb180f']),p['Base Color'])
    plug(tr,relief(tr,cloud(tr,18.64),.007),p['Normal'])
    def fruit(x,y,z):
        d=hypot(x,y)
        dz=-.259*exp(-12*d*d)*smooth(.4,.827,z)
        return x*(1+.079*z),y,z+dz+.011*n(5*x,4*y,z),.61+.186*y+.119*z
    oval('Glazed cherry',(0,0,0),(1.123,1.031,.986),glaze,res=93,shape=fruit,parent=child)
    stalk=material('Cherry stem',['5d2709','8c4006','60390a'],.441)
    line('Stem',[(0,0,.663,1.54),(.067,.132,1.481,.92),(.652,.137,2.717,.697),
                  (1.419,-.032,3.263,.731),(1.556,-.073,3.342,1.04)],.061,stalk,parent=child)


def cream():
    s=bpy.context.scene
    s.cycles.max_bounces=9
    s.cycles.transmission_bounces=8
    daylight(direction=(-1.344,.694,1.11),power=5.393,softness=7.06,exposure=-.292,fill=.969)
    softbox=bpy.data.objects['White card'].data
    softbox.shape='DISK'
    softbox.size=.206
    softbox.energy=.35
    table(.161,end=26.36,dark=.448)
    autumn(chair=-19.267,shade=.897)
    bpy.data.materials['Water glints'].node_tree.nodes.get('Emission').inputs[1].default_value=4.75
    napkin((7.663,-.632,.006),-.224,plain=False,color='a82d25',width=8.26,depth=23.121)
    maple((-6.327,-1.466,.041),.814,.46,0)
    maple((3.071,11.678,.048),1.27,-.573,1)
    spoon((5.391,-4.583,.438),-.263)
    home=group('Double turtle')
    dessert_glass(home)
    sundae_base(home)
    scoop((-2.418,-.26,7.738),3.062,True,home)
    scoop((2.267,-.016,7.944),3.16,False,home)
    whipped(home)
    cherry(home)
    camera(17.43,(0,-.26,8.066),14.927,focal=71,fstop=12.394,shift=-2.522)
