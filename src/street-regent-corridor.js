/** Recognizable restaurants and shops along the Regent Street corridor:
 * Jordan's Big 10 Pub, 1325 Regent Corner, Capital Lock / 1302 Regent,
 * Wingstop, Budget Bicycle Center, Indie Coffee, The Red Zone & The Annex,
 * 1202 Regent (Madison Property), and Mickies Dairy Bar at Monroe & Regent.
 * Outlines and roof heights remain those of the surveyed database.
 * Local x runs left-to-right as seen from outside each wall. */
import {shade} from './mesh.js';
import {address,entrance,lettering} from './street-kit.js';
import {belt,blade,doors,face,glazing,recess,shelf} from './landmark-corridor-kit.js';
import {BRONZE,CUT_STONE,ENAMEL,IRON_SASH,LOUVRES,MILK_GLASS,OAK,PAINTED_SASH,PANELS,STREET_BRICK} from './landmark-surfaces.js';
import {cabinet,disc,leaf,wall} from './street-regent.js';

const ink=0x232528,white=0xeeede6,cream=0xe7dfc9,stone=0xbcb29e,steel=0x9ea2a4;
const warmGlow=0xffe5b0,amberGlow=0xffcc70,badgerRed=0x9d1f26,darkRed=0x6f191f;

/** Striped or solid sloped fabric awning with recessed warm soffit downlights. */
function fabricAwning(m,l,r,low,high,d,baseTint,stripeTint){
  const lod=m.buildingLod,near=!lod;
  const n=stripeTint&&lod<2?Math.max(4,Math.round((r-l)/.28)):1,hem=.24;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,co=i%2&&stripeTint?stripeTint:baseTint;
    m.quad([a,low,d],[b,low,d],[b,high,.04],[a,high,.04],co,ENAMEL);
    face(m,a,b,low-hem,low,shade(co,.9),ENAMEL,d)
  }
  if(lod===2)return;
  m.tri([l,low,.04],[l,low,d],[l,high,.04],shade(baseTint,.82),ENAMEL);
  m.tri([r,low,d],[r,low,.04],[r,high,.04],shade(baseTint,.82),ENAMEL);
  m.quad([l,low-hem,.04],[l,low-hem,d],[l,low,d],[l,low,.04],shade(baseTint,.78),ENAMEL);
  m.quad([r,low-hem,d],[r,low-hem,.04],[r,low,.04],[r,low,d],shade(baseTint,.78),ENAMEL);
  if(!near)return;
  shelf(m,l,r,low-hem+.02,.04,d,shade(baseTint,.48),false,ENAMEL);
  const count=Math.max(2,Math.min(5,Math.round((r-l)/2.6)));
  for(let i=0;i<count;i++){
    const x=l+(r-l)*(i+.5)/count;
    shelf(m,x-.13,x+.13,low-hem+.008,d*.32,d*.62,warmGlow,false,MILK_GLASS)
  }
}

/** Flat cantilevered metal storefront canopy with warm soffit downlights. */
function metalCanopy(m,l,r,y,h,d,tint,accent){
  const lod=m.buildingLod,near=!lod,x=(l+r)/2,w=r-l;
  m.box(x,y+h/2,d/2+.02,w,h,d,tint,ENAMEL);
  if(lod===2)return;
  if(accent)face(m,l+.02,r-.02,y+.03,y+h-.03,accent,ENAMEL,d+.034);
  if(!near)return;
  const count=Math.max(2,Math.min(6,Math.round(w/2.6)));
  for(let i=0;i<count;i++){
    const u=l+w*(i+.5)/count;
    shelf(m,u-.14,u+.14,y-.008,d*.35,d*.68,warmGlow,false,MILK_GLASS)
  }
}

/** Illuminated storefront sign cabinet with crisp framed face. */
function litSign(m,x,y,w,h,faceTint,frameTint,d=.18,glow=false){
  m.box(x,y,d/2,w,h,d,frameTint,ENAMEL);
  m.panel(x,y,d+.014,w-.14,h-.14,faceTint,glow?MILK_GLASS:ENAMEL)
}

/** Warm interior glow valance tucked inside the top of a storefront window. */
function windowGlow(m,l,r,yTop,d,tint=warmGlow,h=.22){
  if(m.buildingLod===2||r-l<.4)return;
  m.panel((l+r)/2,yTop-h/2-.03,d+.016,r-l-.16,h,tint,MILK_GLASS)
}

/** Compact sidewalk bench tucked tight against the front wall (< 0.56 m). */
function bench(m,x,g,w=1.55,wood=0x6f4a32,frame=ink){
  if(m.buildingLod)return;
  m.box(x,g+.44,.32,w,.06,.42,wood,OAK);
  m.box(x,g+.76,.14,w,.32,.05,wood,OAK);
  for(const s of [-1,1]){
    const u=x+s*(w/2-.14);
    m.box(u,g+.22,.16,.06,.44,.06,frame,ENAMEL);
    m.box(u,g+.22,.48,.06,.44,.06,frame,ENAMEL);
    m.box(u,g+.58,.14,.05,.4,.05,frame,ENAMEL)
  }
}

/** Outdoor patio picnic table for beer gardens / cafe fronts (z in [0.22, 1.32]). */
function patioTable(m,x,g,w=1.7,wood=0x7c5338,frame=ink){
  if(m.buildingLod)return;
  const c=.78;
  m.box(x,g+.74,c,w,.06,.66,wood,OAK);
  for(const z of [c-.46,c+.46])m.box(x,g+.44,z,w,.05,.24,wood,OAK);
  for(const s of [-1,1]){
    const u=x+s*(w/2-.22);
    m.box(u,g+.37,c,.06,.74,.1,frame,ENAMEL);
    m.box(u,g+.22,c,.06,.06,1.06,frame,ENAMEL)
  }
}

/** Small round bistro table with two café stools (< 0.85 m from wall). */
function bistroSet(m,x,g,topTint=0x523729,metal=ink){
  if(m.buildingLod)return;
  const z=.52;
  m.cyl(x,g+.74,z,.32,.04,topTint,10,.32,OAK);
  m.cyl(x,g+.37,z,.035,.72,metal,6,.035,ENAMEL);
  m.cyl(x,g+.02,z,.18,.03,metal,8,.18,ENAMEL);
  for(const s of [-1,1]){
    const u=x+s*.54;
    m.cyl(u,g+.46,z,.16,.04,topTint,8,.16,OAK);
    m.cyl(u,g+.23,z,.028,.46,metal,5,.028,ENAMEL)
  }
}

/** Simple spoked bicycle-wheel emblem on a sign face. */
function wheelEmblem(m,x,y,z,r,rim=white,hub=badgerRed){
  if(m.buildingLod)return;
  disc(m,x,y,z,r,rim);
  disc(m,x,y,z+.008,r*.78,0x1d3557);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    m.tube([x-Math.cos(a)*r*.78,y-Math.sin(a)*r*.78,z+.012],
      [x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.78,z+.012],.012,.012,rim,4,ENAMEL)
  }
  disc(m,x,y,z+.018,r*.2,hub)
}

/** Recessed warm ceiling lamp inside a storefront doorway. */
function entryLamp(m,x,head,d){
  if(!m.buildingLod)shelf(m,x-.22,x+.22,head-.014,d+.06,d+.42,warmGlow,false,MILK_GLASS)
}

/* ============================================================================
 * 1. JORDAN'S BIG 10 PUB — 1330 Regent Street (OSM 299564555)
 * Classic dark red-brick campus sports bar across from Lucky's 1313, with
 * prominent Badger-red marquee signage, striped pub awning, warm glowing
 * windows, and an east-facing beer-garden patio.
 * ========================================================================== */
const pubBrick=[STREET_BRICK,0x793b2f];
function jordansFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.68,head=g+2.42;
  const dl=3.85,dr=5.65,dc=(dl+dr)/2;
  wall(m,0,L,foot,top,pubBrick,[
    {l:.5,r:dl-.25,y:sill,h:head,d:.14,trim:ink,sill:stone,draw(d){
      glazing(m,.5,dl-.25,sill,head,d,3,1,0xb0babc);
      windowGlow(m,.5,dl-.25,head,d,amberGlow,.2);
      if(near)m.panel((.5+dl-.25)/2,sill+.5,d+.024,1.35,.22,0xef4e3c,MILK_GLASS)
    }},
    {l:dl,r:dr,y:g,h:head,d:.55,trim:ink,draw(d){
      leaf(m,dl,dc,g,head,d,darkRed,.28);
      leaf(m,dc,dr,g,head,d,darkRed,.28);
      entryLamp(m,dc,head,d);
      entrance(m,"Jordan's Big 10 Pub",dc,g,d)
    }},
    {l:dr+.25,r:L-.5,y:sill,h:head,d:.14,trim:ink,sill:stone,draw(d){
      glazing(m,dr+.25,L-.5,sill,head,d,3,1,0xb0babc);
      windowGlow(m,dr+.25,L-.5,head,d,amberGlow,.2);
      if(near)m.panel((dr+.25+L-.5)/2,sill+.5,d+.024,1.5,.22,0xf4c84c,MILK_GLASS)
    }}
  ]);
  if(m.buildingLod<2){
    face(m,0,L,foot,g+.18,stone,CUT_STONE,.02);
    // Badger-red decorative brick cornice strip along the parapet.
    belt(m,-.04,L+.04,top-.24,top+.06,.09,badgerRed,ENAMEL);
    fabricAwning(m,.25,L-.25,g+2.48,g+3.08,1.15,badgerRed,ink);
    // Prominent backlit sports-bar sign cabinet above the awning.
    const sy=g+3.52;
    litSign(m,L/2,sy,L-1.1,.84,ink,badgerRed,.2,false);
    m.panel(L/2,sy+.09,.22,L-1.32,.46,badgerRed,ENAMEL);
    m.panel(L/2,sy-.22,.22,L-1.32,.2,cream,MILK_GLASS);
    lettering(m,"JORDAN'S BIG",L/2-1.15,sy+.09,.24,4.4,.3,white);
    address(m,'10',L/2+1.65,sy+.09,.24,.34,0xf8d24c);
    lettering(m,'PUB',L/2+2.9,sy+.09,.24,1.5,.3,white);
    lettering(m,'REGENT ST  SPORTS BAR',L/2,sy-.22,.24,5.4,.13,ink);
    if(near){
      address(m,'1330',dl-.13,g+1.92,.04,.16,white);
      bench(m,L-2.1,level(L-2.1),1.7,0x6d3b2b,ink)
    }
  }
}
function jordansPatio(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L*.5),sill=g+.75,head=g+2.35;
  const bays=[1.4,5.4,9.4,13.4].map(x=>({
    l:x,r:x+3.1,y:sill,h:head,d:.12,trim:ink,sill:stone,
    draw(d){
      glazing(m,x,x+3.1,sill,head,d,3,1,0xb0babc);
      windowGlow(m,x,x+3.1,head,d,amberGlow,.18)
    }
  }));
  wall(m,0,L,foot,top,pubBrick,bays);
  if(m.buildingLod===2)return;
  face(m,0,L,foot,g+.18,stone,CUT_STONE,.02);
  fabricAwning(m,1.1,16.8,g+2.42,g+2.98,1.05,badgerRed,ink);
  litSign(m,8.9,g+3.45,5.6,.68,badgerRed,ink,.16,false);
  lettering(m,'BIG TEN BEER GARDEN',8.9,g+3.45,.19,4.9,.28,white);
  if(near){
    for(const x of [3.5,9.5,15.5])patioTable(m,x,level(x),1.75,0x77492f,ink);
    for(const x of [.6,5,12.8,17.6])m.box(x,g+2.15,.08,.18,.32,.14,warmGlow,MILK_GLASS)
  }
}
function jordansWest(m,e,top,level,foot){
  const L=e.len,g=level(L/2);
  wall(m,0,L,foot,top,pubBrick,[
    {l:2.4,r:4.6,y:g+1.2,h:g+2.4,c:2,n:1,trim:ink,sill:stone},
    {l:6.8,r:9.0,y:g+1.2,h:g+2.4,c:2,n:1,trim:ink,sill:stone}
  ]);
  if(!m.buildingLod)face(m,0,L,foot,g+.18,stone,CUT_STONE,.02)
}
const jordansSpec={
  zones:[
    [{h:3.98,wall:pubBrick}],
    [{h:3.98,wall:pubBrick,draw:jordansFront}],
    [{h:3.98,wall:pubBrick,draw:jordansPatio}],
    [{h:3.98,wall:pubBrick,draw:jordansWest}]
  ],
  pick:e=>({7:1,6:2,8:3})[e.index]??0,
  crown:{type:'coping',h:.18,d:.07,tint:ink},roof:0x78746f,plant:null
};

/* ============================================================================
 * 2. 1325 REGENT CORNER — SE corner of Regent & Randall (OSM 323930567)
 * ========================================================================== */
const cornerBrick=[STREET_BRICK,0x8e5740];
function regent1325Corner(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.62,head=g+2.42;
  const dl=L/2-.72,dr=L/2+.72;
  wall(m,0,L,foot,top,cornerBrick,[
    {l:.45,r:dl-.2,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,.45,dl-.2,sill,head,d,2,1,0xb6c1c4);
      windowGlow(m,.45,dl-.2,head,d,warmGlow,.18)
    }},
    {l:dl,r:dr,y:g,h:head,d:.45,trim:ink,draw(d){
      leaf(m,dl,dr,g,head,d,0x362223,.25);
      entryLamp(m,L/2,head,d);
      entrance(m,'Regent Corner',L/2,g,d)
    }},
    {l:dr+.2,r:L-.45,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,dr+.2,L-.45,sill,head,d,2,1,0xb6c1c4);
      windowGlow(m,dr+.2,L-.45,head,d,warmGlow,.18)
    }}
  ]);
  if(m.buildingLod<2){
    face(m,0,L,foot,g+.15,stone,CUT_STONE,.02);
    fabricAwning(m,.25,L-.25,g+2.48,g+3.02,1.02,0x6e232c,cream);
    litSign(m,L/2,g+3.52,L-1.2,.68,cream,0x4c2428,.16,true);
    lettering(m,'REGENT',L/2-.95,g+3.52,.19,3.4,.32,0x6e232c);
    address(m,'1325',L/2+1.75,g+3.52,.19,.3,ink)
  }
}
function regent1325North(m,e,top,level,foot){
  const L=e.len,g=level(L/2),sill=g+.65,head=g+2.4;
  wall(m,0,L,foot,top,cornerBrick,[
    {l:.5,r:L-.5,y:sill,h:head,d:.1,trim:ink,draw(d){
      glazing(m,.5,L-.5,sill,head,d,2,1,0xb6c1c4);
      windowGlow(m,.5,L-.5,head,d,warmGlow,.18)
    }}
  ]);
  if(m.buildingLod<2)fabricAwning(m,.25,L-.25,g+2.46,g+2.98,.92,0x6e232c,cream)
}
const regent1325Spec={
  zones:[
    [{h:4.17,wall:cornerBrick}],
    [{h:4.17,wall:cornerBrick,draw:regent1325Corner}],
    [{h:4.17,wall:cornerBrick,draw:regent1325North}]
  ],
  pick:e=>({1:1,2:2})[e.index]??0,
  crown:{type:'coping',h:.2,d:.07,tint:cream,tile:CUT_STONE},roof:0x827d77,plant:null
};

/* ============================================================================
 * 3. 1302–1314 REGENT STREET — Capital Lock & Regent Shops (OSM 299564558)
 * Two-story warm brick commercial corner bridging Jordan's Big 10 to Wingstop.
 * ========================================================================== */
const lockBrick=[STREET_BRICK,0x95634a],navy=0x1d3557,gold=0xe7bd46,pine=0x1f4b3c;
function upperFloor(m,L,y0,top,count){
  if(m.buildingLod===2){face(m,0,L,y0,top,lockBrick[1],STREET_BRICK);return}
  const holes=[],pad=1.1,span=(L-2*pad)/count;
  for(let i=0;i<count;i++){
    const cx=pad+span*(i+.5),hw=Math.min(.85,span*.34);
    holes.push({l:cx-hw,r:cx+hw,y:y0+.75,h:top-1.05,c:2,n:2,sash:PAINTED_SASH,glass:0xc9d3d6,sill:cream,trim:ink})
  }
  wall(m,0,L,y0,top,lockBrick,holes);
  belt(m,-.03,L+.03,y0-.12,y0+.14,.08,cream,CUT_STONE)
}
function capitalLockCorner(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),mid=4.15,sill=g+.55,head=g+2.45;
  const dl=1.1,dr=2.45;
  wall(m,0,L,foot,mid,lockBrick,[
    {l:dl,r:dr,y:g,h:head,d:.45,trim:ink,draw(d){
      leaf(m,dl,dr,g,head,d,navy,.22);
      entryLamp(m,(dl+dr)/2,head,d);
      entrance(m,'Capital Lock', (dl+dr)/2,g,d)
    }},
    {l:dr+.35,r:L-.55,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,dr+.35,L-.55,sill,head,d,3,1,0xb9c5c9);
      windowGlow(m,dr+.35,L-.55,head,d,warmGlow,.18)
    }}
  ]);
  upperFloor(m,L,mid,top,3);
  if(m.buildingLod<2){
    metalCanopy(m,.25,L-.25,g+2.52,.32,1.0,navy,gold);
    litSign(m,L/2,g+3.35,L-.9,.74,navy,cream,.16,false);
    lettering(m,'CAPITAL LOCK',L/2+.25,g+3.38,.19,5.4,.32,gold);
    address(m,'1302',1.4,g+3.38,.19,.24,white);
    if(near)disc(m,L-1.05,g+3.38,.19,.22,gold)
  }
}
function regent1310Row(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),mid=4.15,sill=g+.58,head=g+2.45;
  wall(m,0,L,foot,mid,lockBrick,[
    {l:.7,r:5.2,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,.7,5.2,sill,head,d,3,1,0xb6c2c6);
      windowGlow(m,.7,5.2,head,d,warmGlow,.18)
    }},
    {l:5.6,r:7.0,y:g,h:head,d:.45,trim:ink,draw(d){
      leaf(m,5.6,7.0,g,head,d,pine,.24);
      entryLamp(m,6.3,head,d);
      entrance(m,'Regent Market',6.3,g,d)
    }},
    {l:7.5,r:12.6,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,7.5,12.6,sill,head,d,3,1,0xb6c2c6);
      windowGlow(m,7.5,12.6,head,d,warmGlow,.18)
    }},
    {l:13.0,r:16.2,y:sill,h:head,d:.12,trim:ink,draw(d){
      glazing(m,13.0,16.2,sill,head,d,2,1,0xb6c2c6);
      windowGlow(m,13.0,16.2,head,d,warmGlow,.18)
    }}
  ]);
  upperFloor(m,L,mid,top,5);
  if(m.buildingLod<2){
    fabricAwning(m,.45,7.2,g+2.52,g+3.02,1.0,pine,cream);
    fabricAwning(m,7.4,L-.45,g+2.52,g+3.02,1.0,ink,0x6e2428);
    litSign(m,3.8,g+3.42,5.4,.64,pine,cream,.16,false);
    lettering(m,'REGENT SHOPS',3.8,g+3.42,.19,4.6,.26,white);
    litSign(m,11.9,g+3.42,6.4,.64,cream,ink,.16,true);
    lettering(m,'CAMPUS CYCLES',11.9,g+3.42,.19,5.4,.26,ink);
    if(near)bench(m,9.9,level(9.9),1.6,0x6c4c34,ink)
  }
}
function orchardSide(m,e,top,level,foot){
  const L=e.len,g=level(L/2),mid=4.15;
  if(m.buildingLod===2){face(m,0,L,foot,top,lockBrick[1],STREET_BRICK);return}
  const n=Math.max(2,Math.round(L/4.2)),holes=[],span=(L-2)/n;
  for(let i=0;i<n;i++){
    const cx=1+span*(i+.5);
    holes.push({l:cx-.85,r:cx+.85,y:g+.9,h:g+2.45,c:2,n:1,trim:ink,sill:cream})
  }
  wall(m,0,L,foot,mid,lockBrick,holes);
  upperFloor(m,L,mid,top,n)
}
const capitalLockSpec={
  zones:[
    [{h:7.86,wall:lockBrick}],
    [{h:7.86,wall:lockBrick,draw:regent1310Row}],
    [{h:7.86,wall:lockBrick,draw:capitalLockCorner}],
    [{h:7.86,wall:lockBrick,draw:orchardSide}]
  ],
  pick:e=>({0:1,6:2,1:3,3:3,5:3})[e.index]??0,
  crown:{type:'coping',h:.24,d:.09,tint:cream,tile:CUT_STONE},roof:0x86827c,plant:null
};

/* ============================================================================
 * 4. WINGSTOP — 1234 / 1240 Regent Street (OSM 211180646)
 * Signature deep Wingstop forest-green fascia wrap with lime pinstripe,
 * crisp off-white stucco & stone wainscot, wrap-around storefront glass.
 * ========================================================================== */
const wingStucco=[PANELS,0xe0ddd3],wingGreen=0x195c34,wingLime=0x6eb53e,wingStone=[STREET_BRICK,0x8c8276];
function wingChevrons(m,x,y,z,s){
  if(m.buildingLod)return;
  for(let i=0;i<3;i++){
    const dx=s*(.18+i*.17),w=.1,h=.26-i*.05;
    m.panel(x+dx,y,z,w,h,i===0?wingLime:white,MILK_GLASS)
  }
}
function wingstopFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.65,head=g+2.65,band=g+3.35;
  const dl=2.1,dr=3.55,dc=(dl+dr)/2;
  wall(m,0,L,foot,band,wingStucco,[
    {l:.45,r:dl-.25,y:sill,h:head,d:.12,trim:ink,under:wingStone[1],draw(d){
      glazing(m,.45,dl-.25,sill,head,d,1,1,0xb7c6c2);
      windowGlow(m,.45,dl-.25,head,d,warmGlow,.22)
    }},
    {l:dl,r:dr,y:g,h:head,d:.42,trim:ink,draw(d){
      leaf(m,dl,dr,g,head,d,wingGreen,.18);
      entryLamp(m,dc,head,d);
      entrance(m,'Wingstop',dc,g,d)
    }},
    {l:dr+.3,r:8.4,y:sill,h:head,d:.12,trim:ink,under:wingStone[1],draw(d){
      glazing(m,dr+.3,8.4,sill,head,d,3,1,0xb7c6c2);
      windowGlow(m,dr+.3,8.4,head,d,warmGlow,.22)
    }},
    {l:8.75,r:L-.45,y:sill,h:head,d:.12,trim:ink,under:wingStone[1],draw(d){
      glazing(m,8.75,L-.45,sill,head,d,3,1,0xb7c6c2);
      windowGlow(m,8.75,L-.45,head,d,warmGlow,.22)
    }}
  ]);
  // Signature Wingstop deep forest-green upper fascia with lime stripe.
  face(m,0,L,band,top,wingGreen,ENAMEL,.03);
  if(m.buildingLod<2){
    face(m,0,L,foot,sill,wingStone[1],STREET_BRICK,.014);
    face(m,0,L,band-.02,band+.12,wingLime,ENAMEL,.06);
    metalCanopy(m,.25,L-.25,head+.05,.26,1.05,0x213d2c,wingLime);
    const sy=(band+top)/2+.05;
    litSign(m,L/2+.4,sy,6.2,.96,wingGreen,white,.18,false);
    lettering(m,'WINGSTOP',L/2+.4,sy,.21,4.3,.46,white);
    wingChevrons(m,L/2-2.0,sy,.21,-1);
    wingChevrons(m,L/2+2.8,sy,.21,1);
    if(near){
      address(m,'1234',dc,head+.18,1.08,.18,white);
      bench(m,10.6,level(10.6),1.55,0x4a433d,wingGreen)
    }
  }
}
function wingstopOrchard(m,e,top,level,foot){
  const L=e.len,g=level(L/2),sill=g+.65,head=g+2.65,band=g+3.35;
  wall(m,0,L,foot,band,wingStucco,[
    {l:.6,r:4.5,y:sill,h:head,d:.12,trim:ink,under:wingStone[1],draw(d){
      glazing(m,.6,4.5,sill,head,d,3,1,0xb7c6c2);
      windowGlow(m,.6,4.5,head,d,warmGlow,.22)
    }},
    {l:5.0,r:L-.6,y:sill,h:head,d:.12,trim:ink,under:wingStone[1],draw(d){
      glazing(m,5.0,L-.6,sill,head,d,3,1,0xb7c6c2);
      windowGlow(m,5.0,L-.6,head,d,warmGlow,.22)
    }}
  ]);
  face(m,0,L,band,top,wingGreen,ENAMEL,.03);
  if(m.buildingLod<2){
    face(m,0,L,foot,sill,wingStone[1],STREET_BRICK,.014);
    face(m,0,L,band-.02,band+.12,wingLime,ENAMEL,.06);
    const sy=(band+top)/2+.05;
    litSign(m,L/2,sy,4.8,.84,wingGreen,white,.18,false);
    lettering(m,'WINGSTOP',L/2,sy,.21,3.7,.38,white)
  }
}
const wingstopSpec={
  zones:[
    [{h:5.02,wall:wingStucco}],
    [{h:5.02,wall:wingStucco,draw:wingstopFront}],
    [{h:5.02,wall:wingStucco,draw:wingstopOrchard}]
  ],
  pick:e=>({3:1,0:2})[e.index]??0,
  crown:{type:'coping',h:.2,d:.07,tint:ink},roof:0x8a8985,plant:null
};

/* ============================================================================
 * 5. BUDGET BICYCLE CENTER — 1230 Regent Street (OSM 323930572)
 * Long buff-brick bicycle showroom with navy & red fascia signage, spoked
 * wheel emblems, wide display bays, recessed double entry, and bike rack.
 * ========================================================================== */
const bikeBrick=[STREET_BRICK,0xbfa882],bikeRed=0xc63028;
function bikeRack(m,x,g){
  if(m.buildingLod)return;
  for(let i=0;i<3;i++){
    const u=x+i*.46;
    m.tube([u,g,.42],[u,g+.72,.42],.022,.022,steel,5,ENAMEL);
    m.tube([u,g,.62],[u,g+.72,.62],.022,.022,steel,5,ENAMEL);
    m.tube([u,g+.72,.42],[u,g+.72,.62],.022,.022,steel,5,ENAMEL)
  }
  m.box(x+.46,g+.02,.52,1.15,.03,.32,ink,ENAMEL)
}
function budgetBikeFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.42,head=g+2.62,band=g+3.18;
  const dl=9.9,dr=12.1,dc=(dl+dr)/2;
  wall(m,0,L,foot,band,bikeBrick,[
    {l:.55,r:4.85,y:sill,h:head,d:.14,trim:navy,draw(d){
      glazing(m,.55,4.85,sill,head,d,3,1,0xb9c7cd);
      windowGlow(m,.55,4.85,head,d,warmGlow,.22)
    }},
    {l:5.3,r:dl-.35,y:sill,h:head,d:.14,trim:navy,draw(d){
      glazing(m,5.3,dl-.35,sill,head,d,3,1,0xb9c7cd);
      windowGlow(m,5.3,dl-.35,head,d,warmGlow,.22)
    }},
    {l:dl,r:dr,y:g,h:head,d:.55,trim:navy,draw(d){
      doors(m,dc,g,d,1,navy,0xdce4e8);
      entryLamp(m,dc,head,d);
      entrance(m,'Budget Bicycle Center',dc,g,d)
    }},
    {l:dr+.35,r:17.2,y:sill,h:head,d:.14,trim:navy,draw(d){
      glazing(m,dr+.35,17.2,sill,head,d,3,1,0xb9c7cd);
      windowGlow(m,dr+.35,17.2,head,d,warmGlow,.22)
    }},
    {l:17.65,r:L-.55,y:sill,h:head,d:.14,trim:navy,draw(d){
      glazing(m,17.65,L-.55,sill,head,d,3,1,0xb9c7cd);
      windowGlow(m,17.65,L-.55,head,d,warmGlow,.22)
    }}
  ]);
  // Deep navy fascia band with red accent stripe across full 22.6 m showroom.
  face(m,0,L,band,top,navy,ENAMEL,.03);
  if(m.buildingLod<2){
    face(m,0,L,band,band+.13,bikeRed,ENAMEL,.055);
    metalCanopy(m,.4,dl-.2,head+.05,.24,1.0,navy,bikeRed);
    metalCanopy(m,dl-.15,dr+.15,head+.1,.3,1.15,bikeRed,white);
    metalCanopy(m,dr+.2,L-.4,head+.05,.24,1.0,navy,bikeRed);
    const sy=(band+top)/2+.05;
    litSign(m,dc,sy,11.6,.9,navy,white,.18,false);
    lettering(m,'BUDGET BICYCLE CENTER',dc,sy+.14,.21,9.0,.32,white);
    m.panel(dc,sy-.2,.2,5.6,.24,bikeRed,ENAMEL);
    lettering(m,'NEW BICYCLES',dc,sy-.2,.215,4.2,.16,0xfbe46a);
    wheelEmblem(m,dc-5.15,sy,.21,.34,white,bikeRed);
    wheelEmblem(m,dc+5.15,sy,.21,.34,white,bikeRed);
    // Secondary end plaques on the wide showroom fascia.
    litSign(m,2.7,sy,3.4,.54,cream,bikeRed,.14,true);
    lettering(m,'SALES',2.7,sy,.165,2.4,.24,navy);
    litSign(m,L-2.7,sy,3.4,.54,cream,bikeRed,.14,true);
    lettering(m,'SERVICE',L-2.7,sy,.165,2.6,.24,navy);
    if(near){
      address(m,'1230',dc,head+.24,1.18,.18,navy);
      bikeRack(m,L-2.5,level(L-2.5))
    }
  }
}
function budgetBikeSide(m,e,top,level,foot){
  const L=e.len,g=level(L/2),band=g+3.18;
  wall(m,0,L,foot,band,bikeBrick,[
    {l:1.8,r:5.4,y:g+.9,h:g+2.5,c:3,n:1,trim:navy},
    {l:7.6,r:11.2,y:g+.9,h:g+2.5,c:3,n:1,trim:navy},
    {l:13.4,r:17.0,y:g+.9,h:g+2.5,c:3,n:1,trim:navy}
  ]);
  face(m,0,L,band,top,navy,ENAMEL,.02)
}
const budgetBikeSpec={
  zones:[
    [{h:4.37,wall:bikeBrick}],
    [{h:4.37,wall:bikeBrick,draw:budgetBikeFront}],
    [{h:4.37,wall:bikeBrick,draw:budgetBikeSide}]
  ],
  pick:e=>({7:1,0:2,6:2})[e.index]??0,
  crown:{type:'coping',h:.18,d:.07,tint:cream,tile:CUT_STONE},roof:0x88847e,plant:null
};

/* ============================================================================
 * 6. INDIE COFFEE — 1225 Regent Street (OSM 323930565)
 * Cozy 2-story vintage red-brick Regent St coffee & waffle shop with oak
 * framing, striped espresso/cream awning, warm golden cafe window glow,
 * steaming coffee-cup emblem, and sidewalk bistro seating.
 * ========================================================================== */
const indieBrick=[STREET_BRICK,0x8d4030],espresso=0x3a241b,roast=0x6b4228,latte=0xf0e4c8;
function indieFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),mid=3.65,sill=g+.64,head=g+2.42;
  const dl=.52,dr=1.68;
  wall(m,0,L,foot,mid,indieBrick,[
    {l:dl,r:dr,y:g,h:head,d:.45,trim:espresso,draw(d){
      leaf(m,dl,dr,g,head,d,espresso,.22);
      entryLamp(m,(dl+dr)/2,head,d);
      entrance(m,'Indie Coffee',(dl+dr)/2,g,d)
    }},
    {l:dr+.25,r:L-.45,y:sill,h:head,d:.14,trim:espresso,sill:cream,draw(d){
      glazing(m,dr+.25,L-.45,sill,head,d,3,1,0xc6c3b6);
      windowGlow(m,dr+.25,L-.45,head,d,amberGlow,.26);
      // Warm hanging cafe pendant silhouettes glowing inside the window.
      if(near)for(const u of [2.75,3.95,5.15])
        m.oval(u,head-.55,d+.024,.13,.15,.03,0xffe4a0,8,4,MILK_GLASS)
    }}
  ]);
  // Cozy 2nd-story apartment brick wall with two painted-sash windows.
  wall(m,0,L,mid,top,indieBrick,[
    {l:.9,r:2.6,y:mid+.7,h:top-.85,c:2,n:2,sash:PAINTED_SASH,glass:0xd5dad8,sill:cream,trim:cream},
    {l:3.8,r:5.5,y:mid+.7,h:top-.85,c:2,n:2,sash:PAINTED_SASH,glass:0xd5dad8,sill:cream,trim:cream}
  ]);
  if(m.buildingLod<2){
    // Stained oak wainscot under the cafe bay window.
    face(m,dr+.22,L-.42,g+.06,sill-.04,roast,OAK,.024);
    belt(m,-.03,L+.03,mid-.1,mid+.12,.07,cream,CUT_STONE);
    fabricAwning(m,.22,L-.22,g+2.48,g+3.02,1.08,espresso,latte);
    const sy=g+3.36;
    litSign(m,L/2,sy,L-.7,.66,latte,espresso,.16,true);
    lettering(m,'INDIE COFFEE',L/2+.25,sy+.1,.19,4.2,.24,espresso);
    lettering(m,'WAFFLES  ESPRESSO',L/2+.25,sy-.16,.19,3.5,.12,roast);
    // Warm coffee cup badge on the left of the sign.
    if(near){
      disc(m,.92,sy,.185,.22,espresso);
      m.panel(.92,sy-.03,.195,.2,.16,latte,MILK_GLASS);
      address(m,'1225',1.1,head+.12,.04,.16,latte);
      bistroSet(m,4.1,level(4.1),roast,espresso)
    }
  }
}
function indieSide(m,e,top,level,foot){
  const L=e.len,g=level(L/2),mid=3.65;
  wall(m,0,L,foot,mid,indieBrick,[
    {l:2.2,r:4.4,y:g+.9,h:g+2.3,c:2,n:1,trim:espresso},
    {l:7.4,r:9.6,y:g+.9,h:g+2.3,c:2,n:1,trim:espresso}
  ]);
  wall(m,0,L,mid,top,indieBrick,[
    {l:2.5,r:4.1,y:mid+.7,h:top-.85,c:2,n:2,sash:PAINTED_SASH,sill:cream},
    {l:7.7,r:9.3,y:mid+.7,h:top-.85,c:2,n:2,sash:PAINTED_SASH,sill:cream},
    {l:13.0,r:14.6,y:mid+.7,h:top-.85,c:2,n:2,sash:PAINTED_SASH,sill:cream}
  ])
}
const indieCoffeeSpec={
  zones:[
    [{h:6.68,wall:indieBrick}],
    [{h:6.68,wall:indieBrick,draw:indieFront}],
    [{h:6.68,wall:indieBrick,draw:indieSide}]
  ],
  pick:e=>({1:1,0:2,2:2})[e.index]??0,
  crown:{type:'cornice',tint:cream,d:.38},roof:0x7c746e,plant:null
};

/* ============================================================================
 * 7. THE RED ZONE & THE ANNEX — 1212 Regent Street (OSM 377738359)
 * Dual sports-bar and live-music venue: Badger-red & charcoal pub facade on
 * the west half, classic lit bulb theater marquee for The Annex on the east.
 * ========================================================================== */
const zoneWall=[STREET_BRICK,0x3d3b3c],zoneRed=0xa41e25;
function redZoneFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.62,head=g+2.52,band=g+3.35;
  const split=12.4,rzL=4.6,rzR=6.4,rzC=(rzL+rzR)/2,axL=16.5,axR=18.5,axC=(axL+axR)/2;
  wall(m,0,L,foot,band,zoneWall,[
    {l:.55,r:rzL-.3,y:sill,h:head,d:.14,trim:zoneRed,draw(d){
      glazing(m,.55,rzL-.3,sill,head,d,3,1,0xaab4b8);
      windowGlow(m,.55,rzL-.3,head,d,amberGlow,.22)
    }},
    {l:rzL,r:rzR,y:g,h:head,d:.52,trim:zoneRed,draw(d){
      leaf(m,rzL,rzC,g,head,d,darkRed,.26);
      leaf(m,rzC,rzR,g,head,d,darkRed,.26);
      entryLamp(m,rzC,head,d);
      entrance(m,'The Red Zone',rzC,g,d)
    }},
    {l:rzR+.3,r:split-.4,y:sill,h:head,d:.14,trim:zoneRed,draw(d){
      glazing(m,rzR+.3,split-.4,sill,head,d,4,1,0xaab4b8);
      windowGlow(m,rzR+.3,split-.4,head,d,amberGlow,.22);
      if(near)m.panel((rzR+.3+split-.4)/2,sill+.55,d+.024,1.9,.22,0xf0483a,MILK_GLASS)
    }},
    // East half: The Annex live venue doors flanked by illuminated poster boxes.
    {l:axL,r:axR,y:g,h:head,d:.55,trim:ink,draw(d){
      doors(m,axC,g,d,1,ink,0xc8d2d6);
      entryLamp(m,axC,head,d);
      entrance(m,'The Annex',axC,g,d)
    }}
  ]);
  // Upper parapet fascia: Badger-red on Red Zone half, charcoal on Annex half.
  face(m,0,split,band,top,zoneRed,ENAMEL,.03);
  face(m,split,L,band,top,ink,ENAMEL,.03);
  if(m.buildingLod<2){
    // West half: The Red Zone awning, sign cabinet, benches.
    fabricAwning(m,.3,split-.25,head+.05,band-.12,1.1,zoneRed,ink);
    const sy=(band+top)/2+.05;
    litSign(m,split/2,sy,7.8,.9,ink,white,.18,false);
    m.panel(split/2,sy,.2,7.55,.72,zoneRed,ENAMEL);
    lettering(m,'THE RED ZONE',split/2,sy,.22,6.5,.42,white);
    // East half: The Annex live-venue theater marquee & poster cases.
    metalCanopy(m,split+.35,L-.35,head+.08,.48,1.15,ink,0xd9a83c);
    litSign(m,(split+L)/2,sy,6.4,.86,cream,0xd9a83c,.18,true);
    lettering(m,'THE ANNEX', (split+L)/2,sy+.08,.21,4.8,.36,ink);
    lettering(m,'LIVE MUSIC', (split+L)/2,sy-.22,.21,3.2,.14,zoneRed);
    if(near){
      // Classic glowing marquee bulbs along The Annex canopy fascia.
      for(let i=0;i<9;i++){
        const bx=split+.8+(L-split-1.6)*i/8;
        m.panel(bx,head+.32,1.2,.1,.1,warmGlow,MILK_GLASS)
      }
      // Illuminated concert poster cases flanking The Annex doors.
      for(const [px,co] of [[split+1.9,0x2a5684],[L-1.9,0xa8382c]]){
        litSign(m,px,g+1.65,1.25,1.55,co,steel,.12,true);
        m.panel(px,g+1.85,.14,.95,.75,cream,MILK_GLASS)
      }
      address(m,'1212',rzR+.15,g+1.92,.04,.16,white);
      bench(m,2.4,level(2.4),1.65,0x5a3428,ink);
      bench(m,9.3,level(9.3),1.65,0x5a3428,ink)
    }
  }
}
function redZoneWest(m,e,top,level,foot){
  const L=e.len,g=level(L/2),band=g+3.35;
  wall(m,0,L,foot,band,zoneWall,[
    {l:2.5,r:6.2,y:g+1.0,h:g+2.45,c:3,n:1,trim:zoneRed},
    {l:8.5,r:12.2,y:g+1.0,h:g+2.45,c:3,n:1,trim:zoneRed},
    {l:14.5,r:18.2,y:g+1.0,h:g+2.45,c:3,n:1,trim:zoneRed}
  ]);
  face(m,0,L,band,top,zoneRed,ENAMEL,.02)
}
const redZoneSpec={
  zones:[
    [{h:4.91,wall:zoneWall}],
    [{h:4.91,wall:zoneWall,draw:redZoneFront}],
    [{h:4.91,wall:zoneWall,draw:redZoneWest}]
  ],
  pick:e=>({4:1,5:2})[e.index]??0,
  crown:{type:'coping',h:.2,d:.07,tint:cream,tile:CUT_STONE},roof:0x767471,plant:null
};

/* ============================================================================
 * 8. 1202 REGENT STREET — Madison Property Management (OSM 377738358)
 * Clean sandstone commercial facade completing the 1200 block north streetwall.
 * ========================================================================== */
const mpmStone=[CUT_STONE,0xcfc2a7],mpmGreen=0x1e4738;
function regent1202Front(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),sill=g+.5,head=g+2.6,band=g+3.45;
  const dl=L/2-.95,dr=L/2+.95;
  wall(m,0,L,foot,band,mpmStone,[
    {l:.55,r:dl-.3,y:sill,h:head,d:.14,trim:ink,draw(d){
      glazing(m,.55,dl-.3,sill,head,d,3,1,0xb0bec2);
      windowGlow(m,.55,dl-.3,head,d,warmGlow,.2)
    }},
    {l:dl,r:dr,y:g,h:head,d:.5,trim:ink,draw(d){
      doors(m,L/2,g,d,1,ink,0xd5dfe2);
      entryLamp(m,L/2,head,d);
      entrance(m,'Madison Property',L/2,g,d)
    }},
    {l:dr+.3,r:L-.55,y:sill,h:head,d:.14,trim:ink,draw(d){
      glazing(m,dr+.3,L-.55,sill,head,d,3,1,0xb0bec2);
      windowGlow(m,dr+.3,L-.55,head,d,warmGlow,.2)
    }}
  ]);
  face(m,0,L,band,top,mpmGreen,ENAMEL,.03);
  if(m.buildingLod<2){
    belt(m,-.03,L+.03,band-.06,band+.08,.08,cream,CUT_STONE);
    metalCanopy(m,dl-.5,dr+.5,head+.08,.26,1.0,mpmGreen,gold);
    const sy=(band+top)/2+.05;
    litSign(m,L/2,sy,8.4,.82,cream,mpmGreen,.16,true);
    lettering(m,'MADISON PROPERTY',L/2,sy+.08,.19,7.0,.3,mpmGreen);
    address(m,'1202',L/2-1.2,sy-.22,.19,.18,ink);
    lettering(m,'REGENT ST',L/2+.7,sy-.22,.19,2.4,.14,ink)
  }
}
function regent1202East(m,e,top,level,foot){
  const L=e.len,g=level(L/2),band=g+3.45;
  wall(m,0,L,foot,band,mpmStone,[
    {l:1.8,r:5.8,y:g+.8,h:g+2.5,c:3,n:1,trim:ink},
    {l:8.2,r:12.2,y:g+.8,h:g+2.5,c:3,n:1,trim:ink}
  ]);
  face(m,0,L,band,top,mpmGreen,ENAMEL,.02)
}
const regent1202Spec={
  zones:[
    [{h:5.31,wall:mpmStone}],
    [{h:5.31,wall:mpmStone,draw:regent1202Front}],
    [{h:5.31,wall:mpmStone,draw:regent1202East}]
  ],
  pick:e=>({0:1,7:2})[e.index]??0,
  crown:{type:'coping',h:.2,d:.07,tint:cream,tile:CUT_STONE},roof:0x86847f,plant:null
};

/* ============================================================================
 * 9. MICKIES DAIRY BAR — 1511 Monroe St at Regent St (OSM 274102452)
 * Legendary 1946 retro diner across from Camp Randall Stadium: warm red brick,
 * cherry-red & chrome diner windows, warm interior counter glow, cantilevered
 * chrome marquee canopy, and vintage mid-century backlit sign with soda badge.
 * ========================================================================== */
const dinerBrick=[STREET_BRICK,0x8c3a30],cherry=0xb2262e,retroTeal=0x2c7f82,chrome=0xd2d6d8;
function mickiesFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),mid=4.25,sill=g+.62,head=g+2.5;
  const dl=L/2-.72,dr=L/2+.72;
  wall(m,0,L,foot,mid,dinerBrick,[
    {l:.5,r:dl-.24,y:sill,h:head,d:.14,trim:cherry,sill:chrome,draw(d){
      glazing(m,.5,dl-.24,sill,head,d,3,2,0xc4cdcc,PAINTED_SASH);
      windowGlow(m,.5,dl-.24,head,d,amberGlow,.24);
      if(near)m.panel((.5+dl-.24)/2,sill+.52,d+.024,1.5,.18,0xff7a5c,MILK_GLASS)
    }},
    {l:dl,r:dr,y:g,h:head,d:.48,trim:chrome,draw(d){
      leaf(m,dl,dr,g,head,d,cherry,.22);
      entryLamp(m,L/2,head,d);
      entrance(m,'Mickies Dairy Bar',L/2,g,d)
    }},
    {l:dr+.24,r:L-.5,y:sill,h:head,d:.14,trim:cherry,sill:chrome,draw(d){
      glazing(m,dr+.24,L-.5,sill,head,d,3,2,0xc4cdcc,PAINTED_SASH);
      windowGlow(m,dr+.24,L-.5,head,d,amberGlow,.24);
      if(near)m.panel((dr+.24+L-.5)/2,sill+.52,d+.024,1.5,.18,0x7de0d8,MILK_GLASS)
    }}
  ]);
  // Classic 2nd-story diner apartments: 3 tall cream-trimmed sash windows.
  wall(m,0,L,mid,top,dinerBrick,[1.9,L/2,L-1.9].map(x=>({
    l:x-.82,r:x+.82,y:mid+.68,h:top-.88,c:2,n:2,sash:PAINTED_SASH,glass:0xd5dcda,sill:cream,trim:cream
  })));
  if(m.buildingLod<2){
    // Vintage chrome-and-cherry lower diner wainscot trim.
    face(m,.45,dl-.2,g+.06,sill-.04,cherry,ENAMEL,.02);
    face(m,dr+.2,L-.45,g+.06,sill-.04,cherry,ENAMEL,.02);
    belt(m,-.03,L+.03,mid-.08,mid+.14,.08,cream,CUT_STONE);
    // Mid-century cantilevered chrome-and-cherry marquee overhang.
    metalCanopy(m,.25,L-.25,head+.08,.34,1.15,cherry,chrome);
    // Iconic vintage mid-century backlit diner sign above the canopy.
    const sy=g+3.55;
    litSign(m,L/2,sy,L-1.1,.94,cream,cherry,.2,true);
    m.panel(L/2+.4,sy+.14,.22,L-2.7,.44,cherry,ENAMEL);
    m.panel(L/2+.4,sy-.2,.22,L-2.7,.22,retroTeal,ENAMEL);
    lettering(m,'MICKIES DAIRY BAR',L/2+.4,sy+.14,.24,6.4,.3,white);
    lettering(m,'EST  CAMP RANDALL DINER',L/2+.4,sy-.2,.24,5.4,.13,cream);
    // Vintage circular soda-fountain emblem on left side of sign.
    disc(m,1.45,sy,.225,.36,cherry);
    disc(m,1.45,sy,.232,.26,white);
    disc(m,1.45,sy,.239,.14,retroTeal);
    if(near){
      address(m,'1511',L/2,head+.25,1.19,.18,ink);
      bench(m,L-2.1,level(L-2.1),1.6,cherry,chrome)
    }
  }
}
const mickiesSpec={
  zones:[
    [{h:7.49,wall:dinerBrick}],
    [{h:7.49,wall:dinerBrick,draw:mickiesFront}]
  ],
  pick:e=>e.index===1?1:0,
  crown:{type:'coping',h:.24,d:.08,tint:cream,tile:CUT_STONE},roof:0x78726c,plant:null
};

export const regentCorridor=new Map([
  [299564555,jordansSpec],
  [323930567,regent1325Spec],
  [299564558,capitalLockSpec],
  [211180646,wingstopSpec],
  [323930572,budgetBikeSpec],
  [323930565,indieCoffeeSpec],
  [377738359,redZoneSpec],
  [377738358,regent1202Spec],
  [274102452,mickiesSpec]
]);
