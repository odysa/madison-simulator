// Issue #466 Phase 1: Authentic UW–Madison State Street (600–400 blocks)
// and adjacent side-street storefronts (7-Eleven, USPS Post Office, The UPS
// Store, plus upgraded Madison cafés, bookshops, noodle/pizza spots, and
// side-street retail). Uses existing Batch tile IDs for 100% WebGPU + WebGL 2
// parity and strict LOD falloff.
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,threshold} from './landmark-corridor-kit.js';
import {STREET_BRICK,CUT_STONE,ENAMEL,GLASS,IRON_SASH,PAINTED_SASH,BRONZE,OAK,MILK_GLASS,TERRACOTTA,PANELS} from './landmark-surfaces.js';

const B=STREET_BRICK,S=CUT_STONE,W=PAINTED_SASH,I=IRON_SASH,P=PANELS;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

// Shared palette
const cream=0xf5eee0,ivory=0xe8dec6,stone=0xcabca0,limestone=0xd6cab0;
const ink=0x232528,charcoal=0x34383d,oak=0x986840,brass=0xc79a52;
const warmLight=0xffe4ad,coolLight=0xf0f6ff;

// Brand palettes
const sevenGreen=0x006a4e,sevenOrange=0xf26f21,sevenRed=0xd6232a,sevenWhite=0xf7f5ef;
const uspsNavy=0x1b365d,uspsRed=0xc82333,uspsWhite=0xf4f2eb;
const upsBrown=0x351c15,upsGold=0xffb500,upsKraft=0xba8d59;

// Striped fabric awning helper for bespoke hero storefronts.
function stripedAwning(m,l,r,y,c1,c2,depth=1.18,drop=.66,hem=.28,text='',inkColor=cream){
  if(r-l<1.2)return;
  const at=(x,k)=>[x,y-drop*k,.04+(depth-.04)*k];
  const n=m.buildingLod<2?Math.max(4,Math.min(16,Math.round((r-l)/.34))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=i%2?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!text)face(m,a,b,y-drop-hem,y-drop,shade(col,.92),ENAMEL,depth)
  }
  if(text){
    face(m,l,r,y-drop-hem,y-drop,c1,ENAMEL,depth);
    lettering(m,text,(l+r)/2,y-drop-hem/2,depth+.025,(r-l)*.84,.18,inkColor)
  }
  if(m.buildingLod)return;
  for(const [x,s] of [[l,1],[r,-1]]){
    const p=at(x,0),q=at(x,1),c=[x,y-drop,.04];
    if(s>0)m.tri(c,q,p,shade(c1,.82),ENAMEL);else m.tri(q,c,p,shade(c1,.82),ENAMEL)
  }
}

// Recessed shop entrance with anodized frame, double glazing, and transom sign.
function heroDoors(m,wall,u,top,frameColor,name,num,transomText='',transomBg=0x1e2022,transomInk=cream){
  const g=wall.level(u),near=!m.buildingLod,d=near?-.44:0;
  const half=1.02,l=u-half,r=u+half;
  entrance(m,name,u,g,d);
  face(m,l,r,wall.foot,g+.02,stone,CUT_STONE);
  recess(m,l,r,g,top,-d,frameColor,ENAMEL);
  if(near)threshold(m,wall.level,l,r,d,.34,g);
  doors(m,u,g,d,1,frameColor);
  if(top>g+2.42){
    face(m,l,r,g+2.36,top,transomBg,ENAMEL,d+.04);
    const ty=(g+2.36+top)/2,th=Math.min(.22,(top-g-2.36)*.52);
    if(transomText==='OPEN 24 HRS'&&m.buildingLod<2){
      lettering(m,'OPEN',u-.52,ty,d+.068,.56,th,transomInk);
      address(m,'24',u-.02,ty,d+.068,th*1.08,transomInk);
      lettering(m,'HRS',u+.46,ty,d+.068,.46,th,transomInk)
    }else if(transomText&&m.buildingLod<2){
      lettering(m,transomText,u,ty,d+.068,1.76,th,transomInk)
    }
  }
  for(const x of [l,r])blade(m,x,.085,wall.foot,top,.08,frameColor,ENAMEL,d);
  if(near&&num)address(m,num,u,g+2.28,d+.08,.13,cream)
}

/* ============================================================================
 * 1. 7-ELEVEN (673 State St — OSM 102377604, SW corner of State & N Lake St)
 *    - e1 (len 15.90m): State Street main front
 *    - e0 (len 23.80m): North Lake Street side front
 *    - Iconic green/orange/red tri-stripe fascia wrapping both street fronts,
 *      backlit 7-ELEVEN lightbox signs + double-sided corner blade sign,
 *      bright convenience-store cooler & snack shelves glowing at night.
 * ============================================================================ */
function sevenEmblem(m,x,y,z,scale=1){
  // Sculpted iconic "7" in orange (top bar) and red (stem) with green bar across.
  const s=scale;
  m.panel(x-.04*s,y+.31*s,z,.54*s,.15*s,sevenOrange,ENAMEL);
  m.quad(
    [x-.12*s,y-.36*s,z],[x+.09*s,y-.36*s,z],
    [x+.26*s,y+.26*s,z],[x+.07*s,y+.26*s,z],
    sevenRed,ENAMEL
  );
  m.panel(x+.04*s,y+.02*s,z+.006,.62*s,.14*s,sevenWhite,MILK_GLASS);
  lettering(m,'ELEVEN',x+.04*s,y+.02*s,z+.014,.58*s,.105*s,sevenGreen)
}

function sevenInterior(m,l,r,sill,top,kind){
  const w=r-l,h=top-sill;
  if(w<1.4||h<1.4||m.buildingLod)return;
  const c=(l+r)/2,span=w-.24;
  // Bright 24-hour fluorescent lightbar at top of window bay.
  m.panel(c,top-.1,-.22,span*.92,.085,coolLight,MILK_GLASS);
  if(kind==='cooler'){
    // Glowing beverage cooler wall with vertical glass door dividers and drink rows.
    m.panel(c,sill+h*.48,-.39,span*.94,h*.84,0xdff1ff,MILK_GLASS);
    const doorsN=Math.max(2,Math.min(5,Math.round(span/.82)));
    const colors=[0xd6232a,0x278a4b,0xf28b22,0x2467a8,0xe8c635,0x6e3a8c];
    for(let j=0;j<4;j++){
      const sy=sill+.22+j*.38;
      belt(m,c-span*.46,c+span*.46,sy-.035,sy,-.22,0xdbe2e8,ENAMEL,-.38);
      const count=Math.min(14,Math.max(6,Math.floor(span/.24)));
      for(let i=0;i<count;i++){
        const u=c+(i-(count-1)/2)*(span*.88)/count;
        m.box(u,sy+.11,-.31,.09,.19,.08,colors[(i+j*2)%colors.length],ENAMEL)
      }
    }
    for(let d=0;d<=doorsN;d++){
      const dx=c-span*.47+d*(span*.94)/doorsN;
      m.box(dx,sill+h*.48,-.26,.042,h*.86,.06,0x2d3236,ENAMEL)
    }
  }else if(kind==='slurpee'){
    // Bright Slurpee & fresh coffee counter beside the entrance.
    const barY=sill+.52;
    belt(m,c-span*.46,c+span*.46,barY-.08,barY,-.14,0xdad6ce,ENAMEL,-.38);
    face(m,c-span*.46,c+span*.46,sill,barY-.08,sevenGreen,ENAMEL,-.18);
    m.panel(c,barY-.26,-.165,span*.84,.065,sevenOrange,ENAMEL);
    const domes=[sevenRed,0x1d88d4,0x45b849];
    for(let i=0;i<3;i++){
      const u=c+(i-1)*.52;
      m.box(u,barY+.26,-.28,.38,.52,.18,0xd4d9dc,ENAMEL);
      m.oval(u,barY+.58,-.26,.14,.12,.12,domes[i],8,4,MILK_GLASS)
    }
    m.panel(c,sill+h*.78,-.32,span*.74,.24,sevenOrange,MILK_GLASS);
    lettering(m,'SLURPEE',c,sill+h*.78,-.302,span*.66,.15,sevenWhite)
  }else{
    // Bright convenience-store grocery & snack shelving.
    m.panel(c,sill+h*.52,-.39,span*.92,h*.82,0xfff2d6,MILK_GLASS);
    const colors=[0xd6232a,0xf26f21,0x2568a8,0xe6c133,0x007a58,0x8a3d72];
    for(let j=0;j<3;j++){
      const sy=sill+.24+j*.44;
      belt(m,c-span*.46,c+span*.46,sy-.04,sy,-.18,0xded8cc,ENAMEL,-.38);
      m.panel(c,sy-.02,-.165,span*.9,.028,sevenRed,ENAMEL);
      const count=Math.min(12,Math.max(5,Math.floor(span/.26)));
      for(let i=0;i<count;i++){
        const u=c+(i-(count-1)/2)*(span*.86)/count;
        const bh=.22+((i*3+j)%3)*.04;
        m.box(u,sy+bh/2,-.28,.16,bh,.12,colors[(i+j*2)%colors.length],ENAMEL)
      }
    }
  }
}

function sevenFascia(m,l,r,bot,top,signCenter,signWidth){
  // Backlit white fascia backing with green/orange/red tri-stripe wrap.
  const mid=(bot+top)/2;
  belt(m,l,r,bot,top,.12,sevenWhite,MILK_GLASS);
  const h=top-bot;
  // Iconic 7-Eleven horizontal stripes (orange top, green middle, red bottom).
  face(m,l,r,top-h*.22,top-h*.06,sevenOrange,ENAMEL,.14);
  face(m,l,r,bot+h*.28,top-h*.26,sevenGreen,ENAMEL,.14);
  face(m,l,r,bot+h*.06,bot+h*.22,sevenRed,ENAMEL,.14);
  if(m.buildingLod===2)return;
  // Centered backlit white 7-ELEVEN sign cabinet.
  if(signWidth>2){
    const sl=signCenter-signWidth/2,sr=signCenter+signWidth/2;
    m.box(signCenter,mid,.13,signWidth,h*.88,.12,sevenWhite,MILK_GLASS);
    m.panel(signCenter,mid,.198,signWidth-.1,h*.78,sevenWhite,MILK_GLASS);
    sevenEmblem(m,sl+.68,mid,.212,.88);
    lettering(m,'ELEVEN',signCenter+.42,mid,.214,signWidth-1.55,h*.44,sevenGreen);
    if(!m.buildingLod){
      for(const y of [bot+.06,top-.06])m.panel(signCenter,y,.202,signWidth-.06,.028,sevenOrange,ENAMEL)
    }
  }
}

function sevenCornerBlade(m,x,y0,y1){
  if(m.buildingLod===2)return;
  const mid=(y0+y1)/2,h=y1-y0,d=.96,w=.16;
  for(const y of [y0+.22,y1-.22])m.box(x,y,.52,.06,.06,1.02,ink,ENAMEL);
  m.box(x,mid,.56,w,h,d,sevenGreen,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.56);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,mid,w/2+.008,d-.1,h-.1,sevenWhite,MILK_GLASS);
    m.panel(0,y1-.14,w/2+.014,d-.1,.12,sevenOrange,ENAMEL);
    m.panel(0,y0+.14,w/2+.014,d-.1,.12,sevenRed,ENAMEL);
    sevenEmblem(m,0,mid,.096,.72)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

function sevenEleven(m,b,w,lod){
  const shopH=4.22,near=!lod,signBot=3.14,signTop=shopH-.04,back=near?-.44:0;
  const upper={wall:[B,0xcab897],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.6,2.1,1.55,.85,{c:2,r:2}),bay(3.2,1.4,1.55,.85,{c:2,r:2})]};
  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    const doorX=4.65,dl=doorX-1.02,dr=doorX+1.02;
    const bays=[[.36,dl,'slurpee'],[dr,10.05,'grocery'],[10.42,L-.36,'cooler']];
    for(const px of [.18,10.23,L-.18])blade(m,px,.36,foot,top,.14,0x333c39,CUT_STONE);
    heroDoors(m,wall,doorX,signBot,0x273330,'7-Eleven','673','OPEN 24 HRS',sevenGreen,sevenWhite);
    for(const [l,r,kind] of bays){
      const g=level((l+r)/2),sill=g+.42;
      face(m,l,r,foot,sill,0x2e3835,CUT_STONE,.04);
      recess(m,l,r,sill,signBot,-back,0x2d3533,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.45)),1,0xdbe8ec,IRON_SASH);
      sevenInterior(m,l,r,sill,signBot,kind)
    }
    sevenFascia(m,.02,L-.02,signBot,signTop,8.0,4.8);
    sevenCornerBlade(m,L-.28,3.15,4.65)
  };
  const drawLake=(m,e,top,level,foot)=>{
    const L=e.len;
    const piers=[.18,6.2,12.2,18.0,L-.18];
    for(const px of piers)blade(m,px,.36,foot,top,.14,0x333c39,CUT_STONE);
    const kinds=['cooler','grocery','cooler','grocery'];
    for(let i=0;i<piers.length-1;i++){
      const l=piers[i]+.18,r=piers[i+1]-.18,g=level((l+r)/2),sill=g+.46;
      face(m,l,r,foot,sill,0x2e3835,CUT_STONE,.04);
      recess(m,l,r,sill,signBot,-back,0x2d3533,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.55)),1,0xdbe8ec,IRON_SASH);
      if(i<3)sevenInterior(m,l,r,sill,signBot,kinds[i])
    }
    sevenFascia(m,.02,L-.02,signBot,signTop,6.2,4.4)
  };
  // Use zone.draw on e1 (State St) and e0 (Lake St) so streetBuilding never
  // covers our recessed convenience-store windows and doors with a solid wall.
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:e.index===0?2:0,
    zones:[
      [{h:shopH,wall:[S,0x555e5a]},upper],
      [{h:shopH,wall:[S,0x555e5a],draw:drawState},upper],
      [{h:shopH,wall:[S,0x555e5a],draw:drawLake},upper],
    ],
    crown:{type:'cornice',tint:limestone,d:.44}
  })
}

/* ============================================================================
 * 2. UNITED STATES POST OFFICE — USPS (441 N Lake St — OSM 102376943)
 *    - e5 (len 10.21m): West front facing North Lake Street
 *    - e6 (len 9.10m):  North front facing entry plaza (with recessed doors)
 *    - e7 (len 2.62m):  NW corner chamfer
 *    - e0 (len 15.31m): North walkway front
 *    - Authentic USPS navy/white/red fascia, eagle badge, striped awning,
 *      illuminated PO-box lobby windows, and projecting USPS blade sign.
 * ============================================================================ */
function uspsEagle(m,x,y,z,scale=1){
  // Stylized geometric USPS sonic-eagle emblem in navy/white/red.
  const s=scale;
  m.panel(x,y,z,.58*s,.4*s,uspsNavy,ENAMEL);
  m.quad([x-.22*s,y+.02*s,z+.008],[x+.22*s,y+.12*s,z+.008],[x+.12*s,y-.06*s,z+.008],[x-.24*s,y-.08*s,z+.008],uspsWhite,ENAMEL);
  m.tri([x-.06*s,y+.05*s,z+.012],[x+.22*s,y+.12*s,z+.012],[x+.16*s,y+.17*s,z+.012],uspsWhite,ENAMEL);
  m.panel(x,y-.15*s,z+.008,.56*s,.045*s,uspsRed,ENAMEL)
}

function uspsLobbyDisplay(m,l,r,sill,top,poBoxes){
  const w=r-l,h=top-sill;
  if(w<1.2||h<1.2||m.buildingLod)return;
  const c=(l+r)/2,span=w-.2;
  // Bright fluorescent lobby ceiling strip.
  m.panel(c,top-.1,-.22,span*.88,.07,coolLight,MILK_GLASS);
  if(poBoxes){
    // Classic brass/silver PO Box wall grid glowing inside lobby.
    m.panel(c,sill+h*.46,-.36,span*.88,h*.72,0xe8e2d2,MILK_GLASS);
    const cols=Math.min(10,Math.max(4,Math.floor(span/.28)));
    const rows=4;
    for(let row=0;row<rows;row++){
      const by=sill+.2+row*.32;
      for(let col=0;col<cols;col++){
        const bx=c+(col-(cols-1)/2)*(span*.84)/cols;
        m.box(bx,by+.12,-.31,.2,.24,.06,row===0?brass:0xb8bec4,ENAMEL);
        m.panel(bx,by+.12,-.275,.14,.16,(row+col)%3===0?0x7b6342:0x8e959c,ENAMEL)
      }
    }
  }else{
    // Postal service counter with blue USPS wall stripe & Priority Mail signage.
    const barY=sill+.56;
    belt(m,c-span*.45,c+span*.45,barY-.07,barY,-.15,limestone,CUT_STONE,-.38);
    face(m,c-span*.45,c+span*.45,sill,barY-.07,uspsNavy,ENAMEL,-.2);
    m.panel(c,sill+h*.62,-.36,span*.86,.42,uspsWhite,MILK_GLASS);
    m.panel(c,sill+h*.52,-.345,span*.84,.08,uspsRed,ENAMEL);
    lettering(m,'USPS',c,sill+h*.66,-.34,span*.5,.18,uspsNavy)
  }
}

function uspsPostOffice(m,b,w,lod){
  m.buildingLod=lod;
  const h=b[4],near=!lod,back=near?-.4:0;
  const brick=0x8d4a39,plinth=0xc9bea6,coping=0xd8ceb8;
  const signBot=2.92,signTop=3.74;
  // Flat roof + clean limestone parapet coping.
  m.at().flat(b[6],b[3]+h,0x6e6a64,10,4);
  course(m,b[6][0],b[3]+h-.24,b[3]+h+.16,.18,coping,CUT_STONE);

  const count=b[6][0].length/2;
  for(let i=0;i<count;i++){
    const wall=facade(m,b,w,i),L=wall.len;
    if(i===4){
      // Party wall on south.
      face(m,0,L,wall.foot,h,brick,B);
      continue
    }
    // Limestone plinth + red brick masonry shell.
    face(m,0,L,wall.foot,.46,plinth,S);
    face(m,0,L,signTop,h,brick,B);

    if(i===5){
      // West frontage directly facing North Lake Street (len = 10.21m).
      const piers=[.22,3.55,6.85,L-.22];
      for(const px of piers)blade(m,px,.44,wall.foot,h,.1,brick,B);
      for(let k=0;k<piers.length-1;k++){
        const l=piers[k]+.22,r=piers[k+1]-.22,g=wall.level((l+r)/2),sill=g+.64;
        face(m,l,r,.46,sill,brick,B);
        if(near)belt(m,l-.06,r+.06,sill-.09,sill,.09,coping,S);
        recess(m,l,r,sill,signBot,-back,coping,S);
        glazing(m,l,r,sill,signBot,back,2,2,0xd6e2e8,IRON_SASH);
        uspsLobbyDisplay(m,l,r,sill,signBot,k!==1)
      }
      // Crisp USPS Navy/White/Red fascia signboard facing Lake Street.
      belt(m,.08,L-.08,signBot,signTop,.16,uspsNavy,ENAMEL);
      face(m,.08,L-.08,signBot+.04,signBot+.12,uspsRed,ENAMEL,.175);
      if(lod<2){
        m.box(L/2,(signBot+signTop)/2+.03,.16,L-.88,.54,.08,uspsWhite,MILK_GLASS);
        uspsEagle(m,1.15,(signBot+signTop)/2+.03,.212,.82);
        lettering(m,'UNITED STATES POST OFFICE',L/2+.42,(signBot+signTop)/2+.03,.214,L-2.45,.215,uspsNavy)
      }
      if(near)signLamps(m,.6,L-.6,signTop+.08);
      bladeSign(m,.52,signTop-.16,uspsNavy,uspsWhite,'USPS',false)
    }else if(i===6){
      // North entry plaza frontage (len = 9.10m) with recessed postal doors & striped awning.
      const doorX=4.55,dl=doorX-1.02,dr=doorX+1.02;
      for(const px of [.22,L-.22])blade(m,px,.44,wall.foot,h,.1,brick,B);
      heroDoors(m,wall,doorX,signBot,uspsNavy,'United States Post Office','441','USPS',uspsNavy,uspsWhite);
      for(const [l,r,po] of [[.44,dl,true],[dr,L-.44,false]]){
        const g=wall.level((l+r)/2),sill=g+.62;
        face(m,l,r,.46,sill,brick,B);
        if(near)belt(m,l-.06,r+.06,sill-.09,sill,.09,coping,S);
        recess(m,l,r,sill,signBot,-back,coping,S);
        glazing(m,l,r,sill,signBot,back,2,2,0xd6e2e8,IRON_SASH);
        uspsLobbyDisplay(m,l,r,sill,signBot,po)
      }
      belt(m,.08,L-.08,signBot,signTop,.16,uspsNavy,ENAMEL);
      face(m,.08,L-.08,signBot+.04,signBot+.12,uspsRed,ENAMEL,.175);
      if(lod<2){
        m.box(L/2,(signBot+signTop)/2+.03,.16,L-1.6,.52,.08,uspsWhite,MILK_GLASS);
        lettering(m,'UNIVERSITY POST OFFICE',L/2,(signBot+signTop)/2+.03,.214,L-2.1,.24,uspsNavy)
      }
      stripedAwning(m,dl-.55,dr+.55,signBot+.04,uspsNavy,uspsWhite,1.15,.54,.24,'U.S. POSTAL SERVICE',uspsWhite)
    }else if(i===7){
      // NW chamfer connecting entry plaza and walkway.
      face(m,0,L,.46,signTop,brick,B);
      belt(m,0,L,signBot,signTop,.14,uspsNavy,ENAMEL);
      face(m,0,L,signBot+.04,signBot+.12,uspsRed,ENAMEL,.155);
      if(lod<2){
        m.panel(L/2,(signBot+signTop)/2+.02,.158,L-.35,.48,uspsWhite,MILK_GLASS);
        lettering(m,'USPS',L/2,(signBot+signTop)/2+.02,.17,L-.5,.26,uspsNavy)
      }
    }else{
      // East/north secondary brick walls with neat rhythmic windows.
      face(m,0,L,.46,signTop,brick,B);
      if(L>3.5&&lod<2){
        const n=Math.max(1,Math.round((L-1.4)/3.6));
        for(let k=0;k<n;k++){
          const x=L*(k+.5)/n;
          glazing(m,x-.8,x+.8,1.12,2.65,.04,2,2,0xbec8cc,IRON_SASH);
          if(near)belt(m,x-.88,x+.88,1.03,1.12,.09,coping,S)
        }
      }
    }
  }
  m.at()
}

/* ============================================================================
 * 3. THE UPS STORE (North Frances St — OSM 102376942, steps south of State St)
 *    - e5 (len 10.50m): East front facing North Frances Street directly
 *    - e2 (len 20.20m): North side facing State St Brats passage
 *    - Authentic UPS Pullman Brown & Gold fascia, sculpted gold shield emblem,
 *      striped awning, projecting blade sign, and glowing packing/mailbox interior.
 * ============================================================================ */
function upsShield(m,x,y,z,scale=1){
  const s=scale;
  const pts=[[0,.36],[.26,.3],[.25,-.06],[.16,-.25],[0,-.36],[-.16,-.25],[-.25,-.06],[-.26,.3]];
  const p=(k,f,d)=>[x+pts[k][0]*s*f,y+pts[k][1]*s*f,z+d];
  for(let i=0;i<pts.length;i++){
    const j=(i+1)%pts.length;
    m.tri([x,y,z],p(i,1,0),p(j,1,0),upsGold,ENAMEL);
    m.tri([x,y,z+.008],p(i,.84,.008),p(j,.84,.008),upsBrown,ENAMEL)
  }
  lettering(m,'UPS',x,y-.02*s,z+.018,.38*s,.18*s,upsGold)
}

function upsInterior(m,l,r,sill,top,boxes){
  const w=r-l,h=top-sill;
  if(w<1.1||h<1.2||m.buildingLod)return;
  const c=(l+r)/2,span=w-.2;
  // Warm interior ceiling lightbar.
  m.panel(c,top-.1,-.22,span*.88,.07,warmLight,MILK_GLASS);
  if(boxes){
    // Stacked kraft shipping boxes + service counter.
    m.panel(c,sill+h*.48,-.38,span*.88,h*.78,0xf6e6c8,MILK_GLASS);
    const barY=sill+.46;
    belt(m,c-span*.45,c+span*.45,barY-.06,barY,-.15,oak,OAK,-.36);
    face(m,c-span*.45,c+span*.45,sill,barY-.06,upsBrown,ENAMEL,-.18);
    // Pyramid of cardboard shipping boxes with kraft tape bands.
    const n=Math.max(2,Math.min(4,Math.floor(span/.55)));
    for(let i=0;i<n;i++){
      const u=c+(i-(n-1)/2)*(span*.76)/n;
      m.box(u,barY+.16,-.26,.34,.3,.2,upsKraft,ENAMEL);
      m.panel(u,barY+.26,-.155,.32,.04,0xe0c89a,ENAMEL);
      if(i%2===0)m.box(u,barY+.42,-.27,.26,.22,.16,shade(upsKraft,1.08),ENAMEL)
    }
  }else{
    // Bronze mailbox bank + shipping & print signage.
    m.panel(c,sill+h*.48,-.38,span*.88,h*.78,0xf5e2be,MILK_GLASS);
    const cols=Math.min(8,Math.max(4,Math.floor(span/.3)));
    for(let row=0;row<4;row++){
      const by=sill+.2+row*.32;
      for(let col=0;col<cols;col++){
        const bx=c+(col-(cols-1)/2)*(span*.82)/cols;
        m.box(bx,by+.12,-.3,.21,.24,.06,brass,BRONZE);
        m.panel(bx,by+.12,-.265,.14,.16,upsBrown,ENAMEL)
      }
    }
  }
}

function upsStore(m,b,w,lod){
  const shopH=4.04,near=!lod,signBot=3.02,signTop=shopH-.04,back=near?-.42:0;
  const upper={wall:[B,0x8e4b3a],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.4,1.6,1.55,.85,{c:2,r:2}),bay(2.8,1.1,1.55,.85,{c:1,r:2})]};
  const drawFrances=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    const doorX=L*.5,dl=doorX-1.02,dr=doorX+1.02;
    for(const px of [.2,L-.2])blade(m,px,.4,foot,top,.12,upsBrown,ENAMEL);
    heroDoors(m,wall,doorX,signBot,upsBrown,'The UPS Store','430','SHIP  PRINT  MAIL',upsBrown,upsGold);
    for(const [l,r,boxes] of [[.4,dl,true],[dr,L-.4,false]]){
      const g=level((l+r)/2),sill=g+.48;
      face(m,l,r,foot,sill,upsBrown,ENAMEL,.04);
      if(near)belt(m,l,r,sill-.06,sill,.09,upsGold,BRONZE);
      recess(m,l,r,sill,signBot,-back,upsBrown,ENAMEL);
      glazing(m,l,r,sill,signBot,back,2,1,0xe2e4dc,IRON_SASH);
      upsInterior(m,l,r,sill,signBot,boxes)
    }
    // Signature UPS Pullman Brown & Gold fascia signboard.
    belt(m,.04,L-.04,signBot,signTop,.16,upsBrown,ENAMEL);
    face(m,.04,L-.04,signBot+.05,signBot+.12,upsGold,MILK_GLASS,.178);
    face(m,.04,L-.04,signTop-.1,signTop-.04,upsGold,MILK_GLASS,.178);
    if(lod<2){
      upsShield(m,1.45,(signBot+signTop)/2,.192,.95);
      lettering(m,'THE UPS STORE',L/2+.48,(signBot+signTop)/2,.195,L-2.8,.38,upsGold)
    }
    stripedAwning(m,.42,L-.42,signBot+.04,upsBrown,upsGold,1.16,.56,.26,'PACKING   SHIPPING   PRINTING',upsGold);
    if(near)signLamps(m,.8,L-.8,signTop+.08);
    bladeSign(m,L-.48,signTop-.12,upsBrown,upsGold,'UPS',false)
  };
  const drawNorth=(m,e,top,level,foot)=>{
    const L=e.len,span=Math.min(7.4,L-.6),l=.36,r=span;
    const g=level((l+r)/2),sill=g+.48;
    // Left (eastern) retail corner bay + right (western) brick side wall.
    blade(m,.18,.36,foot,top,.1,upsBrown,ENAMEL);
    face(m,l,r,foot,sill,upsBrown,ENAMEL,.04);
    recess(m,l,r,sill,signBot,-back,upsBrown,ENAMEL);
    glazing(m,l,r,sill,signBot,back,3,1,0xe2e4dc,IRON_SASH);
    upsInterior(m,l,r,sill,signBot,true);
    belt(m,.04,r+.2,signBot,signTop,.15,upsBrown,ENAMEL);
    face(m,.04,r+.2,signBot+.05,signBot+.12,upsGold,MILK_GLASS,.168);
    if(lod<2){
      upsShield(m,1.15,(signBot+signTop)/2,.182,.82);
      lettering(m,'THE UPS STORE',r*.56,(signBot+signTop)/2,.184,r-2.2,.32,upsGold)
    }
    // Rest of north wall in matching dark brick with tidy windows.
    face(m,r,L,foot,top,0x5a3b30,B);
    if(lod<2)for(let x=r+2.4;x<L-1.2;x+=3.6)glazing(m,x-.75,x+.75,1.1,2.6,.04,2,2,0xbec8cc,IRON_SASH)
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===5?1:e.index===2?2:0,
    zones:[
      [{h:shopH,wall:[B,0x5a3b30],bays:[bay(3.6,1.6,1.5,.9)]},upper],
      [{h:shopH,wall:[B,0x5a3b30],draw:drawFrances},upper],
      [{h:shopH,wall:[B,0x5a3b30],draw:drawNorth},upper],
    ],
    crown:{type:'cornice',tint:limestone,d:.42}
  })
}

export const stateStorefrontModels=new Map([
  [102377604,sevenEleven],
  [102376943,uspsPostOffice],
  [102376942,upsStore],
]);

/* ============================================================================
 * 4. UPGRADED STATE STREET (600–400 BLOCKS) & SIDE-STREET SHOPFRONT SPECS
 *    Every building here is either FREE or already in streetSpecs (zero overlap
 *    with street-finishes.js or dining-doors.mjs budgets).
 * ============================================================================ */
export const stateStorefrontSpecs=[
  // --- 600 BLOCK STATE STREET -----------------------------------------------
  [415152478,{ // 658–664 State St (north side, beside RAYGUN)
    zones:[
      {h:4.3,type:'shop',wall:[ENAMEL,0x214539],unit:6.5,frontEdges:[0,1,2,3,4],
        shops:[
          {name:"PAUL'S BOOK STORE",sign:0x1b382f,awning:[0x1d4d3c,cream],striped:true,header:true,ink:cream,display:'books',lamps:true,
            blade:{text:'BOOKS',bg:0x1b382f,ink:0xf0ca72}},
          {name:'STATE ST COFFEE',sign:0x6e2329,awning:[0x8f282f,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true,
            blade:{text:'COFFEE',bg:0x6e2329,ink:cream,at:'right'}}
        ],belt:limestone,beltDepth:.22},
      {wall:[B,0xa65e4a],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,2.2,1.65,.7,{c:3,frame:0x264439})]}
    ],crown:{type:'cornice',tint:0xd7cbb4,d:.46}}],

  [415152481,{ // 640–650 State St (north side)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x6a4b3d],unit:6.3,frontEdges:[9],
        shops:[
          {name:'BADGER DEN',sign:0x8c1d24,awning:[0xa8222a,cream],striped:true,header:true,ink:cream,display:'gear',lamps:true,
            blade:{text:'BADGERS',bg:0x8c1d24,ink:cream}},
          {name:'NOODLE BAR',sign:0x26292e,awning:[0x2a2d32,0xd89b3c],striped:true,header:true,ink:0xf5d68a,display:'noodles',lamps:true},
          {name:'CAMPUS SCOOPS',sign:0x1f4f5c,awning:[0x1f6b7a,cream],striped:true,header:true,ink:cream,display:'bakery',lamps:true,
            blade:{text:'GELATO',bg:0x1f4f5c,ink:cream,at:'right'}}
        ],belt:0xd5c4a1,beltDepth:.2},
      {wall:[S,0xcdbb9b],sash:W,sill:0x4b3b32,lintel:0x4b3b32,bays:[bay(3.4,1.65,1.5,.85,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x43332c,d:.48}}],

  [102378263,{ // 631–635 State St (south side)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x4c3a33],unit:5.2,
        shops:[
          {name:'FASHION SALON',sign:0x231f1f,ink:0xe85a4f,awning:[0x2a2526,0xd9453a],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'SALON',bg:0x231f1f,ink:0xf5e8d0}},
          {name:'STUDS',sign:0x1d1d1f,awning:[0x23252a,cream],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'STUDS',bg:0x1d1d1f,ink:0xf0ca72,at:'right'}}
        ],belt:0xd1c19f},
      {wall:[B,0xb18f6a],pier:.12,sash:W,sill:0xcdbb98,lintel:0xd8c8a8,bays:[bay(4.2,2.7,1.8,.75,{c:3})]}
    ],crown:{type:'cornice',tint:0x9e825d,d:.44}}],

  [886357871,{ // 623–625 State St (south side)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x4c3a33],unit:6.1,
        shops:[
          {name:'ESPRESSO ROYALE',sign:0x20382e,awning:[0x224a3a,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true,
            blade:{text:'ESPRESSO',bg:0x20382e,ink:0xf2d48c}},
          {name:'BADGER PIZZA',sign:0x7c2520,awning:[0x9e2c24,cream],striped:true,header:true,ink:cream,display:'noodles',lamps:true,
            blade:{text:'PIZZA',bg:0x7c2520,ink:cream,at:'right'}}
        ],belt:0xd4c3a1},
      {wall:[B,0xb8956b],sash:W,sill:0xcdbb98,lintel:0xd5c5a3,bays:[bay(4,2.6,1.6,.85,{c:3})]}
    ],crown:{type:'cornice',tint:0x9a7e5a,d:.46}}],

  [886357870,{ // 615 State St (south side, immediately beside State Street Brats)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x4f3932],unit:6.0,frontEdges:[1,5],
        shops:[
          {name:'MEDITERRANEAN CAFE',sign:0x1b4c54,awning:[0x1c5c66,cream],striped:true,header:true,ink:0xf7ecd6,display:'cafe',lamps:true,
            blade:{text:'MED CAFE',bg:0x1b4c54,ink:0xf4d284}}
        ],belt:limestone,beltDepth:.22},
      {wall:[B,0x9d533c],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.3,1.5,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x573b30,d:.44}}],

  [245018516,{ // 608 State St (north side, corner of N Frances St)
    zones:[
      {h:4.6,type:'shop',wall:[S,0xc8bba2],unit:8.0,frontEdges:[2],
        shops:[
          {name:'BADGER GEAR',sign:0x9c1822,awning:[0xc21e28,cream],striped:true,header:true,ink:cream,display:'gear',lamps:true,
            blade:{text:'BADGERS',bg:0x9c1822,ink:cream,at:'right'}}
        ]}
    ],crown:{type:'cornice',tint:limestone,d:.42}}],

  // --- 500 BLOCK STATE STREET -----------------------------------------------
  [1304263832,{ // 524 State St — Whiskey Jacks Saloon (upgraded with blade & lamps)
    zones:[
      {h:4,type:'shop',wall:[ENAMEL,0x28282a],unit:9,
        shops:[
          {name:'WHISKEY JACKS SALOON',sign:0x161617,ink:0xf0c96e,display:'cafe',lamps:true,
            blade:{text:'SALOON',bg:0x221d1a,ink:0xf0c96e}},
          {name:'STATE ST TAVERN',sign:0x1d1d1f,awning:[0x2a2626,0x942c24],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:0x8c775c},
      {wall:[B,0xa9563a],sash:W,bays:[bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae}),bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae})]}
    ],crown:{type:'cornice',tint:0x6b5a45,d:.55}}],

  [1304263833,{ // 548 State St (north side, real Qdoba Mexican Eats address)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x49372f],unit:9.0,frontEdges:[3],
        shops:[
          {name:'QDOBA MEXICAN EATS',sign:0x232426,ink:0xf49828,awning:[0xd95f1e,0x2b2826],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'QDOBA',bg:0x232426,ink:0xf49828}}
        ],belt:limestone,beltDepth:.2},
      {wall:[B,0xb68d65],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.4,1.55,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x574336,d:.44}}],

  [1395332551,{ // 545–555 State St (south side)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x55382f],unit:5.2,
        shops:[
          {name:'MOCHI GIFTS',sign:0x263b33,awning:[0x206855,cream],striped:true,header:true,ink:cream,display:'boutique',lamps:true,
            blade:{text:'GIFTS',bg:0x263b33,ink:cream}},
          {name:'STATE ST TEA',sign:0x204d43,awning:[0x1e6a55,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true},
          {name:"JIMMY JOHN'S",sign:0x261f1e,ink:0xf2f0e8,awning:[0xb82428,0x1f1e20],striped:true,header:true,display:'bakery',lamps:true,
            blade:{text:'SUBS',bg:0xb82428,ink:cream,at:'right'}}
        ],belt:0xc9b694},
      {wall:[B,0x7d5a45],sash:W,sill:0xc3b190,lintel:0xc9b796,bays:[bay(4,2.3,1.75,.7,{c:3}),bay(2.7,1.1,1.6)]}
    ],crown:{type:'cornice',tint:0x4c3a30,d:.75}}],

  [265142744,{ // 533 State St — Taste of Sichuan
    zones:[
      {h:4.2,type:'shop',wall:[S,0xcfcac0],unit:7.4,
        shops:[
          {name:'TASTE OF SICHUAN',sign:0x1f1f21,ink:0xf0c96d,awning:[0x8c2026,0x222224],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'SICHUAN',bg:0x8c2026,ink:0xf5e8c8}},
          {name:'STATE ST RAMEN',sign:0x242426,awning:[0x26282a,cream],striped:true,header:true,display:'noodles',lamps:true}
        ],belt:0xd5cfc2},
      {wall:[S,0xdedad0],bays:[{p:6.4,w:4.6,h:2.25,y:.1,c:4,depth:.8,strip:[B,0xa4543a],balcony:{d:1.3,w:5.8,tint:0xd5d1c6,rail:'panel'}}]}
    ],crown:{type:'coping',tint:0xcfcac0}}],

  [265142745,{ // 515–525 State St (south side)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x4d3a31],unit:4.6,
        shops:[
          {name:"CHEN'S NOODLES",sign:0x7a2027,awning:[0x96272e,cream],striped:true,header:true,ink:cream,display:'noodles',lamps:true,
            blade:{text:'NOODLES',bg:0x7a2027,ink:cream}},
          {name:'STATE ST BOOKS',sign:0x283a34,awning:[0x264b3e,cream],striped:true,header:true,ink:cream,display:'books',lamps:true},
          {name:'PUFFIN',sign:0x1e3353,awning:[0x264470,cream],striped:true,header:true,ink:cream,display:'boutique',lamps:true,
            blade:{text:'PUFFIN',bg:0x1e3353,ink:cream,at:'right'}}
        ],belt:0xcbb996},
      {wall:[B,0x8c6a50],sash:W,sill:0xcabb9b,lintel:0xd5c6a8,bays:[bay(3.9,2.3,1.75,.7,{c:3})]}
    ],crown:{type:'cornice',tint:0xc7b595,d:.46}}],

  [265142748,{ // 507 State St (south side, between Chen's and Grocery)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x5e4337],unit:4.9,frontEdges:[3],
        shops:[
          {name:'SUNROOM CAFE',sign:0x2a453b,ink:0xf5e5be,awning:[0x2b5949,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'CAFE',bg:0x2a453b,ink:0xf5e5be}}
        ],belt:limestone},
      {wall:[B,0xc49c6e],sash:W,sill:limestone,bays:[bay(2.4,1.2,1.3,.7,{c:2})]}
    ],crown:{type:'cornice',tint:0x6d5240,d:.4}}],

  [425410613,{ // 502 State St (north side, approaching Gilman St)
    zones:[
      {h:3.9,type:'shop',wall:[B,0x583c34],unit:4.8,frontEdges:[0],
        shops:[
          {name:'STATE ST BAKERY',sign:0x6d2632,awning:[0x8c2e3e,cream],striped:true,header:true,ink:cream,display:'bakery',lamps:true,
            blade:{text:'BAKERY',bg:0x6d2632,ink:cream}},
          {name:'BUBBLE TEA',sign:0x224b52,awning:[0x236470,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true}
        ],belt:limestone},
      {wall:[B,0xb67b56],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.45,1.2,.6,{c:2})]}
    ],crown:{type:'cornice',tint:0xcab998,d:.42}}],

  [868538168,{ // 500 State St limestone corner at Gilman St
    zones:[
      {h:4.3,type:'shop',wall:[S,0xd3c6ab],unit:5.2,post:1.0,
        shops:[
          {name:'GILMAN CAFE',sign:0x1f3d6b,awning:[0x244a85,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true,
            blade:{text:'CAFE',bg:0x1f3d6b,ink:cream}},
          {name:'BADGER BOOKS',sign:0x1f3d6b,awning:[0x244a85,cream],striped:true,header:true,ink:cream,display:'books',lamps:true},
          {name:'STATE ST ROASTERS',sign:0x2a2b2d,awning:[0x2b2d30,0xc89a4e],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:0xe0d5bd,beltDepth:.22},
      {wall:[S,0xd8ccb2],sash:I,bays:[bay(2.6,1.15,2,.7,{frame:0xe6dcc5})]}
    ],crown:{type:'cornice',tint:0xdacdb2,d:.5}}],

  // --- 400 BLOCK STATE STREET -----------------------------------------------
  [420979672,{ // 451 State St (south side, immediately east of SEE)
    zones:[
      {h:4.1,type:'shop',wall:[S,0xe4e2dc],unit:6.6,
        shops:[
          {name:'STATE ST BOOKSHOP',sign:0x1d3557,ink:cream,awning:[0x1f3d66,cream],striped:true,header:true,display:'books',lamps:true,
            blade:{text:'BOOKS',bg:0x1d3557,ink:cream}},
          {name:'ARTISAN ROASTERS',sign:0x3b2820,ink:0xf4d694,awning:[0x523426,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'COFFEE',bg:0x3b2820,ink:0xf4d694,at:'right'}}
        ],belt:0x3b3835,beltDepth:.18},
      {wall:[S,0xe9e8e4],sash:W,sill:0x2a2a2b,lintel:0x353538,bays:[bay(3.2,1.15,1.9,.6,{frame:0x2b2c2e})]}
    ],crown:{type:'cornice',tint:0x33302e,d:.6}}],

  [1421401863,{ // 443 State St (south side — Sacred Feather & August)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x6d382c],unit:6.1,
        shops:[
          {name:'SACRED FEATHER',sign:0x213547,ink:0xf2d492,awning:[0x25435c,cream],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'HATS',bg:0x213547,ink:0xf2d492}},
          {name:'AUGUST',sign:0x212123,ink:cream,awning:[0x2b4d3e,cream],striped:true,header:true,display:'gear',lamps:true,
            blade:{text:'AUGUST',bg:0x212123,ink:cream,at:'right'}}
        ],belt:0xcfc0a0,beltDepth:.2},
      {wall:[B,0x8b4d3b],sash:W,sill:0xc9b896,lintel:0xd4c3a1,bays:[bay(3,1.25,1.75,.7)]}
    ],crown:{type:'cornice',tint:0xc9b896,d:.46}}],

  [420979671,{ // 435 State St (south side — Good Style Shop)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x553b31],unit:6.4,frontEdges:[0,1,2,3],
        shops:[
          {name:'GOOD STYLE SHOP',sign:0x2a2623,ink:0xf2c86b,awning:[0x9e6324,0x2a2623],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'VINTAGE',bg:0x2a2623,ink:0xf2c86b}}
        ],belt:limestone},
      {wall:[B,0x9e6549],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.3,1.5,1.65,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x6e5442,d:.46}}],

  [102311170,{ // 425 State St (south side — State St Noodles & Tea)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x4a3830],unit:5.6,frontEdges:[4],
        shops:[
          {name:'STATE ST NOODLES',sign:0x1b4d3e,ink:0xf6ecd8,awning:[0x1f624e,cream],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'NOODLES',bg:0x1b4d3e,ink:0xf4d284}}
        ],belt:limestone},
      {wall:[B,0x8c513e],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.7,1.25,1.65,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc6b492,d:.46}}],

  [875584153,{ // 434 State St (north side — Culture Collectives upgraded)
    zones:[
      {h:3.6,type:'shop',wall:[S,0xb9b0a0],unit:6.2,
        shops:[
          {name:'CULTURE COLLECTIVES',sign:0x1c1c1e,ink:cream,awning:[0x222226,0xc89a4e],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'CULTURE',bg:0x1c1c1e,ink:0xf0c96d}},
          {name:'MADISON ART SHOP',sign:0x362426,ink:cream,awning:[0x6e2830,cream],striped:true,header:true,display:'books',lamps:true}
        ],belt:0xc9bda6},
      {wall:[B,0xcda56c],sill:limestone,bays:[bay(4.6,2.7,1.8,.5,{c:3,r:2})]}
    ],crown:{type:'cornice',tint:0xb18f60,d:.42}}],

  [875584152,{ // 426 State St (north side — State St Vinyl & Creamery)
    zones:[
      {h:4.0,type:'shop',wall:[B,0x5a3832],unit:4.6,frontEdges:[4,6],
        shops:[
          {name:'STATE ST VINYL',sign:0x6b202a,ink:cream,awning:[0x8c2836,cream],striped:true,header:true,display:'books',lamps:true,
            blade:{text:'VINYL',bg:0x6b202a,ink:cream}}
        ],belt:limestone},
      {wall:[B,0xa65c45],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.5,1.15,1.6,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xd2c3a4,d:.42}}],

  // --- SIDE STREETS: W GILMAN ST & W GORHAM ST ------------------------------
  [102381304,{ // Riley's Wines of the World (corner of W Gorham St & N Broom St)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x52342c],unit:7.0,frontEdges:[1,2],
        shops:[
          {name:"RILEY'S WINES",sign:0x5e1c24,ink:0xf4d898,awning:[0x6e202a,cream],striped:true,header:true,display:'wine',lamps:true,
            blade:{text:'WINES',bg:0x5e1c24,ink:0xf4d898}},
          {name:'SPIRITS AND CRAFT BEER',sign:0x232528,ink:cream,awning:[0x2a2d32,0x8c2830],striped:true,header:true,display:'wine',lamps:true},
          {name:'WORLD CELLAR',sign:0x5e1c24,ink:0xf4d898,awning:[0x6e202a,cream],striped:true,header:true,display:'wine',lamps:true}
        ],belt:limestone,beltDepth:.22},
      {wall:[B,0x944d39],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,1.75,1.55,.85,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc8b896,d:.48}}],

  [102381306,{ // Haven (W Gilman St)
    zones:[
      {h:3.9,type:'shop',wall:[B,0x49544c],unit:6.4,frontEdges:[4],
        shops:[
          {name:'HAVEN',sign:0x273f36,ink:cream,awning:[0x315447,cream],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'HAVEN',bg:0x273f36,ink:cream}}
        ],belt:limestone},
      {wall:[B,0xb69974],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.4,1.45,.7,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x4e4842,d:.38}}],

  [420979670,{ // W Gorham St (just off 400 block State St)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x4e3c34],unit:6.2,frontEdges:[0,4],
        shops:[
          {name:'GORHAM COFFEE',sign:0x243b34,ink:0xf2d99c,awning:[0x2a4d42,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'COFFEE',bg:0x243b34,ink:0xf2d99c}},
          {name:'CAMPUS PRINT',sign:0x1f3658,ink:cream,awning:[0x244470,cream],striped:true,header:true,display:'books',lamps:true},
          {name:'GORHAM DELI',sign:0x6b2824,ink:cream,awning:[0x8c322c,cream],striped:true,header:true,display:'bakery',lamps:true}
        ],belt:limestone,beltDepth:.2},
      {wall:[B,0x8d523e],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.4,1.65,1.6,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc9b896,d:.44}}],

  [320463894,{ // W Gorham St retail across from Riley's
    zones:[
      {h:4.2,type:'shop',wall:[S,0x635b52],unit:6.5,frontEdges:[1,6],
        shops:[
          {name:'GORHAM MARKET',sign:0x224236,ink:cream,awning:[0x265442,cream],striped:true,header:true,display:'bakery',lamps:true,
            blade:{text:'MARKET',bg:0x224236,ink:cream}},
          {name:'SIDE STREET CAFE',sign:0x2b2928,ink:0xf0c96d,awning:[0x363432,0xc89a4e],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:limestone},
      {wall:[B,0xa66c4c],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,1.8,1.6,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc9ba9a,d:.44}}]
];
