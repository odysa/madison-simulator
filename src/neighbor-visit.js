// Public rooms around Library Mall. Local -v points in from each street door.
// See docs/union-neighbors.md for the limits of the reference material.
import stone from './reading-stone.json' with {type:'json'};
import {openVenue} from './venue-visit.js';
import {rect} from './venue-plan.js';
import {drawGear,gearSeats,gearSolids} from './venue-gear.js';
import {alumniMural,broadcastDisplay,directory,limnologyDisplay,onAirSign,painting,plaque,wisconsinMap} from './neighbor-art.js';
import {PAL,bookCart,bookcase,broadcastConsole,coffeeTable,doorPanel,fireplace,floorLamp,flumeTank,framedArt,fumeHood,labBench,openBook,pendantGlobe,perimeterTrim,receptionDesk,romanesquePier,rug,safetyShower,sconce,tableLamp,vitrine,windowCasings} from './neighbor-props.js';

const {walnut,oak,brass,ivory,plaster,limestone,sandstone,charcoal,cardinal,crimson,cream,steel}=PAL;

export function neighborModel(site){
  const {name,slug,area,width,depth:D,h,origin,angle,floor}=site,R=width/2;
  const library=slug==='memorial-library',historic=slug==='historical',science=slug==='science-hall';
  const poly=rect(-R,-D,R,0),zone='hall',furniture=[],solids=[],columns=[],stairs=[],lamps=[],rails=[],ceilings=[];
  const levels=[{name:'1',title:name,y:0,h}];
  const floorFinish=historic?'wood':science?'tile':slug==='pyle'||slug==='radio-hall'?'carpet':'terrazzo';
  const floorPaint=historic?0xdcb88c:slug==='pyle'?0x7c8ca0:slug==='radio-hall'?0x616c7c:undefined;
  const ceilingStyle=slug==='radio-hall'||library?{h,finish:'acoustic',paint:0xede9e0}:
    slug==='water-science'?{h,finish:'acoustic',paint:0xf0f4f5}:{h,paint:historic?0x5c4128:0xf2ede3};
  const floors=[{zone,poly,area,level:0,ceiling:ceilingStyle,finish:floorFinish,paint:floorPaint}];

  const open=[{span:2,kind:'door',at:R,w:2.6,y1:2.65}];
  const winCount=Math.max(2,Math.floor(D/3.6));
  const winY0=historic?1.05:science?.95:.72;
  const winY1=h-(historic?.68:.58);
  for(const span of [1,3]){
    for(let i=0;i<winCount;i++)open.push({span,at:(i+.5)*D/winCount,w:D/winCount*.69,y0:winY0,
      y1:winY1,kind:'glass',bars:historic?[3.6,6.7]:[2.54],mull:1.12})
  }

  // Authentic architectural wall bands (wainscoting / brick dado / plaster) per building.
  const wallBands=historic?[{y0:0,y1:1.25,finish:'wood',paint:0x9c7250},{y0:1.25,y1:h,paint:ivory}]:
    science?[{y0:0,y1:1.22,finish:'block',paint:0xb26656},{y0:1.22,y1:h,paint:0xf1e8d8}]:
    library||slug==='education'?[{y0:0,y1:1.15,finish:'wood',paint:0xb6885c},{y0:1.15,y1:h,paint:0xf3ede1}]:
    slug==='pyle'?[{y0:0,y1:1.05,finish:'wood',paint:0xb08054},{y0:1.05,y1:h,paint:0xf4eee2}]:
    slug==='radio-hall'?[{y0:0,y1:.96,finish:'wood',paint:0x9c704c},{y0:.96,y1:h,finish:'acoustic',paint:0xece7de}]:
    slug==='water-science'?[{y0:0,y1:1.05,finish:'tile',paint:0xdce6ea},{y0:1.05,y1:h,paint:0xeef3f5}]:
    [{y0:0,y1:1.05,finish:'wood',paint:0xbe9062},{y0:1.05,y1:h,paint:0xf4efe6}];

  const walls=[{zone,path:poly,closed:true,h,bands:wallBands,base:slug==='water-science'?0x48545c:walnut,front:false,open}];
  const details=[];
  const draw=fn=>details.push(fn);
  const piece=(paint,x,y,z,w,height,d,style)=>draw(b=>b.box(paint,x,y,z,w,height,d,style));
  const block=(paint,u,v,w,d,height,style)=>{
    solids.push({u,v,w,d,h:height});piece(paint,u,height/2,v,w,height,d,style)
  };
  const gear=(type,u,v,yaw=0,paint=walnut,more={})=>furniture.push({zone,level:0,type,u,v,yaw,paint,...more});
  const cafe=(u,v,paint=walnut,chairs=4)=>gear('cafe',u,v,0,paint,{chairs});
  const lamp=(u,v,y,opts={})=>lamps.push({zone,u,v,y,...opts});

  // Subtle brass & stone terrazzo border inlay helper for polished lobbies.
  const floorInlay=(w,d,zc,col=0x6b5c4c,brassCol=brass)=>{
    piece(col,0,.003,zc-d/2,w,.005,.18,{sides:'+'});
    piece(col,0,.003,zc+d/2,w,.005,.18,{sides:'+'});
    for(const s of [-1,1])piece(col,s*w/2,.003,zc,.18,.005,d+.18,{sides:'+'});
    piece(brassCol,0,.004,zc-d/2+.12,w-.24,.004,.025,{sides:'+'});
    piece(brassCol,0,.004,zc+d/2-.12,w-.24,.004,.025,{sides:'+'})
  };

  // Perimeter architectural trim & window sills for every room.
  draw(b=>{
    perimeterTrim(b,R,D,h,{
      crown:slug==='water-science'?0x58666e:walnut,
      rail:slug==='water-science'?0x7c8c94:oak,
      railY:historic?1.25:science?1.22:slug==='pyle'?1.05:slug==='radio-hall'?.96:1.15,
      pilasters:historic?0:winCount,
      pilasterColor:science?0xe6dcc8:slug==='water-science'?0xdce4e8:ivory
    });
    windowCasings(b,R,D,winCount,winY0,winY1,slug==='water-science'?0x8a98a0:oak);
    // Street entry vestibule trim & walk-off floor mat
    b.box(0x3a3d42,0,.007,-.72,2.5,.012,1.15,{mat:'carpet',sides:'+'});
    for(const s of [-1,1])b.box(walnut,s*1.38,1.38,-.09,.16,2.76,.12);
    b.box(walnut,0,2.74,-.09,2.92,.18,.14)
  });

  // Per-building lighting balance (lamp vs daylight exposure).
  let light={lamp:.72,day:1.75};

  if(library){
    light={lamp:.74,day:1.7};
    floorInlay(20.4,24.8,-14.5,0x6e5f50);
    // Oak-paneled partition separating West Corridor from Reading Room 112
    walls.push({path:[[-R,-9],[R,-9]],zone,open:[{at:R,w:4.4,y1:3.1}],finish:'wood',paint:0xc69768,base:walnut});
    draw(b=>{
      // Cased wooden portal arch & crown around Reading Room 112 entrance
      for(const s of [-1,1])b.box(walnut,s*2.28,1.55,-9,.18,3.1,.34);
      b.box(walnut,0,3.18,-9,4.76,.18,.38);
      b.box(brass,0,3.08,-8.83,4.4,.025,.025);
      b.sign(0,3.72,-8.86,4.2,.56,180,plaque('Reading Room 112','North Stacks  •  Study Spaces',{serif:true}));
      // Framed UW prints & building directory on partition wall
      framedArt(b,-5.8,2.2,-8.86,1.6,1.1,180,painting('bascom','Bascom Hill'),{light:true});
      framedArt(b,5.8,2.2,-8.86,1.55,1.15,180,directory('MEMORIAL LIBRARY',[
        ['112','Reading Room & Stacks'],['140','Microforms & Media'],
        ['231','Reference & Research'],['430','Special Collections'],['976','Special Reading Room']
      ]),{frameColor:walnut,light:true});
      // Structural ceiling cross-beams
      for(const z of [-4.5,-13.5,-18.5,-23.5])b.box(walnut,0,h-.16,z,width-.2,.32,.26,{cell:2.8});
      // West Corridor Lounge: rug, coffee table & brass floor lamp
      rug(b,-7.4,-4.8,5.8,5.4,{main:0x6d252e,border:0xcab48a,inner:0x4a1a22});
      coffeeTable(b,-7.4,-4.8,0,{w:1.5,d:.82});
      floorLamp(b,-9.8,-2.7);floorLamp(b,-5.0,-6.9);
      // Staffed Reference & Circulation Desk + rolling book return cart
      receptionDesk(b,6.8,-5.1,180,{w:5.4,screenTitle:'UW LIBRARIES CATALOG',screens:2});
      bookCart(b,3.1,-5.4,155);
      // Reading Room 112 back wall: 4 tall oak bookcases + central framed Capitol painting & plaque
      for(const [x,cn] of [[-8.6,'A – E'],[-4.8,'F – K'],[4.8,'L – P'],[8.6,'Q – Z']])
        bookcase(b,x,-28.55,180,{w:2.8,h:2.68,seed:Math.abs(x)*7,callNo:cn});
      b.sign(0,3.45,-28.86,4.6,.58,180,plaque('Memorial Library','General Collections  •  Est. 1953',{serif:true}));
      framedArt(b,0,2.0,-28.86,2.1,1.35,180,painting('capitol','Madison Capitol Twilight'),{light:true});
      // North Stacks aisle (double-row bookcases with clear walkways)
      for(const [x,cn] of [[-8.4,'HIST'],[-4.6,'LIT'],[4.6,'SCI'],[8.4,'ARTS']])
        bookcase(b,x,-23.2,180,{w:2.6,h:2.38,seed:Math.abs(x)*13+5,callNo:cn});
      // Individual wood study carrels along outer reading room walls + table lamps on study bays
      for(const s of [-1,1])for(const z of [-12.5,-16.5,-20.5]){
        const x=s*10.75;
        b.box(walnut,x,.39,z,.72,.78,1.36);
        b.box(oak,x,.79,z,.76,.05,1.4);
        b.box(walnut,x+s*.34,1.12,z,.05,.62,1.4);
        for(const dz of [-.68,.68])b.box(walnut,x,1.08,z+dz,.74,.54,.04);
        tableLamp(b,x+s*.12,.815,z-.35,{h:.36});
        openBook(b,x-s*.06,.815,z+.12,s>0?270:90)
      }
      // Warm lamps & open books on the 4 Reading Room cafe study tables
      for(const x of [-6.4,6.4])for(const z of [-13.5,-18.2]){
        tableLamp(b,x,.75,z,{h:.42});
        openBook(b,x+.2,.75,z+.18,180,PAL.teal)
      }
      // Central oak reading tables flanking the Reading Room 112 promenade
      rug(b,0,-16.0,8.2,7.6,{main:0x5e262e,border:0xcbb48c,inner:0x421a20});
      for(const s of [-1,1]){
        const tx=s*2.65,tz=-15.8;
        b.box(walnut,tx,.73,tz,2.3,.08,1.02);
        for(const lx of [-.95,.95])for(const lz of [-.38,.38])b.box(walnut,tx+lx,.35,tz+lz,.09,.7,.09);
        tableLamp(b,tx,.77,tz,{h:.42});
        openBook(b,tx-.45,.77,tz+.22,180,crimson);
        openBook(b,tx+.45,.77,tz-.22,0,0x2e4a44)
      }
    });
    // Collision solids for custom pieces
    solids.push({u:6.8,v:-5.1,w:5.5,d:1.15,h:1.4},{u:3.1,v:-5.4,w:1.0,d:.55,h:1.0},
      {u:-7.4,v:-4.8,w:1.56,d:.88,h:.5},{u:-9.8,v:-2.7,r:.22,h:1.7},{u:-5.0,v:-6.9,r:.22,h:1.7},
      {u:-2.65,v:-15.8,w:2.38,d:1.08,h:.8},{u:2.65,v:-15.8,w:2.38,d:1.08,h:.8});
    for(const x of [-8.6,-4.8,4.8,8.6])solids.push({u:x,v:-28.55,w:2.88,d:.54,h:2.7});
    for(const x of [-8.4,-4.6,4.6,8.4])solids.push({u:x,v:-23.2,w:2.68,d:.54,h:2.4});
    for(const s of [-1,1])for(const z of [-12.5,-16.5,-20.5])solids.push({u:s*10.75,v:z,w:.82,d:1.44,h:1.4});
    // Seating & greenery
    gear('sofa',-7.4,-2.8,0,0x7d4c36);gear('sofa',-7.4,-6.8,180,0x7d4c36);
    gear('lounge',-9.8,-4.8,90,0x946144);
    for(const s of [-1,1]){
      gear('seat',s*2.65,-14.95,0,walnut,{w:2.0});
      gear('seat',s*2.65,-16.65,180,walnut,{w:2.0})
    }
    for(const x of [-6.4,6.4])for(const z of [-13.5,-18.2])cafe(x,z,walnut);
    for(const x of [-3.3,3.3])gear('plant',x,-8.2);
    for(const x of [-10.4,10.4])gear('plant',x,-27.2);
    // Warm recessed ceiling fixtures + hidden localized desk/table/lounge lamp pools
    for(const u of [-7.5,0,7.5])for(const v of [-4.5,-13.5,-18.5,-24.5])
      lamp(u,v,h-.08,{w:.5,d:1.3,tint:0xffe9c8,power:.7,bright:2.5});
    for(const x of [-6.4,6.4])for(const z of [-13.5,-18.2])
      lamp(x,z,1.16,{w:.24,d:.24,kind:'hidden',tint:0xffcf80,power:3.2});
    for(const s of [-1,1])lamp(s*2.65,-15.8,1.18,{w:.28,d:.28,kind:'hidden',tint:0xffcd7c,power:3.8});
    lamp(-7.4,-4.8,1.65,{w:.34,d:.34,kind:'hidden',tint:0xffd288,power:3.4});
    lamp(6.8,-5.1,1.55,{w:.3,d:.3,kind:'hidden',tint:0xffd692,power:3.2})
  }else if(historic){
    light={lamp:.64,day:1.85};
    // Blender-turned Ionic fluted shafts and green bankers lamp shades
    const turned=(index,x,z,tint)=>draw(b=>{
      const [v,idx]=stone[index],p=b.part('paint'),color=b.rgb(tint);
      const point=i=>[x+v[3*i]/1000,v[3*i+1]/1000,z+v[3*i+2]/1000];
      for(let i=0;i<idx.length;i+=4){
        const a=point(idx[i]),c=point(idx[i+1]),d=point(idx[i+3]);
        const u=c.map((t,j)=>t-a[j]),w=d.map((t,j)=>t-a[j]);
        const n=u.map((_,j)=>u[(j+1)%3]*w[(j+2)%3]-u[(j+2)%3]*w[(j+1)%3]);
        const length=Math.hypot(...n),normal=n.map(t=>t/length);
        const k=b.vertex(p,a,normal,0,0,color);
        for(let j=1;j<4;j++)b.vertex(p,point(idx[i+j]),normal,0,0,color);
        p.idx.push(k,k+1,k+2,k,k+2,k+3)
      }
    });
    // Coffered dark timber & brass ceiling
    for(let i=-2;i<=2;i++){
      piece(0x7c5834,i*4,h-.2,-D/2,.39,.4,D);
      piece(brass,i*4,h-.42,-D/2,.52,.08,D);
      for(let z=-2;z>-D;z-=4){
        piece(0xb68d52,i*4,h-.05,z,3.49,.08,3.49);
        piece(0xe5c88e,i*4,h-.12,z,3.15,.08,3.15)
      }
    }
    for(let z=-2;z>-D;z-=4){
      piece(0x78522e,0,h-.2,z,width,.4,.37);
      piece(brass,0,h-.43,z,width,.09,.48);
      for(const x of [-7,7]){
        solids.push({u:x,v:z,r:.56,h});
        turned(0,x,z,ivory);
        for(const [y,w,t] of [[.26,1.24,.52],[8.53,1.35,.15],[8.74,1.49,.28]])
          piece(ivory,x,y,z,w,t,w)
      }
    }
    for(const x of [-7,7])piece(ivory,x,9.08,-16,1.5,.57,32);

    // Grand Architectural End Wall (v = -32): full-height oak bookcase gallery,
    // central archives portal, upper balustrade, pilasters & 3 historic paintings.
    draw(b=>{
      // Full-width carved oak lower bookcases flanking central archives doorway
      for(const [x,cn] of [[-7.2,'WISCONSIN'],[-3.8,'ARCHIVES'],[3.8,'MANUSCRIPTS'],[7.2,'MAPS']])
        bookcase(b,x,-31.55,180,{w:2.9,h:3.0,seed:Math.abs(x)*9,callNo:cn});
      // Central oak & marble archives portal with double doors & transom
      b.box(limestone,0,1.65,-31.82,3.4,3.3,.22);
      doorPanel(b,0,-31.72,180,{w:1.55,h:2.55,wood:walnut,trim:oak,transom:true});
      // Upper oak mezzanine gallery cornice & balustrade spanning full width
      b.box(walnut,0,3.22,-31.52,width-.4,.28,.76);
      b.box(brass,0,3.38,-31.13,width-.4,.03,.03);
      b.box(oak,0,4.22,-31.18,width-.4,.09,.16);
      for(let x=-8.8;x<=8.8;x+=.44)b.box(walnut,x,3.78,-31.18,.07,.8,.07);
      // Tall upper ivory pilasters framing 3 monumental gilt-framed paintings
      for(const x of [-8.4,-2.9,2.9,8.4]){
        b.box(ivory,x,6.55,-31.82,.42,4.6,.22);
        b.box(ivory,x,8.78,-31.78,.58,.24,.28)
      }
      b.sign(0,4.78,-31.84,6.4,.72,180,plaque('Wisconsin Historical Society','Library Reading Room  •  Founded 1846',{serif:true}));
      framedArt(b,-5.6,6.8,-31.84,2.6,1.72,180,painting('bascom','Bascom Hall & Hill'),{gilt:brass,light:true});
      framedArt(b,0,6.8,-31.84,2.85,1.82,180,painting('capitol','Wisconsin State Capitol'),{gilt:brass,light:true});
      framedArt(b,5.6,6.8,-31.84,2.6,1.72,180,painting('historical','Library Mall Colonnade'),{gilt:brass,light:true});
      // Brass wall sconces flanking the central entrance & end bays
      for(const s of [-1,1]){
        sconce(b,s*2.6,2.35,-.14,0);
        sconce(b,s*2.1,2.2,-31.72,180);
        framedArt(b,s*5.2,2.45,-.14,1.8,1.2,0,painting(s<0?'mendota':'redgym'),{light:true})
      }
      bookCart(b,0,-29.2,90)
    });
    for(const x of [-7.2,-3.8,3.8,7.2])solids.push({u:x,v:-31.55,w:2.96,d:.56,h:3.0});
    solids.push({u:0,v:-29.2,w:.55,d:1.0,h:1.0});

    // Long walnut reading tables, benches, glowing green bankers lamps & open books
    for(const x of [-3.9,3.9])for(let z=-5.2;z>-D+3;z-=4.6){
      solids.push({u:x,v:z,w:4,d:1.02,h:.78});
      piece(walnut,x,.735,z,4,.09,1.0);
      piece(walnut,x,.24,z,3.4,.07,.09); // stretcher rail
      for(const k of [-1,1]){
        gear('seat',x,z+k*.88,k===1?0:180,walnut,{w:3.5});
        for(const side of [-1,1])piece(walnut,x+k*1.82,.35,z+side*.36,.11,.7,.11);
        piece(brass,x+k,.99,z,.04,.42,.04);
        piece(brass,x+k,.79,z,.18,.035,.18);
        turned(1,x+k,z,PAL.emerald);
        // Glowing bulb tucked inside each green glass shade + real baked warm light pool!
        draw(b=>{
          b.glow=2.8;
          b.rod(0xffe09a,[x+k,1.08,z],[x+k,1.13,z],.055,{n:8,caps:true});
          b.glow=0;
          openBook(b,x+k*.95,.78,z+.27,180,k>0?crimson:0x2d4a44);
          if(k<0)openBook(b,x-k*.35,.78,z-.27,0,0x34465e)
        });
        lamp(x+k,z,1.10,{w:.24,d:.24,kind:'hidden',tint:0xffc66c,power:6.8})
      }
    }
    // Soft warm coffer ceiling pendants (deliberately gentler than bankers lamps for dramatic night pools!)
    for(let u=-4;u<=4;u+=4)for(let v=-4;v>-D+1;v-=4)
      lamp(u,v,h-.84,{w:.56,d:.56,kind:'disc',drop:.84,tint:0xffe4b8,power:.34,bright:2.1})
  }else if(slug==='pyle'){
    light={lamp:.7,day:1.75};
    walls.push({zone,path:[[-R,-10],[R,-10]],open:[{at:R,w:3.4,y1:2.75}],finish:'battens',base:walnut});
    draw(b=>{
      // Oak architectural ceiling baffles spanning the lounge
      for(let i=-11;i<=11;i++)b.box(oak,i*.65,h-.11,-D/2,.12,.22,D-.2,{cell:3});
      // Wood portal frame around Lee Lounge opening
      for(const s of [-1,1])b.box(walnut,s*1.78,1.38,-10,.16,2.76,.32);
      b.box(walnut,0,2.82,-10,3.72,.14,.36);
      b.sign(0,3.25,-9.85,3.5,.5,180,plaque('Lee Lounge','Lakeside Meetings & Hospitality',{serif:true}));
      // Hero Stacked Limestone & Brick Fireplace facing lobby lounge
      fireplace(b,4.9,-9.5,180,h,{art:painting('mendota','Sunset over Lake Mendota')});
      // Lobby Fireplace Lounge Cluster
      rug(b,4.5,-4.9,4.9,4.6,{main:0x753238,border:0xd2be98,inner:0x522126});
      coffeeTable(b,4.5,-4.9,0,{w:1.35,d:.74});
      floorLamp(b,6.6,-3.2);
      // Hospitality Reception Desk + UW Conferences directory
      receptionDesk(b,-4.5,-5.3,180,{w:4.1,screenTitle:'PYLE CENTER EVENTS',screens:1});
      framedArt(b,-4.5,2.05,-9.85,1.45,1.15,180,directory('PYLE CENTER',[
        ['110','Lee Lounge'],['121','Alumni Lounge'],['209','AT&T Lounge'],
        ['313','Mendota Auditorium'],['335','Rooftop Terrace']
      ]),{light:true});
      // Lee Lounge Back Wall: Walnut Refreshment Credenza & Coffee Station + Framed Lake Prints
      b.box(walnut,0,.46,-23.45,5.2,.92,.72,{mat:'slats'});
      b.box(ivory,0,.95,-23.45,5.32,.07,.8);
      // Dual stainless coffee urns & cup tray
      for(const sx of [-1.2,1.2]){
        b.rod(steel,[sx,.98,-23.42],[sx,1.42,-23.42],.14,{n:12,caps:true});
        b.rod(charcoal,[sx,1.42,-23.42],[sx,1.48,-23.42],.05,{n:8,caps:true})
      }
      b.box(oak,0,1.0,-23.4,1.2,.03,.42);
      for(let i=-2;i<=2;i++)b.rod(cream,[i*.16,1.02,-23.4],[i*.16,1.12,-23.4],.04,{n:8,caps:true});
      b.sign(0,3.15,-23.85,4.2,.52,180,plaque('Pyle Center','UW Conferences & Events',{serif:true}));
      framedArt(b,-3.6,2.15,-23.85,1.75,1.15,180,painting('terrace','Memorial Union Terrace'),{light:true});
      framedArt(b,0,2.15,-23.85,1.85,1.18,180,painting('mendota','Lake Mendota Sail'),{light:true});
      framedArt(b,3.6,2.15,-23.85,1.75,1.15,180,painting('bascom','Bascom Hill Autumn'),{light:true});
      // Warm table lamps on the lakeside meeting tables + cozy central Lee Lounge sofa cluster
      for(const x of [-5.0,5.0])for(const z of [-14.2,-19.2])tableLamp(b,x,.75,z,{h:.38});
      rug(b,0,-16.8,4.6,5.8,{main:0x4b5c6e,border:0xcbb996,inner:0x364452});
      coffeeTable(b,0,-16.8,0,{w:1.35,d:.72});
      floorLamp(b,1.6,-15.0)
    });
    // Solids
    solids.push({u:4.9,v:-9.4,w:3.8,d:1.15,h},{u:-4.5,v:-5.3,w:4.2,d:1.15,h:1.4},
      {u:4.5,v:-4.9,w:1.42,d:.8,h:.5},{u:6.6,v:-3.2,r:.22,h:1.7},{u:0,v:-23.45,w:5.4,d:.86,h:1.5},
      {u:0,v:-16.8,w:1.42,d:.78,h:.5},{u:1.6,v:-15.0,r:.22,h:1.7});
    // Seating & plants
    gear('sofa',4.5,-3.1,0,0x8d6e54);
    gear('lounge',2.5,-5.2,90,0x8d6e54);gear('lounge',6.5,-5.2,270,0x8d6e54);
    gear('sofa',0,-15.1,0,0x7d3a46,{w:2.0});gear('sofa',0,-18.5,180,0x7d3a46,{w:2.0});
    for(const x of [-5.0,5.0])for(const z of [-14.2,-19.2])cafe(x,z,0x842d3e);
    for(const x of [-6.4,6.4])gear('plant',x,-22.4);
    gear('plant',-6.4,-8.6);
    // Hidden warm hearth firelight pool + ceiling downlights + hidden lounge pools
    lamp(4.9,-8.85,1.08,{w:.56,d:.38,kind:'hidden',tint:0xff7c28,power:12});
    for(const u of [-4.6,0,4.6])for(const v of [-3.5,-7.5,-13.5,-18.5,-22.2])
      lamp(u,v,h-.25,{w:.38,d:.38,kind:'disc',tint:0xffe4be,power:.62,bright:2.2});
    lamp(4.5,-4.9,1.62,{w:.34,d:.34,kind:'hidden',tint:0xffcc82,power:3.2});
    lamp(0,-16.8,1.62,{w:.34,d:.34,kind:'hidden',tint:0xffcc82,power:3.2})
  }else if(science){
    light={lamp:.72,day:1.75};
    levels.push({name:'2',title:'Stair landing',y:3.1,h:2.9});
    floors.push({zone,level:1,poly:rect(-R,-D,R,-13),finish:'tile',area:'Upper landing'});
    // Real structural mezzanine underside soffit ceiling (0.38 m slab thickness!)
    ceilings.push({zone,poly:rect(-R,-D,R,-13),y:2.72,paint:0xeee6d8});
    stairs.push({zone,w:3.2,rail:'bars',top:walnut,paint:0x8e867c,sides:0xdcd4c6,runs:[{a:[0,-5],b:[0,-13],y0:0,y1:3.1}]});
    for(const k of [-1,1]){
      rails.push({zone,level:1,path:[[k*1.63,-13],[k*R,-13]],kind:'bars',top:walnut});
      for(const z of [-5,-13,-19]){
        solids.push({u:3.1*k,v:z,r:.52,h});
        draw(b=>romanesquePier(b,3.1*k,z,h,{mezzY:z<-8?3.1:null}))
      }
      gear('seat',k*5.8,-7.2,-90*k,walnut,{w:2.8})
    }
    draw(b=>{
      // Thick 0.38 m mezzanine front fascia beam with stepped sandstone/oak cornice molding
      b.box(sandstone,0,2.91,-13.12,width-.06,.38,.28);
      b.box(walnut,0,3.105,-12.97,width-.06,.055,.12); // flush stair-top nosing & rail curb!
      b.box(0x9a644e,0,2.71,-12.99,width-.06,.065,.12);
      // Transverse structural ceiling beams under the mezzanine & across upper ceiling
      for(const z of [-15.8,-18.6])b.box(0xd8cbb4,0,2.62,z,width-.2,.2,.26,{cell:2.8});
      for(const z of [-5,-13,-19])b.box(0xd8cbb4,0,h-.16,z,width-.2,.32,.32,{cell:2.8});
      for(const s of [-1,1])b.box(0xd8cbb4,s*3.1,h-.16,-D/2,.32,.32,D-.2,{cell:2.8});
      // Ground floor under mezzanine: recessed lecture hall & archives doors + plaques
      doorPanel(b,-4.8,-20.88,180,{w:1.35,h:2.28,wood:walnut,trim:oak,glass:true,plaqueText:'ROOM 180'});
      doorPanel(b,4.8,-20.88,180,{w:1.35,h:2.28,wood:walnut,trim:oak,glass:true,plaqueText:'MAP LIBRARY'});
      framedArt(b,0,1.55,-20.88,2.1,1.1,180,plaque('Science Hall · 1888','National Historic Landmark  •  Romanesque Revival',{bg:'#5e211c',bg2:'#3e1410',serif:true}),{light:true});
      // Ground floor side wall sconces & prints beside front entry
      for(const s of [-1,1]){
        framedArt(b,s*4.5,1.85,-.14,1.65,1.12,0,painting(s<0?'redgym':'bascom'),{light:true});
        sconce(b,s*2.4,2.1,-.14,0)
      }
      // Upper Landing (level 1, y = 3.1): Geography Department Exhibits!
      b.in(zone,1);
      // 2 Illuminated Geography Museum Vitrines (3D Globe & 3D Wisconsin Relief Model)
      vitrine(b,-5.1,-16.6,90,{kind:'globe'});
      vitrine(b,5.1,-16.6,270,{kind:'relief'});
      // Back upper wall (v = -20.88): Wisconsin Relief Map, Great Lakes Glacial Map,
      // Geography Reference Bookcase & centered Science Hall Department of Geography plaque!
      bookcase(b,0,-20.52,180,{w:2.8,h:1.68,seed:41,callNo:'CARTOGRAPHY'});
      b.sign(0,2.24,-20.86,4.2,.56,180,plaque('Science Hall','Department of Geography',{bg:'#5e1c24',serif:true}));
      framedArt(b,-4.7,1.45,-20.86,2.15,1.42,180,wisconsinMap('relief'),{light:true});
      framedArt(b,4.7,1.45,-20.86,2.15,1.42,180,wisconsinMap('great-lakes'),{light:true});
      // Warm hanging opal pendant globes upstairs (flanking center sign!) & downstairs
      b.at(zone);
      for(const [x,z] of [[-5.2,-3.5],[5.2,-3.5],[-5.2,-9.5],[5.2,-9.5],[0,-9.2]])
        pendantGlobe(b,x,4.85,z,h,{r:.22});
      for(const [x,z] of [[-5.2,-16.6],[5.2,-16.6]])
        pendantGlobe(b,x,5.42,z,h,{r:.18})
    });
    // Upper landing vitrines & bookcase solids (level: 1) + upstairs benches
    solids.push({u:-5.1,v:-16.6,w:1.15,d:1.45,h:1.85,level:1},{u:5.1,v:-16.6,w:1.15,d:1.45,h:1.85,level:1},
      {u:0,v:-20.52,w:2.88,d:.54,h:1.75,level:1});
    furniture.push({zone,level:1,type:'seat',u:-5.5,v:-19.3,yaw:180,paint:walnut,w:2.0},
      {zone,level:1,type:'seat',u:5.5,v:-19.3,yaw:180,paint:walnut,w:2.0});
    for(const k of [-1,1])gear('plant',k*5.9,-11.2);
    // Hidden warm pendant light sources aligned with the 3D opal globes + under-mezzanine recessed downlights
    for(const [x,z] of [[-5.2,-3.5],[5.2,-3.5],[-5.2,-9.5],[5.2,-9.5],[0,-9.2]])
      lamp(x,z,4.6,{w:.44,d:.44,kind:'hidden',tint:0xffe2b4,power:1.35});
    for(const [x,z] of [[-5.2,-16.6],[0,-16.6],[5.2,-16.6]])
      lamp(x,z,5.25,{w:.42,d:.42,kind:'hidden',tint:0xffe4bc,power:1.1});
    for(const [x,z] of [[-4.8,-15.8],[0,-15.8],[4.8,-15.8],[-4.8,-19.2],[0,-19.2],[4.8,-19.2]])
      lamp(x,z,2.68,{w:.34,d:.34,kind:'disc',tint:0xffe0b2,power:.85,bright:2.2})
  }else if(slug==='radio-hall'){
    light={lamp:.74,day:1.45};
    // Studio acoustic partition with a single panoramic studio glass pane (ZERO mullion cut!)
    walls.push({zone,path:[[-R,-6],[R,-6]],finish:'acoustic',paint:0xe8e2d6,base:walnut,open:[
      {kind:'glass',at:3.55,w:5.1,y0:.94,y1:2.56,mull:5.6,frame:charcoal},{at:7.9,w:1.5,y1:2.48}]});
    draw(b=>{
      // Oak window sill & casing along studio glass
      b.box(walnut,-1.45,.92,-5.84,5.28,.07,.32);
      // Glowing illuminated RED "ON AIR" studio lightbox cleanly on solid header above glass!
      b.box(charcoal,-1.45,3.04,-5.86,1.76,.5,.14);
      b.glow=2.6;
      b.sign(-1.45,3.04,-5.78,1.64,.4,180,onAirSign());
      b.glow=0;
      // Lobby title plaque cleanly over the studio doorway header (zero mullion cut!)
      b.sign(2.9,3.04,-5.86,2.1,.44,180,plaque('Radio Hall','WPR  •  WHA 970 AM',{bg:'#471820',serif:true}));
      // Studio interior: broadcast console, boom mics, VU meters, waveform monitors
      broadcastConsole(b,-1.45,-8.8,180,{w:4.3});
      // Studio back acoustic wall: wood diffuser slats flanking dark charcoal acoustic foam tiles
      for(const s of [-1,1])b.box(oak,-1.45+s*2.65,1.75,-11.84,1.5,2.45,.08,{mat:'slats'});
      for(let i=-3;i<=3;i++)for(let j=0;j<3;j++)
        b.box(0x282b30,-1.45+i*.52,1.15+j*.58,-11.84,.44,.5,.05);
      // Studio callsign plaque cleanly centered above acoustic foam (visible through clear glass!)
      b.sign(-1.45,2.92,-11.84,3.2,.44,180,plaque('Studio A · WHA','Wisconsin Public Radio',{bg:'#23272e',bg2:'#16191e',accent:'#e2b462'}));
      // Studio ceiling acoustic clouds
      for(const z of [-8.2,-10.2])b.box(0x30343a,-1.45,h-.16,z,4.8,.08,1.2);
      // Lobby waiting lounge & WHA heritage display
      rug(b,-2.8,-3.1,3.3,3.6,{main:0x4b5563,border:0xb99d74,inner:0x363e4a});
      coffeeTable(b,-2.35,-3.1,90,{w:1.05,d:.58});
      floorLamp(b,-4.1,-4.8);
      // Vintage 1930s Cathedral Radio vitrine + historic WHA 1917 bronze plaque
      vitrine(b,3.7,-4.3,270,{w:1.1,d:.85,kind:'radio'});
      framedArt(b,2.75,1.95,-.14,1.85,.95,0,broadcastDisplay('wha'),{frameColor:walnut,light:true});
      framedArt(b,-3.0,1.95,-.14,1.45,.98,0,painting('bascom','Bascom Hill 1917'),{light:true});
      sconce(b,1.75,2.1,-5.86,180)
    });
    solids.push({u:-1.45,v:-8.8,w:4.45,d:1.25,h:1.4},{u:-2.35,v:-3.1,w:.64,d:1.1,h:.5},
      {u:-4.1,v:-4.8,r:.22,h:1.7},{u:3.7,v:-4.3,w:.95,d:1.2,h:1.85});
    gear('sofa',-3.95,-3.1,90,0x4d5b6e,{w:1.8});
    gear('seat',3.85,-2.1,270,walnut,{w:1.6});
    gear('lounge',-2.2,-10.2,0,0x343840);gear('lounge',-.6,-10.2,0,0x343840);
    // Dramatic studio tungsten spots + hidden crimson ON AIR wash + warm lobby downlights
    lamp(-1.45,-5.68,2.92,{w:.56,d:.2,kind:'hidden',tint:0xff3c32,power:1.6});
    for(const u of [-2.8,-.1])lamp(u,-8.6,h-.18,{w:.42,d:.42,kind:'disc',tint:0xffe4be,power:1.2,bright:2.4});
    for(const [u,v] of [[-2.6,-2.5],[2.4,-2.5],[-2.6,-4.8],[2.4,-4.8],[2.6,-9.2]])
      lamp(u,v,h-.1,{w:.38,d:.38,kind:'disc',tint:0xffe0b6,power:.78,bright:2.1})
  }else if(slug==='water-science'){
    light={lamp:.78,day:1.7};
    floorInlay(8.6,5.8,-4.0,0x4e6672,steel);
    // Sleek brushed-metal & glass laboratory observation partition (3 wide clear bays!)
    walls.push({zone,path:[[-R,-8],[R,-8]],finish:'metal',paint:0xd4dfe4,base:0x425058,
      open:[{kind:'glass',at:R,w:8.2,y0:.88,y1:2.84,mull:2.8,frame:charcoal}]});
    draw(b=>{
      // Clean stainless window sill & solid upper frieze sign (ZERO mullion overlap!)
      b.box(0x5a6870,0,.86,-7.84,8.4,.07,.3);
      b.sign(0,3.34,-7.84,5.4,.56,180,plaque('Water Science & Engineering Laboratory','Limnology  •  Hydraulics  •  Lake Mendota',{bg:'#163a4d',bg2:'#0e2634',accent:'#7cd4ec'}));
      // Inside Lab (v = -8..-15): epoxy floor pad, flume tank, lab bench, fume hood, safety shower
      b.box(0x7c8e96,0,.004,-11.5,width-.3,.008,6.7,{mat:'tile',sides:'+'});
      flumeTank(b,-2.35,-11.4,180,{w:4.0,d:1.25});
      labBench(b,2.5,-11.3,180,{w:3.6,d:1.0});
      fumeHood(b,3.4,-14.2,180,h);
      safetyShower(b,-4.5,-13.7,90);
      // Glowing Lake Mendota Bathymetry & Water-Quality Telemetry displays aligned cleanly
      // inside the center observation bay (ZERO mullion overlap from the lobby!)
      b.box(charcoal,-1.18,2.15,-14.84,2.04,1.28,.07);
      b.box(charcoal,1.18,2.15,-14.84,2.04,1.28,.07);
      b.glow=1.35;
      b.sign(-1.18,2.15,-14.79,1.94,1.18,180,limnologyDisplay('bathymetry'));
      b.sign(1.18,2.15,-14.79,1.94,1.18,180,limnologyDisplay('telemetry'));
      b.glow=0;
      // Overhead stainless lab ventilation ducting
      b.box(steel,0,h-.24,-11.5,width-.6,.22,.32,{cell:2.8});
      // Observation Gallery (v = 0..-8): clear central promenade + flanking visitor seating
      rug(b,0,-4.2,3.4,5.4,{main:0x2b5064,border:0x9eb8c4,inner:0x1e3b4c});
      coffeeTable(b,-2.55,-4.0,90,{w:1.05,d:.54,wood:0x4a5860,top:0xdce4e8});
      coffeeTable(b,2.55,-4.0,270,{w:1.05,d:.54,wood:0x4a5860,top:0xdce4e8});
      framedArt(b,-3.1,2.05,-.14,1.65,1.1,0,painting('mendota','Lake Mendota Study'),{frameColor:0x364650,gilt:steel,light:true});
      framedArt(b,3.1,2.05,-.14,1.55,1.1,0,directory('WATER SCIENCE LAB',[
        ['104','Hydraulics Flume'],['112','Limnology Core Lab'],
        ['205','Water Chemistry'],['220','Lake Mendota Buoy'],['300','CEE Faculty Offices']
      ]),{frameColor:0x364650,gilt:steel,light:true})
    });
    solids.push({u:-2.35,v:-11.4,w:4.1,d:1.35,h:2.1},{u:2.5,v:-11.3,w:3.7,d:1.3,h:1.7},
      {u:3.4,v:-14.2,w:1.95,d:1.0,h:2.7},{u:-4.5,v:-13.7,w:.6,d:.6,h:2.4},
      {u:-2.55,v:-4.0,w:.6,d:1.12,h:.5},{u:2.55,v:-4.0,w:.6,d:1.12,h:.5});
    gear('seat',-3.95,-4.0,90,0x2f5a70,{w:2.2});
    gear('lounge',3.95,-3.3,270,0x2f5a70);gear('lounge',3.95,-4.7,270,0x2f5a70);
    for(const s of [-1,1])gear('plant',s*4.4,-7.1);
    // Crisp daylight-balanced lab lights + hidden glowing aqua flume light + warm gallery downlights
    for(const u of [-2.8,0,2.8])lamp(u,-11.2,h-.1,{w:.48,d:1.4,tint:0xeef8ff,power:1.05,bright:2.8});
    lamp(-2.35,-11.4,1.98,{w:2.4,d:.45,kind:'hidden',tint:0x8ee8ff,power:2.2});
    for(const u of [-2.8,2.8])for(const v of [-2.8,-5.8])
      lamp(u,v,h-.08,{w:.42,d:1.1,tint:0xfff0dc,power:.8,bright:2.4})
  }else if(slug==='education'){
    light={lamp:.7,day:1.85};
    floorInlay(14.8,16.4,-10.0,0x6e5b4b);
    draw(b=>{
      // Iconic warm timber ceiling baffle fins across the 5.2 m sunlit commons
      for(let i=-13;i<=13;i++)b.box(oak,i*.65,h-.15,-D/2,.13,.28,D-.16,{cell:2.8});
      for(const z of [-6.5,-13.2])b.box(walnut,0,h-.32,z,width-.2,.16,.24,{cell:2.8});
      // Molded interior columns flanking the sunlit study bays
      for(const s of [-1,1])for(const z of [-6.5,-13.2]){
        const x=s*7.1;
        b.box(sandstone,x,.14,z,.82,.28,.82);
        b.rod(ivory,[x,.28,z],[x,h-.44,z],.3,{n:16,long:1.2});
        b.box(sandstone,x,h-.32,z,.82,.24,.82)
      }
      // Grand Back Wall (v = -20): Flanking carved oak bookcases + curated School of Education Art Gallery!
      for(const [x,cn] of [[-6.8,'CURRICULUM'],[6.8,'ART & DESIGN']])
        bookcase(b,x,-19.55,180,{w:2.7,h:2.75,seed:Math.abs(x)*11,callNo:cn});
      b.sign(0,4.15,-19.86,5.8,.62,180,plaque('Education Building','School of Education  •  Bascom Hill Commons',{serif:true}));
      framedArt(b,-3.1,2.4,-19.86,1.65,1.15,180,painting('botany','Wisconsin Prairie Study'),{light:true});
      framedArt(b,0,2.4,-19.86,1.8,1.18,180,painting('bascom','Bascom Hill Heritage'),{light:true});
      framedArt(b,3.1,2.4,-19.86,1.65,1.15,180,painting('abstract-uw','Badger Studio Exhibition'),{light:true});
      // Staffed Advising & Information Desk
      receptionDesk(b,0,-16.4,180,{w:4.8,screenTitle:'SCHOOL OF EDUCATION',screens:2});
      // Two Cozy Front Commons Lounges (left & right of entry)
      for(const s of [-1,1]){
        rug(b,s*5.5,-4.3,4.2,4.4,{main:0x7c2d34,border:0xcfb88e,inner:0x541d23});
        coffeeTable(b,s*5.5,-4.3,0,{w:1.25,d:.68});
        floorLamp(b,s*7.2,-2.6);
        // Framed prints & sconces on entrance wall
        framedArt(b,s*4.5,2.2,-.14,1.65,1.1,0,painting(s<0?'terrace':'botany'),{light:true});
        sconce(b,s*2.3,2.25,-.14,0)
      }
      // Warm table lamps & open books on the 4 commons study tables
      for(const x of [-4.6,4.6])for(const z of [-9.4,-13.4]){
        tableLamp(b,x,.75,z,{h:.4});
        openBook(b,x+.18,.75,z+.16,180)
      }
      // 12 Warm hanging opal pendant globes below the wood ceiling fins
      for(const x of [-5.2,0,5.2])for(const z of [-4.2,-9.2,-14.0,-17.8])
        pendantGlobe(b,x,4.28,z,h,{r:.2})
    });
    for(const s of [-1,1])for(const z of [-6.5,-13.2])solids.push({u:s*7.1,v:z,r:.42,h});
    solids.push({u:0,v:-16.4,w:4.9,d:1.15,h:1.4},{u:-6.8,v:-19.55,w:2.78,d:.54,h:2.8},{u:6.8,v:-19.55,w:2.78,d:.54,h:2.8});
    for(const s of [-1,1])solids.push({u:s*5.5,v:-4.3,w:1.32,d:.74,h:.5},{u:s*7.2,v:-2.6,r:.22,h:1.7});
    for(const s of [-1,1]){
      gear('sofa',s*5.5,-2.6,0,0x8d443a,{w:1.9});
      gear('lounge',s*3.9,-4.5,s>0?90:270,0xa87e52);
      gear('seat',s*7.6,-9.8,s>0?270:90,walnut,{w:2.4});
      gear('plant',s*3.8,-16.4);gear('plant',s*7.5,-17.6)
    }
    for(const x of [-4.6,4.6])for(const z of [-9.4,-13.4])cafe(x,z,0x9e3238);
    for(const x of [-5.2,0,5.2])for(const z of [-4.2,-9.2,-14.0,-17.8])
      lamp(x,z,4.05,{w:.42,d:.42,kind:'hidden',tint:0xffe4bc,power:.86});
    for(const x of [-4.6,4.6])for(const z of [-9.4,-13.4])
      lamp(x,z,1.16,{w:.26,d:.26,kind:'hidden',tint:0xffce7e,power:3.2})
  }else{
    // One Alumni Place — Badger-Heritage Welcome Center
    light={lamp:.74,day:1.75};
    floorInlay(8.4,12.2,-8.0,cardinal,brass);
    draw(b=>{
      // Architectural oak ceiling fins spanning the 4.0 m ceiling
      for(let i=-7;i<=7;i++)b.box(oak,i*.68,h-.12,-D/2,.12,.24,D-.16,{cell:2.8});
      // Sculpted Limestone & Oak Feature Back Wall (replacing flat slabs!)
      b.box(limestone,0,h/2,-D+.22,4.4,h-.12,.24,{mat:'block'});
      for(const s of [-1,1])b.box(oak,s*3.65,h/2,-D+.18,2.9,h-.12,.14,{mat:'slats'});
      // Warm backlit halo strips behind the 3 UW Alumni Heritage displays
      b.glow=1.45;
      b.box(0xffe6ba,0,2.42,-D+.35,3.26,1.76,.02);
      for(const s of [-1,1])b.box(0xffe6ba,s*3.65,2.12,-D+.26,2.0,1.72,.02);
      b.glow=0;
      // 3 Backlit UW Alumni Crest & Heritage Timeline Displays
      framedArt(b,0,2.42,-D+.36,3.1,1.62,180,alumniMural('crest'),{frameColor:PAL.brass,gilt:brass});
      framedArt(b,-3.65,2.12,-D+.27,1.86,1.58,180,alumniMural('left'),{frameColor:walnut,gilt:brass});
      framedArt(b,3.65,2.12,-D+.27,1.86,1.58,180,alumniMural('right'),{frameColor:walnut,gilt:brass});
      // Staffed Granite-Top Concierge Desk
      receptionDesk(b,0,-11.4,180,{w:4.4,top:charcoal,screenTitle:'ALUMNI WELCOME CENTER',screens:2});
      // Two Badger-Heritage Lounge Clusters (crimson & cream upholstery, rugs, coffee tables, floor lamps)
      for(const s of [-1,1]){
        rug(b,s*3.2,-5.8,3.2,4.8,{main:0x7e1d2a,border:0xe2d4b8,inner:0x58131d});
        coffeeTable(b,s*2.65,-5.5,90,{w:1.15,d:.62});
        floorLamp(b,s*4.25,-3.6);
        // Framed campus art on solid front piers
        framedArt(b,s*3.4,2.05,-.14,1.55,1.08,0,painting(s<0?'terrace':'mendota'),{light:true})
      }
      // Subtle brass vestibule mullions & steel door handles
      for(const s of [-1,1])sconce(b,s*2.05,2.15,-.14,0)
    });
    solids.push({u:0,v:-11.4,w:4.5,d:1.15,h:1.4},{u:-2.65,v:-5.5,w:.68,d:1.2,h:.5},{u:2.65,v:-5.5,w:.68,d:1.2,h:.5},
      {u:-4.25,v:-3.6,r:.22,h:1.7},{u:4.25,v:-3.6,r:.22,h:1.7});
    gear('sofa',-4.05,-5.5,90,cardinal,{w:1.85});gear('sofa',4.05,-5.5,270,cardinal,{w:1.85});
    gear('lounge',-3.1,-7.9,0,0xe6dcc8);gear('lounge',3.1,-7.9,0,0xe6dcc8);
    for(const x of [-4.2,4.2])gear('plant',x,-11.4);
    for(const u of [-2.8,0,2.8])for(const v of [-3.2,-7.6,-11.6,-14.4])
      lamp(u,v,h-.25,{w:.38,d:.38,kind:'disc',tint:0xffe4bc,power:.78,bright:2.2});
    lamp(0,-14.8,3.4,{w:2.6,d:.25,kind:'hidden',tint:0xffdfaa,power:1.6})
  }

  // Bearings here are relative to the entrance. Leave the lake side clear.
  // Keep every outlook tree well clear of exterior walls + max crown radius (~5.5 m)
  // so zero tree branches ever clip inside any window.
  const lake=['water-science','one-alumni','pyle'].includes(slug);
  const north=(360-site.entries[0].yaw)%360;
  const outlook={
    trees:Array.from({length:12},(_,i)=>[(i%2?1:-1)*(R+10.5+(i%4)*2.4),-D*(Math.floor(i/2)+.5)/6,7+i%4,.33]),
    lamps:[[-R-5,-D*.45],[R+5,-D*.65]],
    areas:[{from:0,to:359.99,near:0,far:3,color:0xbcaf9e},
      ...(lake?[{from:north-65,to:north+65,near:16,water:true}]:[])],
    skyline:[{from:north+(lake?65:0),to:north+(lake?295:360),near:55,low:9,high:24}]
  };
  const plan={name,origin,angle,floor,levels,floors,ceilings,walls,lamps,columns,rails,stairs,light,
    exits:[{u:0,v:-1,yaw:0}],spawn:{u:0,v:-2.5,yaw:0},solids:[...solids,...gearSolids(furniture)],
    outlook};
  function furnish(b){
    b.in(zone);for(const fn of details)fn(b);
    drawGear(b,furniture)
  }
  // Keep some study seats occupied without spawning a crowd outside the room.
  const allSeats=gearSeats(furniture);
  const pick=(list)=>list.filter(([i])=>i<allSeats.length);
  const readers=historic?pick([[2,3],[12,7],[34,12],[56,10],[72,14],[95,6]]):
    library?pick([[6,6],[10,10],[14,7],[18,14]]):[];
  const tables=slug==='pyle'||slug==='education'?[[4,6,7,13],[12,14,6,10]].filter(([a,b])=>b<allSeats.length):[];
  const extra=({walk})=>({readers,tables,seats:allSeats.map(({u,v,y,yaw,type,level=0})=>({
    ...walk.pose(u,v,yaw,0,level,y),foot:walk.levels[level].y,tableY:walk.levels[level].y+.76,back:type==='sofa'||type==='lounge'
  }))});
  return {plan,furnish,extra}
}
export function openNeighbor(site,options){
  const {plan,furnish,extra}=neighborModel(site);
  return openVenue({plan,furnish},{...options,extra,bake:'inside/'+site.slug+'.bin'})
}
