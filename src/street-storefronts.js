// Authentic UW–Madison State Street (600–400 blocks) & side-street
// storefronts: 7-Eleven (673 State), Target (610 State), The Towers on State /
// Buckner (502 N Frances / 604 State), USPS Post Office (441 N Lake), The UPS
// Store (N Frances), plus upgraded 600–400 block shopfronts. Uses existing
// Batch tile IDs for 100% WebGPU + WebGL 2 parity and strict LOD falloff.
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps,MIN_AWNING_CLEARANCE} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,threshold} from './landmark-corridor-kit.js';
import {STREET_BRICK,CUT_STONE,GRANITE,ENAMEL,GLASS,IRON_SASH,PAINTED_SASH,BRONZE,OAK,MILK_GLASS,PANELS} from './landmark-surfaces.js';
import {state600BlockModels,polishSevenEleven,polishTarget} from './state-600-block.js';
import {state500Models,verticalBlade} from './state-500-block.js';
import {state400Models} from './state-400-block.js';

const B=STREET_BRICK,S=CUT_STONE,G=GRANITE,W=PAINTED_SASH,I=IRON_SASH,P=PANELS;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

// Shared architectural palette
const cream=0xf5eee0,limestone=0xd6cab0,stone=0xcabca0;
const ink=0x232528,charcoal=0x32363b,oak=0x82593a,brass=0xb88c48;
const warmLight=0xffe4ad,coolLight=0xeef5ff;

// Brand palettes
const sevenGreen=0x006a4e,sevenOrange=0xe86a20,sevenRed=0xcf242b,sevenWhite=0xf6f4ee;
const targetRed=0xcc0000,targetWhite=0xf8f6f2;
const uspsNavy=0x1b365d,uspsRed=0xc82333,uspsWhite=0xf4f2eb;
const upsBrown=0x351c15,upsGold=0xf2ad18;

// Striped fabric awning helper for bespoke storefronts. Enforces strict
// pedestrian clearance (>= grade + 2.65 m) and never overlaps the fascia sign.
function stripedAwning(m,l,r,y,c1,c2,depth=.9,drop=.36,hem=.2,text='',inkColor=cream,audit=null){
  if(r-l<1.2)return;
  const grade=audit?.grade??0;
  const minMount=grade+MIN_AWNING_CLEARANCE+drop+hem;
  const maxMount=audit?.signBottom!=null?audit.signBottom-.04:Infinity;
  const mount=Math.max(y,minMount);
  if(mount>maxMount)return;
  if(audit&&m.awnings){
    const [wx,,wz]=m.point((l+r)/2,0,0);
    m.awnings.push({...audit,x:wx,z:wz,awningTop:mount,awningBottom:mount-drop-hem})
  }
  const at=(x,k)=>[x,mount-drop*k,.04+(depth-.04)*k];
  const n=m.buildingLod<2?Math.max(4,Math.min(16,Math.round((r-l)/.34))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=i%2?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!text)face(m,a,b,mount-drop-hem,mount-drop,shade(col,.92),ENAMEL,depth)
  }
  if(text){
    face(m,l,r,mount-drop-hem,mount-drop,c1,ENAMEL,depth);
    lettering(m,text,(l+r)/2,mount-drop-hem/2,depth+.025,(r-l)*.84,.13,inkColor)
  }
  if(m.buildingLod)return;
  for(const [x,s] of [[l,1],[r,-1]]){
    const p=at(x,0),q=at(x,1),c=[x,mount-drop,.04];
    if(s>0)m.tri(c,q,p,shade(c1,.82),ENAMEL);else m.tri(q,c,p,shade(c1,.82),ENAMEL)
  }
}

// Restrained interior window trim inside the -0.44..0 display recess. Keeps the
// recessed reflective glazing 100% open while adding transom bars & warm glow.
function bayTrim(m,l,r,sill,top,lightColor=warmLight,frameColor=ink,sillColor=oak){
  const w=r-l,h=top-sill;
  if(w<1.1||h<1.2||m.buildingLod)return;
  const c=(l+r)/2,span=w-.12;
  m.panel(c,top-.075,-.33,span*.88,.042,lightColor,MILK_GLASS);
  belt(m,c-span/2,c+span/2,sill,sill+.045,-.22,sillColor,sillColor===oak?OAK:ENAMEL,-.42);
  if(h>1.95)m.box(c,top-.52,-.4,span,.044,.055,frameColor,ENAMEL)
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
    const ty=(g+2.36+top)/2,th=Math.min(.2,(top-g-2.36)*.48);
    if(transomText==='OPEN 24 HRS'&&m.buildingLod<2){
      lettering(m,'OPEN',u-.52,ty,d+.068,.56,th,transomInk);
      address(m,'24',u-.02,ty,d+.068,th*1.08,transomInk);
      lettering(m,'HRS',u+.46,ty,d+.068,.46,th,transomInk)
    }else if(transomText&&m.buildingLod<2){
      lettering(m,transomText,u,ty,d+.068,1.76,th,transomInk)
    }
  }
  for(const x of [l,r])blade(m,x,.085,wall.foot,top,.08,frameColor,ENAMEL,d);
  if(near&&num)address(m,num,u,g+2.28,d+.08,.125,cream)
}

/* ============================================================================
 * 1. 7-ELEVEN (673 State St — OSM 102377604, SW corner of State & N Lake St)
 *    - Clean urban masonry + dark granite stallriser + deep recessed glass
 *      (real reflections + parallax retail interior, zero toy props).
 *    - Crisp dark architectural fascia with slim signature orange/green/red
 *      accent stripes, backlit 7-ELEVEN cabinet, and corner blade sign.
 * ============================================================================ */
function sevenEmblem(m,x,y,z,scale=1){
  const s=scale;
  m.panel(x-.04*s,y+.31*s,z,.54*s,.14*s,sevenOrange,ENAMEL);
  m.quad(
    [x-.12*s,y-.35*s,z],[x+.09*s,y-.35*s,z],
    [x+.25*s,y+.26*s,z],[x+.07*s,y+.26*s,z],
    sevenRed,ENAMEL
  );
  m.panel(x+.04*s,y+.02*s,z+.006,.62*s,.14*s,sevenWhite,MILK_GLASS);
  lettering(m,'ELEVEN',x+.04*s,y+.02*s,z+.014,.58*s,.105*s,sevenGreen)
}

function sevenFascia(m,l,r,bot,top,signCenter,signWidth){
  const mid=(bot+top)/2,h=top-bot;
  // Architectural dark charcoal-green aluminum fascia box with slim tri-stripe wrap.
  belt(m,l,r,bot,top,.13,0x1d2b26,ENAMEL);
  face(m,l,r,top-h*.18,top-h*.07,sevenOrange,ENAMEL,.145);
  face(m,l,r,bot+h*.26,top-h*.24,sevenGreen,ENAMEL,.145);
  face(m,l,r,bot+h*.07,bot+h*.19,sevenRed,ENAMEL,.145);
  if(m.buildingLod===2)return;
  if(signWidth>2){
    const sl=signCenter-signWidth/2;
    m.box(signCenter,mid,.14,signWidth,h*.82,.11,0x232928,ENAMEL);
    m.panel(signCenter,mid,.202,signWidth-.12,h*.7,sevenWhite,MILK_GLASS);
    sevenEmblem(m,sl+.68,mid,.215,.78);
    lettering(m,'ELEVEN',signCenter+.4,mid,.217,signWidth-1.5,h*.38,sevenGreen);
    if(!m.buildingLod){
      for(const y of [bot+.1,top-.1])m.panel(signCenter,y,.206,signWidth-.1,.024,sevenOrange,ENAMEL)
    }
  }
}

function sevenCornerBlade(m,x,y0,y1){
  if(m.buildingLod===2)return;
  const mid=(y0+y1)/2,h=y1-y0,d=.9,w=.14;
  for(const y of [y0+.2,y1-.2])m.box(x,y,.48,.05,.05,.94,ink,ENAMEL);
  m.box(x,mid,.52,w,h,d,0x1c2c26,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.52);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,mid,w/2+.008,d-.1,h-.1,sevenWhite,MILK_GLASS);
    m.panel(0,y1-.13,w/2+.014,d-.1,.1,sevenOrange,ENAMEL);
    m.panel(0,y0+.13,w/2+.014,d-.1,.1,sevenRed,ENAMEL);
    sevenEmblem(m,0,mid,.088,.68)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

function sevenEleven(m,b,w,lod){
  const shopH=4.26,near=!lod,signBot=3.26,signTop=shopH-.04,back=near?-.44:0;
  const upper={wall:[B,0xcab897],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.6,2.1,1.55,.85,{c:2,r:2}),bay(3.2,1.4,1.55,.85,{c:2,r:2})]};
  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    const doorX=4.65,dl=doorX-1.02,dr=doorX+1.02;
    const bays=[[.38,dl],[dr,10.05],[10.42,L-.38]];
    for(const px of [.19,10.23,L-.19])blade(m,px,.38,foot,signBot,.13,0x343a38,G);
    heroDoors(m,wall,doorX,signBot,0x242c2a,'7-Eleven','673','OPEN 24 HRS',0x183c31,sevenWhite);
    for(const [l,r] of bays){
      const g=level((l+r)/2),sill=g+.42;
      face(m,l,r,foot,sill,0x2d3231,G,.04);
      if(near)belt(m,l,r,sill-.06,sill,.08,0x494f4d,G);
      recess(m,l,r,sill,signBot,-back,0x242928,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.45)),1,0xb7c6cb,IRON_SASH);
      bayTrim(m,l,r,sill,signBot,coolLight,ink,0x3a3e40)
    }
    sevenFascia(m,.02,L-.02,signBot,signTop,8.0,4.5);
    sevenCornerBlade(m,L-.28,3.26,4.68);
    polishSevenEleven(m,e,signBot,'state')
  };
  const drawLake=(m,e,top,level,foot)=>{
    const L=e.len;
    const piers=[.19,6.2,12.2,18.0,L-.19];
    for(const px of piers)blade(m,px,.38,foot,signBot,.13,0x343a38,G);
    for(let i=0;i<piers.length-1;i++){
      const l=piers[i]+.19,r=piers[i+1]-.19,g=level((l+r)/2),sill=g+.46;
      face(m,l,r,foot,sill,0x2d3231,G,.04);
      if(near)belt(m,l,r,sill-.06,sill,.08,0x494f4d,G);
      recess(m,l,r,sill,signBot,-back,0x242928,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.55)),1,0xb7c6cb,IRON_SASH);
      if(i<3)bayTrim(m,l,r,sill,signBot,coolLight,ink,0x3a3e40)
    }
    sevenFascia(m,.02,L-.02,signBot,signTop,6.2,4.2);
    polishSevenEleven(m,e,signBot,'lake')
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:e.index===0?2:0,
    zones:[
      [{h:shopH,wall:[G,0x4d5451]},upper],
      [{h:shopH,wall:[G,0x4d5451],draw:drawState},upper],
      [{h:shopH,wall:[G,0x4d5451],draw:drawLake},upper],
    ],
    crown:{type:'cornice',tint:limestone,d:.44}
  })
}

/* ============================================================================
 * 2. TARGET ON STATE STREET (610 State St — OSM 245018516)
 *    - North side of 600 block, directly across from State Street Brats (603)
 *      and immediately west of The Towers on State (502 N Frances / 604 State).
 *    - Small-format urban Target: dark charcoal brick & granite piers, full-
 *      height glass curtain storefront, recessed double entry doors ("610"),
 *      matte charcoal fascia with sculpted 3D red bullseye + white TARGET sign,
 *      and double-sided projecting Target bullseye blade sign.
 * ============================================================================ */
function targetBullseye(m,x,y,z,r=.35,segs=24){
  // Outer red ring, backlit crisp white ring, and vivid red center disc.
  const n=m.buildingLod?12:segs;
  const rMid=r*.66,rIn=r*.36;
  const pt=(rad,a,dz)=>[x+Math.cos(a)*rad,y+Math.sin(a)*rad,z+dz];
  for(let i=0;i<n;i++){
    const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;
    // Subtle backlit white halo disc behind the bullseye.
    m.tri([x,y,z-.006],pt(r*1.08,a0,-.006),pt(r*1.08,a1,-.006),targetWhite,MILK_GLASS);
    // Outer vivid red ring.
    m.quad(pt(rMid,a0,.003),pt(r,a0,.003),pt(r,a1,.003),pt(rMid,a1,.003),targetRed,ENAMEL);
    // Middle crisp backlit white ring.
    m.quad(pt(rIn,a0,.005),pt(rMid,a0,.005),pt(rMid,a1,.005),pt(rIn,a1,.005),targetWhite,MILK_GLASS);
    // Inner vivid red bullseye center disc.
    m.tri([x,y,z+.008],pt(rIn,a0,.008),pt(rIn,a1,.008),targetRed,ENAMEL)
  }
}

function targetBlade(m,x,y){
  if(m.buildingLod===2)return;
  const w=.12,h=.82,d=.84;
  for(const dy of [-.28,.28])m.box(x,y+dy,.48,.05,.05,.92,ink,ENAMEL);
  m.box(x,y,.54,w,h,d,0x242629,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.54);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,y,w/2+.008,d-.08,h-.08,targetWhite,MILK_GLASS);
    targetBullseye(m,0,y,w/2+.016,.29,18)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

function targetStateStreet(m,b,w,lod){
  m.buildingLod=lod;
  const h=b[4],near=!lod,back=near?-.44:0;
  const brick=0x463d39,graniteBase=0x2d3033,fasciaBg=0x222528,coping=0xd8d1c4;
  const signBot=3.32,signTop=h-.2;
  m.at().flat(b[6],b[3]+h,0x6e6c68,10,4);
  course(m,b[6][0],b[3]+signTop,b[3]+h+.08,.18,coping,CUT_STONE);

  const count=b[6][0].length/2;
  for(let i=0;i<count;i++){
    const wall=facade(m,b,w,i),L=wall.len;
    if(i===1||i===5){
      // Party walls abutting The Towers (east) and 620 State (west).
      face(m,0,L,wall.foot,h,brick,B);
      continue
    }
    if(i===2){
      // Main State Street front (len = 8.00 m, facing State Street Brats).
      const doorX=2.45,dl=doorX-1.02,dr=doorX+1.02;
      for(const px of [.22,L-.22])blade(m,px,.44,wall.foot,signBot,.14,brick,B);
      heroDoors(m,wall,doorX,signBot,ink,'Target','610','',targetRed,targetWhite);
      // Wide floor-to-ceiling display glazing right of entrance + narrow left return.
      for(const [l,r] of [[.44,dl],[dr,L-.44]]){
        if(r-l<.35)continue;
        const g=wall.level((l+r)/2),sill=g+.32;
        face(m,l,r,wall.foot,sill,graniteBase,G,.04);
        if(near)belt(m,l,r,sill-.05,sill,.08,0x494d50,G);
        recess(m,l,r,sill,signBot,-back,ink,ENAMEL);
        glazing(m,l,r,sill,signBot,back,Math.max(1,Math.round((r-l)/1.45)),1,0xc6d3d8,IRON_SASH);
        bayTrim(m,l,r,sill,signBot,warmLight,ink,0x3a3e42)
      }
      // Clean dark modern fascia with sculpted 3D Target bullseye & crisp lettering.
      belt(m,.04,L-.04,signBot,signTop,.15,fasciaBg,ENAMEL);
      face(m,.04,L-.04,signBot+.04,signBot+.095,targetRed,ENAMEL,.165);
      if(lod<2){
        const mid=(signBot+signTop)/2+.03;
        targetBullseye(m,2.42,mid,.175,.34,24);
        lettering(m,'TARGET',5.12,mid,.175,3.5,.38,targetWhite)
      }
      if(near)signLamps(m,.65,L-.65,signTop-.04);
      targetBlade(m,L-.32,(signBot+signTop)/2+.02);
      polishTarget(m,L,signBot,signTop)
    }else if(i===3||i===4){
      // Recessed west corner vestibule return beside 620 State.
      const g=wall.level(L/2),sill=g+.32;
      face(m,0,L,wall.foot,sill,graniteBase,G,.03);
      recess(m,0,L,sill,signBot,near?.32:0,ink,ENAMEL);
      glazing(m,0,L,sill,signBot,near?-.32:0,1,1,0xc2ced4,IRON_SASH);
      belt(m,0,L,signBot,signTop,.12,fasciaBg,ENAMEL);
      face(m,0,L,signBot+.04,signBot+.095,targetRed,ENAMEL,.135)
    }else{
      // Rear alley wall (north).
      face(m,0,L,wall.foot,h,brick,B);
      if(lod<2&&L>4)glazing(m,2,L-2,1.4,2.8,.04,3,1,0x8c969c,IRON_SASH)
    }
  }
  m.at()
}

/* ============================================================================
 * 3. THE TOWERS ON STATE / BUCKNER (502 N Frances St / 604 State St — OSM 102316970)
 *    - 11-story / 29.08 m mid-century student housing high-rise at the NW
 *      corner of State Street & N Frances St, directly east of Target (610)
 *      and across State Street from State Street Brats & Frances Plaza.
 *    - Ground/podium retail: Urban Outfitters (604 State St) + corner retail
 *      + 502 N Frances residential lobby with cantilevered canopy.
 *    - Upper 9 residential floors: warm russet brick piers, precast concrete
 *      spandrel ribbons, dark window bands, and cantilevered corner balconies.
 * ============================================================================ */
function towersCanopy(m,l,r,y,depth=1.18,bg=0x222528,trim=0xd6cec0){
  if(m.buildingLod===2||r-l<1.2)return;
  const cx=(l+r)/2,w=r-l;
  m.box(cx,y,depth/2+.02,w,.16,depth,bg,ENAMEL);
  m.panel(cx,y,depth+.026,w-.04,.045,trim,ENAMEL);
  if(!m.buildingLod){
    for(const sx of [l+.35,r-.35]){
      m.tube([sx,y+.07,depth*.72],[sx,y+.58,.04],.022,.022,0x2a2e32,4,ENAMEL)
    }
    m.panel(cx,y-.086,depth*.5,w*.68,.06,warmLight,MILK_GLASS)
  }
}

function towersCornerSign(m,x,y0,y1){
  if(m.buildingLod===2)return;
  const mid=(y0+y1)/2,h=y1-y0,w=.22,d=.92;
  for(const y of [y0+.45,y1-.45])m.box(x,y,.48,.07,.07,.96,ink,ENAMEL);
  m.box(x,mid,.54,w,h,d,0x8f222c,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.54);
  const chars=[...'TOWERS'];
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,mid,w/2+.008,d-.14,h-.16,0xb52a36,MILK_GLASS);
    chars.forEach((ch,idx)=>lettering(m,ch,0,y1-.48-idx*((h-.96)/(chars.length-1)),w/2+.018,.52,.36,cream))
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

function theTowersOnState(m,b,w,lod){
  const podH=5.65,near=!lod,back=near?-.44:0;
  const signBot=3.92,signTop=podH-.28;
  const brick=0x7f4f3f,darkBrick=0x563930,limestonePier=0xcfc5b2,panelDark=0x383d42;
  const balc={d:1.22,w:3.15,rail:'picket',tint:0x2c3035,slab:0xcbc2b0,up:true};

  // State Street main front (edges 1, 3, 5) — 9 stories above 5.65 m podium.
  const upperMain={
    wall:[B,brick],pier:.26,strip:[P,panelDark],n:9,sash:I,sill:limestonePier,
    bays:[bay(3.6,2.35,1.58,.78,{c:3}),bay(2.8,1.55,1.58,.78,{c:2})]
  };
  const upperCorner={
    wall:[B,brick],pier:.26,strip:[P,panelDark],n:9,sash:I,sill:limestonePier,
    bays:[bay(3.6,2.35,1.58,.78,{c:3}),bay(3.6,2.15,2.08,.12,{c:2,balcony:balc})]
  };
  const upperSide={
    wall:[B,brick],pier:.22,strip:[P,panelDark],n:9,sash:I,sill:limestonePier,
    bays:[bay(3.4,1.95,1.55,.8,{c:2}),bay(2.6,1.2,1.55,.8,{c:1})]
  };

  // Edge 3 (len = 17.80 m): 604 State St — Urban Outfitters flagship retail podium.
  const drawUrban=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    const doorX=L*.5,dl=doorX-1.08,dr=doorX+1.08;
    for(const px of [.28,L-.28])blade(m,px,.52,foot,signTop,.16,limestonePier,S);
    for(const px of [5.9,L-5.9])blade(m,px,.52,foot,signBot,.16,limestonePier,S);
    heroDoors(m,wall,doorX,signBot,ink,'Urban Outfitters','604','',0x1b1d20,cream);
    for(const [l,r] of [[.54,5.64],[6.16,dl],[dr,L-6.16],[L-5.64,L-.54]]){
      if(r-l<.5)continue;
      const g=level((l+r)/2),sill=g+.32;
      face(m,l,r,foot,sill,0x2b2e31,G,.04);
      if(near)belt(m,l,r,sill-.05,sill,.08,limestonePier,S);
      recess(m,l,r,sill,signBot,-back,ink,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.4)),1,0xbbc8ce,IRON_SASH);
      bayTrim(m,l,r,sill,signBot,warmLight,ink,0x34383d);
      // Warm backlit retail display-case lightboxes & vertical accent strips for night glow.
      if(near&&r-l>2.0){
        const bc=(l+r)/2,bw=r-l-.6;
        m.panel(bc,sill+.12,-.36,bw,.05,warmLight,MILK_GLASS);
        for(const sx of [l+.22,r-.22])m.panel(sx,(sill+signBot)/2,-.36,.045,signBot-sill-.35,warmLight,MILK_GLASS)
      }
    }
    // Minimalist matte-black architectural fascia band with backlit halo & crisp lettering.
    belt(m,.54,L-.54,signBot,signTop,.14,0x1d1f22,ENAMEL);
    face(m,.04,L-.04,signTop,top,limestonePier,S,.18);
    if(lod<2){
      const mid=(signBot+signTop)/2;
      if(near)for(const y of [signBot+.08,signTop-.08])m.panel(L/2,y,.17,L-1.6,.038,warmLight,MILK_GLASS);
      lettering(m,'URBAN OUTFITTERS',L/2,mid,.186,L-3.2,.44,cream);
      verticalBlade(m,L-.28,3.6,6.8,0x1d1f22,0x1f2226,cream,'URBAN',{border:warmLight,glow:false,depth:.74,thick:.16})
    }
    towersCanopy(m,dl-.9,dr+.9,3.52,1.12,0x202326,limestonePier);
    if(near)signLamps(m,1.4,L-1.4,signTop-.04)
  };

  // Edge 1 (len = 11.30 m): SE corner at State & Frances.
  const drawStateCorner=(m,e,top,level,foot)=>{
    const L=e.len;
    const piers=[.28,L*.5,L-.28];
    for(const px of [.28,L-.28])blade(m,px,.52,foot,signTop,.16,limestonePier,S);
    blade(m,L*.5,.52,foot,signBot,.16,limestonePier,S);
    for(let k=0;k<piers.length-1;k++){
      const l=piers[k]+.26,r=piers[k+1]-.26,g=level((l+r)/2),sill=g+.32;
      face(m,l,r,foot,sill,0x2b2e31,G,.04);
      recess(m,l,r,sill,signBot,-back,ink,ENAMEL);
      glazing(m,l,r,sill,signBot,back,3,1,0xbbc8ce,IRON_SASH);
      bayTrim(m,l,r,sill,signBot,warmLight,ink,0x34383d)
    }
    belt(m,.54,L-.54,signBot,signTop,.14,0x242629,ENAMEL);
    face(m,.04,L-.04,signTop,top,limestonePier,S,.18);
    if(lod<2){
      lettering(m,'THE TOWERS ON STATE',L/2,(signBot+signTop)/2,.18,L-1.6,.34,cream)
    }
    towersCornerSign(m,L-.45,6.2,9.8)
  };

  // Edge 5 (len = 8.50 m): West State St retail bay immediately beside Target (610).
  const drawStateWest=(m,e,top,level,foot)=>{
    const L=e.len,g=level(L/2),sill=g+.34;
    for(const px of [.26,L-.26])blade(m,px,.5,foot,signTop,.16,limestonePier,S);
    face(m,.5,L-.5,foot,sill,0x2b2e31,G,.04);
    recess(m,.5,L-.5,sill,signBot,-back,ink,ENAMEL);
    glazing(m,.5,L-.5,sill,signBot,back,4,1,0xbbc8ce,IRON_SASH);
    bayTrim(m,.5,L-.5,sill,signBot,warmLight,ink,0x34383d);
    belt(m,.51,L-.51,signBot,signTop,.14,0x222428,ENAMEL);
    face(m,.04,L-.04,signTop,top,limestonePier,S,.18);
    if(lod<2)lettering(m,'STATE ST COMMONS',L/2,(signBot+signTop)/2,.18,L-1.5,.3,cream)
  };

  // Edge 0 (len = 40.01 m): North Frances Street — 502 N Frances residential lobby!
  const drawFrances=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    // Note edge 0 runs south->north or north->south; place lobby prominently near middle-south.
    const doorX=18.2,dl=doorX-1.08,dr=doorX+1.08;
    for(const px of [.3,L-.3])blade(m,px,.55,foot,signTop,.16,limestonePier,S);
    for(const px of [7.2,13.6,22.8,29.6,35.2])blade(m,px,.55,foot,signBot,.16,limestonePier,S);
    // Lobby doors & warm architectural canopy at 502 N Frances St.
    heroDoors(m,wall,doorX,signBot,0x2c2825,'The Towers on State','502','THE TOWERS',0x25211f,cream);
    towersCanopy(m,dl-1.35,dr+1.35,3.55,1.3,0x242628,limestonePier);
    // Flank lobby with warm glazing bays & brick amenity bays.
    const bays=[[0.58,6.92,true],[7.48,13.32,true],[13.88,dl,true],[dr,22.52,true],[23.08,29.32,false],[29.88,34.92,false],[35.48,L-.58,false]];
    for(const [l,r,tall] of bays){
      const g=level((l+r)/2),sill=g+(tall?.38:.95);
      face(m,l,r,foot,sill,tall?0x2b2e31:darkBrick,tall?G:B,.04);
      if(near)belt(m,l,r,sill-.06,sill,.09,limestonePier,S);
      recess(m,l,r,sill,signBot,-back,ink,ENAMEL);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.55)),1,0xb7c4ca,IRON_SASH);
      if(tall)bayTrim(m,l,r,sill,signBot,warmLight,ink,0x34383d)
    }
    belt(m,.575,L-.575,signBot,signTop,.14,0x242629,ENAMEL);
    face(m,.04,L-.04,signTop,top,limestonePier,S,.18);
    if(lod<2){
      lettering(m,'THE TOWERS ON STATE',doorX,(signBot+signTop)/2,.18,7.4,.36,cream)
    }
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===3?1:e.index===1?2:e.index===5?3:e.index===0?4:0,
    zones:[
      [{h:podH,wall:[B,darkBrick],bays:[bay(4.2,2.2,1.9,.9,{c:2})],belt:limestonePier,beltDepth:.3},upperSide],
      [{h:podH,wall:[B,darkBrick],draw:drawUrban},upperMain],
      [{h:podH,wall:[B,darkBrick],draw:drawStateCorner},upperCorner],
      [{h:podH,wall:[B,darkBrick],draw:drawStateWest},upperMain],
      [{h:podH,wall:[B,darkBrick],draw:drawFrances},upperCorner],
    ],
    crown:{type:'coping',tint:limestonePier,h:.48,d:.3,tile:S},
    plant:0x666059
  })
}

/* ============================================================================
 * 4. UNITED STATES POST OFFICE — USPS (441 N Lake St — OSM 102376943)
 * ============================================================================ */
function uspsEagle(m,x,y,z,scale=1){
  const s=scale;
  m.panel(x,y,z,.58*s,.4*s,uspsNavy,ENAMEL);
  m.quad([x-.22*s,y+.02*s,z+.008],[x+.22*s,y+.12*s,z+.008],[x+.12*s,y-.06*s,z+.008],[x-.24*s,y-.08*s,z+.008],uspsWhite,ENAMEL);
  m.tri([x-.06*s,y+.05*s,z+.012],[x+.22*s,y+.12*s,z+.012],[x+.16*s,y+.17*s,z+.012],uspsWhite,ENAMEL);
  m.panel(x,y-.15*s,z+.008,.56*s,.045*s,uspsRed,ENAMEL)
}

function uspsPostOffice(m,b,w,lod){
  m.buildingLod=lod;
  const h=b[4],near=!lod,back=near?-.4:0;
  const brick=0x8d4a39,plinth=0xc9bea6,coping=0xd8ceb8;
  const signBot=3.24,signTop=h-.24;
  m.at().flat(b[6],b[3]+h,0x6e6a64,10,4);
  course(m,b[6][0],b[3]+h-.24,b[3]+h+.16,.18,coping,CUT_STONE);

  const count=b[6][0].length/2;
  for(let i=0;i<count;i++){
    const wall=facade(m,b,w,i),L=wall.len;
    if(i===4){
      face(m,0,L,wall.foot,h,brick,B);
      continue
    }
    face(m,0,L,wall.foot,.46,plinth,S);
    face(m,0,L,signTop,h,brick,B);

    if(i===5){
      const piers=[.22,3.55,6.85,L-.22];
      for(const px of piers)blade(m,px,.44,wall.foot,h,.1,brick,B);
      for(let k=0;k<piers.length-1;k++){
        const l=piers[k]+.22,r=piers[k+1]-.22,g=wall.level((l+r)/2),sill=g+.64;
        face(m,l,r,.46,sill,brick,B);
        if(near)belt(m,l-.06,r+.06,sill-.09,sill,.09,coping,S);
        recess(m,l,r,sill,signBot,-back,coping,S);
        glazing(m,l,r,sill,signBot,back,2,2,0xc4d3db,IRON_SASH);
        bayTrim(m,l,r,sill,signBot,coolLight,uspsNavy,limestone)
      }
      belt(m,.08,L-.08,signBot,signTop,.16,uspsNavy,ENAMEL);
      face(m,.08,L-.08,signBot+.03,signBot+.09,uspsRed,ENAMEL,.175);
      if(lod<2){
        const mid=(signBot+signTop)/2+.02;
        m.box(L/2,mid,.16,L-.88,.44,.08,uspsWhite,MILK_GLASS);
        uspsEagle(m,1.15,mid,.212,.72);
        lettering(m,'UNITED STATES POST OFFICE',L/2+.42,mid,.214,L-2.45,.19,uspsNavy)
      }
      if(near)signLamps(m,.6,L-.6,signTop+.02);
      bladeSign(m,.52,signTop-.1,uspsNavy,uspsWhite,'USPS',false)
    }else if(i===6){
      const doorX=4.55,dl=doorX-1.02,dr=doorX+1.02;
      const gDoor=wall.level(doorX);
      for(const px of [.22,L-.22])blade(m,px,.44,wall.foot,h,.1,brick,B);
      heroDoors(m,wall,doorX,signBot,uspsNavy,'United States Post Office','441','USPS',uspsNavy,uspsWhite);
      for(const [l,r] of [[.44,dl],[dr,L-.44]]){
        const g=wall.level((l+r)/2),sill=g+.62;
        face(m,l,r,.46,sill,brick,B);
        if(near)belt(m,l-.06,r+.06,sill-.09,sill,.09,coping,S);
        recess(m,l,r,sill,signBot,-back,coping,S);
        glazing(m,l,r,sill,signBot,back,2,2,0xc4d3db,IRON_SASH);
        bayTrim(m,l,r,sill,signBot,coolLight,uspsNavy,limestone)
      }
      belt(m,.08,L-.08,signBot,signTop,.16,uspsNavy,ENAMEL);
      face(m,.08,L-.08,signBot+.03,signBot+.09,uspsRed,ENAMEL,.175);
      const mid=(signBot+signTop)/2+.02;
      if(lod<2){
        m.box(L/2,mid,.16,L-1.6,.44,.08,uspsWhite,MILK_GLASS);
        lettering(m,'UNIVERSITY POST OFFICE',L/2,mid,.214,L-2.1,.2,uspsNavy)
      }
      stripedAwning(m,dl-.55,dr+.55,signBot-.02,uspsNavy,uspsWhite,.88,.34,.22,'U.S. POSTAL SERVICE',uspsWhite,
        {id:b[0],name:'United States Post Office',grade:gDoor,signBottom:mid-.12,signTop:mid+.12,beltBottom:signTop})
    }else if(i===7){
      face(m,0,L,.46,signTop,brick,B);
      belt(m,0,L,signBot,signTop,.14,uspsNavy,ENAMEL);
      face(m,0,L,signBot+.03,signBot+.09,uspsRed,ENAMEL,.155);
      if(lod<2){
        m.panel(L/2,(signBot+signTop)/2+.02,.158,L-.35,.42,uspsWhite,MILK_GLASS);
        lettering(m,'USPS',L/2,(signBot+signTop)/2+.02,.17,L-.5,.22,uspsNavy)
      }
    }else{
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
 * 5. THE UPS STORE (North Frances St — OSM 102376942, steps south of State St)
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

function upsStore(m,b,w,lod){
  const shopH=4.22,near=!lod,signBot=3.34,signTop=shopH-.04,back=near?-.42:0;
  const upper={wall:[B,0x8e4b3a],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.4,1.6,1.55,.85,{c:2,r:2}),bay(2.8,1.1,1.55,.85,{c:1,r:2})]};
  const drawFrances=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot};
    const doorX=L*.5,dl=doorX-1.02,dr=doorX+1.02;
    const gDoor=level(doorX);
    for(const px of [.2,L-.2])blade(m,px,.4,foot,top,.12,upsBrown,ENAMEL);
    heroDoors(m,wall,doorX,signBot,upsBrown,'The UPS Store','430','SHIP  PRINT  MAIL',upsBrown,upsGold);
    for(const [l,r] of [[.4,dl],[dr,L-.4]]){
      const g=level((l+r)/2),sill=g+.48;
      face(m,l,r,foot,sill,upsBrown,ENAMEL,.04);
      if(near)belt(m,l,r,sill-.06,sill,.09,upsGold,BRONZE);
      recess(m,l,r,sill,signBot,-back,upsBrown,ENAMEL);
      glazing(m,l,r,sill,signBot,back,2,1,0xc9d0ce,IRON_SASH);
      bayTrim(m,l,r,sill,signBot,warmLight,upsBrown,oak)
    }
    belt(m,.04,L-.04,signBot,signTop,.16,upsBrown,ENAMEL);
    face(m,.04,L-.04,signBot+.04,signBot+.09,upsGold,MILK_GLASS,.178);
    face(m,.04,L-.04,signTop-.09,signTop-.04,upsGold,MILK_GLASS,.178);
    const mid=(signBot+signTop)/2,lh=.3;
    if(lod<2){
      upsShield(m,1.45,mid,.192,.85);
      lettering(m,'THE UPS STORE',L/2+.48,mid,.195,L-2.8,lh,upsGold)
    }
    stripedAwning(m,.42,L-.42,signBot-.04,upsBrown,upsGold,.88,.36,.22,'PACKING   SHIPPING   PRINTING',upsGold,
      {id:b[0],name:'The UPS Store',grade:gDoor,signBottom:mid-lh*.617,signTop:mid+lh*.617,beltBottom:signTop});
    if(near)signLamps(m,.8,L-.8,signTop+.02);
    bladeSign(m,L-.48,signTop-.08,upsBrown,upsGold,'UPS',false)
  };
  const drawNorth=(m,e,top,level,foot)=>{
    const L=e.len,span=Math.min(7.4,L-.6),l=.36,r=span;
    const g=level((l+r)/2),sill=g+.48;
    blade(m,.18,.36,foot,top,.1,upsBrown,ENAMEL);
    face(m,l,r,foot,sill,upsBrown,ENAMEL,.04);
    recess(m,l,r,sill,signBot,-back,upsBrown,ENAMEL);
    glazing(m,l,r,sill,signBot,back,3,1,0xc9d0ce,IRON_SASH);
    bayTrim(m,l,r,sill,signBot,warmLight,upsBrown,oak);
    belt(m,.04,r+.2,signBot,signTop,.15,upsBrown,ENAMEL);
    face(m,.04,r+.2,signBot+.04,signBot+.09,upsGold,MILK_GLASS,.168);
    if(lod<2){
      upsShield(m,1.15,(signBot+signTop)/2,.182,.78);
      lettering(m,'THE UPS STORE',r*.56,(signBot+signTop)/2,.184,r-2.2,.28,upsGold)
    }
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
  [245018516,targetStateStreet],
  [102316970,theTowersOnState],
  [102376943,uspsPostOffice],
  [102376942,upsStore],
  ...state600BlockModels,
  ...state500Models,
  ...state400Models,
]);

/* ============================================================================
 * 6. UPGRADED STATE STREET (600–400 BLOCKS) & SIDE-STREET SHOPFRONT SPECS
 *    Every building here is either FREE or already in streetSpecs (zero overlap
 *    with street-finishes.js or dining-doors.mjs budgets). Ground-floor heights
 *    on sloped lots ensure generous headroom (>= 2.65 m awning clearance) and
 *    100% unobstructed signage below belt courses.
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
        ],belt:limestone,beltDepth:.2},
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
        ],belt:0xd5c4a1,beltDepth:.18},
      {wall:[S,0xcdbb9b],sash:W,sill:0x4b3b32,lintel:0x4b3b32,bays:[bay(3.4,1.65,1.5,.85,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x43332c,d:.48}}],

  [102378263,{ // 631–635 State St (south side)
    zones:[
      {h:4.3,type:'shop',wall:[B,0x4c3a33],unit:5.2,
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
      {h:4.25,type:'shop',wall:[B,0x4c3a33],unit:6.1,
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
      {h:4.25,type:'shop',wall:[B,0x4f3932],unit:6.0,frontEdges:[1,5],
        shops:[
          {name:'MEDITERRANEAN CAFE',sign:0x1b4c54,awning:[0x1c5c66,cream],striped:true,header:true,ink:0xf7ecd6,display:'cafe',lamps:true,
            blade:{text:'MED CAFE',bg:0x1b4c54,ink:0xf4d284}}
        ],belt:limestone,beltDepth:.2},
      {wall:[B,0x9d533c],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.3,1.5,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x573b30,d:.44}}],

  // --- 500 BLOCK STATE STREET -----------------------------------------------
  [1304263832,{ // 524 State St — Whiskey Jacks Saloon
    zones:[
      {h:4,type:'shop',wall:[ENAMEL,0x28282a],unit:9,
        shops:[
          {name:'WHISKEY JACKS SALOON',sign:0x161617,ink:0xf0c96e,display:'cafe',lamps:true,
            blade:{text:'SALOON',bg:0x221d1a,ink:0xf0c96e}},
          {name:'STATE ST TAVERN',sign:0x1d1d1f,awning:[0x2a2626,0x942c24],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:0x8c775c},
      {wall:[B,0xa9563a],sash:W,bays:[bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae}),bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae})]}
    ],crown:{type:'cornice',tint:0x6b5a45,d:.55}}],

  [1304263833,{ // 548 State St (north side, Qdoba Mexican Eats)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x49372f],unit:9.0,frontEdges:[3],
        shops:[
          {name:'QDOBA MEXICAN EATS',sign:0x232426,ink:0xf49828,awning:[0xd95f1e,0x2b2826],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'QDOBA',bg:0x232426,ink:0xf49828}}
        ],belt:limestone,beltDepth:.18},
      {wall:[B,0xb68d65],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.4,1.55,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x574336,d:.44}}],

  [1395332551,{ // 545–555 State St (south side; grade +0.46 m -> h=4.65 m)
    zones:[
      {h:4.65,type:'shop',wall:[B,0x55382f],unit:5.2,
        shops:[
          {name:'MOCHI GIFTS',sign:0x263b33,awning:[0x206855,cream],striped:true,header:true,ink:cream,display:'boutique',lamps:true,
            blade:{text:'GIFTS',bg:0x263b33,ink:cream}},
          {name:'STATE ST TEA',sign:0x204d43,awning:[0x1e6a55,cream],striped:true,header:true,ink:cream,display:'cafe',lamps:true},
          {name:"JIMMY JOHN'S",sign:0x261f1e,ink:0xf2f0e8,awning:[0xb82428,0x1f1e20],striped:true,header:true,display:'bakery',lamps:true,
            blade:{text:'SUBS',bg:0xb82428,ink:cream,at:'right'}}
        ],belt:0xc9b694},
      {wall:[B,0x7d5a45],sash:W,sill:0xc3b190,lintel:0xc9b796,bays:[bay(4,2.3,1.75,.7,{c:3}),bay(2.7,1.1,1.6)]}
    ],crown:{type:'cornice',tint:0x4c3a30,d:.75}}],

  [265142744,{ // 533 State St — Taste of Sichuan & State St Ramen (grade +1.37 m -> h=5.5 m)
    zones:[
      {h:5.5,type:'shop',wall:[S,0xcfcac0],unit:7.4,
        shops:[
          {name:'TASTE OF SICHUAN',sign:0x1f1f21,ink:0xf0c96d,awning:[0x8c2026,0x222224],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'SICHUAN',bg:0x8c2026,ink:0xf5e8c8}},
          {name:'STATE ST RAMEN',sign:0x242426,awning:[0x26282a,cream],striped:true,header:true,display:'noodles',lamps:true}
        ],belt:0xd5cfc2},
      {wall:[S,0xdedad0],bays:[{p:6.4,w:4.6,h:2.25,y:.1,c:4,depth:.8,strip:[B,0xa4543a],balcony:{d:1.3,w:5.8,tint:0xd5d1c6,rail:'panel'}}]}
    ],crown:{type:'coping',tint:0xcfcac0}}],

  [265142745,{ // 515–525 State St (south side; grade +0.46 m -> h=4.65 m)
    zones:[
      {h:4.65,type:'shop',wall:[B,0x4d3a31],unit:4.6,
        shops:[
          {name:"CHEN'S NOODLES",sign:0x7a2027,awning:[0x96272e,cream],striped:true,header:true,ink:cream,display:'noodles',lamps:true,
            blade:{text:'NOODLES',bg:0x7a2027,ink:cream}},
          {name:'STATE ST BOOKS',sign:0x283a34,awning:[0x264b3e,cream],striped:true,header:true,ink:cream,display:'books',lamps:true},
          {name:'PUFFIN',sign:0x1e3353,awning:[0x264470,cream],striped:true,header:true,ink:cream,display:'boutique',lamps:true,
            blade:{text:'PUFFIN',bg:0x1e3353,ink:cream,at:'right'}}
        ],belt:0xcbb996},
      {wall:[B,0x8c6a50],sash:W,sill:0xcabb9b,lintel:0xd5c6a8,bays:[bay(3.9,2.3,1.75,.7,{c:3})]}
    ],crown:{type:'cornice',tint:0xc7b595,d:.46}}],

  [265142748,{ // 507 State St (south side; grade +0.58 m -> h=4.6 m)
    zones:[
      {h:4.6,type:'shop',wall:[B,0x5e4337],unit:4.9,frontEdges:[3],
        shops:[
          {name:'SUNROOM CAFE',sign:0x2a453b,ink:0xf5e5be,awning:[0x2b5949,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'CAFE',bg:0x2a453b,ink:0xf5e5be}}
        ],belt:limestone},
      {wall:[B,0xc49c6e],sash:W,sill:limestone,bays:[bay(2.4,1.2,1.2,.6,{c:2})]}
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
        ],belt:0xe0d5bd,beltDepth:.2},
      {wall:[S,0xd8ccb2],sash:I,bays:[bay(2.6,1.15,2,.7,{frame:0xe6dcc5})]}
    ],crown:{type:'cornice',tint:0xdacdb2,d:.5}}],

  // --- 400 BLOCK STATE STREET -----------------------------------------------
  [420979672,{ // 451 State St (south side; grade +0.41 m -> h=4.6 m)
    zones:[
      {h:4.6,type:'shop',wall:[S,0xe4e2dc],unit:6.6,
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
      {h:4.35,type:'shop',wall:[B,0x6d382c],unit:6.1,
        shops:[
          {name:'SACRED FEATHER',sign:0x213547,ink:0xf2d492,awning:[0x25435c,cream],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'HATS',bg:0x213547,ink:0xf2d492}},
          {name:'AUGUST',sign:0x212123,ink:cream,awning:[0x2b4d3e,cream],striped:true,header:true,display:'gear',lamps:true,
            blade:{text:'AUGUST',bg:0x212123,ink:cream,at:'right'}}
        ],belt:0xcfc0a0,beltDepth:.18},
      {wall:[B,0x8b4d3b],sash:W,sill:0xc9b896,lintel:0xd4c3a1,bays:[bay(3,1.25,1.75,.7)]}
    ],crown:{type:'cornice',tint:0xc9b896,d:.46}}],

  [420979671,{ // 435 State St (south side — Good Style Shop)
    zones:[
      {h:4.25,type:'shop',wall:[B,0x553b31],unit:6.4,frontEdges:[0,1,2,3],
        shops:[
          {name:'GOOD STYLE SHOP',sign:0x2a2623,ink:0xf2c86b,awning:[0x9e6324,0x2a2623],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'VINTAGE',bg:0x2a2623,ink:0xf2c86b}}
        ],belt:limestone},
      {wall:[B,0x9e6549],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.3,1.5,1.65,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x6e5442,d:.46}}],

  [102311170,{ // 425 State St (south side — State St Noodles & Tea)
    zones:[
      {h:4.25,type:'shop',wall:[B,0x4a3830],unit:5.6,frontEdges:[4],
        shops:[
          {name:'STATE ST NOODLES',sign:0x1b4d3e,ink:0xf6ecd8,awning:[0x1f624e,cream],striped:true,header:true,display:'noodles',lamps:true,
            blade:{text:'NOODLES',bg:0x1b4d3e,ink:0xf4d284}}
        ],belt:limestone},
      {wall:[B,0x8c513e],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.7,1.25,1.65,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc6b492,d:.46}}],

  [875584153,{ // 434 State St (north side — Culture Collectives)
    zones:[
      {h:3.6,type:'shop',wall:[S,0xb9b0a0],unit:6.2,
        shops:[
          {name:'CULTURE COLLECTIVES',sign:0x1c1c1e,ink:cream,awning:[0x222226,0xc89a4e],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'CULTURE',bg:0x1c1c1e,ink:0xf0c96d}},
          {name:'MADISON ART SHOP',sign:0x362426,ink:cream,awning:[0x6e2830,cream],striped:true,header:true,display:'books',lamps:true}
        ],belt:0xc9bda6},
      {wall:[B,0xcda56c],sill:limestone,bays:[bay(4.6,2.7,1.8,.5,{c:3,r:2})]}
    ],crown:{type:'cornice',tint:0xb18f60,d:.42}}],

  [875584152,{ // 426 State St (north side — State St Vinyl)
    zones:[
      {h:4.2,type:'shop',wall:[B,0x5a3832],unit:4.6,frontEdges:[4,6],
        shops:[
          {name:'STATE ST VINYL',sign:0x6b202a,ink:cream,awning:[0x8c2836,cream],striped:true,header:true,display:'books',lamps:true,
            blade:{text:'VINYL',bg:0x6b202a,ink:cream}}
        ],belt:limestone},
      {wall:[B,0xa65c45],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.5,1.15,1.6,.75,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xd2c3a4,d:.42}}],

  // --- SIDE STREETS: W GILMAN ST & W GORHAM ST ------------------------------
  [102381304,{ // Riley's Wines of the World (corner of W Gorham St & N Broom St)
    zones:[
      {h:4.3,type:'shop',wall:[B,0x52342c],unit:7.0,frontEdges:[1,2],
        shops:[
          {name:"RILEY'S WINES",sign:0x5e1c24,ink:0xf4d898,awning:[0x6e202a,cream],striped:true,header:true,display:'wine',lamps:true,
            blade:{text:'WINES',bg:0x5e1c24,ink:0xf4d898}},
          {name:'SPIRITS AND CRAFT BEER',sign:0x232528,ink:cream,awning:[0x2a2d32,0x8c2830],striped:true,header:true,display:'wine',lamps:true},
          {name:'WORLD CELLAR',sign:0x5e1c24,ink:0xf4d898,awning:[0x6e202a,cream],striped:true,header:true,display:'wine',lamps:true}
        ],belt:limestone,beltDepth:.2},
      {wall:[B,0x944d39],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,1.75,1.55,.85,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc8b896,d:.48}}],

  [102381306,{ // Haven (W Gilman St)
    zones:[
      {h:4.1,type:'shop',wall:[B,0x49544c],unit:6.4,frontEdges:[4],
        shops:[
          {name:'HAVEN',sign:0x273f36,ink:cream,awning:[0x315447,cream],striped:true,header:true,display:'boutique',lamps:true,
            blade:{text:'HAVEN',bg:0x273f36,ink:cream}}
        ],belt:limestone},
      {wall:[B,0xb69974],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.4,1.45,.7,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0x4e4842,d:.38}}],

  [420979670,{ // W Gorham St (just off 400 block State St)
    zones:[
      {h:4.3,type:'shop',wall:[B,0x4e3c34],unit:6.2,frontEdges:[0,4],
        shops:[
          {name:'GORHAM COFFEE',sign:0x243b34,ink:0xf2d99c,awning:[0x2a4d42,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'COFFEE',bg:0x243b34,ink:0xf2d99c}},
          {name:'CAMPUS PRINT',sign:0x1f3658,ink:cream,awning:[0x244470,cream],striped:true,header:true,display:'books',lamps:true},
          {name:'GORHAM DELI',sign:0x6b2824,ink:cream,awning:[0x8c322c,cream],striped:true,header:true,display:'bakery',lamps:true}
        ],belt:limestone,beltDepth:.18},
      {wall:[B,0x8d523e],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.4,1.65,1.6,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc9b896,d:.44}}],

  [320463894,{ // W Gorham St retail across from Riley's
    zones:[
      {h:4.3,type:'shop',wall:[S,0x635b52],unit:6.5,frontEdges:[1,6],
        shops:[
          {name:'GORHAM MARKET',sign:0x224236,ink:cream,awning:[0x265442,cream],striped:true,header:true,display:'bakery',lamps:true,
            blade:{text:'MARKET',bg:0x224236,ink:cream}},
          {name:'SIDE STREET CAFE',sign:0x2b2928,ink:0xf0c96d,awning:[0x363432,0xc89a4e],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:limestone},
      {wall:[B,0xa66c4c],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,1.8,1.6,.8,{c:2,r:2})]}
    ],crown:{type:'cornice',tint:0xc9ba9a,d:.44}}]
];
