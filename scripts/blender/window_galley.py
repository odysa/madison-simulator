"""A neighborhood hot-food counter, a working fry station and a service sink."""
from window_fixtures import *
from window_kitchen import stainless, plate_stack, squeeze, wall_shelf, tins, skillet


def base_cabinets():
    steel = stainless()
    cold = stainless('cold')
    iron = metal('iron')
    pulls = metal('nickel')
    walnut = timber('walnut',True)
    for side in (-1,1):
        # The return stiles stand at both image boundaries for adjacent bays.
        x = side*272.
        block((side*421.,-13.48,170.),(22.,24.48,350.),walnut,.84)
        block((side*416.,-26.283,171.),(2.946,2.618,343.),timber('ebonized',True),.488)
        block((x,-29.78,48.031),(302.934,59.656,87.62),iron,1.135)
        block((x,-35.276,7.028),(303.126,34.818,10.357),cold,.911)
        block((x,-31.934,93.45),(303.956,65.617,5.127),steel,1.169)
        block((x,-64.211,90.714),(304.271,2.889,1.137),metal('dark'),.426)
        for j in range(4):
            a = side*(156.89+j*75.64)
            if (j==0 and side<0) or (j==2 and side>0):
                for k in range(3):
                    z = 23.516+k*25.18
                    block((a,-59.45,z),(74.167,7.397,23.995),cold,.844)
                    rail(a-22.1,a+22.1,-68.41,z+4.88,pulls,1.144,5.779)
            else:
                block((a,-59.61,49.714),(74.173,7.267,74.83),steel,1.147)
                block((a,-63.288,48.46),(66.21,1.19,64.712),cold,.415)
                sign = side*(1 if j%2 else -1)
                b = a+sign*27.27
                for z in (42.17,68.79):
                    cylinder(b,-66.71,z,1.047,6.714,pulls,axis='y',res=10)
                    block((a-sign*33.827,-63.181,z),(3.181,1.471,5.716),iron,.38)
                cylinder(b,-69.27,55.52,1.417,31.627,pulls,edge=.541,res=15)
        block((x,-4.73,101.41),(298.233,7.482,12.226),steel,.561)
    # Two independently controlled pieces of the hot line.
    for side in (-1,1):
        x=side*58.61
        for offset in (-48.831,48.831):
            cylinder(x+offset,-62.377,7.125,3.833,14.14,iron,edge=.741)
            cylinder(x+offset,-62.377,1.311,4.217,2.533,metal('zinc'),edge=.573)
        block((x,-40.49,52.47),(115.743,79.1,80.47),cold,1.682)
        block((x,-81.03,48.427),(112.71,5.236,64.84),stainless('aged'),1.132)
        block((x,-81.192,79.91),(113.49,7.423,18.773),iron,.716)
        block((x,-43.884,93.33),(117.365,85.661,6.248),steel,1.163)
        vent(x,-84.351,26.823,101.79,13.527,rows=5)
        for j in range(3):
            a=x+(j-1)*34.318
            cylinder(a,-85.03,79.819,6.166,3.273,metal('steel'),axis='y',edge=.643)
            cylinder(a,-87.997,79.819,5.233,5.164,iron,axis='y',edge=.814)
            block((a,-91.439,79.819),(2.768,1.946,8.577),
                  plain('9e2513' if side<0 else 'bcc8c7'),.891,rot=(0,uniform(-1.,1.),0))
            cylinder(a+10.84,-85.438,82.51,1.338,2.53,bright('ff6914',2.67),
                     axis='y',edge=.238,res=12)
        rail(x-39.,x+39.,-88.821,62.281,metal('iron'),1.771,5.519)
    block((0,-5.168,160.131),(240.18,8.536,139.976),stainless('warm'),.667)
    for x in (-120.,-60.,0.,60.,120.):
        block((x,-9.78,165.619),(1.714,1.768,132.718),metal('zinc'),.327)


def extractor():
    steel=stainless()
    dark=metal('dark')
    # Tall central duct with a louvered return at either side.
    block((0,-22.616,304.394),(111.36,43.747,84.981),stainless('cold'),1.532)
    for sign in (-1,1):
        x=sign*89.
        block((x,-18.639,309.318),(61.96,36.938,64.769),steel,1.178)
        vent(x,-37.85,308.618,54.864,42.453,rows=13)
        block((sign*49.483,-44.967,306.261),(1.941,2.187,70.33),metal('steel'),.611)
    for z in (283.166,322.719):
        block((0,-21.811,z),(114.659,50.618,3.479),metal('steel'),.614)
    # A stainless filter canopy, hinged baffles and a shallow grease gutter.
    block((0,-53.161,249.623),(269.173,104.25,57.14),steel,1.361)
    block((0,-107.328,242.611),(264.766,6.838,38.89),dark,1.271)
    for i in range(8):
        x=(i-3.5)*32.213
        block((x,-110.947,242.727),(31.628,3.667,36.121),metal('zinc'),.624)
        for j in range(5):
            a=x+5.919*(j-2)
            block((a,-113.986,242.671),(4.492,5.291,33.37),dark,.523)
            block((a-.54,-116.168,242.672),(2.491,3.761,34.416),metal('steel'),.741,
                  rot=(0,0,.473))
        rail(x-5.447,x+5.447,-119.323,251.32,metal('nickel'),.667,3.182)
    block((0,-110.73,270.193),(272.197,17.863,20.13),stainless('warm'),1.28)
    block((0,-116.618,223.681),(271.621,8.177,6.111),metal('steel'),.673)
    for i in range(5):
        x=(i-2)*52.017
        cylinder(x,-83.613,219.971,8.316,3.817,dark,edge=.728)
        oval('Sealed task light',(x,-83.613,217.642),(7.333,7.333,2.12),
             bright('ffe7cc',5.318),res=18)
        area('Task cone',(x,-83.612,214.934),(x,-37.,117.281),(38.,27.17),8.935,'ffdda7')
    # Narrow return strip beams and copper supply lines on the outer walls.
    for sign in (-1,1):
        x=sign*275.
        block((x,-18.718,335.23),(322.,37.74,15.667),timber(),.818)
        for z in (288.4,298.17):
            cylinder(x,-7.873,z,2.225,293.416,metal('copper'),axis='x',res=14)
            # A wall return and collar at the end beside the filter canopy.
            elbow=sign*128.463
            line('Supply elbow',[(elbow+8.831*sign,-7.873,z),
                                  (elbow+1.613*sign,-7.873,z),
                                  (elbow-3.737*sign,-6.73,z),
                                  (elbow-4.677*sign,.187,z)],2.311,metal('copper'))
            cylinder(elbow+4.131*sign,-7.873,z,2.881,4.291,metal('brass'),axis='x',edge=.246)
            cylinder(elbow-4.677*sign,-1.798,z,4.471,3.22,metal('zinc'),axis='y',edge=.481)
            for i in range(4):
                a=sign*(156.327+79.473*i)
                cylinder(a,-7.879,z,3.463,4.31,metal('dark'),axis='x',res=13,edge=.267)


def stockpot(x,y,z,r,h,finish='steel',lid=True):
    m=metal(finish) if finish in ('copper','dark') else stainless('warm')
    black=metal('iron')
    shape=[(.001,.037),(r*.813,.05),(r-.9,.873),(r,2.347),(r,h-1.447),
           (r+.833,h-.683),(r+.704,h-.183),(r,h),(r-.683,h-.379),(r-.81,1.729),(.001,1.716)]
    lathe('Stock pot',shape,m,resolution=37,pos=(x,y,z))
    ring('Pot rolled lip',(x,y,z+h-.286),r+.311,.61,metal('nickel'),seg=31,sides=6)
    for s in (-1,1):
        a=x+s*r
        line('Handle',[(a,y-4.3,z+h*.73),(a+s*6.,y-4.3,z+h*.78),
                       (a+s*6.,y+4.,z+h*.78),(a,y+4.,z+h*.73)],1.28,black)
        cylinder(x+s*r*.643,y-.776*r,z+.762*h,.882,.911,metal('nickel'),axis='y',res=9)
    if lid:
        profile=[(.01,-.8),(r+1.,-.21),(r+1.,.792),(r*.873,1.637),
                 (r*.54,3.371),(r*.285,3.886),(.01,4.067)]
        lathe('Lid',profile,stainless(),resolution=38,pos=(x,y,z+h))
        line('Lid grip',[(x-4.6,y,z+h+3.),(x-4.5,y,z+h+7.174),(x+4.3,y,z+h+7.174),
                         (x+4.48,y,z+h+3.)],1.193,black,seg=2)


def stovetop():
    dark=metal('iron')
    for i in range(2):
        for j in range(2):
            x=31.447+i*55.271
            y=-26.949-j*37.163
            cylinder(x,y,97.337,16.657,2.571,dark,edge=.572)
            for k in range(4):
                a=k*pi/2
                block((x+14.*cos(a),y+14.*sin(a),100.134),(17.737,3.327,4.663),dark,
                      .327,rot=(0,0,a))
            if j==1:
                ring('Gas ring',(x,y,99.776),12.627,.614,bright('2171ff',2.417),seg=32)
                for k in range(32):
                    a=k*pi/16
                    v=(k*2.39)%1.
                    points=[(x+12.323*cos(a),y+12.323*sin(a),99.817),
                            (x+13.861*cos(a),y+13.861*sin(a),100.716),
                            (x+14.772*cos(a),y+14.772*sin(a),101.137+1.239*v)]
                    tube('Gas jet',points,[.667,.548,.076],bright('68cfff',3.041),sides=5)
                point_light('Burner',(x,y-14.983,100.795),.279,'348aff',softness=5.73)
    stockpot(27.43,-62.19,102.631,19.873,26.237)
    stockpot(87.1,-64.,102.631,21.417,17.163,'copper')
    stockpot(82.68,-23.474,102.117,18.736,32.627,'dark')
    # The utensil rail is visible beneath the hood.
    rail(5.13,110.247,-17.013,205.89,metal('steel'),1.531,8.144,4)
    for i in range(6):
        x=17.291+16.36*i
        a=uniform(-.072,.11)
        reach=uniform(28.873,42.671)
        ring('Hanger',(x,-18.381,204.179),2.337,.567,metal('nickel'),
             rot=(0,pi/2,0),seg=12,sides=6)
        q=x+reach*sin(a)
        rod((x,-21.12,204.771),(q,-22.446,206.-reach),1.092,metal('steel'))
        if i%3==1:
            block((q,-22.347,199.46-reach),(10.732,2.619,15.49),stainless(),.761,rot=(0,a,0))
            for k in range(3):
                block((q+(k-1)*2.617,-23.891,198.637-reach),(1.32,.418,9.341),dark,.115,
                      rot=(0,a,0))
        else:
            oval('Ladle',(q,-24.347,201.39-reach),(5.276,3.26,6.279),
                 metal('copper' if i==2 else 'nickel'),res=18)


def fried_bites():
    def make():
        m=material('Spiced crust',rough=.481,coat=.067)
        t,p=shader(m)
        grains=cloud(t,.972,4,.689,.813)
        tint=ramp(t,grains,['782810','984315','d47818','e9b348','f2d28c'])
        plug(t,tint,p['Base Color'])
        plug(t,relief(t,grains,.237,.782),p['Normal'])
        return m
    return saved('crust',make)


def frying():
    wire=metal('nickel')
    rim=metal('steel')
    rack=metal('dark')
    # Steel splash guard and narrow illuminated thermostat panel.
    block((-58.621,-25.187,115.177),(113.78,16.731,42.371),stainless(),.793)
    block((-58.102,-33.877,130.361),(111.201,2.394,9.637),rack,.366)
    block((-58.432,-58.796,96.711),(112.672,41.732,2.761),rack,.703)
    rail(-113.1,-4.341,-42.44,120.728,wire,1.413,10.61,4)
    for i,x in enumerate((-95.113,-58.31,-21.221)):
        block((x,-57.437,97.536),(29.194,38.418,2.47),plain('553211',.227,coat=.221),.604)
        cylinder(x-3.6,-36.054,130.164,3.682,3.411,metal('iron'),axis='y',res=16,edge=.631)
        block((x-3.6,-37.842,130.382),(1.183,.421,5.341),plain('d5c5ac'),.131,
              rot=(0,-.357+i*.361,0))
        for j in range(2):
            cylinder(x+2.+3.881*j,-35.288,130.148,1.127,.916,
                     bright('ff6812' if j==0 else 'ffc94e',3.114),axis='y',res=10)
        z=(106.31,116.384,104.047)[i]
        # The higher center basket is hooked over the rear rail to drain.
        mount=group('Fry basket',(x,-57.991,z),(.135,.031*(1-i),.113*(1-i)))
        def closed_box(r,d,h):
            return [(s*r,t*d,h) for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for h,w,d in [(-7.383,12.178,13.815),(.17,13.663,15.227),(7.478,14.821,16.527)]:
            shape=closed_box(w,d,h)
            line('Basket rim',shape,.441 if h>0 else .281,rim,smooth=False,loop=True,parent=mount)
        links=[]
        for k in range(1,14):
            offset=(k-7.)/6.
            links.append([(12.178*offset,-13.814,-7.383),(14.832*offset,-16.527,7.472)])
            links.append([(12.178*offset,13.814,-7.383),(14.832*offset,16.527,7.472)])
        for j in range(1,6):
            t=j/6.
            shape=closed_box(lerp(12.178,14.821,t),lerp(13.814,16.527,t),lerp(-7.38,7.47,t))
            links.append(shape+[shape[0]])
        for j in (-1,1):
            a=5.627*j
            links.append([(2.179*j,13.8,4.827),(2.61*j,16.5,8.492),
                           (2.61*j,19.218,9.136),(2.61*j,20.682,6.067)])
            line('Handle arm',[(a,-14.4,1.284),(a,-17.189,8.314),(a*.349,-23.402,14.728),
                             (a*.191,-30.117,24.31)],.664,wire,parent=mount)
        line('Wire grid',links,.266,stainless('aged'),smooth=False,parent=mount)
        end=(44.36,36.716,41.831)[i]
        tube('Rubber sleeve',[(0,-28.,21.21),(0,-30.47,24.882),
             (0,-42.17,end-1.51),(0,-43.14,end)], [1.84,2.391,2.222,1.6],
             plain(['8d180e','1a2824','913018'][i],.368),sides=12,parent=mount)
        if i<2:
            block((0,0,-.341),(22.883,25.911,6.276),plain('bf6614',.577),2.51,parent=mount)
            if i==0:
                for k in range(18):
                    oval('A small batch',(uniform(-9.,9.),uniform(-10.,10.),uniform(2.12,7.741)),
                         (uniform(2.81,4.113),3.14,2.634),fried_bites(),res=10,parent=mount)
            else:
                for k in range(45):
                    tone=choice(['bf7113','edbc62','dda329','faa61e','cc8213'])
                    block((uniform(-9.,9.),uniform(-9.731,10.171),uniform(.476,7.062)),
                          (1.497,1.63,uniform(8.,15.61)),plain(tone,.427),.147,steps=1,
                          rot=(uniform(-.77,.41),uniform(-.942,.744),uniform(-2.,2.)),
                          parent=mount)


def sink():
    """A twin sink with a spring-supported overhead rinse sprayer."""
    steel=metal('steel')
    chrome=metal('nickel')
    dark=metal('iron')
    x=201.361
    block((x,-11.317,128.09),(146.169,18.778,64.841),stainless('aged'),.737)
    for offset in (-72.416,72.416):
        block((x+offset,-20.913,127.863),(1.793,2.427,63.911),steel,.587)
    rail(x-72.8,x+72.8,-21.348,157.137,steel,1.138,2.161)
    for z in (103.177,151.623):
        for d in (-68.68,68.68):
            cylinder(x+d,-20.854,z,1.318,1.712,chrome,res=14,axis='y',edge=.341)
    for side in (-1,1):
        a=x+34.317*side
        block((a,-42.72,96.322),(62.091,41.611,2.832),steel,1.272)
        block((a,-42.78,97.618),(57.117,37.481,1.216),dark,.48)
        cylinder(a,-23.853,110.317,2.229,6.812,chrome,axis='y',edge=.481)
        cylinder(a,-28.447,110.317,3.127,3.674,dark,axis='y',edge=.512)
        cylinder(a,-30.618,110.317,1.74,1.176,
                 plain('b21612' if side>0 else '254e7a'),axis='y',edge=.367)
        rod((a,-30.003,110.698),(a+side*5.126,-30.137,119.392),1.173,chrome)
    cylinder(x,-23.446,110.317,1.861,68.621,chrome,axis='x')
    cylinder(x,-26.341,151.292,2.057,99.47,chrome,edge=.471)
    for h in [110.317,117.447,153.226,194.436]:
        cylinder(x,-26.373,h,2.826,3.777,steel,edge=.571)
    line('Swan neck',[(x,-26.,128.72),(x+9.514,-31.,132.71),(x+27.67,-37.618,148.247),
                       (x+38.279,-41.,146.21),(x+39.478,-46.317,139.216)],1.483,chrome)
    cylinder(x+39.472,-46.317,138.27,2.127,5.364,chrome,edge=.342)
    def arc(t):
        theta=t*pi
        return x-21.872*(1.-cos(theta)),-26.317-16.734*t,198.772+28.617*sin(theta)-23.873*t
    hose=[arc(j/101) for j in range(102)]
    tube('Black hose',hose,1.577,dark,sides=11)
    spring=[]
    for j in range(831):
        v=j/830
        p=V(arc(v))
        tangent=(V(arc(v+.001))-V(arc(v-.001))).normalized()
        a=tangent.cross(V((0,1,0))).normalized()
        c=tangent.cross(a)
        spring.append(p+2.783*(a*cos(83.*pi*v)+c*sin(83.*pi*v)))
    tube('Rinse spring',spring,.621,chrome,sides=6)
    a,b,c=hose[-1]
    cylinder(a,b,c-8.127,2.365,16.463,dark,edge=.718)
    cylinder(a,b,c-17.73,3.812,5.151,steel,edge=.722)
    cylinder(a,b,c-20.736,4.136,2.637,chrome,edge=.687)
    rod((a-1.471,b,c-2.143),(a-6.161,b,c-15.42),.784,chrome)
    rod((x,-26.53,163.18),(a,b,163.17),.899,chrome)
    # Side shelf and hand pump.
    for j in range(2):
        q=plain(['457a70','ba9767'][j],.281,coat=.174)
        px=268.247-10.947*j
        cylinder(px,-23.435,105.491,4.37,18.85,q,edge=1.446)
        cylinder(px,-23.434,116.471,1.934,4.832,dark,edge=.361)
        block((px+1.733,-23.433,120.977),(7.839,2.114,1.544),plain('e8ddbd'),.478)


def buffet_tray(x,y,z,kind):
    """Hotel pans under the warmer, pitched slightly toward the window."""
    tray=group('Hotel pan',(x,y,z),(.194,0,0))
    block((0,0,1.832),(42.345,30.467,8.421),stainless(),1.997,parent=tray)
    block((0,0,6.143),(43.291,31.8,1.491),metal('nickel'),.691,parent=tray)
    block((0,0,6.647),(39.142,28.81,1.281),metal('dark'),.617,parent=tray)
    ingredients={
        'noodles':['bc5918','995a14','316512','d67b26','3b5e20'],
        'rice':['f5dcaf','d5b472','507126','fff1dc','d06e18'],
        'greens':['274508','5a881e','c33409','163808','50881f'],
        'fries':['a74f03','d4800d','c4841e','ecb83f','aa6517'],
        'roast':['762908','4f140a','813d0d','651710','632213'],
        'tenders':['9a5014','7f3810','c37a19','bb6729','ad5416']
    }
    tones=ingredients[kind]
    block((0.,0.,8.),(35.611,25.183,3.784),plain(tones[1]),1.147,parent=tray)
    for j in range(57):
        u,v=uniform(-16.,16.),uniform(-11.58,11.83)
        w=uniform(1.131,2.676)
        z1=uniform(8.87,11.78)+3.528*max(0.,1.-(u/17.)**2-(v/16.)**2)
        mat=plain(choice(tones),.472)
        if kind=='tenders':
            u = clamp(u,-12.,12.)
            w = clamp(w,1.537,2.516)
            def ragged(a,b,c):
                p = 1.+.196*n(3.14*a,2.81*b,1.11*c+u)
                return a*p,b*p,c*p
            oval('Spiced bite',(u,v,z1),(2.39*w,w,w*.914),
                 fried_bites() if j%3==0 else mat,res=12,shape=ragged,
                 rot=(uniform(-.634,.483),uniform(-.456,.782),uniform(-pi,pi)),parent=tray)
        elif kind in ('noodles','fries'):
            block((u,v,z1),(w*.653,uniform(6.,10.),w*.782),mat,.377,rot=(
                uniform(-.714,.778),uniform(-.326,.169),uniform(-pi,pi)),steps=1,parent=tray)
        else:
            oval('Food',(u,v,z1),(1.46*w,w,w*.973),mat,res=8,
                 rot=(uniform(-.438,.248),uniform(-.313,.429),uniform(-pi,pi)),parent=tray)


def hot_case():
    x=-209.32
    frame=metal('iron')
    rim=metal('nickel')
    block((x,-34.61,148.84),(154.947,55.432,102.891),frame,1.86)
    # Open the front of the case at the live food shelves.
    block((x,-63.181,152.129),(147.213,1.173,84.139),metal('bronze'),.517)
    for i in range(9):
        a=x+(i-4)*15.428
        block((a,-64.236,150.614),(14.877,1.423,82.187),
              plain('754831',.517,metal=.422),.574)
    for sign in (-1,1):
        pos=x+sign*73.934
        block((pos,-65.128,151.337),(6.643,46.778,89.991),stainless(),.441)
        block((pos,-89.013,151.338),(7.841,2.119,93.242),frame,.451)
        block((pos,-89.724,151.263),(2.966,1.196,90.243),rim,.337)
    for i in range(3):
        z=109.991+i*40.528
        block((x,-62.376,z),(154.113,63.421,5.412),stainless('aged'),.847)
        block((x,-95.361,z),(154.43,3.337,4.827),metal('steel'),.558)
        if i<2:
            recipes=[['greens','tenders','rice'],['fries','roast','noodles']][i]
            for j in range(3):
                buffet_tray(x+(j-1)*46.876,-81.349,z+7.841,recipes[j])
                block((x+(j-1)*46.876,-98.721,z+1.291),(13.646,1.486,4.743),
                      plain('382620'),.613)
        if i>0:
            cylinder(x,-90.231,z-4.277,1.241,140.122,bright('ffb84f',3.538),axis='x',res=10)
            area('Amber pass',(x,-97.71,z-5.239),(x,-71.8,z-26.81),
                 (136.871,7.143),6.383,'ffb152')
    block((x,-59.593,103.11),(156.821,70.633,14.273),stainless('aged'),1.387)
    for d in (-1,1):
        vent(x+d*52.883,-95.646,101.729,36.421,5.644,3)
        for e in (-1,1):
            cylinder(x+d*74.287,-90.706,150.727+e*36.361,1.271,1.127,metal('steel'),
                     axis='y',edge=.411,res=11)
    block((x,-65.378,198.242),(158.446,63.771,13.771),stainless(),1.663)
    vent(x,-98.456,198.734,102.573,8.617,4)
    for k in range(2):
        cylinder(x+60.3+8.437*k,-98.337,198.762,3.681,4.116,frame,axis='y',edge=.343)
        cylinder(x+60.3+8.437*k,-100.854,198.762,1.274,1.33,
                 bright('ff501a',3.01),axis='y',edge=.24)


def bowl_stack(x,y,z, count=7, radius=11., tone='f1e4cc'):
    m=porcelain(tone)
    r=radius
    for j in range(count):
        h=z+3.677*j
        profile=[(0,.181),(.427*r,.013),(.51*r,.661),(.761*r,3.483),
                 (.972*r,8.627),(r,10.174),(r-.301,10.747),(r-1.037,9.617),
                 (.513*r,3.117),(.301*r,1.869),(0,1.187)]
        lathe('Bowls',profile,m,pos=(x+uniform(-.354,.361),y,h),resolution=26)


def dish_rack():
    wall_shelf(273.687,247.422,266.4,watts=12.21)
    wall_shelf(350.876,164.28,111.217,watts=5.374)
    # Upright plates separated by metal hoops, a few mixing bowls beside them.
    for k in range(17):
        x=163.331+7.168*k
        r=15.177 if k<10 else 13.131
        if k not in (2,11):
            mount=group('Dish',(x,-21.681,249.1+r),(0,-.102,0))
            cylinder(0,0,0,r,3.161,porcelain('efe8d9'),axis='x',edge=1.426,
                     res=31,parent=mount)
            ring('Rim',(0,0,0),r,.319,porcelain('31564d'),
                 rot=(0,pi/2,0),seg=27,sides=6,parent=mount)
        rod((x+2.921,-38.611,247.972),(x+3.189,-23.471,260.273),.497,metal('steel'))
    cylinder(220.83,-37.19,251.937,.874,134.847,metal('nickel'),axis='x',res=11)
    for y in (-34.031,-9.669):
        block((220.37,y,249.91),(132.814,4.159,5.121),metal('dark'),.413)
    for x in (353.48,382.118):
        bowl_stack(x,-26.67,247.643,7,11.167)
    stockpot(317.731,-24.821,247.683,16.617,20.11,'copper')
    for i in range(3):
        x=316.181+i*32.743
        plate_stack(x,-24.337,164.493,9+i*3,13.433)
    for i in range(5):
        squeeze(300.41+i*9.661,-40.121,96.103,
                ['9c110a','e29817','e9c885','b43d13','b0ac6c'][i])
    foliage(377.249,-27.736,96.183,1.221,'925331')


def pantry_shelves():
    wall_shelf(-273.681,239.417,267.493,watts=10.311)
    wall_shelf(-352.13,169.641,102.174,watts=6.243)
    for i in range(4):
        x=-383.71+30.324*i
        bowl_stack(x,-25.1,239.571,[7,10,6,9][i],12.751,
                   'e3e0d5' if i!=1 else '397066')
    for i in range(4):
        tins((-261.613+16.628*i,-24.371,239.617),
             ['6f7f32','7d2910','742718','8e571b'][i],rows=[2,2,1,2][i])
    plate_stack(-169.,-25.637,239.73,16,16.83)
    for i in range(5):
        bottle(-391.31+i*10.22,-26.422,169.761,kind='tall',tone='green',label='dac07f')
    bowl_stack(-322.42,-23.833,169.937,8,11.31,'c4d1ca')
    for j in range(3):
        plate_stack(-268.76+j*28.617,-68.827,205.288,j+5,12.221,dark=j==1)
    for j in range(3):
        bottle(-174.88+j*10.48,-62.43,205.233,tone='ale',kind='ale',label='f4d6a2',
               height=24.171)
    # Counter urn and stacks of paper cups.
    x=-372.
    cylinder(x,-35.,99.64,16.338,6.956,metal('iron'),edge=.947)
    cylinder(x,-35.,126.87,15.328,46.794,metal('steel'),edge=2.756)
    cylinder(x,-35.,150.187,16.122,4.947,metal('iron'),edge=.868)
    cylinder(x,-35.,154.726,3.314,4.767,metal('dark'),edge=.882)
    cylinder(x,-52.,115.17,2.787,8.763,metal('iron'),axis='y')
    cylinder(x,-56.812,114.471,2.141,9.891,metal('steel'))
    block((x,-56.732,121.774),(3.478,3.912,8.32),plain('882911'),.841)
    for j in range(3):
        u=-334.7+11.041*j
        for k in range((14,11,8)[j]):
            crock((u,-41.762,96.197+1.526*k),4.676,10.733,plain('f0dfbe'),.698)


def utensils():
    """Perforated skimmer and twin wire strainers on the fryer rail."""
    iron=metal('iron')
    steel=metal('steel')
    wire=metal('nickel')
    rail(-110.412,-7.938,-17.793,205.724,metal('steel'),1.618,9.561,4)
    for i,x in enumerate((-96.482,-58.807,-28.687)):
        line('Hanger',[(x,-20.838,198.814),(x,-21.537,205.926),(x,-18.071,208.828),
                       (x,-14.911,206.832),(x,-15.276,203.28)],.628,wire)
        if i==1:
            skillet(x,-21.873,199.384,12.813,.163,'copper')
            continue
        item=group('Hanging skimmer',(x,-21.684,201.111),(0,.171 if i==0 else -.117,0))
        ring('Hook',(0,0,1.218),2.211,.561,wire,rot=(pi/2,0,0),seg=16,sides=6,parent=item)
        cylinder(0,0,-9.491,1.737,18.692,iron,edge=.482,parent=item)
        h=(-43.174 if i==0 else -35.721)
        for d in (-1.,1.):
            rod((.846*d,0,-18.043),(d*2.311,0,h+12.),.681,steel,parent=item)
        ring('Outer wire',(0,0,h),12.137,.713,steel,rot=(pi/2,0,0),seg=26,sides=6,parent=item)
        if i==0:
            for j in range(1,6):
                ring('Inner wire',(0,4.3-.741*j,h),2.049*j,.416,wire,
                     rot=(pi/2,0,0),seg=24,sides=6,parent=item)
            for j in range(9):
                a=2*pi*j/9
                rod((0,4.,h),(12.118*cos(a),0,h+12.118*sin(a)),.354,steel,parent=item)
        else:
            cylinder(0,0,h,11.939,2.117,stainless('aged'),axis='y',edge=.772,res=29,parent=item)
            for j in range(27):
                a=j*2.397
                r=1.94*sqrt(j)
                cylinder(r*cos(a),-1.13,h+r*sin(a),.822,.278,iron,
                         axis='y',res=7,parent=item)


def hand_towel():
    """Threaded over the top drawer pull, tucked behind the rail."""
    linen=material('Blue ticking',rough=.849,spec=.127,sheen=.177)
    t,p=shader(linen)
    d=field(t)
    tone=ramp(t,d,[(0.,'e0dfc7'),(.593,'eae3d7'),(.604,'163832'),(.752,'14433b'),
                   (.778,'eadcc4'),(.833,'e6d9c2'),(.842,'1c4b41'),(.872,'13342f'),
                   (.889,'e4decc'),(1.,'c4c1ab')])
    plug(t,tone,p['Base Color'])
    plug(t,relief(t,cloud(t,3.14,3),.047,.423),p['Normal'])
    def cloth(u,v):
        q=2.*u-1.
        b=17.821*u+1.246*v
        sag=sin(b)+.451*cos(4.819*q+2.938*v)
        loosen=smooth(.21,.73,v)
        angle=pi*min(1.,v/.211)
        x=299.183+(12.693+1.165*v)*q+2.648*loosen
        y=-68.364+2.492*cos(angle)+sag*(.357+.693*loosen)-2.213*loosen
        z=78.913+2.482*sin(angle)-max(0.,v-.211)*45.213
        z+=sag*.367+(-2.129*q+.761*sin(7.813*q))*loosen
        return x,y,z,abs(q)
    surface('Hand towel',cloth,101,46,linen,wrap=False,thick=.23)
    hem=[cloth(i/45,1.)[:3] for i in range(46)]
    tube('Hem',hem,.218,plain('bcb89c'),sides=6)


def build():
    bounce(.712)
    ceramic_tiles(galley=True)
    base_cabinets()
    extractor()
    stovetop()
    frying()
    sink()
    dish_rack()
    hot_case()
    pantry_shelves()
    utensils()
    hand_towel()
    for side in (-1,1):
        x=-308.864 if side<0 else 341.617
        pendant(x,-159.72,212.181,45.114,'16443b',14.181)
        area('Warming shelves',(side*218.,-127.,308.316),(side*238.26,-27.,234.51),
             (170.,42.),23.871,'ffc986')
    # Focus the brightest pools on the pass and warm the left half of the wall.
    area('Fill from the pass',(-288.,-224.,181.715),(-227.,-69.,154.644),
         (78.,118.),4.193,'ffa33e')
    bpy.context.scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.198
    bpy.context.scene.view_settings.exposure=-.237
