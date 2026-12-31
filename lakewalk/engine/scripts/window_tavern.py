"""A warm tavern with restored millwork, a brass draft rail and a lit back bar."""
from window_fixtures import *


def clock(x,y,z):
    """An enamel wall clock with brass tick marks and quiet hour hands."""
    cream = plain('eadfc1',.422,coat=.067)
    brass = metal('brass')
    dark = plain('1c211b')
    cylinder(x,y,z,27.41,10.3,timber('ebonized'),axis='y',res=74,edge=1.34)
    cylinder(x,y-5.6,z,24.49,1.12,cream,axis='y',res=72,edge=.348)
    ring('Clock bezel',(x,y-6.1,z),25.418,1.36,brass,rot=(pi/2,0,0),seg=67)
    ring('Rail',(x,y-6.3,z),20.1,.202,brass,rot=(pi/2,0,0),seg=65)
    for i in range(12):
        a = TAU*i/12.
        scale = 1.25 if i%3==0 else 1.
        block((x+21.6*sin(a), y-6.548,z+21.6*cos(a)),(1.076*scale,.847,3.417*scale),
              dark,.086,rot=(0,a,0))
    for j,(a,length) in enumerate(((-1.035,13.126),(.991,18.337),(2.177,19.68))):
        p=(x,y-7.-.449*j,z)
        end=(x+length*sin(a),p[1],z+length*cos(a))
        start=(x-3.7*sin(a),p[1],z-3.7*cos(a))
        tube('Hand',[start,p,end],[.681,1.481-.337*j,.469],
             plain('b42c0b') if j==2 else dark,sides=6)
    cylinder(x,y-8.586,z,1.678,1.647,brass,axis='y',edge=.28)


def casework():
    # Return stiles straddle the texture seam. Their profiles mate when repeated.
    walnut = timber()
    side = timber('walnut',True)
    cove = timber('ebonized')
    brass = metal('brass')
    block((0,-19,14),(869,55,28),cove,.762)
    block((0,-31,52),(870,56,78),timber(),.493)
    for x in (-425,-185,185,425):
        w = 23.2 if abs(x)==425 else 20.9
        block((x,-21.32,171),(w,42.637,342.4),side,.567)
        for d in (-1,1):
            block((x+d*w*.466,-43.333,166),(2.417,4.236,329),cove,.441)
            block((x+d*w*.394,-45.14,177),(.576,1.343,300),brass,.124)
        for i in range(5):
            dx = (i-2)*2.924
            cylinder(x+dx,-42.11,194,1.012,156,side,res=13)
        for z,q,depth,h in [(10,3.9,61,20),(32,1.9,59,31),(61,2.3,58,34),
                            (109,2.1,51,12.37),(116,.931,49,3.4),(271,.83,48,6.791),
                            (280,1.37,50,9.714),(290,3.17,53,11.438)]:
            block((x,-depth*.5,z),(w+q,depth,h),walnut,.624)
    # The inner deck has a shallow arch, fluted waist and fretboard cornice.
    def span(u, v):
        x = (2*u-1)*183.
        curve = 299.-22.*(x/183.)**2
        return x,-38.,lerp(curve,321,v)
    surface('Shallow valance',span,91,2,walnut,wrap=False,thick=17.381,bevel=.678)
    for lift,thickness,c in [(0,2.97,cove),(3.55,.727,brass),(7.791,1.021,walnut)]:
        q=[span(i/97,0) for i in range(98)]
        tube('Arched molding',[(x,-47.829,z+lift) for x,y,z in q],thickness,c,sides=12)
    for sign in (-1,1):
        block((sign*304,-26,293),(219,46,39),walnut,.842)
        block((sign*304,-49.518,294),(206,4.37,26.136),cove,.376)
        for j in range(24):
            x = sign*(203.684+j*8.629)
            block((x,-52.46,294),(6.389,1.947,22.166),side,.411)
        block((sign*304,-51.37,277),(227,5.217,5.618),cove,.712)
        block((sign*304,-54.388,278.4),(227,.928,.959),brass,.417)
    block((0,-27,326),(891,63,40),cove,.916)
    for z,p,t,c in [(305,53,3.981,walnut),(308,58,2.26,cove),(310,60,.977,brass),
                    (318,57,14.287,walnut),(325,60,3.747,cove),(329,66,5.267,walnut),
                    (334,70,5.327,cove),(340,76,9.341,walnut)]:
        block((0,-p*.5,z),(890,p,t),c,.425)
    for k in range(-42,43):
        block((k*10,-59.724,318.5),(6.917,5.426,11.11),walnut,.572)
    clock(0,-64.,301.5)
    # A deep walnut countertop and a back-light along the toe kick.
    block((0,-33.758,95.861),(880,69.788,7.478),timber('cherry'),1.347)
    block((0,-66.297,93.479),(873,6.441,4.917),timber('ebonized'),.927)
    block((0,-69.573,95.316),(870,.63,.71),brass,.192)
    block((0,-52.374,8.766),(865,3.349,1.586),plain('ab6328',emit=.432),.564)
    for x, w in [(-397,35),(-179,55),(-124,47),(-75,47),(-25,49),
                 (25,49),(75,47),(124,47),(179,55),(397,35)]:
        block((x,-59.256,50.471),(w,4.491,78.377),side,.72)
        block((x,-62.487,41.388),(w-4.62,2.179,53.713),cove,.617)
        block((x,-63.563,41.212),(w-9.162,1.347,49.466),side,.579)
        block((x,-62.871,79.326),(w-2.367,3.694,17.563),walnut,.776)
        rail(x-10.,x+10.,-68.15,79.572,brass,.895,3.831)
        cylinder(x+signum(x)*.284*w,-66.194,60.269,1.332,4.882,brass,axis='y',edge=.41)


def signum(x):
    return -1 if x<0 else 1


def cooler(x):
    """Low under-counter cooler with a few rows of capped bottles."""
    enclosure = metal('iron')
    rail_ = metal('zinc')
    block((x,-55.4,51),(169,18.47,79.136),enclosure,1.1)
    for d in (-1,1):
        a = x+41.041*d
        block((a,-65.56,54.87),(78.512,3.51,62.042),rail_,.967)
        block((a,-68.271,54.82),(72.343,2.623,55.491),plain('122327'),.766)
        for k in range(2):
            for i in range(8):
                p = a-30.173+i*8.564
                shade = ['163415','50210d','6b2612','161006'][int(i//2)]
                if d==1:
                    shade = choice(['132f2a','312814','3d1a0f'])
                h = 27.682+k*27.12
                profile = [(0,0),(3.346,0),(3.33,11.78),(3.053,13.5),(1.271,17.4),
                           (1.114,22.593),(.001,22.599)]
                lathe('Cold bottle',profile,plain(shade,.158,coat=.376),resolution=10,pos=(p,-73.51,h))
                cylinder(p,-73.51,h+8.384,3.406,7.743,plain(
                    ['b98c4e','b98c4e','ba975b','718369','716a38','b89e77','a38d6b','8f4b34'][i]),
                    res=11)
                cylinder(p,-73.51,h+22.38,1.319,1.15,plain('ae8d61'),res=8)
            block((a,-77.084,28.17+k*27.2),(72,2.71,2.381),rail_,.284)
        for e in (-1,1):
            block((a+e*37.17,-74.2,54.946),(4.492,12.636,61.181),rail_,.317)
        block((a,-74.21,83.721),(76.412,10.673,4.138),rail_,.41)
        block((a,-79.354,82.188),(69.558,.716,.723),plain('78bac4',emit=.443))
        block((a,-78.276,54.747),(71.996,.627,54.312),glass(),.12)
        cylinder(a-d*30.532,-81.878,57.721,1.147,27.71,metal('nickel'),edge=.517)
    vent(x,-65.531,17.127,156.319,10.669,rows=4)


def shelves():
    brass = metal('brass')
    liner = metal('bronze')
    block((0,-1.51,197.6),(352,2.915,202),timber('ebonized'),.434)
    for i in range(-3,4):
        tone = '6d3818' if i%2 else '7e421e'
        block((48.76*i,-3.178,195.661),(47.346,1.77,196),liner,.74)
        block((48.76*i,-4.123,195.01),(44.611,1.274,192),plain(tone,.481,metal=.249),.83)
    # Recessed panels catch just enough light to separate the tap handles.
    backing=material('Patinated copper',['341c1c','562812','975221'],rough=.453,metal=.272)
    for x in [-125.7,-41.9,41.9,125.7]:
        block((x,-12.181,133.821),(80.9,6.,65.31),timber('ebonized'),.82)
        block((x,-15.458,133.821),(78.16,2.162,62.504),backing,.94)
        for dx in (-36.721,36.721):
            for z in [105.749,161.613]:
                cylinder(x+dx,-16.977,z,.93,1.36,metal('brass'),axis='y',edge=.24,res=10)
    for z in (173,214,255):
        shelf(0,343.7,z,8.317,3.67)
    for z in (206.3,247.31,285.7):
        area('Whiskey glow',(0,-26.772,z),(0,-14.323,z-28.448),
             (314.772,12.783),10.674,'ffb759')
    for side in (-1,1):
        x = side*303
        for z in (148.612,190.149,228.071):
            shelf(x,211.,z,6.931,3.756)
        area('Glass shine',(x,-33,264.573),(x,-6.714,218.432),(191.9,11.23),6.763,'ffcb78')
        block((x,-33.293,267.8),(209.346,4.211,1.417),bright('ffdda1',2.177),.267)
    for x in (-84.,84.):
        block((x,-38.817,199.),(3.49,6.81,182),timber('ebonized',True),.314)
        cylinder(x,-42.849,203.9,1.081,173.383,brass)
        for z in [126,153,173,207,217,254,273]:
            cylinder(x,-42.879,z,1.492,2.393,metal('gilt'),edge=.31)


def shelf(x, width, z, watts, thick):
    mid = z-thick*.5
    block((x,-20.813,mid),(width,38.123,thick),timber('cherry'),.641)
    block((x,-38.939,mid-.413),(width+2.,4.794,thick+.961),timber(),.631)
    block((x,-41.296,mid+.467),(width+1.,.612,.876),metal('brass'),.164)
    block((x,-34.781,z-thick-.842),(width*.963,4.423,1.057),bright('ffcf80',3.563),.263)
    area('Curio cabinet',(x,-30.623,z-thick-1.19),(x,-7.932,z-37.763),
         (width*.976,8.753),watts,'ffc176')
    if width>250:
        cylinder(x,-36.143,z+6.441,.437,width,metal('brass'),axis='x',res=10)
        for i in range(7):
            a=x+(i-3)*width/6.067
            cylinder(a,-36.163,z+3.402,.631,6.821,metal('brass'),res=10)
            oval('Brass button',(a,-36.163,z+6.722),.826,metal('gilt'),res=10)


def tap(x, index, side):
    brass = metal('brass')
    bright_ = metal('gilt')
    chrome = metal('nickel')
    ink = ('b43c1a','274545','f2c268','bb220e','c28b43','e2d5a1','9d261b','283923',
           'd69437','571516','ecddcb','8a5433')[index]
    trim = plain(ink,.248,coat=.317)
    ivory = plain('f3e6c4',.312,coat=.168)
    y = -75.371
    z = 127.491
    cylinder(x,y+11.3,z,3.131,18.183,chrome,axis='y',edge=.558)
    for k in range(4):
        cylinder(x,y+8.161+2.17*k,z,3.792,1.12,brass,axis='y',res=13,edge=.238)
    cylinder(x,y+.769,z,3.192,8.676,brass,axis='y',edge=.611)
    tube('Bent nozzle',[(x,y-1.06,z-.282),(x,y-3.116,z-.946),(x,y-4.463,z-2.523),
                        (x,y-4.95,z-4.736),(x,y-5.351,z-7.117)],
         [2.184,2.209,1.81,1.553,1.312],chrome,sides=13)
    ring('Nozzle lip',(x,y-5.346,z-6.496),1.349,.272,chrome,sides=6,seg=15)
    cylinder(x,y,z+3.296,1.583,8.937,chrome,edge=.392)
    cylinder(x,y,z+6.28,2.747,2.274,bright_,edge=.393)
    pivot = group('Tap handle',(x,y,z+6.874),(uniform(-.241,.113),side*.02+uniform(-.045,.045),0))
    style = (2,0,1,3,0,2,1,3,0,1,2,3)[index]
    h = uniform(29.,38.828)
    stem = timber('walnut',True) if style in (0,3) else trim
    profile = [(.001,0),(2.451,.03),(2.657,1.857),(2.109,2.973),(1.719,h*.311),
               (2.037,h*.456),(2.809,h*.537),(2.91,h*.638),(3.931,h*.833),
               (3.821,h*.931),(1.916,h),(.001,h)]
    lathe('Turned handle', profile, stem, resolution=18,parent=pivot)
    for y1,r in [(1.21,2.574),(.41*h,2.287),(.468*h,2.461)]:
        cylinder(0,0,y1,r,1.408,brass,edge=.215,res=16,parent=pivot)
    if style==0:
        oval('Porcelain grip',(0,0,h*.771),(3.624,3.912,h*.298),trim,parent=pivot)
        oval('Inset',(0,-3.02,h*.786),(2.172,.996,h*.194),ivory,parent=pivot)
    elif style==1:
        cylinder(0,-1.,h*.842,5.681,5.316,brass,axis='y',res=28,edge=.614,parent=pivot)
        cylinder(0,-3.287,h*.842,4.889,1.665,trim,axis='y',res=28,edge=.163,parent=pivot)
        cylinder(0,-4.274,h*.842,2.889,.648,ivory,axis='y',res=24,edge=.164,parent=pivot)
    else:
        w = 8.328 if style==3 else 6.663
        block((0,-.461,h*.781),(w,5.299,h*.491),trim,.847,parent=pivot)
        for f in [.628,.962]:
            block((0,-3.114,h*f),(w-.982,.584,1.071),bright_,.211,parent=pivot)
        block((0,-3.219,h*.786),(w*.561,.772,w*.561),ivory,.236,
              rot=(0,pi*.25,0),parent=pivot)


def draft_rail():
    brass = metal('brass')
    steel = metal('nickel')
    # Polished risers, trays and two spill wells under separate tap banks.
    for side in (-1,1):
        mid = 64.*side
        cylinder(mid,-57.945,127.491,6.872,105.911,brass,axis='x',edge=.491,res=35)
        block((mid,-74.883,100.361),(105.461,24.673,2.153),steel,.647)
        block((mid,-74.763,101.593),(101.137,21.614,1.127),metal('dark'),.337)
        for i in range(7):
            cylinder(mid,-84.04+i*3.117,102.167,.526,101.223,steel,axis='x',res=10)
        for sign in (-1,1):
            x = mid+sign*43.441
            cylinder(x,-57.94,113.523,5.442,27.129,brass,edge=.269)
            for z,r,h in [(100.311,9.577,1.721),(102.677,7.623,3.434),
                          (105.827,6.172,2.006),(119.247,6.127,1.306)]:
                cylinder(x,-57.94,z,r,h,steel if h<2.15 else brass,edge=.42)
            cylinder(mid+sign*52.938,-57.944,127.491,7.434,3.675,steel,axis='x',edge=1.)
        for i in range(6):
            tap(mid+(i-2.5)*16.587,i+(6 if side>0 else 0),side)


def glassware(x,y,z,style='wine',upside=False,scale=1.):
    home = group('Stemware',(x,y,z), (pi if upside else 0,0,0))
    home.scale = (scale,)*3
    if style=='wine':
        shape=[(0,.118),(3.256,.047),(3.503,.187),(3.372,.364),(1.331,.577),
               (.814,.763),(.361,1.184),(.519,8.872),(.761,9.34),(2.195,10.075),
               (3.836,11.17),(4.508,12.581),(4.811,14.579),(4.172,17.711),
               (3.34,20.474),(3.193,20.467),(4.027,17.625),(4.561,14.517),
               (4.233,12.782),(3.416,11.496),(2.114,10.594),(.001,10.151)]
    elif style=='beer':
        shape=[(0,.419),(2.812,.069),(3.041,.561),(4.093,11.475),(4.219,13.766),
               (4.126,15.379),(4.012,16.215),(3.846,16.219),
               (3.967,13.772),(3.822,11.484),(2.72,1.371),(0,1.372)]
    else:
        shape=[(0,.123),(3.744,.026),(4.045,.167),(4.429,9.973),(4.235,9.995),
               (3.749,1.491),(0,1.472)]
    lathe('Blown glass',shape,glass(),resolution=25,parent=home)
    if style=='wine':
        ring('Polished foot',(0,0,.183),3.317,.214,metal('steel'),seg=15,sides=6,parent=home)
    if style=='rocks':
        for i in range(8):
            a = (i+.5)*pi*.125
            rod((3.956*cos(a),-3.956*sin(a),1.),(4.231*cos(a),-4.231*sin(a),6.77),
                .259,glass(),sides=5,parent=home)
    return home


def cellar():
    # Bottle sizes and gaps vary within groups of spirits that share a label.
    stock = [
        ('ale','ale','e7d793'),('tall','green','eee6c8'),('rye','rye','962710'),
        ('gin','ice','f2d5a6'),('gin','teal','c7c4a3'),('rye','porter','cea25f'),
        ('wine','wine','b03114'),('tall','ice','194638'),('wine','garnet','ddd2aa'),
        ('wine','wine','d39f43'),('rye','rye','232017')]
    for row,z in enumerate((173.19,214.19,255.19)):
        for group_id in range(4):
            x = (group_id-1.5)*83.91
            for k in range(2):
                a = x-34.
                while a<x+34.4:
                    kind,tone,paper = choice(stock)
                    base = uniform(25.517,33.294) if k==0 else uniform(22.526,30.443)
                    r = uniform(3.547,4.39)
                    for j in range(randint(1,3)):
                        if a>=x+34.4:
                            break
                        if (abs(a)>132 or abs(a)<32) and row==2:
                            height = min(20.873,base)
                        else:
                            height = base+uniform(-1.71,1.567)
                        if k==0 or random()>.29:
                            bottle(a, -10.67-k*13.81+uniform(-1.531,1.745),z,
                                   kind=kind,tone=tone,label=paper,height=height,
                                   radius=r,grouped=(k==0))
                        a+=2*r+uniform(1.17,2.914)
                    a+=uniform(1.21,4.379)
    for s in (-1,1):
        center = 303*s
        # Hanging tulip glasses and two short shelves of freshly washed pints.
        for i in range(17):
            x=center+11.146*(i-8)
            style='wine' if (i<9 and s<0) or (i>9 and s>0) else 'beer'
            glassware(x,-23.32,224.576,style,True,scale=1.126)
            if (s==1 and i in (6,7,8)) or (s==-1 and i in (10,11,12)):
                continue
            glassware(x,-19.24,148.69, 'beer' if i<9 or s<0 else 'wine',
                      scale=uniform(1.07,1.159))
        for i in range(18):
            x=center+11.146*(i-8.5)
            cylinder(x,-22.869,224.48,.867,26.43,metal('brass'),axis='y',res=9)
        for j in range(14):
            label = ['eacc98','9c2a12','ece4be'][int((j+1)%7/3)]
            x = center+(j-6.5)*13.279
            bottle(x,-17.146,228.231,tone=choice(['ale','wine','teal','rye']),
                   label=label,kind=choice(['rye','wine','gin']))
        for j in range(6):
            x=center-76.4*s+j*10.407*s
            glassware(x,-43.581,99.667,'beer' if s<0 else 'rocks')
        if s<0:
            foliage(s*379.128,-38.14,99.69,1.147,'a14d24')


def build():
    bpy.context.scene.world.node_tree.nodes.get('Background').inputs[1].default_value = .281
    bpy.context.scene.view_settings.exposure = .037
    bounce(.961)
    ceramic_tiles(warm=True,brick=True)
    casework()
    cooler(-293.)
    cooler(293.)
    shelves()
    cellar()
    draft_rail()
    service()
    for s in (-1,1):
        pendant(s*289.468,-162.43,216.184,53.76,'184237',24.46)
        area('Task wash',(s*192,-105,223),(s*122,-43,118),(103,43),19.748,'ffdfb3')
        area('Crown wash',(s*209,-147,316),(s*137,-53,284),(188,36),12.718,'ffd673')


def sconce(x, y, z):
    dark = metal('bronze')
    brass = metal('brass')
    block((x,y,z),(14.16,3.789,41.016),dark,1.82)
    for k in (-1,1):
        cylinder(x,y-7.3,z+k*14.91,1.714,11.783,brass,axis='y',edge=.274)
        cylinder(x,y-12.262,z+k*15.277,6.037,4.417,brass,edge=.744)
        cylinder(x,y-12.262,z+k*17.543,4.227,2.704,dark,edge=.739)
        oval('Finial',(x,y-12.262,z+k*19.21),1.853,brass,res=14)
    lathe('Opal column',[(4.517,-14.91),(5.321,-12.),(5.371,12.),(4.517,14.91)],
          bright('ffd48e',4.571),pos=(x,y-12.262,z))
    for dx in (-4.486,4.486):
        cylinder(x+dx,y-15.434,z,.477,29.88,dark,res=8)
    point_light('Opal halo',(x,y-11.827,z),7.892,'ffb244',6.071)


def shakers(x,y,z):
    for i in range(3):
        p = x+10.162*i
        h = (22.663,18.176,23.641)[i]
        m = metal('nickel' if i%2 else 'copper')
        body = [(0,.234),(2.747,.051),(3.127,.183),(4.287,.654*h),
                (4.337,.729*h),(4.468,.784*h),(3.914,.852*h),(2.068,.915*h),
                (2.011,.967*h),(1.897,h),(0,h)]
        lathe('Cocktail shaker',body,m,pos=(p,y,z))
        for v,r in [(.623,4.276),(.697,4.304),(.941,2.164)]:
            ring('Seam',(p,y,z+h*v),r,.176,metal('brass'),sides=5,seg=19)


def service():
    for sign in (-1,1):
        sconce(185*sign,-46.,201.32)
        for x in (208,303,392):
            for z in [148.637,190.129,228.14]:
                block((x*sign,-17.934,z-5.321),(4.31,30.847,2.24),metal('iron'),.367)
                rod((x*sign,-2.174,z-19.438),(x*sign,-28.966,z-5.432),1.124,metal('bronze'))
    # Mixing tins and an ice bucket.
    foliage(291.341,-21.367,148.762,.766,'8e663a')
    pothos()
    shakers(-271.436,-21.814,148.74)
    shakers(-173.142,-41.423,99.613)
    shakers(265.11,-42.68,99.613)
    for i in range(5):
        glassware(134.26+9.54*i,-43.16,99.77,'rocks')
    ice = group('Ice and chilled bottles',(-313.34,-38.71,99.703))
    crock((0,0,0),15.184,18.4,metal('steel'),parent=ice)
    for sign in (-1,1):
        b = bottle(-313.34+sign*6.161,-36.16,106.241,kind='wine',tone='wine',
                   height=36.,radius=4.4,label=False)
        b.rotation_euler[1] = .271*sign
        ring('Handle', (sign*14.731,-6.,13.34),3.447,.667,
             metal('brass'),rot=(pi/2,0,0),parent=ice)
    for i in range(34):
        a = uniform(-pi,pi)
        r = sqrt(random())*12.3
        zw = 17.818+uniform(-.926,1.217)
        block((r*cos(a),r*sin(a),zw),(3.519,4.441,4.873),glass(),.724,parent=ice,
              rot=(random(),random(),a))
    # Garnish bowl and tools by the fresh citrus.
    lathe('Citrus bowl',[(.001,0),(10.,0),(13.477,2.134),(16.,5.286),(17.,9.657),
                         (16.348,9.847),(15.483,6.183),(.001,3.471)],
          porcelain('e4c47f'),pos=(326.265,-34.149,99.673))
    for i in range(14):
        a=TAU*i/14
        r=uniform(8.136,13.527) if i<10 else uniform(0,6.761)
        o=plain(choice(['eba411','d97110','edb126','6e9433']),.377)
        oval('Garnish',(326.265+r*cos(a),-34.149+r*sin(a),114.61-.491*r),3.31,o,res=14)
    crock((374.77,-39.32,99.611),6.19,14.613,metal('copper'))
    for i in range(20):
        x=374.77+uniform(-4.,4.)
        rod((x,-39.06,106.476),(x+uniform(-6,6),-38.911,uniform(119.16,126.529)),.364,
            choice([metal('nickel'),plain('291711')]),sides=7)
    for sign in (-1,1):
        area('Tap highlights',(132*sign,-142.,179.17),(68*sign,-62.,135.16),
             (53.,36.),8.048,'fff2d3')


def pothos():
    """Two short vines draped over the front of the right-side pot."""
    local = rng.Random(7324)
    for sign in (-1,1):
        stem = []
        for j in range(10):
            t=j/9.
            x=291.37+sign*(5.+13.6*t)+3.13*sin(7*t)
            z=159.41+3.21*sin(8*t)-t*(29.464 if sign<0 else 21.723)
            y=-24.385-20.744*smooth(0.,.31,t)
            stem.append((x,y,z))
            if j:
                a = sign*(-1)**j
                side = local.uniform(-.316,.255)
                length = local.uniform(2.82,4.267)
                def leaf(u,v):
                    q=u*2.-1.
                    wide = 2.86*q*max(.001,sin(v*pi))**.711*(1.-.51*v)
                    return (x+a*(3.321*v+wide*.451),y-abs(wide)*.478-1.471*v,
                            z-(length+side)*v+.954*wide)
                color = plain(local.choice(['4b6a21','3c6823','82a23b','577526']))
                surface('New growth',leaf,7,9,color,wrap=False)
        line('Trailing stem',stem,.19,plain('66772f'))
