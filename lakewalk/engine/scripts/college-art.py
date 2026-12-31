"""Optional texture authoring for College Library.

Run with python3 scripts/college-art.py from the root of the project.
Requires Pillow, NumPy, SciPy and Open Sans / DejaVu fonts. All drawings
here are original. The book titles, jackets and messages on the walls
are fictional. The three café options match the in-game menu.
"""
import functools
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, map_coordinates

OUTPUT = Path('public/inside')
OUTPUT.mkdir(parents=True, exist_ok=True)
FONT = Path('/usr/share/fonts/truetype')
SANS = FONT / 'open-sans'
DJ = FONT / 'dejavu'
FONTS = {k: SANS / f'OpenSans-{v}.ttf' for k, v in [
    ('r','Regular'),('b','Bold'),('m','Semibold'),('l','Light'),
    ('i','Italic'),('c','CondBold'),('h','ExtraBold')]}
FONTS.update({'s':DJ/'DejaVuSerif.ttf','e':DJ/'DejaVuSerif-Bold.ttf',
              'd':DJ/'DejaVuSans.ttf','t':DJ/'DejaVuSansMono.ttf'})

cream = '#f6f0e2'
paper = '#eee9de'
ink = '#292932'
navy = '#243448'
red = '#a3242c'
gold = '#edb447'
sky = '#296881'
pine = '#2d5954'
teal = '#52999e'
orange = '#da6f3e'
black = '#1f1e22'
light = '#fffcf5'
AA = 2
rng = random.Random(17862)
pages = {}


@functools.lru_cache(maxsize=768)
def font(f, size):
    return ImageFont.truetype(str(FONTS[f]), size)


class Sheet:
    def __init__(self, key, w, h, color, aa=AA):
        self.w, self.h = w, h
        self.aa = aa
        self.im = Image.new('RGB', (w * aa, h * aa), color)
        self.draw = ImageDraw.Draw(self.im)
        if key:
            pages[key] = self

    def scale(self, pts):
        return tuple(round(v * self.aa) for v in pts)

    def box(self, x, y, w, h, color):
        self.draw.rectangle(self.scale((x,y,x+w,y+h)), fill=color)

    def disk(self, x, y, r, c, ry=None):
        if ry is None:
            ry = r
        self.draw.ellipse(self.scale((x-r,y-ry,x+r,y+ry)), fill=c)

    def path(self, pts, color, thick=1):
        self.draw.line([self.scale(p) for p in pts], color,
                       width=max(1, round(self.aa*thick)), joint='curve')

    def poly(self, pts, color):
        self.draw.polygon([self.scale(p) for p in pts], color)

    def label(self, x, y, msg, size, color, face='m', width=None, align='center'):
        # Anchor at the optical centre of the text block, accents included.
        n = round(size * self.aa)
        while True:
            f = font(face, n)
            a,b,c,d = f.getbbox(msg)
            if not width or c-a <= width*self.aa or n<=4:
                break
            n -= 1
        u = {'center':.5,'left':0,'right':1}[align]
        self.draw.text((round(x*self.aa-a-u*(c-a)),round(y*self.aa-(b+d)*.5)),
                       msg, color, f)

    def smaller(self):
        return self.im.resize((self.w,self.h), Image.Resampling.LANCZOS)


def arrow(s, x, y, color, side=1, up=False):
    def at(u,v):
        return (x+(v if up else u)*side, y-u if up else y+v)
    s.path([at(-14,0),at(12,0)],color,4)
    s.path([at(0,13),at(13,0),at(0,-13)],color,4)


def book(s,x,y,r,c):
    for d in (-1,1):
        s.poly([(x+d*r*u, y+r*v) for u,v in [
            (.065,.51),(.065,-.31),(.31,-.46),(.73,-.56),(.85,-.54),
            (.85,.31),(.52,.32)]], c)
        s.path([(x+d*r*u, y+r*v) for u,v in [
            (1,-.39),(1,.49),(.51,.49),(.135,.66),(.011,.66)]], c, r*.088)


def signs():
    # The suspended blade signs can have different text on the reverse.
    for key,msg,w,h in [
        ('welcome','College Library',476,74), ('leave','Main Entrance',476,74),
        ('turnEast','Open Book Café',440,68), ('openEast','Open Book Café',440,68),
        ('lobby','Information',440,68), ('westHall','Collections',440,68),
        ('desk','Check Out    /    Reserves',516,66),
        ('checkout','Check Out & Information',594,80),
        ('toolLibrary','Tool Library',384,60),('services','Student Services',408,70),
        ('ethnicTitle','Ethnic Studies Collection',496,78),
        ('mainTitle','Main Collection',422,78),('collections','Book Stacks',384,68),
        ('studyNooks','Study Desks',352,68),('print','Print / Scan',254,60),
        ('careerTitle','Career Collection',456,68),('openTitle','Open Book Collection',464,74),
        ('vendingTitle','Vending',388,60),('openBook','Open Book Café',628,72)]:
        base = '#393740'
        if key in ['welcome','desk','checkout']:
            base = '#89323b'
        if key == 'openBook':
            base = '#533b33'
        s = Sheet(key,w,h,base)
        s.box(0,h-4,w,1,'#b39a75')
        s.box(0,3,w,.8,'#82776c')
        if key == 'welcome':
            book(s,h*.72,h*.47,h*.39,cream)
            s.label(.566*w,.49*h,msg,.636*h,light,'m',w-h*1.6)
        elif key in ['leave','turnEast','lobby','westHall','openEast']:
            s.box(2,3,h-.8,h-7,'#963843')
            if key == 'turnEast':
                arrow(s,h*.52,h*.5,light)
            else:
                arrow(s,h*.52,h*.5,light,up=True)
            s.label((w+h)*.5,h*.493,msg,h*.54,light,'m',w-h*1.35)
        else:
            s.label(w*.5,h*.486,msg,h*(.657 if key=='openBook' else .566),
                    cream,'s' if key=='openBook' else 'm',w-h*.683)
    for n in [1191,1193,1250]:
        s = Sheet(f'room{n}',338,68,black)
        s.label(169,34,f'Room {n}',48,light,'m',310)
    for key,msg,second in [
        ('elevator','Elevator','WEST'),
        ('office','Staff only','COLLEGE LIBRARY'),
        ('restrooms','Restrooms','1ST FLOOR'),
        ('allGender','All-gender restroom','1ST FLOOR'),
        ('instruction','1193D','INSTRUCTION CLASSROOM')]:
        s = Sheet(key,164,68,navy)
        s.box(0,0,6,68,'#c3975d')
        s.label(83,24,msg,25,light,'b',139)
        s.label(83,50,second,10,'#c4cdcd','b',144)
    for key,msg,sub in [('advising','Advising','A     /     DROP-IN ADVISING'),
                        ('tutoring','Tutoring','B     /     GROUP STUDY'),
                        ('writing','Writing Center','C     /     SATELLITE LOCATION')]:
        s = Sheet(key,250,100,'#3a5082')
        s.box(6,6,237,87,'#f1f0ed')
        s.label(125,38,msg,41,navy,'r',215)
        s.label(125,73,sub,13,navy,'m',220)
    s = Sheet('access',92,92,'#25466f')
    s.disk(37,19,8,light)
    s.path([(36,28),(38,49),(60,49),(71,68),(81,63)],light,6)
    s.path([(39,35),(55,35)],light,5)
    s.path([(34+20*math.cos(t*.1),57+20*math.sin(t*.1)) for t in range(3,44)],light,5)
    s = Sheet('exit',140,74,'#eee4cc')
    s.label(70,37,'EXIT',61,'#cf231d','h',121)
    for key,msg,c in [('paperBin','PAPER',sky),('cans','BOTTLES',pine),('trash','LANDFILL',ink),
                      ('returns','Book Returns',navy),('coloring','COLORING',red)]:
        w = 152 if key in ['returns','coloring'] else 102
        s = Sheet(key,w,46,c)
        if key == 'coloring':
            s.box(2,2,w-4,42,cream)
            for i,v in enumerate(msg):
                s.label(13+18*i,22,v,21,[red,sky,pine,orange][i%4],'h',18)
        else:
            s.label(w/2,23,msg,24,light,'m',w-14)
    # The end panels and call numbers are set dressing, not real shelf locations.
    for key,msg,sub in [
        ('ac','A – C','General works'), ('de','D – E','World history'),
        ('fh','F – H','Society & place'), ('hj','H – J','Social sciences'),
        ('kl','K – L','Law & education'), ('mn','M – N','Music & fine arts'),
        ('pq','P – PQ','Languages'), ('pr','PR','English literature'),
        ('ps','PS','American literature'), ('qs','Q','Science'),
        ('rs','R – S','Medicine & agriculture'), ('tu','T – U','Technology'),
        ('vz','V – Z','Reference'),
        ('ethnic','1193','Ethnic Studies'), ('openShelf','1250','Open Book'),
        ('career','1250','Careers')]:
        s = Sheet(key,126,90,'#ede3cb')
        s.box(0,0,126,16,red)
        s.label(63,8,'COLLEGE LIBRARY',9,cream,'b')
        s.label(63,42,msg,30,ink,'b',102)
        s.box(10,63,106,1,'#977862')
        s.label(63,76,sub,11,ink,'m',112)


def shore(s,w,h,top,base,tones):
    # Lake, sail and a little run of wind-streaks in linocut-like layers.
    s.box(0,top,w,h-top,base)
    y = top + (h-top)*.51
    sun_x = .728*w
    s.disk(sun_x,top+(h-top)*.36,(h-top)*.17,gold)
    for j in range(3):
        ridge = [(x,y-(h-top)*(.133-j*.056)*
                  (1+.264*math.sin(x*.061+j)+.237*math.cos(.097*x)+.116*rng.random()))
                 for x in range(-4,w+5,3)]
        s.poly(ridge+[(w,y+3),(-4,y+3)],tones[j])
    s.box(0,y,w,h-y,tones[1])
    for i in range(136):
        t = rng.uniform(.014,.99)
        x = rng.uniform(0,w)
        c = rng.choice(tones)
        if abs(x-sun_x)<.3*w*t and rng.random()<.53:
            c = '#e9b76a'
        s.box(x,y+(h-y)*t,w*(.01+.082*rng.random())*(.7+t),.72+.925*t,c)
    for x,r in [(w*.312,1),(w*.23,.63),(w*.864,.41)]:
        p = r*(h-top)*.278
        t = y+p*.67
        s.poly([(x,t),(x-.03*p,t-p),(x-.354*p,t-.019*p)],cream)
        s.poly([(x+p*.04,t),(x+p*.025,t-p*.8),(x+p*.227,t-p*.021)],light)
        s.poly([(x-.431*p,t+p*.038),(x+p*.328,t+p*.038),
                (x+p*.231,t+p*.114),(x-.334*p,t+p*.114)],ink)
        s.box(x-.201*p,t+.152*p,p*.287,.9,light)


def leaves(s,w,h,top):
    colors = [red,orange,gold,'#743445','#b34e40',navy,teal,pine]
    cx,cy = w*.348,h*.818
    for i in range(8):
        t = i*math.pi/4+.145
        def vec(a,d):
            return (cx+a*math.sin(t)+d*math.cos(t),cy+a*math.cos(t)-d*math.sin(t))
        p = w*.527
        for j in range(6):
            a = j*p*.267+p*.081
            s.poly([vec(a,0),vec(a+.107*p,.046*p),vec(a+.224*p,.0),
                    vec(a+.097*p,-.037*p)],colors[(i+j)%8])
        for k in [-1,1]:
            for j in range(4):
                d = k*(j+1)*p*.153
                a = j*p*.235+p*.21
                s.poly([vec(a,d),vec(a+p*.113,d+p*.093*k),
                        vec(a+.262*p,d+p*.095*k),vec(a+.127*p,d+.007*p*k)],
                       colors[(i+j+k*3)%8])

def posters():
    wide = {'gallery':(316,201),'voices':(292,196)}
    entries = [
        ('lake','Mendota','BY THE WATER','MADISON   /   WISCONSIN',cream,navy,0),
        ('advice','Ask us.','RESEARCH HELP','Check Out & Information',navy,light,1),
        ('learn','Writing','STUDENT SERVICES','Drop in     /     First floor',cream,red,2),
        ('read','Read on.','OPEN BOOK','Browse the east collection',sky,cream,3),
        ('hours','Welcome','COLLEGE LIBRARY','Study spaces   ·   Floor 1',red,cream,1),
        ('literature','Poetry','NEW VOICES','Ethnic Studies Collection',paper,pine,3),
        ('literature2','Stories','ESSAYS   /   FICTION','Read across collections',navy,gold,2),
        ('voices','In conversation','READ TOGETHER','Ethnic Studies Collection',paper,red,2),
        ('gallery','The lakeshore','OCTOBER','College Library   /   Madison',navy,cream,0)]
    for key,title,sub,line,bg,fg,k in entries:
        w,h = wide.get(key,(191,264))
        s = Sheet(key,w,h,bg)
        if k == 0:
            shore(s,w,h*.877,h*.314,'#edad79' if key=='gallery' else '#a1cad0',
                  ['#6c9992','#49758c','#203d54'])
        elif k == 1:
            for i,msg in enumerate(('01   Books','02   Databases','03   Citations','04   Study spaces')
                             if key=='advice' else ('01   Checkout','02   Group study','03   Open Book Café','04   Printing')):
                y = h*(.326+i*.128)
                s.box(.084*w,y,w*.831,1,'#c8ae94')
                s.label(.088*w,y+.066*h,msg,h*.05,fg,'m',.8*w,'left')
        elif k == 2:
            leaves(s,w,h,h*.279)
            s.box(0,0,w,h*.311,bg)
        else:
            colors = [red,'#e8af4c',pine,'#c87751',navy,paper,'#9e6270',teal,black]
            for i in range(8):
                x = .111*w+i*w*.1
                d = .067*w
                t = h*(.346+.109*rng.random())
                y = h*.778
                s.poly([(x,t),(x+d,t-d*.4),(x+d,y),(x,y+d*.4)],colors[i])
                s.box(x+1.5,t+8,d-3,1.4,colors[(i+3)%len(colors)])
                s.box(x+1.5,t+12,d-3,1,colors[(i+3)%len(colors)])
        s.label(w*.083,h*.089,sub,h*.042,fg,'b',.831*w,'left')
        s.label(w*.074,h*.202,title,h*.131,fg,'e',.858*w,'left')
        s.box(0,h*.871,w,h*.131,bg)
        s.label(w*.083,h*.933,line,h*.044,fg,'m',.831*w,'left')
    # A small diagram uses the same simplified closed range of rooms as the model.
    s = Sheet('map',369,246,'#eee9db')
    s.box(0,0,369,44,navy)
    s.label(16,21,'College Library',24,cream,'m',213,'left')
    s.label(352,22,'FLOOR   1',15,cream,'b',96,'right')
    s.label(183,59,'L A K E     M E N D O T A',10,sky)
    for x,y,w,h,c in [(93,72,52,46,'#c68b75'),(51,120,78,48,'#c68b75'),
                      (51,164,52,57,'#c68b75'),(146,72,81,60,'#bea873'),
                      (176,132,22,29,'#bea873'),(235,72,47,25,'#64908c'),
                      (235,93,76,100,'#64908c'),(269,193,42,17,'#64908c')]:
        s.box(x,y,w,h,c)
    s.box(119,121,159,11,'#cdc8bb')
    for x,y,msg in [(119,94,'1193'),(87,149,'1191'),(186,92,'1209'),(267,152,'1250')]:
        s.label(x,y,msg,12,black,'b')
    for x,y,msg in [(79,184,'Stacks'),(188,109,'Information'),
                    (258,82,'Café'),(270,171,'Open Book'),(187,172,'Entrance')]:
        s.label(x,y,msg,10,black,'m')
    s = Sheet('shelfGuide',316,194,paper)
    s.box(0,0,316,41,red)
    s.label(18,20,'Finding a book',22,light,'m',236,'left')
    for j,msg in enumerate(['Check the catalog','Find the section','Read the shelf mark']):
        y = 68+j*45
        s.disk(31,y,13,navy)
        s.label(31,y,str(j+1),15,cream,'b')
        s.label(51,y,msg,15,ink,'m',179,'left')
    s.box(235,57,59,118,navy)
    s.box(241,104,47,61,'#dfd9c0')
    for j,t in enumerate(['PS','312','A12']):
        s.label(265,116+18*j,t,13,black,'t')
    for j,(key,title,sub,form,c) in enumerate([
        ('text','Ecology','A FIELD GUIDE',0,pine),
        ('cover','Modern','LETTERS',1,red),
        ('mapbook','Lakes','WATER & PLACE',0,sky),
        ('novel','Ashore','A NOVEL',1,navy)]):
        s = Sheet(key,121,168,c)
        if not form:
            shore(s,121,168,70,teal,['#558884','#376670',navy])
        else:
            leaves(s,121,168,66)
            s.box(0,0,121,75,c)
        s.label(60,25,title,22,cream,'e',108)
        s.label(60,49,sub,10,gold,'m',107)
        s.box(3,0,2,168,'#3c3740')
    s = Sheet('page',153,201,paper)
    for i in range(14):
        t = i*2*math.pi/14
        pts = [(77+math.cos(t+u)*r,101+math.sin(t+u)*r)
               for u,r in [(0,12),(.23,38),(.04,62),(-.23,42),(0,12)]]
        if i<5:
            s.poly(pts,[red,gold,navy,pine,orange][i])
        s.path(pts,ink,1)
    s.label(76,17,'COLORING',12,ink,'b')
    s.label(76,185,'COLLEGE LIBRARY',8,navy,'m')

def write(s,x,y,text,n,c,slant=0):
    # Dry board marker with a slightly changing baseline and pressure.
    start = x
    for t in text:
        w = font('i',n).getlength(t)
        x += w*.5
        if t!=' ':
            s.label(x,y+rng.uniform(-1,1)+(x-start)*slant,t,n*rng.uniform(.907,1.054),c,'i')
        x += w*.51


def pinboards():
    base = '#dfded8'
    pen = '#253f88'
    alt = '#207065'
    redpen = '#a03540'
    s = Sheet('studyBoard',382,284,base)
    write(s,28,25,'What are you reading?',28,pen,.012)
    s.path([(25,45),(114,41),(241,44),(351,40)],redpen,2.3)
    for i,text in enumerate(['Local history','Fiction!','Astronomy','Poetry',
                             'Wildlife','Comics','A memoir','Old maps','Music']):
        x,y = 17+120*(i%3),69+57*(i//3)+rng.randint(-5,6)
        c = [redpen,ink,alt,pen][(i*3)%4]
        write(s,x,y,text,16,c,rng.uniform(-.085,.084))
        if i%2:
            s.path([(x+j*17,y+18+rng.uniform(-2,2)) for j in range(4)],c,1.8)
    book(s,192,240,31,alt)
    for x in [52,112,270,314]:
        for i in range(6):
            d,t = math.pi*i/3,rng.uniform(12,16)
            s.path([(x,242),(x+t*math.cos(d),242+t*math.sin(d))],pen,1.5)
    s = Sheet('math',382,284,base)
    write(s,19,23,'Waves   /   periodic motion',23,ink,-.009)
    s.path([(29,65),(28,171),(31,177)],ink,1.5)
    s.path([(17,122),(275,122),(351,119)],ink,1.5)
    for i,c in enumerate((pen,redpen)):
        s.path([(29+k,122-math.sin(k*.057+i*1.5)*(47-15*i)+rng.uniform(-.4,.4))
                for k in range(312)],c,2.5)
    write(s,40,202,'y = A sin (2π f t)',20,pen)
    write(s,40,239,'T = 1 / f',20,redpen,.007)
    write(s,222,220,'f =  2 Hz',18,ink)
    write(s,222,251,'T =  0.5 s',18,alt)
    s = Sheet('notesBoard',382,284,base)
    write(s,14,24,'Field notes',24,pen)
    write(s,214,28,'Lake Mendota',19,alt,-.039)
    s.path([(16,55),(87,52),(368,56)],ink,1.4)
    for x,y,t in [(26,90,'Water clarity'),(24,140,'Temperature'),(45,188,'Fish survey')]:
        write(s,x,y,t,18,ink,.036)
        s.path([(x+1,y+17),(x+36,y+19),(x+81,y+16)],redpen,1.8)
    for i,t in enumerate(('shore','lake','bottom')):
        y = 94+56*i
        s.path([(178,y),(244,y+rng.uniform(-3,3)),(309,y)],pen,1.6)
        write(s,252,y-16,t,16,alt)
    s.path([(172,81),(203,88),(231,173),(282,222),(363,226)],ink,2.4)
    s.path([(246+x,88+1.5*math.cos(x*.2)) for x in range(106)],pen,1.7)
    for key,w,h in [('notes',143,197),('note',154,108)]:
        s = Sheet(key,w,h,'#e4e2d7')
        s.box(20,1,1,h,'#c69490')
        for i in range(21,h,11):
            s.box(5,i,w-9,.75,'#92b3bf')
            if rng.random()<.26:
                continue
            for j in range(22,rng.randrange(62,w-17),18):
                s.path([(j+k,i-2-rng.random()**2*6-.67*math.sin(k)) for k in range(14)],ink,.76)
        write(s,24,13,'Notes',13,pen)
        s.path([(37,h-30),(58,h-13),(81,h-41),(105,h-15)],pen,1.2)


def typebars(s,x,y,w,n,c,step=4,size=2):
    for j in range(n):
        a,stop=x,x+w*rng.uniform(.71,1)
        while a<stop:
            run = rng.uniform(3,13)
            s.box(a,y+j*step,min(run,stop-a),size,c)
            a += run+2.1


def screens():
    for key in ['catalogue','paper','chart','notesUI']:
        s = Sheet(key,257,161,'#c1ccd5')
        head = {'catalogue':red,'paper':sky,'chart':pine,'notesUI':navy}[key]
        title = {'catalogue':'Library Catalog','paper':'Research notes',
                 'chart':'Field samples','notesUI':'Outlines'}[key]
        s.box(0,0,257,22,head)
        s.label(8,11,title,11,cream,'b',183,'left')
        for i in range(3):
            s.disk(226+10*i,11,2.5,cream)
        if key=='catalogue':
            s.box(0,22,257,29,'#e5e7df')
            s.box(8,27,190,18,light)
            s.label(16,36,'Lake ecology',9,navy,'r',146,'left')
            s.box(202,27,49,18,sky)
            s.label(227,36,'Search',8,light)
            s.box(6,55,244,100,light)
            for i in range(3):
                y = 60+i*31
                s.box(12,y,18,24,[pine,navy,red][i])
                s.box(14,y+4,13,2,paper)
                s.label(39,y+4,['Limnology','Freshwater ecology','Inland lakes'][i],
                        9,sky,'b',130,'left')
                typebars(s,39,y+11,161,3,'#7c7e83')
        else:
            s.box(0,22,257,13,'#ebeee6')
            for x in range(7,141,12):
                s.box(x,26,5,5,rng.choice([ink,sky,red,navy]))
            s.box(57,39,195,122,light)
            for j in range(4):
                s.box(5,42+j*27,42,22,cream)
                typebars(s,8,46+j*27,32,3,'#91959a')
            if key=='chart':
                s.path([(82,53),(82,130),(238,130)],navy,1)
                for i in range(13):
                    y = rng.randrange(62,114)
                    s.box(87+i*11,y,7,130-y,teal if i%3 else red)
                typebars(s,83,137,145,3,'#858585')
            else:
                typebars(s,76,56,102,2,navy,6,3)
                for y in range(75,160,29):
                    typebars(s,76,y,151,5,'#727582')
    s = Sheet('pay',96,170,'#22394c')
    s.box(6,12,84,53,'#deebde')
    s.label(48,32,'Welcome',13,ink,'m',82)
    s.label(48,49,'Tap card',8,ink,'m')
    for i in range(12):
        x,y = 7+28*(i%3),76+21*(i//3)
        s.box(x,y,24,17,cream if i<9 else [red,paper,pine][i-9])
        s.label(x+12,y+9,str(i+1) if i<9 else ['×','0','✓'][i-9],10,
                navy if i<10 else light,'d')
    s = Sheet('mobile',85,162,navy)
    shore(s,85,162,0,'#7f9ca7',['#3d6d72','#35607a',navy])
    s.label(42,31,'10:42',21,light,'l')
    for key,w,h in [('keyboard',229,143),('keypad',262,83)]:
        s = Sheet(key,w,h,'#b4b3b0' if key=='keyboard' else ink)
        n = 15 if key=='keyboard' else 18
        for j in range(6):
            for i in range(n):
                if j==5 and i>=4 and i<10 and i!=4:
                    continue
                x = 7.4+(w-13)*i/n
                y = 5+j*12.5
                wide = 6 if i==4 and j==5 else 1
                d = wide*(w-13)/n-1.7
                s.box(x,y,d,10.5,'#17191d')
                s.box(x+2,y+2,2.5,2,'#bfcad2')
        if key=='keyboard':
            s.box(66,86,98,52,'#838482')
            s.box(67,87,96,50,'#b8b9b8')
    s = Sheet('plug',132,36,black)
    for x in (20,54,88):
        s.disk(x,18,14,'#585757',13)
        for u in (-4,4):
            s.box(x+u-1.3,10,2.6,7,black)
        s.disk(x,23,2.6,black)
    for y in (12,22):
        s.box(109,y,15,5,'#959b9c')
        s.box(110,y+1,13,3,black)


def cafe():
    # A small service card and the same prices on the wall menu.
    drinks = [('Coffee','3.25'),('Chai latte','5.45'),('Hot apple cider','3.25')]
    for key,w,h in [('order',156,266),('drinks',266,266)]:
        s = Sheet(key,w,h,cream)
        s.box(0,0,w,54,red)
        s.label(w*.5,27,'Open Book Café',21,cream,'s',w*.881)
        s.label(w*.5,77,'HOT DRINKS   /   SMALL',13,ink,'b',w*.843)
        for i,(name,price) in enumerate(drinks):
            y = 111+i*41
            s.box(w*.069,y-17,w*.862,.8,'#a9a494')
            s.label(w*.069,y,name,w*.076,ink,'m',w*.613,'left')
            s.label(w*.926,y,price,w*.071,red,'b',w*.224,'right')
        s.box(0,h-32,w,32,navy)
        s.label(w*.5,h-16,'COLLEGE LIBRARY',13,cream,'m',w*.88)
    for key,title,rows,line,bg in [
        ('coffeeBoard','Coffee',['Whole beans','Dark roast','Regular brew','Decaf'],'FRESHLY BREWED',red),
        ('teaBoard','Tea & chai',['Black tea','Spices','Steamed milk','Chai latte'],'A LITTLE WARMTH','#822f3d'),
        ('bakes','Autumn',['Apple cider','Cinnamon','Warm spices','Served hot'],'FALL AT THE LAKE','#91402c')]:
        s = Sheet(key,247,247,cream)
        s.box(0,0,247,181,bg)
        s.label(18,29,title,25,light,'e',217,'left')
        for j,msg in enumerate(rows):
            s.label(20,66+25*j,msg,14,light,'m',153,'left')
            s.box(21,76+25*j,181,.8,'#bb7665')
        s.poly([(0,181),(58,167),(114,163),(161,165),(247,181)],cream)
        s.label(124,194,line,13,bg,'b')
        s.label(124,222,'Open Book Café',14,ink,'s')
    s = Sheet('cafe',249,249,'#30282b')
    s.box(5,5,239,239,'#d99c67')
    s.box(7,7,235,235,'#342d30')
    book(s,124,57,39,cream)
    for i,t in enumerate(['O P E N','B O O K','C A F É']):
        s.label(125,111+i*39,t,33,light,'s')
    for key,w,h,name,c in [
        ('barSign',775,58,'O P E N    B O O K    C A F É','#4c2923'),
        ('brew',143,68,'BREW',navy), ('snacks',293,46,'Snacks','#65383a'),
        ('cold',293,46,'Cold Drinks',navy), ('cardSnack',94,52,'Sandwich',pine),
        ('cardCoffee',94,52,'Muffin',red),('cardRoll',94,52,'Bakery',navy),
        ('coffee',69,78,'COFFEE',black), ('decaf',69,78,'DECAF',red)]:
        s = Sheet(key,w,h,c)
        if key=='barSign':
            for x in (35,692):
                s.box(x,29,47,.82,'#caad85')
            s.label(w*.5,h*.48,name,39,'#ffe6bd','s',w*.731)
        else:
            s.box(2,2,w-4,h-4,cream)
            s.label(w*.5,h*.5,name,h*.67,c,'b',w*.837)
    for key,msg,c in [('vanilla','Vanilla',pine),('maple','Maple',red),('hazel','Hazelnut',navy)]:
        s = Sheet(key,57,116,paper)
        s.box(0,0,57,17,c)
        s.box(0,99,57,17,c)
        s.label(28,35,msg,14,ink,'m',49)
        s.disk(28,67,18,c)
        s.disk(29,65,11,orange)
        s.box(34,46,2,11,pine)


def merch():
    for key,cols in [('vending',5),('cooler',6)]:
        w,h = 236,324
        s = Sheet(key,w,h,'#171922')
        for row in range(5):
            y = 59+64*row
            s.box(3,y,230,6,'#89878a')
            s.box(3,y+5,230,2,'#443e38')
            a = 231/cols
            for j in range(cols):
                x = 3+a*(j+.5)
                bg = rng.choice([red,sky,cream,pine,gold,teal,orange,navy])
                fg = navy if bg in [cream,gold,orange] else cream
                if key=='cooler':
                    s.box(x-8,y-57,16,5,navy)
                    s.poly([(x-7,y-52),(x+7,y-52),(x+13,y-44),
                            (x+13,y-4),(x+8,y-1),(x-9,y-1),
                            (x-13,y-5),(x-13,y-44)],bg)
                    s.box(x-13,y-36,26,19,fg)
                    s.disk(x,y-27,6,bg)
                    s.box(x-9,y-47,2,36,'#c9c8b6')
                else:
                    y1 = y-rng.uniform(46,53)
                    s.poly([(x-17,y-5),(x-16,y-29),(x-18,y1),
                            (x+19,y1-1),(x+16,y-23),(x+18,y-6)],bg)
                    s.disk(x,y-32,12,fg,7)
                    s.label(x,y-32,'Oats' if row%2 else 'Chips',6,bg,'b',23)
                    s.disk(x+4,y-18,7,'#eeb455',6)
                    s.disk(x-3,y-17,6,'#e7bb73',4)
                    s.path([(x-20,y-15),(x-4,y-8),(x+21,y-12)],'#474c53',2)
                s.box(x-8,y+1,16,4,cream)
                s.box(x-5,y+2,10,1,ink)

def save(label, image, q=93):
    path = OUTPUT / ('hcw-'+label+'.webp')
    image.save(path, quality=q, method=6, exact=True)
    print(label, image.size, round(path.stat().st_size/1024), 'KiB')


def prints():
    signs()
    posters()
    pinboards()
    screens()
    cafe()
    merch()
    W,Pad = 2048,7
    free,rects = [],{}
    H = 0
    for key,s in sorted(pages.items(), key=lambda kv: (-kv[1].h,-kv[1].w)):
        dw,dh = s.w+2*Pad,s.h+2*Pad
        cells = [row for row in free if row[2]>=dw and row[3]>=dh]
        if cells:
            row = min(cells,key=lambda r:r[3])
            free.remove(row)
            x,y,rw,rh = row
        else:
            x,y,rw,rh = 0,H,W,dh
            H += dh
        free += [(x+dw,y,rw-dw,rh),(x,y+dh,dw,rh-dh)]
        rects[key] = [x+Pad,y+Pad,s.w,s.h]
    H = (H+3)//4*4
    im = Image.new('RGB',(W,H),ink)
    with Path('src/college-prints.js').open('w') as f:
        print('// Generated by scripts/college-art.py together with hcw-prints.webp.',file=f)
        print('const sheet={',file=f)
        for key,(x,y,w,h) in sorted(rects.items()):
            item = np.asarray(pages[key].smaller())
            margin = np.pad(item,[(Pad,Pad),(Pad,Pad),(0,0)],mode='edge')
            im.paste(Image.fromarray(margin),(x-Pad,y-Pad))
            print(f'  {key}:[{x},{y},{w},{h}],',file=f)
        print('};',file=f)
        print('export function printUV(name){',file=f)
        print('  const [x,y,w,h]=sheet[name];',file=f)
        print(f'  return [(x+.5)/{W},(y+h-.5)/{H},(w-1)/{W},(1-h)/{H}]',file=f)
        print('}',file=f)
        print('export const printSize=['+str(W)+','+str(H)+'];',file=f)
        print('// Average diffuse colours for indirect illumination and reflection probes.',file=f)
        print('export const printTone={',file=f)
        for key,s in sorted(pages.items()):
            rgb = np.asarray(s.im).astype(float)
            means = np.sqrt(np.mean(rgb*rgb,axis=(0,1)))
            code = ''.join('%02x'%round(x) for x in means)
            print(f'  {key}:0x{code},',file=f)
        print('};',file=f)
    save('prints',im,96)
    print('Original printed inserts',len(pages))



def bindings():
    # A small handful of matching volumes occasionally share a jacket.
    # Cloth, buckram and glossy paper are mixed with foil and handwritten
    # call slips. Fiction and textbook names are made up for this room.
    R = random.Random(41088)
    npg = np.random.default_rng(51209)
    labels = ['Letters','Theory','Essays','Studies','Atlas','Reviews','Readings','Journal',
              'Foundations','Poems','Annual','Society','Perspectives','Research','Reports',
              'Advances','Histories','Methods','Surveys','Field Notes']
    fields = ['Design','Social','Arts','Law','History','Economics','Forestry','Earth',
              'America','Modern','Language','Media','Science','Inland','Medicine','Health',
              'Humane','Music','Agrarian','Wildlife','Freshwater','Archaeology','Literary',
              'Research','Migration','Geography','Cities','Cultural','Poetry','Architecture']
    series = ['The Lakes','Inland Seas','The Prairie','Botany','Water & Earth',
              'Of the City','One Summer','The Driftless','Boundaries','Night Sky',
              'Storytellers','The Estuary','Urban Rivers','Midwest','Northern Lights']
    darks = ['#61352d','#87382d','#68303b','#3d3831','#524032','#5a413c',
             '#252732','#212025','#35415b','#29483d','#2f433e','#423546',
             '#2b354b','#2c2b2c','#243842','#664634']
    lights = ['#e8e0d0','#d1c4b6','#c7b9a2','#efe4ca','#aea59a','#bf9665',
              '#b9bfbd','#a69770','#b4938d','#e3bf81']
    brights = ['#d99b43','#d6ad4d','#a63c37','#af4128','#38589b','#396580','#733d58']
    image = Image.new('RGB',(2048,2048),ink)
    for i in range(256):
        kind = R.randrange(9)
        hue = R.choice(R.choices([darks,lights,brights],[.58,.24,.18])[0])
        contrast = navy if hue in lights+brights[:2] else R.choice([paper,cream,'#c79d59','#dbc291'])
        title = R.choice(fields)+' '+R.choice(labels) if kind<7 else R.choice(series)
        s = Sheet(None,64,256,hue)
        if kind<3:
            # Text running across an older binding.
            top = R.randrange(19,53)
            binding = R.random()<.4
            if binding:
                s.box(0,top-5,64,56,R.choice(darks if hue in darks else lights))
            for j in [top-2,top,top+45]:
                s.box(0,j,64,.8,contrast)
            for j,word in enumerate(title.split()[:2]):
                s.label(32,top+13+j*16,word.upper(),11,contrast,'e',45)
            s.label(32,top+71,str(R.randrange(1906,2018)),10,contrast,'s')
            if R.random()<.48:
                s.label(32,157,'Vol. '+str(R.randrange(1,12)),10,contrast,'b',42)
        else:
            if kind==3:
                title = title.upper()
            start = 35 if kind in (5,6) else 19
            n = (113 if kind==4 else 176)-start
            inner = Sheet(None,n,48,hue)
            inner.label(n*.5,26,title,21,contrast,R.choice(['m','s','e','c']),n-7)
            t = inner.im.transpose(Image.Transpose.ROTATE_270)
            s.im.paste(t,(8*AA,start*AA))
            if kind in (4,5,6):
                c = R.choice(brights if hue in darks else darks)
                y = R.randint(116,153) if kind==4 else 6
                h = min(179-y,59) if kind==4 else 23
                s.box(0,y,64,h,c)
                s.label(32,y+h*.5,str(R.randint(1930,2024)),12,cream,'b',47)
            s.box(0,181,64,.86,contrast)
        if R.random()<.57:
            y = R.randint(183,214)
            s.box(-5,y,R.randrange(16,65),R.uniform(3.2,6.2),R.choice([gold,gold,orange,red,teal]))
        if R.random()<.859:
            x,y = R.choice([0,1,2,5,8,11,13,16]),R.randint(192,206)
            h,w = R.randint(33,41),R.randint(22,39)
            face = R.choice(['#f0e8d8','#e5e1d6','#fff7ec','#d5cdb7'])
            s.box(x,y,w,h,face)
            for j,t in enumerate([R.choice(['K','SP','PS','HD','Q','M','HE','DA','E','Z','PR']),
                                  str(R.randrange(1,999)), R.choice('BCDMP')+str(R.randint(1,72))]):
                s.label(x+w*.54,y+(j+.66)*h/3.38,t,8,black,'t',w-4)
        if R.random()<.367:
            s.box(0,247,64,1,contrast)
        data = np.asarray(s.smaller()).astype(float)
        y,x = np.indices((256,64))
        # The exposed hinge, rounded head and foot, and slightly frayed edges.
        u = (x-32)/27
        data *= np.maximum(.37,1-.264*u*u-.12*(abs(u)>.904))[:,:,None]
        cloth = npg.normal(size=x.shape)*3.4
        worn = np.exp(-np.abs(y-7)*.5)+np.exp(-np.abs(y-249)*.5)
        worn += np.exp(-np.abs(x-8)*.9)+np.exp(-np.abs(x-56)*.9)
        cloth += (11+npg.normal(size=x.shape)*16)*worn
        cloth += R.uniform(4,21)*np.exp(-((x-17)*.273)**2)
        cloth += npg.normal(0,1.35,size=(1,64))
        data += cloth[:,:,None]
        item = Image.fromarray(np.clip(data,0,255).astype('uint8'))
        image.paste(item,(i%32*64,i//32*256))
    save('volumes',image,88)

def samples():
    # Frequencies in this sheet reflect the texel densities in the room
    # shader. Four pixels wrap around the outside of every 504 px sample.
    from scipy.spatial import cKDTree
    N = 504
    Y,X = np.indices((N,N),dtype=float)
    coords = np.column_stack([X.ravel(),Y.ravel()])
    R = np.random.default_rng(29416)
    im = Image.new('RGB',(2048,1024))

    def put(tile, noise, chroma=None):
        if noise.ndim==2:
            noise = np.repeat(noise[:,:,None],3,axis=2)
        if chroma is not None:
            noise += chroma[:,:,None]*np.array([1,.04,-.92])
        rgb = noise-noise.mean(axis=(0,1))+151
        data = np.pad(rgb,[(4,4),(4,4),(0,0)],mode='wrap')
        im.paste(Image.fromarray(np.clip(data,0,255).astype('uint8')),
                 ((tile%4)*512,(tile//4)*512))

    def field(r=0):
        b = R.normal(size=(N,N))
        if r:
            b = gaussian_filter(b,r,mode='wrap')
        return b/b.std()

    def warped(b, dy=0, dx=0):
        return map_coordinates(b,[Y+dy,X+dx],order=1,mode='grid-wrap')

    def cells(count):
        pts = R.random((count,2))*N
        dist,idx = cKDTree(pts,boxsize=N).query(coords,k=2,workers=1)
        return (a.reshape((N,N)) for a in [dist[:,0],dist[:,1],idx[:,0]])

    for k in (0,4):
        # Quarter-sawn ash and more figured cherry for the booths.
        dy = field((27,79))*(8 if k==0 else 17)+field((5,43))*.78+field(1.9)*.24
        dx = field(57)*26
        tone = warped(field((6,98)),dy,dx)*7 + warped(field((16,71)),dy)*4
        phase = 2*math.pi*(Y+dy)*22/N + warped(field((6,129)),dy)*.73
        annual = -23*np.maximum(0,np.sin(phase))**12+3.1*np.sin(phase)
        pores = warped(field((.5,5)),dy)
        cut = 13*np.maximum(0,-pores-.84)
        end = warped(field((1,101)),dy,dx)
        wood = tone + annual + end*3.2 + field()*4 - cut
        put(k,wood,field((11,81))*2.3-tone*.148)

    # Travertine and rough-cut block. This channel also supplies the
    # shared water shader with small waves in two frequency bands.
    pits = np.minimum(field(1.17)+1.54,0)
    grit = field(29)*5.4 + field(9)*10.5 + field(2.2)*12 + field(.3)*6.2 + pits*37
    put(1,grit,field(1.2)*3.9 + field(17)*2.42)

    # Randomly dyed fibres, flecked yarn and a barely visible grid of backing.
    pile = field((1.3,.4))*14 + field()*12 + field(7)*3.1
    pile += np.maximum(0,field((.8,.6))-1.42)*46
    pile += np.sin(X*math.tau*124/N + field(2)*.65)*8
    pile += np.sin(Y*math.tau*65/N + field(2)*.19)*5.6
    put(2,pile,field((2,1))*8.7 + np.maximum(0,pile-14)*.33)

    # Chips in the worktops. Keep the base neutral and warm about a
    # quarter of the exposed chips with a little contrasting iron oxide.
    a,b,idx = cells(14603)
    stone = R.normal(size=14603)[idx]
    edge = np.clip((b-a)*2.6,0,1)
    put(3,warped(stone*edge,field(1)*.362)*18 + field(.43)*6.7 + field(9)*4,
        np.maximum(stone,0)*8.3 + field(2)*3.7)

    # Fine parallel brush lines in the food-service steel.
    steel = field((.32,13))*12+field((.21,2))*8+field((2,86))*4+field()*3.7
    put(5,steel)

    # Pebbled vinyl. Darken the seams between each random bump.
    a,b,idx = cells(13498)
    grain = 6*field(.4)+R.normal(size=13498)[idx]*3.1
    groove = np.clip((b-a)*.81,0,1)
    put(6,grain+warped(groove,field(1.8)*.53,field(1.8)*.53)*21)

    # A repeating, curved woven motif for the student services lounge.
    loom = field()*6.6 + field(.73)*7.31 + field((.22,5))*5.1
    loom += 5.5*np.sin(math.tau*X*105/N)*np.sin(math.tau*Y*85/N)
    # Stagger by thirds so the last row meets the first without a seam.
    motif = Sheet(None,N,N,'#888888')
    for j in range(-1,4):
        for i in range(-1,4):
            cx,cy = (i+(j%3)/3)*168,j*168

            def curl(t,d=0):
                a = math.pi*.37+t*math.tau*1.68
                r = 6+t*71+d
                return cx+math.cos(a)*r,cy+math.sin(a)*r

            for offset,tint,width in [
                    (0,'#717174',16),(0,'#b1cabf',4.8),
                    (8,'#a9b6c4',1.8),(-7,'#9fb3b2',2.2)]:
                motif.path([curl(k/238,offset) for k in range(239)],tint,width)
            for k in range(44):
                x,y = curl(math.sqrt((k+.25)/44),15)
                motif.disk(x,y,2.7,'#d6dcb7',3.31)
            motif.disk(*curl(.002),4.13,'#bacbc5')
            motif.disk(*curl(.998),4.1,'#b1cabf')
    print_ink = np.asarray(motif.smaller()).astype(float)
    put(7,loom[:,:,None]+print_ink)
    save('matter',im,83)


if __name__=='__main__':
    prints()
    bindings()
    samples()
