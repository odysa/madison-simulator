"""Cardinal pullover and two-tone campus cap. Original lake-and-sail embroidery."""
from counter_service import *


def canvas(color, kind='fleece'):
    def make():
        wool=kind in ('fleece','lining','rib')
        m=material(kind+' fabric',rough=.811 if wool else .769,spec=.186 if wool else .263,
                   sheen=.063 if wool else .031)
        t,p=shader(m)
        v=coord(t)
        x,y,z=axes(t,v)
        # Twill on the cap, brushed loop pile on the pullover.
        coarse=cloud(t,1.253,4,.659)
        loops=cloud(t,6.863,3,.661)
        fluff=cloud(t,(4.1,16.3,7.41),2,.573)
        if wool:
            weft=mathnode(t,'SINE',add(t,add(t,mult(t,x,22.78),mult(t,z,24.137)),mult(t,coarse,4.471)))
            warp=mathnode(t,'SINE',add(t,add(t,mult(t,y,21.27),mult(t,z,9.348)),mult(t,weft,1.136)))
            height=add(t,mult(t,loops,.638),mult(t,fluff,.373))
            height=add(t,height,mult(t,mult(t,warp,weft),.143))
            if kind=='rib':
                stripe=mathnode(t,'SINE',add(t,mult(t,x,23.97),mult(t,coarse,2.031)))
                height=add(t,mult(t,height,.721),affine(t,stripe,.221,.067))
        else:
            diagonal=add(t,add(t,mult(t,x,31.162),mult(t,y,27.922)),mult(t,z,29.737))
            grain=mathnode(t,'SINE',add(t,diagonal,mult(t,coarse,1.66)))
            height=add(t,mult(t,loops,.632),affine(t,grain,.21,.163))
        intensity=add(t,affine(t,coarse,.472,.129),mult(t,height,1.089))
        plug(t,mix(t,color,intensity,1.,'MULTIPLY'),p['Base Color'])
        plug(t,relief(t,height,.113 if wool else .084,.821),p['Normal'])
        plug(t,affine(t,fluff,.284,.617),p['Roughness'])
        return m
    return saved(('canvas',color,kind),make)


def thread(color):
    return saved(('thread',color), lambda:material('Thread',color,.614,sheen=.11))


def sew(name, paths, color, parent, width=.031):
    return line(name,paths,width,thread(color),smooth=False,parent=parent)


def torso():
    red=canvas('a50c16')
    deep=canvas('82060e')
    stitch='be1a20'
    rib=canvas('a60d14','rib')
    pullover=group('Pullover',(0,0,.046),(0,0,-.186))
    def panel(home, pos, dims, power, material_, shift, crease=1):
        sx,sy,sz=dims
        def shape(u,v):
            a=u*TAU
            t=v*2-1
            ya=sy*t*.5
            r=max(.0001,1.-abs(t)**power)**.366
            c,s=powr(cos(a),.334),powr(sin(a),.407)
            xa=sx*r*c*.5
            z=sz*(.5+.5*r*s)
            folds=.336*n(.241*xa,.073*ya,shift)+.169*cos(1.39*xa+.183*ya+shift)
            folds+=.327*sin(1.452*xa-.669*ya)*exp(-.031*(ya-13.)**2)
            folds+=.426*cos(1.417*ya+.571*xa)*smooth(.37,1.,abs(c))
            q=n(xa*.136,ya*.146,shift)
            z+=crease*(folds+.366*q+.066*n(xa*.991,ya*.41,shift))*smooth(.0,.986,z)
            x=xa+crease*(.381*q+.117*n(xa,ya*.8,shift))
            y=ya+crease*(.394*q+.217*sin(.936*xa+shift)*abs(t)**4)
            return x,y,z
        surface('Folded cotton',shape,156,138,material_,wrap=True,reverse=True,parent=home,pos=pos)
    panel(pullover,(.238,-.216,0),(32.296,38.125,2.594),17,deep,1.24,.794)
    panel(pullover,(-.316,.167,1.738),(32.861,38.73,3.296),16,red,5.88)
    panel(pullover,(.182,-15.97,2.717),(31.481,6.541,2.649),11,rib,.38,.619)
    # Slightly raised double rows at the hem.
    for j in range(2):
        guides=[]
        for i in range(80):
            path=[]
            for q in (0,.783):
                x=-14.785+.371*(i+q)
                y=-13.52-.211*j
                z=5.291+.138*cos(.968*x+.32)+.138*n(.125*x,.146*y,.38)
                path.append((x,y,z))
            guides.append(path)
        sew('Hem stitch',guides,stitch,pullover,.025)
    return pullover


def sleeve(root):
    fleece=canvas('b3121d','fleece')
    cuff=canvas('990810','rib')
    def axis(v):
        return (-15.347+6.357*v**1.618,8.106-23.662*v,4.241+1.69*smooth(.112,.631,v))
    def fold(u,v):
        a=u*TAU
        p=axis(v)
        width=4.677-.877*v
        thickness=2.61-.36*v
        x,z=powr(cos(a),.689),powr(sin(a),.754)
        pleat=.211*n(3.15*x,.71*z,17.831*v)+.151*n(x*4.083,7.15*v,z)
        wave=.173*sin(4.169*a+9.411*v)+pleat
        for center,amplitude,slope in ((.163,.473,.087),(.326,.448,-.077),(.559,.334,.066),(.708,.366,-.086)):
            q=(v-center+x*slope+.028*sin(a*2.91))
            wave+=amplitude*(.819*exp(-491*(q+.044)**2)-.991*exp(-624*q*q))
        direction=.121+.306*v
        radial=1.-.326*smooth(.66,.853,v)-.314*smooth(.163,0.,v)
        sx=x*(width+wave)*radial
        sz=z*(thickness+wave*.866)*radial
        return (p[0]+sx*cos(direction)+.158*n(a,v*6),
                p[1]+sx*sin(direction),p[2]+sz+.172*n(6*v,a,.74))
    surface('Rolled sleeve',lambda u,v:fold(u,v*.814),140,151,fleece,parent=root)
    # Ribbed, softly collapsed cuff.
    def band(u,v):
        a=TAU*u
        center=axis(.769+.229*v)
        x=3.489*powr(cos(a),.56)
        z=1.781*powr(sin(a),.621)
        pleat=.121*n(x*.41,v*1.42,z)+.057*cos(x*4.6+v)
        return (center[0]+.906*x,center[1]+.418*x+.134*sin(x*1.3+z),
                center[2]+z+pleat-.134*v+.217*v*v)
    surface('Cuff',band,137,43,cuff,parent=root,thick=.284)
    tube('Ribbed turn', [band(i/140,1) for i in range(140)],.17,cuff,
         sides=8,closed=True,parent=root)
    oval('Shadow in cuff',axis(.957),(3.336,.561,1.576),canvas('530812'),
         rot=(0,0,.411),parent=root)
    for j in range(2):
        segments=[[band((i+u)/76.,.074+.049*j) for u in (.06,.747)] for i in range(76)]
        sew('Cuff lockstitch',segments,'c32e2b',root,.049)


def hood(root):
    lining=canvas('670815','lining')
    red=canvas('a20f1d','fleece')
    hem=canvas('c31824','fleece')
    def around(a,d):
        spread=1+.027*sin(7*a)+.022*cos(9*a)
        x=(9.218+4.039*d)*cos(a)*spread*(1.+.246*sin(a))
        y=12.327+(8.642+2.19*d)*sin(a)+.667*cos(a*3.)
        z=8.627+1.446*sin(a)+.827*abs(cos(a))+.496*cos(4*a+.227)
        return x,y,z
    def back(u,v):
        a=u*TAU
        x,y,z=around(a,.976)
        h=5.891+v**2*(z-5.891)
        h+=.627*sin(6*a+v)*v+.614*n(x*v*.321,y*v*.251,5.)+.337*smooth(.113,.672,abs(x*v))
        return x*v,12.24+(y-12.24)*v,h
    surface('Hood lining',back,182,58,lining,reverse=True,thick=.191,parent=root)
    inside=[back(.75,k/41) for k in range(41,-1,-1)]+[back(.25,k/41) for k in range(1,42)]
    tube('Center hood seam',inside,.11,canvas('79091a','lining'),sides=8,parent=root)
    def drape(u,v):
        a=u*TAU
        x,y,z=around(a,v)
        wave=.14*cos(13*a+5*v)+.574*n(.33*x,.53*y,.44)
        height=lerp(z+1.39,4.186,v)+2.961*sin(pi*v)**.82
        height+=wave+.416*cos(4*a+v)
        return x,y,height
    surface('Folded hood',drape,192,58,red,reverse=True,thick=.261,parent=root)
    brim=[drape(i/195,0.) for i in range(195)]
    tube('Drawcord channel',brim,.532,hem,sides=21,closed=True,parent=root)
    for k in range(2):
        guides=[]
        for i in range(154):
            path=[]
            for f in (.03,.797):
                u=(i+f)/154.
                x,y,z=drape(u,.153+.049*k)
                path.append((x,y,z+.148))
            guides.append(path)
        sew('Outer topstitch',guides,'d94640',root,.032)
    return drape


def drawstring(root, drape, sign):
    """A slightly twisted braided cord, rolled metal eyelet and knurled tip."""
    u=.75+sign*.052
    x,y,z=drape(u,.094)
    grommet=group('Eyelet',(x,y,z+.271),(.739,0,.228*sign),parent=root)
    metal=material('Antique nickel','cbc1a9',.311,metal=.927)
    oval('Hole shadow',(0,0,.095),(.472,.472,.131),canvas('330205'),parent=grommet)
    ring('Eyelet rim',(0,0,.12),.521,.146,metal,seg=64,parent=grommet)
    ring('Lip',(0,0,.169),.468,.059,metal,seg=62,parent=grommet)
    cord=canvas('f3e0bd','twill')
    def path(k):
        xx=x+sign*.698*sin(8.92*k)+.869*sin(5.12*k+.091)*sin(k*pi)-3.044*k
        yy=y-(13.468 if sign<0 else 10.38)*k
        zz=5.561+(z+.441-5.561)*(1.-smooth(.061,.442,k))
        zz+=.417*sin(18.43*k)*exp(-2.247*k)+.086*sin(9*k)
        return V((xx,yy,zz))
    points=[path(i/124) for i in range(125)]
    def twist(i,p,b,a,d,w):
        braid=.97+.069*cos(b*7+i*.817)
        return p+(a*cos(b)+d*sin(b))*w*braid
    tube('Cotton cord',points,.284,cord,sides=26,wave=twist,parent=root)
    a,b=points[-1],points[-4]
    tangent=(a-b).normalized()
    tangent.z=-.101
    tip=[a+tangent*d for d in (0,.067,.163,1.376,1.468,1.509)]
    tube('Crimped tip',tip,[.296,.297,.268,.253,.277,.235],metal,sides=22,parent=root)


def cap_skin(a,v, height=0):
    """Bulged six-panel cotton crown with a flatter structured front."""
    b=pi*.5*v
    fold=smooth(.06,.91,cos(a))
    wave=.106*sin(a*9+v*3.681)+.082*cos(7*b+6*a)
    crease=-.084*exp(-157*sin(3*a)**2)
    rr=max(.0003,cos(b))**(.948-.248*fold)
    rr*=1.+(.012*wave+.086*crease+.013*n(6*cos(a),7*sin(a),v*4))
    radius=9.521*rr
    x=(radius+height*cos(b))*sin(a)
    y=-(radius*(1.069+.046*fold)+height*cos(b))*cos(a)
    edge=.286+1.886*max(0,cos(a))**2
    z=lerp(edge,11.341,sin(b))+.146*wave+.071*sin(a*13)*rr+height*sin(b)
    return x,y,z


def cap_crown(root):
    red=canvas('a00611','twill')
    cream=canvas('f2e7c6','twill')
    for panel in range(-3,3):
        pale=panel in (-1,0)
        a0=panel*TAU/6
        def curved(u,v):
            return cap_skin(a0+u*pi/3,v)
        surface('Cream panel' if pale else 'Cardinal panel',curved,38,73,
                cream if pale else red,wrap=False,thick=.114,parent=root)
        for k in [-1,1]:
            d=.162*k
            pts=[]
            for i in range(42):
                row=[]
                for f in (.061,.793):
                    v=(i+f)/46.7
                    a=a0+d/max(.84,9.35*cos(v*pi*.5))
                    row.append(cap_skin(a,v,.094))
                pts.append(row)
            pale_stitch=abs(a0+d*.01)<pi/3.
            sew('Crown stitches',pts,'d3c49b' if pale_stitch else 'dd4143',root,.038)
        a=a0+pi/6
        q=cap_skin(a,.617,.072)
        eye=group('Embroidered vent',q,parent=root)
        normal=V((sin(a),-cos(a),1.296))
        eye.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
        oval('Vent',(0,0,.016),(.146,.146,.036),thread('201517'),parent=eye,res=18)
        ring('Vent stitching',(0,0,.034),.203,.078,
             thread('d1bd91' if pale else 'c21b26'),seg=28,sides=8,parent=eye)
    button=canvas('a00812','twill')
    oval('Fabric button',(0,0,11.376),(.975,.975,.571),button,parent=root,res=51)
    seam=[cap_skin(i*TAU/147,0,.081) for i in range(147)]
    tube('Bottom seam',seam,.102,red,sides=8,closed=True,parent=root)


def bill(u,v):
    k=2*u-1
    x=k*(8.639+.779*sin(.861*pi*v))
    y=-10.387*sqrt(1-.831*k*k)-v*(.793+6.972*max(.0,1-k*k)**.477)
    z=.193+1.982*(1-.776*k*k)-.58*v-.687*v**2+.102*k*v
    return x,y,z


def visor(root):
    red=canvas('b61021','twill')
    dark=canvas('870911','twill')
    surface('Curved bill',bill,164,52,red,wrap=False,reverse=True,
            thick=.421,bevel=.102,parent=root)
    tube('Bill piping',[bill(i/150,1) for i in range(151)],.218,dark,
         sides=13,parent=root)
    # Stitch tracks curve with the actual doubly bowed visor.
    for j in range(6):
        inset=.323+.357*j
        def track(k):
            u=.5+(k-.5)*(1-inset*.107)
            v=1.-inset*.133
            x,y,z=bill(u,v)
            return x,y,z+.217
        pts=[]
        for k in range(79):
            a=.5-.5*cos(pi*k/79)
            b=.5-.5*cos(pi*(k+.762)/79.)
            pts.append([track(a),track(b)])
        sew('Visor stitch',pts,'ce342c',root,.039)


def embroidery(root):
    """An original sail and setting sun woven into a diamond-shaped chestnut patch."""
    cardinal=canvas('a51216','twill')
    white=thread('f7eac8')
    navy=thread('402126')
    gold=thread('ebb447')
    def projection(px,py,offset=.191):
        # Signed coordinates in the embroidery frame, flattened over the crown.
        v=.334+py*.063
        s=sin(v*pi/2)
        a=asin(clamp(px/(9.536*(1-s*s)**.364),-.682,.682))
        return cap_skin(a,v,offset)
    def diamond(u,v):
        y=(2*v-1)*3.237
        return projection(4.053*(2*u-1)*max(.0003,1-abs(2*v-1)),y,.173)
    surface('Satin patch',diamond,43,71,cardinal,wrap=False,thick=.078,parent=root)
    def ribbon(coords,width,mat,close=False,offset=.248):
        pts=[]
        for j in range(len(coords) if close else len(coords)-1):
            x,y=coords[j]
            a,b=coords[(j+1)%len(coords)]
            for k in range(11):
                pts.append(projection(lerp(x,a,k/11),lerp(y,b,k/11),offset))
        if not close:
            pts.append(projection(*coords[-1],offset))
        tube('Raised thread',pts,width,mat,sides=8,closed=close,parent=root)
    for f,w,m in [(1,.148,navy),(.947,.088,white),(.853,.048,gold)]:
        ribbon([(4.028*f,0),(0,3.223*f),(-4.028*f,0),(0,-3.223*f)],w,m,True)
    # Thread runs follow the direction of each panel in a lateen silhouette.
    fills=[]
    for j in range(25):
        t=j/25
        fills.append([projection(lerp(-1.492,-.082,t),.023+t*1.821,.298),
                      projection(-.093,t*1.842,.298)])
    for j in range(17):
        t=j/17
        fills.append([projection(.172,t*1.292,.292),
                      projection(lerp(1.334,.172,t),.037+t*1.274,.292)])
    line('Ivory sails',fills,.046,white,parent=root,smooth=False)
    for i in range(4):
        ribbon([(-1.52+.086*i,-.19-.067*i),(-1.017,-.34-.067*i),
                (.998,-.34-.067*i),(1.45-.069*i,-.19-.067*i)],.053,white)
    for j in range(3):
        r=1.832-.427*j
        row=[(-r+2*r*k/18.,-.79-j*.267+.073*sin(k*.911+j)) for k in range(19)]
        ribbon(row,.05,navy if j==2 else white,offset=.293)
    oval('Tiny embroidered sun',projection(1.452,.772,.311),(.37,.186,.343),gold,
         rot=(-.45,.047,.159),res=32,parent=root)


def store():
    daylight(direction=(-1.464,.739,1.159),power=5.552,softness=7.941,
             exposure=-.328,fill=1.914)
    table(.137,end=83.64,dark=.337,width=15.112)
    maple((-19.365,-14.18,.081),1.637,-1.247,1)
    maple((16.119,16.471,.051),1.623,-.916,0)
    maple((19.343,-7.145,.021),1.409,.215,1)
    folded=torso()
    sleeve(folded)
    rim=hood(folded)
    drawstring(folded,rim,-1)
    drawstring(folded,rim,1)
    hat=group('Red and cream',(5.887,-6.641,5.292),(-.036,.031,.106))
    hat.scale=(.927,)*3
    cap_crown(hat)
    visor(hat)
    embroidery(hat)
    camera(45.653,(.262,-1.083,5.961),40.197,focal=63,fstop=10.577,shift=-3.114)
