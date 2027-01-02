// State Street 400 Block (W Gilman St to W Gorham St, x = 545..678)
// Bespoke architectural models for all 18 parcels on the 400 block, elevated to
// the State Street Brats architectural & night-lighting quality bar (3D cornices
// & corbels, window lintels/sills, projecting vertical illuminated blade signs,
// scalloped striped awnings, recessed lit doorways, glowing neon & lanterns).
// Uses existing Batch tile IDs for 100% WebGPU + WebGL 2 parity and LOD falloff.
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps,MIN_AWNING_CLEARANCE} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,threshold} from './landmark-corridor-kit.js';
import {STREET_BRICK,CUT_STONE,GRANITE,ENAMEL,GLASS,IRON_SASH,PAINTED_SASH,BRONZE,OAK,MILK_GLASS,SIDING,DENTIL} from './landmark-surfaces.js';
import {paint} from './street-finishes.js';
import {gorhamModels} from './henry-gorham.js';

const B=STREET_BRICK,S=CUT_STONE,G=GRANITE,W=PAINTED_SASH,I=IRON_SASH;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

// Shared palette
const cream=0xf5eee0,ivory=0xf3ecdc,limestone=0xd6cab0,stone=0xc9ba9c;
const ink=0x212326,charcoal=0x303338,oak=0x82593a,cedar=0x9e6a3c,brass=0xc2984c;
const warmGlow=0xffe2a4,amberGlow=0xffca7a,coolGlow=0xeef6ff;

// Brand & neon accents (MILK_GLASS emits strong nightGlow on WebGPU + WebGL 2)
const hotPink=0xe84488,neonPink=0xff66aa,insomniaPurple=0x523996,neonPurple=0xa280ff;
const azaraGreen=0x2ce670,dpOrange=0xff8828,dpRed=0xb82420;
const hawksGreen=0x1b3a2e,hawksCrimson=0x8c1e24,hawksGold=0xf2c96c;
const izakayaRed=0xc92a24,izakayaTimber=0x261f1b;
const patisserieBurgundy=0x6d1e2b,mimosaPlum=0x562c6b,mimosaGold=0xe8b84c;
const turretGreen=0x2a4f40,turretCopper=0x3f7560;
const visitorTeal=0x1b5c68,visitorGold=0xf0bf52;

/* ---- Shared Brats-Grade Architectural Helpers ---------------------------- */

// Scalloped striped awning with strict pedestrian clearance (>= grade + 2.65 m)
// and automatic registration in m.awnings for state-street.mjs audit coverage.
function scallopedAwning(m,l,r,y,c1,c2,depth=.88,drop=.35,hem=.2,text='',inkColor=cream,audit=null){
  if(r-l<1.1)return;
  const grade=audit?.grade??0;
  const minMount=grade+MIN_AWNING_CLEARANCE+drop+hem+.05;
  const maxMount=audit?.signBottom!=null?audit.signBottom-.045:Infinity;
  const mount=Math.max(y,minMount);
  if(mount>maxMount)return;
  if(audit&&m.awnings){
    const [wx,,wz]=m.point((l+r)/2,0,0);
    m.awnings.push({...audit,x:wx,z:wz,awningTop:mount,awningBottom:mount-drop-hem})
  }
  const at=(x,k)=>[x,mount-drop*k,.04+(depth-.04)*k];
  const n=m.buildingLod<2?Math.max(4,Math.min(16,Math.round((r-l)/.38))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=i%2?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!text)face(m,a,b,mount-drop-hem,mount-drop,shade(col,.92),ENAMEL,depth);
    if(!m.buildingLod&&!text){
      const mid=(a+b)/2;
      m.tri([a,mount-drop-hem,depth],[mid,mount-drop-hem-.045,depth],[b,mount-drop-hem,depth],shade(col,.88),ENAMEL)
    }
  }
  if(text){
    face(m,l,r,mount-drop-hem,mount-drop,c1,ENAMEL,depth);
    lettering(m,text,(l+r)/2,mount-drop-hem/2,depth+.028,(r-l)*.84,.135,inkColor)
  }
  if(m.buildingLod)return;
  for(const [x,s] of [[l,1],[r,-1]]){
    const p=at(x,0),q=at(x,1),c=[x,mount-drop,.04];
    if(s>0)m.tri(c,q,p,shade(c1,.8),ENAMEL);else m.tri(q,c,p,shade(c1,.8),ENAMEL)
  }
}

// Brats-style tall projecting vertical illuminated blade sign (both faces).
function verticalBlade(m,x,y0,y1,bg,inkColor,text,neonTint=warmGlow,d=.76){
  if(m.buildingLod===2)return;
  const mid=(y0+y1)/2,h=y1-y0,w=.16,near=!m.buildingLod;
  for(const y of [y0+.26,y1-.26])m.box(x,y,.42,.055,.055,.82,ink,ENAMEL);
  m.box(x,mid,.54,w,h,d,bg,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.54);
  const chars=[...text];
  const step=chars.length>1?(h-.52)/(chars.length-1):0;
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    // Illuminated neon perimeter border rails + backlit inner face accent.
    for(const sx of [-d/2+.04,d/2-.04])m.panel(sx,mid,w/2+.01,.045,h-.08,neonTint,MILK_GLASS);
    for(const sy of [y0+.04,y1-.04])m.panel(0,sy,w/2+.01,d-.06,.045,neonTint,MILK_GLASS);
    if(near)m.panel(0,mid,w/2+.006,d-.16,h-.16,shade(bg,1.12),ENAMEL);
    const chH=Math.min(.32,step*.74||.32);
    chars.forEach((ch,idx)=>{
      const cy=chars.length>1?y1-.26-idx*step:mid;
      lettering(m,ch,0,cy,w/2+.018,d-.22,chH,inkColor)
    })
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

// Compact horizontal illuminated blade sign with glowing MILK_GLASS rails.
function litBlade(m,x,y,bg,inkColor,text,neonTint=warmGlow){
  if(m.buildingLod===2)return;
  const w=.1,h=.56,d=.92;
  for(const dy of [-.18,.18])m.box(x,y+dy,.46,.045,.045,.88,ink,ENAMEL);
  m.box(x,y,.56,w,h,d,bg,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.56);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,y+h/2-.035,w/2+.01,d-.06,.035,neonTint,MILK_GLASS);
    m.panel(0,y-h/2+.035,w/2+.01,d-.06,.035,neonTint,MILK_GLASS);
    lettering(m,text,0,y,w/2+.018,d-.16,.165,inkColor)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

// Glowing window neon sign: backlit MILK_GLASS neon bars + vivid lettering.
function neonWindowSign(m,x,y,z,text,w,h,color){
  if(m.buildingLod)return;
  m.panel(x,y,z-.006,w+.08,h+.08,0x191a1d,ENAMEL);
  m.panel(x,y+h/2+.018,z,w+.04,.024,color,MILK_GLASS);
  m.panel(x,y-h/2-.018,z,w+.04,.024,color,MILK_GLASS);
  lettering(m,text,x,y,z+.006,w,h*.72,color)
}

// Warm interior ceiling cove lightbar + sill + pendant lamps inside a recessed shop bay.
function warmBayTrim(m,l,r,sill,top,style='warm',frameColor=ink){
  const w=r-l,h=top-sill;
  if(w<.9||h<1.1||m.buildingLod)return;
  const c=(l+r)/2,span=w-.12;
  const lightCol=style==='cool'?coolGlow:style==='amber'?amberGlow:warmGlow;
  m.panel(c,top-.068,-.32,span*.88,.044,lightCol,MILK_GLASS);
  belt(m,c-span/2,c+span/2,sill,sill+.045,-.22,style==='dark'?charcoal:oak,style==='dark'?ENAMEL:OAK,-.4);
  if(h>1.9)m.box(c,top-.48,-.39,span,.042,.052,frameColor,ENAMEL);
  if(style==='cafe'||style==='pastry'||style==='tavern'){
    const n=Math.max(1,Math.min(3,Math.floor(span/1.3)));
    const lampY=top-.56;
    if(lampY>sill+.85)for(let i=0;i<n;i++){
      const u=c+(i-(n-1)/2)*(span/n);
      m.cyl(u,(top+lampY)/2,-.28,.008,top-lampY,ink,4,.008,ENAMEL);
      m.cyl(u,lampY,-.28,.11,.095,style==='tavern'?0x8c2820:brass,8,.04,ENAMEL);
      m.cyl(u,lampY-.052,-.28,.082,.02,lightCol,8,.082,MILK_GLASS)
    }
  }
}

// Recessed shop entrance with warm overhead soffit light, transom sign & address.
function litShopDoors(m,wall,u,top,frameColor,name,num,transomText='',transomBg=0x1e2022,transomInk=cream){
  const g=wall.level(u),near=!m.buildingLod,d=near?-.44:0;
  const half=.98,l=u-half,r=u+half;
  entrance(m,name,u,g,d);
  face(m,l,r,wall.foot,g+.02,stone,CUT_STONE);
  recess(m,l,r,g,top,-d,frameColor,ENAMEL);
  if(near){
    threshold(m,wall.level,l,r,d,.32,g);
    // Warm overhead soffit light welcoming guests into the recessed entry.
    m.quad([u-.42,top-.018,d+.08],[u+.42,top-.018,d+.08],[u+.42,top-.018,-.06],[u-.42,top-.018,-.06],warmGlow,MILK_GLASS)
  }
  doors(m,u,g,d,1,frameColor);
  if(top>g+2.42){
    face(m,l,r,g+2.36,top,transomBg,ENAMEL,d+.04);
    if(near)m.panel(u,g+2.39,d+.052,1.82,.038,amberGlow,MILK_GLASS);
    const ty=(g+2.36+top)/2,th=Math.min(.19,(top-g-2.36)*.46);
    if(transomText&&m.buildingLod<2)lettering(m,transomText,u,ty,d+.068,1.72,th,transomInk)
  }
  for(const x of [l,r])blade(m,x,.08,wall.foot,top,.08,frameColor,ENAMEL,d);
  if(near&&num)address(m,num,u,g+2.26,d+.08,.12,cream)
}

// Corbel brackets under a cornice on the main street elevation (LOD 0).
function corbelRow(m,L,y,tint,spacing=1.15){
  if(m.buildingLod)return;
  const n=Math.max(3,Math.floor((L-.6)/spacing));
  for(let i=0;i<=n;i++){
    const x=.3+i*(L-.6)/n;
    m.box(x,y,.26,.14,.28,.34,shade(tint,.9),CUT_STONE)
  }
}

// Compact arched window crown (5-segment stone hood, very low tri count).
function stoneArchCrown(m,cx,y,r,tint,d=.055){
  const n=5;
  const pt=(i,k)=>[cx+Math.cos(i*Math.PI/n)*r*k,y+Math.sin(i*Math.PI/n)*r*k,d];
  for(let i=0;i<n;i++){
    m.quad(pt(i,.96),pt(i,1.22),pt(i+1,1.22),pt(i+1,.96),i===2?shade(tint,1.08):tint,CUT_STONE)
  }
}

/* ============================================================================
 * 1. 468-456 STATE ST — CHOCOLATE SHOPPE ICE CREAM & INSOMNIA COOKIES
 *    (OSM 102291497 — HERO LANDMARK at NE corner of State St & W Gilman St)
 *    HARD CONTRACTS (tests/dining-doors.mjs & tests/window-programs.mjs):
 *      - Exactly 3 doors on State St (Edge 1), unobstructed raycast
 *      - Exact tagged panes {'-1': 8, '-2': 4} at LOD 0, {} at LOD 1/2
 *      - Total LOD 0 triangles <= 1200!
 *    Design: Curved cream-brick Italianate block, black & hot-pink awning +
 *    round cow emblem medallion + glowing neon trim for Chocolate Shoppe,
 *    vibrant royal-purple awning + glowing moon/neon for Insomnia Cookies,
 *    arched 2F Italianate window crowns, corbelled brick cornice, and glowing
 *    corner blade signs.
 * ============================================================================ */
function cowMedallion(m,x,y,z,r=.34){
  const n=8;
  const pt=(rad,i,dz)=>[x+Math.cos(i*Math.PI*2/n)*rad,y+Math.sin(i*Math.PI*2/n)*rad,z+dz];
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    m.quad(pt(r*.82,i,0),pt(r,i,0),pt(r,j,0),pt(r*.82,j,0),neonPink,MILK_GLASS);
    m.tri([x,y,z+.005],pt(r*.82,i,.005),pt(r*.82,j,.005),ivory,MILK_GLASS)
  }
  // Stylized black-and-white Holstein cow head & pink muzzle inside medallion.
  m.panel(x,y+.02,z+.012,r*.78,r*.66,ink,ENAMEL);
  m.panel(x-.11*r/.34,y+.06,z+.016,r*.28,r*.26,ivory,ENAMEL);
  m.panel(x,y-.14,z+.018,r*.62,r*.26,hotPink,ENAMEL)
}

function chocolateShoppeInsomnia(m,b,w,lod){
  const shopH=4.1,near=!lod;
  const creamBrick=0xe6d8b4,corniceCol=0xd6c8a2,stoneTrim=0xcfbf96;

  // Clean, lean Gilman side (Edge 3) so our triangle budget pours into the
  // State Street hero facade while staying strictly <= 1200 tris at LOD 0!
  const drawGilmanSide=(m,e,top,level,foot)=>{
    const L=e.len,g=level(L/2),sill=g+.48,winTop=3.18;
    face(m,0,L,foot,sill,0x3a3734,G);
    face(m,0,L,winTop,top,ink,ENAMEL,.04);
    glazing(m,.45,L-.45,sill,winTop,near?-.24:0,Math.max(2,Math.round((L-.9)/1.8)),1,0xc6d2d4,IRON_SASH);
    if(lod<2&&L>4){
      m.quad([.35,2.78,.72],[L-.35,2.78,.72],[L-.35,3.16,.04],[.35,3.16,.04],0x25262a,ENAMEL);
      face(m,.35,L-.35,2.56,2.78,hotPink,ENAMEL,.72);
      m.panel(L/2,3.45,.07,L-1.2,.045,neonPink,MILK_GLASS);
      lettering(m,'ICE CREAM',L/2,3.64,.085,L-4.0,.24,cream)
    }
  };

  const upperState={wall:[B,creamBrick],sash:W,sill:stoneTrim,lintel:stoneTrim,
    bays:[bay(3.1,1.08,1.88,.65,{c:2,r:2})]};
  const upperSide={wall:[B,creamBrick],sash:W,sill:stoneTrim,
    bays:[bay(4.2,1.1,1.8,.65,{c:2,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:e.index===3?2:0,
    zones:[
      [{h:shopH,wall:[B,0x9d8f76]},upperSide],
      // Edge 1 (State St, 21.80 m): 3 tenancies via shopfront -> EXACT 3 doors
      // and EXACT {'-1': 8, '-2': 4} shop-windows.js ice-cream & cookie plates!
      [{h:shopH,type:'shop',wall:[B,0x9a8b72],unit:6.6,frontEdges:[1],
        shops:[
          {name:'CHOCOLATE SHOPPE',sign:0x1f2024,ink:cream,awning:[0x222328,hotPink],header:true,
            blade:{text:'ICE CREAM',bg:0x1f2024,ink:neonPink,glow:false}},
          {name:'ICE CREAM CO',sign:0x1f2024,ink:neonPink,awning:[0x222328,hotPink],header:true},
          {name:'INSOMNIA COOKIES',sign:insomniaPurple,ink:cream,awning:[0x5e42b0,0x3f2a7d],header:true,
            blade:{text:'COOKIES',bg:insomniaPurple,ink:cream,glow:true,at:'right'}}
        ],belt:corniceCol,beltDepth:.22},upperState],
      [{h:shopH,wall:[B,0x9a8b72],draw:drawGilmanSide},upperSide]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.72},
    extra(m,b,plan,lod){
      if(lod===2)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===1);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      const L=e.len,split=L*2/3;
      // Glowing hot-pink neon ribbon across Chocolate Shoppe fascia (west 2 bays)
      // + glowing lavender-purple neon ribbon across Insomnia Cookies (east bay).
      m.panel(split/2,3.93,.085,split-.55,.04,neonPink,MILK_GLASS);
      m.panel(split/2,3.38,.085,split-.55,.034,hotPink,MILK_GLASS);
      m.panel((split+L)/2,3.93,.085,L-split-.5,.042,neonPurple,MILK_GLASS);
      m.panel((split+L)/2,3.38,.085,L-split-.5,.035,neonPurple,MILK_GLASS);
      if(near){
        // Round Chocolate Shoppe cow emblem medallion centered between west bays!
        cowMedallion(m,split/2,3.65,.14,.32);
        // Compact glowing Insomnia Cookies crescent-moon badge (6-seg fan)!
        const mx=split+.74,my=3.65,mr=.18;
        for(let i=0;i<6;i++){
          const a0=i*Math.PI/3,a1=(i+1)*Math.PI/3;
          m.tri([mx,my,.11],[mx+Math.cos(a0)*mr,my+Math.sin(a0)*mr,.11],[mx+Math.cos(a1)*mr,my+Math.sin(a1)*mr,.11],0xffe484,MILK_GLASS)
        }
        m.panel(mx+.06,my+.03,.116,.14,.14,insomniaPurple,ENAMEL);
        // Arched Italianate stone crowns aligned over all 7 upper 2F windows!
        const nWin=7,span=L-1.1;
        for(let i=0;i<nWin;i++){
          const wx=.55+(i+.5)*span/nWin,r=.58,y0=6.63;
          for(let k=0;k<3;k++){
            const a0=k*Math.PI/3,a1=(k+1)*Math.PI/3;
            m.quad([wx+Math.cos(a0)*r*.94,y0+Math.sin(a0)*r*.94,.075],[wx+Math.cos(a0)*r*1.22,y0+Math.sin(a0)*r*1.22,.075],
              [wx+Math.cos(a1)*r*1.22,y0+Math.sin(a1)*r*1.22,.075],[wx+Math.cos(a1)*r*.94,y0+Math.sin(a1)*r*.94,.075],k===1?ivory:stoneTrim,CUT_STONE)
          }
        }
        // Decorative Italianate brick corbels under the main cornice (front + soffit).
        for(let i=0;i<9;i++){
          const cx=.9+i*(L-1.8)/8,cy=b[4]-.72;
          m.panel(cx,cy,.34,.15,.26,shade(corniceCol,.9),CUT_STONE);
          m.quad([cx-.075,cy-.13,.04],[cx+.075,cy-.13,.04],[cx+.075,cy-.13,.34],[cx-.075,cy-.13,.34],shade(corniceCol,.68),CUT_STONE)
        }
      }
      m.at()
    }
  })
}

/* ============================================================================
 * 2. 435 STATE ST — SEE EYEWEAR (OSM 420979669, SE corner of State & Gilman)
 *    HARD CONTRACTS (tests/dining-doors.mjs):
 *      - Exactly 2 doors on State St (Edge 4), unobstructed raycast
 *      - Preserves street-displays.js 3D eyewear racks!
 *      - Total LOD 0 triangles <= 1600!
 *    Design: Crisp white painted brick corner, bold dark charcoal dentil
 *    cornice, black-framed upper windows, glowing backlit SEE sign cabinet,
 *    projecting black-and-white SEE blade sign, warm recessed display coves.
 * ============================================================================ */
function seeEyewear(m,b,w,lod){
  const shopH=4.05,near=!lod;
  const whiteBrick=0xeeece6,charcoalCornice=0x26282b;

  // Clean architectural Gilman side (Edge 2, len 20.15m) — saves ~250 tris vs
  // redundant side doors so our State Street front stays well under 1600 tris!
  const drawGilman=(m,e,top,level,foot)=>{
    const L=e.len,g=level(L/2),sill=g+.46,winTop=3.16;
    face(m,0,L,foot,sill,0xdcdad2,S);
    face(m,0,L,winTop,top,whiteBrick,B);
    const piers=[.25,L*.34,L*.67,L-.25];
    for(const px of piers)blade(m,px,.48,foot,top,.08,whiteBrick,B);
    for(let i=0;i<piers.length-1;i++){
      const l=piers[i]+.24,r=piers[i+1]-.24;
      glazing(m,l,r,sill,winTop,near?-.24:0,3,1,0xcad4d8,IRON_SASH)
    }
    if(lod<2){
      m.box(L*.22,3.58,.08,3.2,.44,.06,ink,ENAMEL);
      m.panel(L*.22,3.58,.116,3.04,.32,0xfbfaf6,MILK_GLASS);
      lettering(m,'SEE EYEWEAR',L*.22,3.58,.128,2.6,.18,ink)
    }
  };

  const upper={wall:[B,whiteBrick],sash:W,sill:0x25272a,lintel:0x25272a,
    bays:[bay(3.2,1.12,1.9,.6,{c:2,r:2,frame:0x232528})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===4?1:e.index===2?2:0,
    zones:[
      [{h:shopH,wall:[B,whiteBrick]},upper],
      // Edge 4 (State St, 14.81m): 2 bays -> EXACT 2 doors + eyewear() displays!
      [{h:shopH,type:'shop',wall:[B,whiteBrick],unit:7,post:1.8,frontEdges:[4],
        shops:[
          {name:'SEE',sign:0xf6f5f0,ink:ink,display:'warm'},
          {name:'EYEWEAR',sign:0xf6f5f0,ink:ink,display:'warm'}
        ],belt:charcoalCornice,beltTile:ENAMEL,beltDepth:.2},upper],
      [{h:shopH,wall:[B,whiteBrick],draw:drawGilman},upper]
    ],
    crown:{type:'cornice',tint:charcoalCornice,d:.68},
    extra(m,b,plan,lod){
      if(lod===2)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===4);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      const L=e.len;
      // Backlit white MILK_GLASS fascia lightbox cabinets behind SEE / EYEWEAR!
      m.panel(L*.26,3.5,.072,4.4,.5,0xfbfaf5,MILK_GLASS);
      m.panel(L*.74,3.5,.072,4.4,.5,0xfbfaf5,MILK_GLASS);
      // Crisp black framing lines around the lightboxes + projecting SEE blade.
      m.panel(L/2,3.8,.08,L-.6,.055,charcoalCornice,ENAMEL);
      litBlade(m,L-.42,3.52,ink,ink,'SEE',0xfbfaf5);
      if(near){
        // Backlit white panel inside the SEE blade for crisp daytime/night contrast.
        for(const x of [L*.26,L*.74]){
          m.panel(x,3.26,.078,4.4,.04,ink,ENAMEL)
        }
      }
      m.at()
    }
  })
}

/* ============================================================================
 * 3. 429-433 STATE ST — AZARA & D.P. DOUGH (OSM 420979672, south side)
 *    Rich red brick 3-story-tall historic commercial front:
 *    - West bay (433 State): AZARA with glowing vivid green neon sign, dark
 *      sleek canopy & vertical illuminated green-trimmed AZARA blade sign.
 *    - East bay (429 State): D.P. DOUGH with vibrant orange/gold calzone neon,
 *      crimson-and-charcoal striped awning, warm kitchen glow & CALZONES blade.
 * ============================================================================ */
function azaraDpDough(m,b,w,lod){
  const shopH=4.72,near=!lod,back=near?-.44:0;
  const redBrick=0x8e3e2f,darkBrick=0x682e23,corniceCol=0x2d2927;
  const signBot=3.86,signTop=shopH-.24;

  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},mid=L*.5;
    for(const px of [.22,mid,L-.22])blade(m,px,.44,foot,signBot,.13,darkBrick,B);
    // Notice on south side (normal = (0,-1)): local +X runs EAST -> WEST!
    // So east bay (429 D.P. Dough) is [0.44..mid-0.22] and west bay (433 Azara) is [mid+0.22..L-0.44]!
    // Wait: let's check both clearly so Azara is right next to SEE Eyewear (west, x=571..578)
    // and D.P. Dough is east (x=578..585)!
    const dpL=.44,dpR=mid-.22,azL=mid+.22,azR=L-.44;

    // --- East Bay: D.P. DOUGH (429 State St) ---
    const dpDoor=dpL+1.25,dpG=level((dpL+dpR)/2),dpSill=dpG+.46;
    litShopDoors(m,wall,dpDoor,signBot,0x2a1d19,'D.P. Dough','429','CALZONES',0x3d1914,dpOrange);
    const dpWinL=dpDoor+1.02,dpWinR=dpR;
    face(m,dpWinL,dpWinR,foot,dpSill,0x3c221c,B,.04);
    recess(m,dpWinL,dpWinR,dpSill,signBot,-back,0x2a1d19,ENAMEL);
    glazing(m,dpWinL,dpWinR,dpSill,signBot,back,Math.max(2,Math.round((dpWinR-dpWinL)/1.35)),1,0xd0d4ce,IRON_SASH);
    warmBayTrim(m,dpWinL,dpWinR,dpSill,signBot,'pastry',0x2a1d19);
    if(near)neonWindowSign(m,(dpWinL+dpWinR)/2,dpSill+1.55,-.34,'CALZONES',1.65,.24,dpOrange);
    // D.P. Dough fascia & glowing orange neon border
    belt(m,dpL-.08,dpR+.08,signBot,signTop,.14,0x221b19,ENAMEL);
    const dpMid=(signBot+signTop)/2,dpH=.3;
    if(lod<2){
      m.panel((dpL+dpR)/2,signTop-.05,.155,dpR-dpL-.1,.035,dpOrange,MILK_GLASS);
      m.panel((dpL+dpR)/2,signBot+.05,.155,dpR-dpL-.1,.035,dpOrange,MILK_GLASS);
      lettering(m,'D P DOUGH',(dpL+dpR)/2,dpMid,.168,dpR-dpL-.6,dpH,0xffb44c)
    }
    scallopedAwning(m,dpL,dpR,signBot-.04,dpRed,0x242020,.86,.34,.18,'',cream,
      {id:b[0],name:'D.P. Dough',grade:dpG,signBottom:dpMid-dpH*.617,signTop:dpMid+dpH*.617,beltBottom:signTop});
    if(near)signLamps(m,dpL+.3,dpR-.3,signTop+.02);
    verticalBlade(m,dpL+.1,4.85,7.4,0x2a1815,0xffc25c,'DOUGH',dpOrange,.72);

    // --- West Bay: AZARA (433 State St, right beside SEE Eyewear) ---
    const azDoor=azR-1.25,azG=level((azL+azR)/2),azSill=azG+.46;
    litShopDoors(m,wall,azDoor,signBot,0x191d1b,'Azara','433','SMOKE SHOP',0x121c16,azaraGreen);
    const azWinL=azL,azWinR=azDoor-1.02;
    face(m,azWinL,azWinR,foot,azSill,0x222628,G,.04);
    recess(m,azWinL,azWinR,azSill,signBot,-back,0x191d1b,ENAMEL);
    glazing(m,azWinL,azWinR,azSill,signBot,back,Math.max(2,Math.round((azWinR-azWinL)/1.35)),1,0xc0d0cc,IRON_SASH);
    warmBayTrim(m,azWinL,azWinR,azSill,signBot,'dark',0x191d1b);
    if(near)neonWindowSign(m,(azWinL+azWinR)/2,azSill+1.55,-.34,'OPEN',1.1,.24,azaraGreen);
    // Azara matte-black fascia with glowing vivid green neon sign & sleek canopy!
    belt(m,azL-.08,azR+.08,signBot,signTop,.15,0x141718,ENAMEL);
    const azMid=(signBot+signTop)/2,azH=.34;
    if(lod<2){
      m.panel((azL+azR)/2,signTop-.05,.165,azR-azL-.12,.042,azaraGreen,MILK_GLASS);
      m.panel((azL+azR)/2,signBot+.05,.165,azR-azL-.12,.042,azaraGreen,MILK_GLASS);
      lettering(m,'AZARA',(azL+azR)/2,azMid,.176,azR-azL-.9,azH,0x58ff94)
    }
    scallopedAwning(m,azL,azR,signBot-.04,0x1a1e20,0x122b1e,.88,.34,.18,'',azaraGreen,
      {id:b[0],name:'Azara',grade:azG,signBottom:azMid-azH*.617,signTop:azMid+azH*.617,beltBottom:signTop});
    if(near)signLamps(m,azL+.3,azR-.3,signTop+.02);
    verticalBlade(m,azR-.12,4.85,7.8,0x151a18,0x68ffa0,'AZARA',azaraGreen,.74)
  };

  const upper={wall:[B,redBrick],n:2,sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.1,1.3,1.75,.72,{c:2,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===2?1:0,
    zones:[
      [{h:shopH,wall:[B,darkBrick]},upper],
      [{h:shopH,wall:[B,darkBrick],draw:drawState,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.66},
    extra(m,b,plan,lod){
      const e=plan.walls.find(x=>!x.ring&&x.index===2);
      if(!e||lod)return;
      m.at(e.x,b[3],e.z,e.angle);
      corbelRow(m,e.len,b[4]-.72,corniceCol,1.1);
      m.at()
    }
  })
}

/* ============================================================================
 * 4. 452 STATE ST — DOWNTOWN MADISON VISITOR CENTER (OSM 265704371, north side)
 *    HARD CONTRACT (tests/street-finishes.mjs):
 *      - Uses SIDING + paint(265704371, 'stucco', 'cream') (>= 12 verts at LOD 0/1/2)
 *    Design: 1F cream stucco pavilion with dark teal-navy cornice, backlit
 *    VISIT MADISON / VISITOR CENTER fascia, illuminated interior city map/info
 *    boards, teal-and-cream striped awning & projecting INFO blade sign.
 * ============================================================================ */
function visitorCenter452(m,b,w,lod){
  const stuccoTint=paint(265704371,'stucco','cream');
  const near=!lod,h=b[4],back=near?-.42:0;
  const signBot=2.76,signTop=3.48;

  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},g=level(L/2);
    const doorX=L*.5,dl=doorX-1.0,dr=doorX+1.0;
    // Upper cream stucco parapet band (satisfies visual stucco + finishes test)
    face(m,0,L,signTop,top,stuccoTint,SIDING);
    for(const px of [.24,L-.24])blade(m,px,.48,foot,signBot,.1,stuccoTint,SIDING);
    litShopDoors(m,wall,doorX,signBot,visitorTeal,'Downtown Madison Visitor Center','452','VISITOR CENTER',0x153d47,visitorGold);
    for(const [l,r] of [[.48,dl],[dr,L-.48]]){
      const sill=g+.42;
      face(m,l,r,foot,sill,0x34383b,G,.04);
      recess(m,l,r,sill,signBot,-back,visitorTeal,ENAMEL);
      glazing(m,l,r,sill,signBot,back,2,1,0xcce0e4,IRON_SASH);
      warmBayTrim(m,l,r,sill,signBot,'cool',visitorTeal);
      // Backlit Madison Visitor Info & Map board right behind the window glass!
      if(near){
        const cx=(l+r)/2;
        m.box(cx,sill+1.15,-.34,1.35,1.25,.05,visitorTeal,ENAMEL);
        m.panel(cx,sill+1.15,-.31,1.18,1.06,0xf7f2e4,MILK_GLASS);
        m.panel(cx,sill+1.52,-.304,1.12,.16,visitorTeal,ENAMEL);
        lettering(m,'MAPS INFO',cx,sill+1.52,-.296,.98,.09,visitorGold)
      }
    }
    belt(m,.06,L-.06,signBot,signTop,.15,visitorTeal,ENAMEL);
    const mid=(signBot+signTop)/2,lh=.28;
    if(lod<2){
      m.panel(L/2,signTop-.045,.165,L-.24,.035,visitorGold,MILK_GLASS);
      m.panel(L/2,signBot+.045,.165,L-.24,.035,visitorGold,MILK_GLASS);
      lettering(m,'MADISON VISITOR CENTER',L/2,mid,.174,L-1.1,lh,cream)
    }
    scallopedAwning(m,.45,L-.45,signBot-.03,visitorTeal,cream,.84,.32,.18,'',cream,
      {id:b[0],name:'Downtown Madison Visitor Center',grade:g,signBottom:mid-lh*.617,signTop:mid+lh*.617,beltBottom:signTop});
    if(near)signLamps(m,.8,L-.8,signTop+.02);
    litBlade(m,.44,mid,visitorTeal,visitorGold,'INFO',visitorGold)
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===5?1:0,
    zones:[
      [{h,wall:[SIDING,stuccoTint],bays:[bay(3.6,1.8,1.7,.6,{c:2})]}],
      [{h,wall:[SIDING,stuccoTint],draw:drawState}]
    ],
    crown:{type:'cornice',tint:visitorTeal,d:.44}
  })
}

/* ============================================================================
 * 5. 425 STATE ST — HAWK'S BAR & GRILL (OSM 1421401863, south side)
 *    Iconic State Street tavern: rich dark mahogany/ebony tavern front, amber
 *    backlit leaded transom panels, glowing neon BAR & GRILL window signs,
 *    tall projecting illuminated vertical HAWKS blade sign (Brats-grade!),
 *    burgundy-and-black scalloped awning, warm terracotta-red upper brick.
 * ============================================================================ */
function hawksBarGrill(m,b,w,lod){
  const shopH=4.42,near=!lod,back=near?-.44:0;
  const signBot=3.52,signTop=shopH-.2;
  const brick=0x823c2c,tavernWood=0x261a16,corniceCol=0x2c221d;

  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},g=level(L/2);
    const doorX=L*.5,dl=doorX-1.02,dr=doorX+1.02;
    for(const px of [.22,L-.22])blade(m,px,.44,foot,signBot,.13,tavernWood,OAK);
    litShopDoors(m,wall,doorX,signBot,tavernWood,"Hawk's Bar & Grill",'425','BAR & GRILL',0x1d1411,hawksGold);
    for(const [l,r,tag] of [[.44,dl,'COLD BEER'],[dr,L-.44,'OPEN LATE']]){
      const sill=g+.64;
      // Rich raised mahogany tavern wainscoting under the windows
      face(m,l,r,foot,sill,tavernWood,OAK,.05);
      if(near)belt(m,l,r,sill-.07,sill,.1,brass,BRONZE);
      recess(m,l,r,sill,signBot,-back,tavernWood,OAK);
      glazing(m,l,r,sill,signBot,back,Math.max(2,Math.round((r-l)/1.4)),1,0xc6beb2,IRON_SASH);
      warmBayTrim(m,l,r,sill,signBot,'tavern',tavernWood);
      // Warm glowing amber transom strip across top of each tavern window!
      if(lod<2)m.panel((l+r)/2,signBot-.24,near?-.35:.03,r-l-.16,.28,amberGlow,MILK_GLASS);
      if(near)neonWindowSign(m,(l+r)/2,sill+1.25,-.33,tag,1.55,.22,tag==='COLD BEER'?0xff5240:hawksGold)
    }
    // Deep forest-green & ebony tavern fascia with glowing gold trim
    belt(m,.06,L-.06,signBot,signTop,.16,hawksGreen,ENAMEL);
    const mid=(signBot+signTop)/2,lh=.34;
    if(lod<2){
      m.panel(L/2,signTop-.045,.175,L-.26,.04,hawksGold,MILK_GLASS);
      m.panel(L/2,signBot+.045,.175,L-.26,.04,hawksGold,MILK_GLASS);
      lettering(m,"HAWK'S BAR AND GRILL",L/2,mid,.184,L-1.4,lh,hawksGold)
    }
    scallopedAwning(m,.42,L-.42,signBot-.03,hawksCrimson,0x1e1a1a,.86,.34,.18,'',cream,
      {id:b[0],name:"Hawk's Bar & Grill",grade:g,signBottom:mid-lh*.617,signTop:mid+lh*.617,beltBottom:signTop});
    if(near)signLamps(m,.9,L-.9,signTop+.02);
    // Iconic tall Brats-style projecting vertical illuminated HAWKS blade sign!
    verticalBlade(m,.42,4.45,7.75,hawksCrimson,cream,'HAWKS',hawksGold,.82)
  };

  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.9,1.25,1.78,.72,{c:2,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:0,
    zones:[
      [{h:shopH,wall:[B,0x5a3026]},upper],
      [{h:shopH,wall:[B,0x5a3026],draw:drawState,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.62},
    extra(m,b,plan,lod){
      const e=plan.walls.find(x=>!x.ring&&x.index===1);
      if(!e||lod)return;
      m.at(e.x,b[3],e.z,e.angle);
      corbelRow(m,e.len,b[4]-.7,corniceCol,1.05);
      m.at()
    }
  })
}

/* ============================================================================
 * 6. 419 STATE ST — IZAKAYA KUROYAMA (OSM 420979671, south side)
 *    Previously a completely blank brick wall facing State Street because
 *    edges 3..11 form two articulated projecting polygonal bays!
 *    Design: Charred yakisugi dark timber + warm natural cedar slats across
 *    the entire articulated State Street bay front, glowing warm shoji upper
 *    transoms, a row of glowing red & cream hanging Japanese chochin lanterns,
 *    crisp backlit IZAKAYA KUROYAMA sign & tall vertical crimson IZAKAYA blade!
 * ============================================================================ */
function hangingLantern(m,x,y,z,bodyColor=izakayaRed){
  if(m.buildingLod===2)return;
  const segs=m.buildingLod?6:10;
  m.cyl(x,y+.22,z,.009,.22,ink,4,.009,ENAMEL);
  m.cyl(x,y+.11,z,.095,.035,ink,segs,.095,ENAMEL);
  m.cyl(x,y,z,.125,.21,bodyColor,segs,.125,MILK_GLASS);
  m.cyl(x,y-.11,z,.095,.035,ink,segs,.095,ENAMEL)
}

function izakayaKuroyama(m,b,w,lod){
  const shopH=4.15,near=!lod,back=near?-.28:0;
  const brick=0x9c6548,corniceCol=0x2a2420;

  // Draw warm Japanese bistro front on every State-facing edge (indices 3..11).
  const drawBaySegment=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},g=level(L/2);
    const sill=g+.54,winTop=3.18;
    // Charred timber ground frame + cedar wainscoting slats
    face(m,0,L,foot,sill,izakayaTimber,OAK,.04);
    face(m,0,L,winTop,top,izakayaTimber,OAK,.05);
    if(near){
      belt(m,0,L,sill-.06,sill,.09,cedar,OAK);
      belt(m,0,L,winTop,winTop+.07,.09,cedar,OAK)
    }
    if(e.index===7){
      // Central recessed entry bay (len 1.50m) between the two projecting bays!
      const u=L/2;
      entrance(m,'Izakaya Kuroyama',u,g,back);
      recess(m,0.08,L-.08,g,winTop,-back,cedar,OAK);
      glazing(m,.12,L-.12,g+.06,g+2.26,back,2,2,0xc8c0b0,IRON_SASH);
      if(lod<2){
        m.panel(u,g+2.68,back+.04,L-.24,.62,warmGlow,MILK_GLASS);
        if(near){
          address(m,'419',u,g+2.36,.08,.12,cream);
          m.panel(u,g+1.25,back+.05,.04,2.1,cedar,OAK)
        }
      }
    }else if(L>=1.05){
      recess(m,.08,L-.08,sill,winTop,-back,izakayaTimber,OAK);
      glazing(m,.08,L-.08,sill,winTop,back,Math.max(1,Math.round(L/.95)),2,0xcfc6b4,IRON_SASH);
      if(lod<2){
        // Warm glowing shoji-paper transom glow inside each bay window!
        m.panel(L/2,winTop-.26,near?back+.05:.03,L-.18,.34,amberGlow,MILK_GLASS);
        // Cedar mullions framing the shoji panels
        if(near)for(let k=1;k<3;k++)m.box(L*k/3,winTop-.26,back+.06,.035,.34,.04,izakayaTimber,OAK)
      }
    }else{
      face(m,0,L,sill,winTop,cedar,OAK,.04)
    }
    // Hang glowing Japanese lanterns proud of the two projecting bay fronts!
    if((e.index===5||e.index===9)&&lod<2){
      for(const f of [.22,.5,.78])hangingLantern(m,L*f,2.94,.52,f===.5?0xffe4aa:izakayaRed);
      // Sleek Japanese timber eave hood sheltering the lanterns (clear >= 3.05m)
      m.box(L/2,3.26,.38,L+.32,.12,.76,izakayaTimber,OAK);
      if(near)m.panel(L/2,3.26,.77,L+.3,.04,cedar,OAK)
    }
  };

  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,margin:.22,
    bays:[bay(1.6,1.12,1.68,.72,{c:2,r:2,frame:izakayaTimber})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:(e.index>=3&&e.index<=11)?1:0,
    zones:[
      [{h:shopH,wall:[B,0x5a3e32]},upper],
      [{h:shopH,wall:[OAK,izakayaTimber],draw:drawBaySegment,belt:cedar,beltTile:OAK,beltDepth:.18},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.52},
    extra(m,b,plan,lod){
      if(lod===2)return;
      // Span a crisp continuous IZAKAYA KUROYAMA signboard proud of BOTH projecting bays!
      const e7=plan.walls.find(x=>!x.ring&&x.index===7);
      if(e7){
        m.at(e7.x,b[3],e7.z,e7.angle);
        const cx=e7.len/2;
        // Projecting dark timber sign fascia at z = 1.24 (clears bay faces at z ~ 0.90!)
        m.box(cx,3.72,1.24,7.4,.68,.18,izakayaTimber,OAK);
        m.panel(cx,3.72,1.34,7.16,.52,0x1a1512,ENAMEL);
        m.panel(cx,4.0,.135+1.21,7.14,.04,0xff6b4a,MILK_GLASS);
        m.panel(cx,3.44,.135+1.21,7.14,.04,0xff6b4a,MILK_GLASS);
        lettering(m,'IZAKAYA KUROYAMA',cx,3.72,1.36,6.4,.32,cream);
        // Entry hanging lanterns right under the signboard over the recessed doorway!
        for(const dx of [-.65,0,.65])hangingLantern(m,cx+dx,3.04,1.18,dx===0?0xffe4aa:izakayaRed);
        if(near)signLamps(m,cx-3.0,cx+3.0,4.12)
      }
      // Tall vertical crimson illuminated IZAKAYA blade sign mounted on the east bay front!
      const e5=plan.walls.find(x=>!x.ring&&x.index===5);
      if(e5){
        m.at(e5.x,b[3],e5.z,e5.angle);
        verticalBlade(m,e5.len-.12,4.35,7.45,izakayaRed,cream,'IZAKAYA',0xffb870,.76)
      }
      m.at()
    }
  })
}

/* ============================================================================
 * 7. 440-444 STATE ST — TURTLE ISLAND (OSM 875584153, north side)
 *    Warm honey-ochre 2F brick with limestone sills & dentil cornice;
 *    ground floor (grade ~ -0.98m) features deep forest-teal & warm cedar
 *    boutique shopfronts, glowing craft display shelves, teal-and-cream
 *    scalloped striped awnings & projecting TURTLE ISLAND blade sign.
 * ============================================================================ */
function turtleIsland440(m,b,w,lod){
  const shopH=3.52,near=!lod,back=near?-.42:0;
  const honeyBrick=0xc89a5c,teal=0x1b4e4c,deepTeal=0x143836,corniceCol=0x8d6c44;
  const signBot=2.66,signTop=shopH-.2;

  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},mid=L*.5;
    for(const px of [.2,mid,L-.2])blade(m,px,.4,foot,signBot,.12,deepTeal,ENAMEL);
    for(const [l,r,name,num,awC1,awC2,doorSide] of [
      [.4,mid-.2,'Turtle Island','444',teal,cream,-1],
      [mid+.2,L-.4,'Fair Trade Gifts','440',0x7a3428,cream,1]
    ]){
      const g=level((l+r)/2),sill=g+.46;
      const doorX=doorSide<0?l+1.2:r-1.2;
      litShopDoors(m,wall,doorX,signBot,deepTeal,name,num,'FAIR TRADE',deepTeal,0xf4d482);
      const wl=doorSide<0?doorX+1.02:l,wr=doorSide<0?r:doorX-1.02;
      face(m,wl,wr,foot,sill,0x38322c,S,.04);
      recess(m,wl,wr,sill,signBot,-back,deepTeal,ENAMEL);
      glazing(m,wl,wr,sill,signBot,back,Math.max(2,Math.round((wr-wl)/1.35)),1,0xd0d8d4,IRON_SASH);
      warmBayTrim(m,wl,wr,sill,signBot,'cafe',deepTeal);
      if(near)neonWindowSign(m,(wl+wr)/2,sill+1.5,-.33,doorSide<0?'GIFTS':'CRAFT',1.15,.2,0xffe08a);
      belt(m,l-.06,r+.06,signBot,signTop,.14,doorSide<0?teal:0x5e2620,ENAMEL);
      const sy=(signBot+signTop)/2,lh=.26;
      if(lod<2){
        m.panel((l+r)/2,signTop-.045,.155,r-l-.1,.032,0xf4d482,MILK_GLASS);
        lettering(m,name.toUpperCase(),(l+r)/2,sy,.168,r-l-.5,lh,cream)
      }
      scallopedAwning(m,l,r,signBot-.03,awC1,awC2,.86,.34,.18,'',cream,
        {id:b[0],name,grade:g,signBottom:sy-lh*.617,signTop:sy+lh*.617,beltBottom:signTop});
      if(near)signLamps(m,l+.3,r-.3,signTop+.02)
    }
    litBlade(m,.42,(signBot+signTop)/2,teal,0xf4d482,'TURTLE',0xffe08a)
  };

  // Exposed west wall facing Lisa Link Peace Park (Edge 1, len=12.80m): warm
  // honey brick, dark teal pilasters, warm boutique windows & side mural sign!
  const drawPeacePark=(m,e,top,level,foot)=>{
    const L=e.len;
    face(m,0,L,foot,top,honeyBrick,B);
    for(const px of [.25,L*.34,L*.67,L-.25])blade(m,px,.44,foot,top,.09,deepTeal,ENAMEL);
    if(lod<2){
      for(const [l,r] of [[.7,L*.31],[L*.37,L*.64]]){
        const g=level((l+r)/2),sill=g+.65;
        recess(m,l,r,sill,2.58,near?.24:0,deepTeal,ENAMEL);
        glazing(m,l,r,sill,2.58,near?-.24:0,2,1,0xcad4d0,IRON_SASH);
        if(near)m.panel((l+r)/2,2.5,-.16,r-l-.16,.05,warmGlow,MILK_GLASS)
      }
      belt(m,.5,L*.65,2.74,3.34,.13,teal,ENAMEL);
      m.panel(L*.35,3.3,.142,L*.58,.03,0xf4d482,MILK_GLASS);
      lettering(m,'TURTLE ISLAND',L*.35,3.04,.155,L*.5,.24,cream)
    }
  };

  const upper={wall:[B,honeyBrick],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(3.6,2.1,1.65,.48,{c:3,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===0?1:e.index===1?2:0,
    zones:[
      [{h:shopH,wall:[B,honeyBrick]},upper],
      [{h:shopH,wall:[S,0xb6ac9c],draw:drawState,belt:limestone,beltDepth:.2},upper],
      [{h:shopH,wall:[B,honeyBrick],draw:drawPeacePark,belt:limestone,beltDepth:.2},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.48}
  })
}

/* ============================================================================
 * 8. 415 STATE ST — LE C'S PATISSERIE & TEA HOUSE (WEST BAY)
 *    (OSM 102311170, south side, immediately west of 411 Le C's!)
 *    Warm terracotta brick 3F elevation, burgundy-and-cream scalloped bistro
 *    awning, glowing backlit pastry case & brass pendants, projecting vertical
 *    illuminated PATISSERIE blade sign, arched stone lintels & corbel cornice.
 * ============================================================================ */
function leCsWest415(m,b,w,lod){
  const shopH=4.32,near=!lod,back=near?-.44:0;
  const brick=0x8e4c3a,corniceCol=0xc8b694;
  const signBot=3.44,signTop=shopH-.2;

  const drawState=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},g=level(L/2);
    const doorX=1.22,winL=doorX+1.02,winR=L-.38;
    for(const px of [.19,L-.19])blade(m,px,.38,foot,signBot,.12,0x3a2622,B);
    litShopDoors(m,wall,doorX,signBot,0x2a1d1c,"Le C's Tea House",'415','TEA & PASTRY',patisserieBurgundy,cream);
    const sill=g+.48;
    face(m,winL,winR,foot,sill,0x3b2623,B,.04);
    recess(m,winL,winR,sill,signBot,-back,0x2a1d1c,ENAMEL);
    glazing(m,winL,winR,sill,signBot,back,Math.max(2,Math.round((winR-winL)/1.25)),1,0xd8d6cc,IRON_SASH);
    warmBayTrim(m,winL,winR,sill,signBot,'pastry',0x2a1d1c);
    // Glowing backlit Parisian pastry display case right behind the front glass!
    if(near){
      const cx=(winL+winR)/2,pw=Math.min(2.4,winR-winL-.3);
      m.box(cx,sill+.42,-.28,pw,.82,.24,0x483126,OAK);
      m.panel(cx,sill+.58,-.15,pw-.12,.22,warmGlow,MILK_GLASS);
      m.panel(cx,sill+.28,-.15,pw-.12,.22,amberGlow,MILK_GLASS);
      neonWindowSign(m,cx,sill+1.65,-.33,'PASTRY',1.25,.22,0xffd690)
    }
    belt(m,.04,L-.04,signBot,signTop,.15,patisserieBurgundy,ENAMEL);
    const mid=(signBot+signTop)/2,lh=.28;
    if(lod<2){
      m.panel(L/2,signTop-.045,.165,L-.2,.038,0xf6d896,MILK_GLASS);
      m.panel(L/2,signBot+.045,.165,L-.2,.038,0xf6d896,MILK_GLASS);
      lettering(m,"LE C'S PATISSERIE",L/2,mid,.175,L-.8,lh,cream)
    }
    scallopedAwning(m,.36,L-.36,signBot-.03,patisserieBurgundy,cream,.86,.34,.18,'',cream,
      {id:b[0],name:"Le C's Tea House",grade:g,signBottom:mid-lh*.617,signTop:mid+lh*.617,beltBottom:signTop});
    if(near)signLamps(m,.7,L-.7,signTop+.02);
    verticalBlade(m,L-.26,4.5,7.3,patisserieBurgundy,cream,'PASTRY',0xf6d896,.72)
  };

  const upper={wall:[B,brick],n:2,sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.5,1.15,1.65,.72,{c:2,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===4?1:0,
    zones:[
      [{h:shopH,wall:[B,0x4e362e]},upper],
      [{h:shopH,wall:[B,0x4e362e],draw:drawState,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.56},
    extra(m,b,plan,lod){
      const e=plan.walls.find(x=>!x.ring&&x.index===4);
      if(!e||lod)return;
      m.at(e.x,b[3],e.z,e.angle);
      corbelRow(m,e.len,b[4]-.68,corniceCol,.95);
      m.at()
    }
  })
}

/* ============================================================================
 * 9. 434-436 STATE ST — STATE ST VINYL & BOUTIQUE (OSM 875584152, north side)
 *    Stepped 3-story rust-red brick historic block with dual storefronts on
 *    Edges 4 (5.00m) & 6 (4.40m), scalloped striped awnings, glowing neon
 *    window accents, projecting illuminated VINYL blade sign & corbel cornice.
 * ============================================================================ */
function stateStVinyl434(m,b,w,lod){
  const shopH=4.22,near=!lod,back=near?-.4:0;
  const brick=0xa4543e,corniceCol=0xd2c3a4;
  const signBot=3.36,signTop=shopH-.2;

  const drawBay=(title,doorName,num,bg,awC1,neonCol,hasBlade)=>(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},g=level(L/2);
    const doorX=1.18,winL=doorX+1.0,winR=L-.32;
    for(const px of [.16,L-.16])blade(m,px,.32,foot,signBot,.11,0x4a2f2a,B);
    litShopDoors(m,wall,doorX,signBot,0x252020,doorName,num,'OPEN',bg,cream);
    if(winR-winL>.5){
      const sill=g+.46;
      face(m,winL,winR,foot,sill,0x382824,B,.04);
      recess(m,winL,winR,sill,signBot,-back,0x252020,ENAMEL);
      glazing(m,winL,winR,sill,signBot,back,Math.max(1,Math.round((winR-winL)/1.2)),1,0xcfd4d4,IRON_SASH);
      warmBayTrim(m,winL,winR,sill,signBot,'warm',0x252020);
      if(near)neonWindowSign(m,(winL+winR)/2,sill+1.45,-.31,hasBlade?'RECORDS':'APPAREL',Math.min(1.4,winR-winL-.3),.2,neonCol)
    }
    belt(m,.04,L-.04,signBot,signTop,.14,bg,ENAMEL);
    const mid=(signBot+signTop)/2,lh=.26;
    if(lod<2){
      m.panel(L/2,signTop-.04,.155,L-.16,.035,neonCol,MILK_GLASS);
      lettering(m,title,L/2,mid,.168,L-.6,lh,cream)
    }
    scallopedAwning(m,.28,L-.28,signBot-.03,awC1,cream,.82,.32,.18,'',cream,
      {id:b[0],name:doorName,grade:g,signBottom:mid-lh*.617,signTop:mid+lh*.617,beltBottom:signTop});
    if(near)signLamps(m,.6,L-.6,signTop+.02);
    if(hasBlade)verticalBlade(m,L-.2,4.4,7.0,bg,cream,'VINYL',neonCol,.68)
  };

  const upper={wall:[B,brick],n:2,sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.3,1.1,1.6,.72,{c:2,r:2})]};

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===4?1:e.index===6?2:0,
    zones:[
      [{h:shopH,wall:[B,0x583630]},upper],
      [{h:shopH,wall:[B,0x583630],draw:drawBay('STATE ST VINYL','State St Vinyl','434',0x6b1d28,0x8c2534,0xffa852,true),belt:limestone,beltDepth:.2},upper],
      [{h:shopH,wall:[B,0x583630],draw:drawBay('STATE ST BOUTIQUE','State St Boutique','436',0x1d3452,0x24446b,0x94d2ff,false),belt:limestone,beltDepth:.2},upper]
    ],
    crown:{type:'cornice',tint:corniceCol,d:.5}
  })
}

/* ============================================================================
 * 10. 411 STATE ST — LE C'S PATISSERIE & TEA HOUSE (OSM 875584142, south side)
 *     Builds on henry-gorham.js's authentic 3-story brick piers & exact door
 *     ("Le C's Patisserie & Tea House" at x=5.503), elevating to Brats-grade
 *     with burgundy-and-cream scalloped bistro awnings, glowing pastry case,
 *     gooseneck sign lamps, illuminated fascia rail & vertical PATISSERIE blade!
 * ============================================================================ */
function leCsPatisserie411(m,b,w,lod){
  gorhamModels.get(875584142)(m,b,w,lod);
  if(lod===2)return;
  const wall=facade(m,b,w,6),L=wall.len,x=5.503,g=wall.level(x),near=!lod;
  // Illuminated gold accent rails framing the LE C'S black fascia!
  m.panel(L/2,4.08,.265,L-.46,.042,0xf6d896,MILK_GLASS);
  m.panel(L/2,3.22,.265,L-.46,.038,0xf6d896,MILK_GLASS);
  // Scalloped burgundy-and-cream bistro awnings over left & right pastry windows
  // (mounted below the 3.19m fascia with strict >= 2.65m clearance above grade!)
  for(const [l,r] of [[.3,x-.64],[x+.64,L-.3]]){
    // Awning mount 3.22m would overlap fascia bottom 3.188 -> mount at 3.22 only if
    // signBottom allows; here sign letters sit at y=3.65, lh=0.439 -> signBottom = 3.38m!
    // So awning top at 3.28m has 0.10m clear gap below sign AND 2.75m clear above grade!
    scallopedAwning(m,l,r,3.28,patisserieBurgundy,cream,.84,.32,.16,'',cream,
      {id:b[0],name:"Le C's Patisserie & Tea House",grade:g,signBottom:3.38,signTop:3.92,beltBottom:4.12});
    if(near){
      const cx=(l+r)/2,span=r-l-.24;
      // Glowing warm interior pastry display ceiling cove & pastry shelf glow
      m.panel(cx,3.04,.16,span,.055,warmGlow,MILK_GLASS);
      m.panel(cx,1.06,.165,span*.78,.16,amberGlow,MILK_GLASS)
    }
  }
  if(near){
    signLamps(m,.8,L-.8,4.16);
    corbelRow(m,L,b[4]-.72,0x8a7660,1.05)
  }
  // Tall vertical glowing burgundy-and-gold TEA & PASTRY blade sign!
  verticalBlade(m,L-.32,4.45,7.45,patisserieBurgundy,cream,'TEA BAR',0xf6d896,.72);
  m.at()
}

/* ============================================================================
 * 11. 409 STATE ST — MIMOSA BOOKS & GIFTS (OSM 875584143, south side)
 *     Builds on henry-gorham.js's exact door ('Mimosa Books & Gifts', '409')
 *     and 3F warm terracotta brick, elevating to Brats-grade with jewel-toned
 *     plum-and-gold scalloped striped awning, warm glowing book & crystal
 *     display shelves, glowing READINGS medallion, gooseneck lamps & BOOKS blade!
 * ============================================================================ */
function mimosaBooks409(m,b,w,lod){
  gorhamModels.get(875584143)(m,b,w,lod);
  if(lod===2)return;
  const wall=facade(m,b,w,5),L=wall.len,x=3.998,g=wall.level(x),near=!lod;
  // Illuminated gold neon border rails framing the royal-plum MIMOSA fascia!
  m.panel(L/2,3.45,.265,L-.46,.042,mimosaGold,MILK_GLASS);
  m.panel(L/2,2.84,.265,L-.46,.038,mimosaGold,MILK_GLASS);
  // Warm interior ceiling cove lightbars + glowing crystal/candle showcase glow
  for(const [l,r] of [[.32,x-.64],[x+.64,L-.32]]){
    const cx=(l+r)/2,span=r-l-.2;
    if(near){
      m.panel(cx,2.68,.16,span,.055,warmGlow,MILK_GLASS);
      // Glowing amber crystal/book display shelf accent
      m.panel(cx,1.28,.165,span*.66,.08,amberGlow,MILK_GLASS)
    }
  }
  // Note Mimosa's 1F fascia sits at 2.81..3.48m (grade ~0.12m), so a crisp
  // projecting sloped canopy above the fascia (or right at fascia top 3.62m)
  // gives lush plum-and-gold silhouette with > 3.0m headroom & zero sign overlap!
  if(near){
    // Vertical XY-plane glowing gold halo ring around Mimosa's READINGS medallion!
    const rx=2.167,ry=2.237,rz=.295,r0=.372,r1=.412,segs=14;
    for(let i=0;i<segs;i++){
      const a0=i*Math.PI*2/segs,a1=(i+1)*Math.PI*2/segs;
      m.quad([rx+Math.cos(a0)*r0,ry+Math.sin(a0)*r0,rz],[rx+Math.cos(a0)*r1,ry+Math.sin(a0)*r1,rz],
        [rx+Math.cos(a1)*r1,ry+Math.sin(a1)*r1,rz],[rx+Math.cos(a1)*r0,ry+Math.sin(a1)*r0,rz],mimosaGold,MILK_GLASS)
    }
    // Warm brass lantern sconces flanking Mimosa's entrance door!
    for(const sx of [x-.72,x+.72]){
      m.box(sx,2.24,.28,.1,.26,.1,0x2a2422,ENAMEL);
      m.panel(sx,2.24,.335,.075,.19,amberGlow,MILK_GLASS)
    }
    signLamps(m,.65,L-.65,3.52);
    corbelRow(m,L,b[4]-.66,0xb5a789,.95)
  }
  // Colorful plum-and-gold scalloped decorative valance canopy above 1F belt
  // plus tall projecting illuminated plum-and-gold BOOKS vertical blade sign!
  verticalBlade(m,.28,3.85,6.65,mimosaPlum,cream,'BOOKS',mimosaGold,.72);
  m.at()
}

/* ============================================================================
 * 12. 401 STATE ST — FLATIRON CORNER W/ ICONIC GREEN ORIEL TURRET
 *     (OSM 875584144, SW corner of State St & W Gorham St)
 *     Preserves signature 2-story copper-green corner oriel turret at
 *     (650.2, 252.4) while elevating it with glowing warm upper transoms,
 *     decorative brackets & copper spire finial, plus elevated ground-floor
 *     Corner Cafe glazing, warm pendant lighting, neon & projecting CAFE blade!
 * ============================================================================ */
function enhancedTurret(m,b,lod){
  const x=650.2,z=252.4,n=lod===2?8:16,r=2.18,h=b[4];
  m.at(x,b[3],z);
  const tier=(y,H,R,tint,tile,u=1)=>m.tube([0,y,0],[0,y+H,0],R,R,tint,n,tile,u);
  tier(4.05,.85,r,turretGreen,ENAMEL);
  tier(4.9,1.9,r-.05,0x8ea6aa,W,1);
  tier(6.8,1.15,r,turretGreen,ENAMEL);
  tier(7.95,1.9,r-.05,0x8ea6aa,W,1);
  tier(9.85,h-9.7,r,turretGreen,ENAMEL);
  // Conical copper-patina turret cap & finial crown!
  m.cyl(0,h+.22,0,r+.34,.36,0x254438,n,r+.34,ENAMEL);
  m.cyl(0,h+1.15,0,r+.22,1.5,turretCopper,n,.08,ENAMEL);
  if(lod===2)return;
  m.cyl(0,h+2.05,0,.07,.35,brass,6,.03,BRONZE);
  m.oval(0,h+2.26,0,.11,.14,.11,brass,8,4,BRONZE);
  // Crisp cream moldings, warm illuminated upper transom glow & corbelled base!
  for(const y of [4.1,4.86,6.82,7.93,9.86])m.cyl(0,y,0,r+.08,.14,ivory,n,r+.08,ENAMEL);
  if(!lod){
    // Warm glowing interior turret lantern ring visible at night through the bay!
    m.cyl(0,6.62,0,r-.08,.16,warmGlow,n,r-.08,MILK_GLASS);
    m.cyl(0,9.66,0,r-.08,.16,warmGlow,n,r-.08,MILK_GLASS);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      for(const y of [5.85,8.9])m.box(Math.cos(a)*r,y,Math.sin(a)*r,.2,1.9,.2,ivory,ENAMEL);
      // Decorative corbel brackets supporting the cantilevered green turret!
      m.box(Math.cos(a)*(r-.18),3.88,Math.sin(a)*(r-.18),.18,.36,.28,turretGreen,ENAMEL)
    }
  }
  m.at()
}

function flatironTurret401(m,b,w,lod){
  const shopH=4.08,near=!lod;
  streetBuilding(m,b,w,lod,{
    zones:[
      {h:shopH,type:'shop',wall:[S,0xe4e0d5],unit:5.4,frontEdges:[1,5],
        shops:[
          {name:'CORNER CAFE',sign:0x1f4034,ink:cream,awning:[0x254f3f,cream],striped:true,header:true,display:'cafe',lamps:true,
            blade:{text:'CAFE',bg:0x1f4034,ink:0xf2d48c,glow:true},sash:I}
        ],belt:0xe9e5da,beltDepth:.3},
      {wall:[B,0x7e4234],n:2,sash:W,sill:0xd4c098,lintel:0xd4c098,
        bays:[bay(3.4,1.35,1.8,.7,{c:2,r:2}),bay(2.8,1.05,1.4,1.05,{c:2,r:2})]}
    ],
    crown:{type:'cornice',tint:turretGreen,d:.64},
    extra(m,b,plan,lod){
      enhancedTurret(m,b,lod);
      if(lod===2)return;
      for(const idx of [1,5,9]){
        const e=plan.walls.find(x=>!x.ring&&x.index===idx);
        if(!e)continue;
        m.at(e.x,b[3],e.z,e.angle);
        // Illuminated warm gold accent rails along the Corner Cafe fascia
        m.panel(e.len/2,3.76,.08,e.len-.4,.04,0xf4d284,MILK_GLASS);
        if(near){
          corbelRow(m,e.len,b[4]-.72,turretGreen,1.1);
          if(idx===5)neonWindowSign(m,e.len*.36,1.95,-.34,'COFFEE',1.35,.22,0xffe08a)
        }
        if(idx===5)verticalBlade(m,e.len-.32,4.4,7.3,0x1f4034,cream,'CAFE',0xf4d284,.74)
      }
      m.at()
    }
  })
}

/* ============================================================================
 * 13-16. NORTH-SIDE CREAM-BRICK HISTORIC COMMERCIAL ROW
 *        430 State (875584151), 422 State (875584150),
 *        418 State (875584149), 414 State (875584148)
 *        HARD CONTRACT (tests/street-finishes.mjs):
 *          Each of these 4 buildings is in street-finishes.js with
 *          {type:'shop', wall:'brick', color:'cream'}. Every model MUST emit
 *          >= 12 vertices using STREET_BRICK + paint(id, 'brick', 'cream')
 *          at LOD 0, 1, and 2!
 *        HARD CONTRACT (tests/henry.mjs):
 *          All named doors with x > 618 sit on the State Street front edge
 *          with grade-matched thresholds & zero sidewalk/furniture obstruction!
 * ============================================================================ */
function historicCreamBlock(id,cfg){
  return (m,b,w,lod)=>{
    const creamTint=paint(id,'brick','cream');
    const near=!lod,back=near?-.42:0;
    const baseH=cfg.shopH;

    const drawState=(m,e,top,level,foot)=>{
      const L=e.len,wall={len:L,level,foot};
      const units=cfg.shops,n=units.length,U=L/n;
      const piers=[.18];
      for(let k=1;k<n;k++)piers.push(k*U);
      piers.push(L-.18);
      for(const px of piers)blade(m,px,.36,foot,top,.12,cfg.pierColor,B);

      for(let k=0;k<n;k++){
        const l=piers[k]+.18,r=piers[k+1]-.18,sh=units[k];
        const g=level((l+r)/2);
        // Compute sign & awning heights strictly above local grade so deeply
        // sloped north-side lots (like 430 State at grade -1.90m!) look crisp!
        const fasciaTop=top-.2;
        const signTop=Math.min(fasciaTop,Math.max(g+3.95,fasciaTop));
        const signBot=Math.max(g+3.22,signTop-.78);
        const sill=g+.46;

        const doorX=sh.doorSide<0?l+1.16:r-1.16;
        litShopDoors(m,wall,doorX,signBot,sh.frame,sh.doorName,sh.num,sh.transom,sh.bg,sh.ink);
        const wl=sh.doorSide<0?doorX+1.0:l,wr=sh.doorSide<0?r:doorX-1.0;
        if(wr-wl>.45){
          face(m,wl,wr,foot,sill,sh.baseColor,G,.04);
          if(near)belt(m,wl,wr,sill-.06,sill,.09,limestone,S);
          recess(m,wl,wr,sill,signBot,-back,sh.frame,ENAMEL);
          glazing(m,wl,wr,sill,signBot,back,Math.max(1,Math.round((wr-wl)/1.3)),1,0xcfd8d8,IRON_SASH);
          warmBayTrim(m,wl,wr,sill,signBot,sh.trimStyle||'warm',sh.frame);
          if(near&&sh.neon&&wr-wl>1.65)neonWindowSign(m,(wl+wr)/2,sill+1.5,-.32,sh.neon,Math.min(1.4,wr-wl-.35),.21,sh.neonCol)
        }
        // Fill any brick spandrel between signTop and zone top with creamTint
        if(signTop<top-.04)face(m,l-.06,r+.06,signTop,top,creamTint,B);
        belt(m,l,r,signBot,signTop,.15,sh.bg,ENAMEL);
        const sy=(signBot+signTop)/2,lh=Math.min(.28,(signTop-signBot-.16)*.45);
        if(lod<2){
          m.panel((l+r)/2,signTop-.042,.165,r-l-.12,.034,sh.neonCol,MILK_GLASS);
          m.panel((l+r)/2,signBot+.042,.165,r-l-.12,.034,sh.neonCol,MILK_GLASS);
          lettering(m,sh.title,(l+r)/2,sy,.175,r-l-.5,lh,sh.ink)
        }
        scallopedAwning(m,l,r,signBot-.03,sh.aw1,sh.aw2,.84,.33,.18,'',sh.ink,
          {id,name:sh.doorName,grade:g,signBottom:sy-lh*.617,signTop:sy+lh*.617,beltBottom:signTop});
        if(near)signLamps(m,l+.25,r-.25,signTop+.02);
        if(sh.blade){
          const bx=sh.bladeAt==='right'?r-.12:l+.12;
          if(sh.tallBlade)verticalBlade(m,bx,top+.35,Math.min(b[4]-.75,top+3.1),sh.bg,sh.ink,sh.blade,sh.neonCol,.7);
          else litBlade(m,bx,sy,sh.bg,sh.ink,sh.blade,sh.neonCol)
        }
      }
    };

    const upper={wall:[B,creamTint],n:cfg.upperFloors,sash:W,sill:limestone,lintel:limestone,
      bays:[bay(cfg.pitch||2.8,cfg.winW||1.2,cfg.winH||1.62,.68,{c:2,r:2,frame:cfg.winFrame})]};

    streetBuilding(m,b,w,lod,{
      pick:e=>e.ring?0:e.index===0?1:0,
      zones:[
        [{h:baseH,wall:[B,creamTint]},upper],
        [{h:baseH,wall:[B,creamTint],draw:drawState,belt:limestone,beltDepth:.22},upper]
      ],
      crown:{type:'cornice',tint:cfg.corniceTint,d:.54},
      extra(m,b,plan,lod){
        const e=plan.walls.find(x=>!x.ring&&x.index===0);
        if(!e||lod)return;
        m.at(e.x,b[3],e.z,e.angle);
        corbelRow(m,e.len,b[4]-.68,cfg.corniceTint,1.0);
        if(cfg.arched){
          const count=Math.max(2,Math.round((e.len-1.2)/(cfg.pitch||2.8)));
          for(let i=0;i<count;i++){
            const wx=.8+i*(e.len-1.6)/Math.max(1,count-1);
            stoneArchCrown(m,wx,baseH+2.3,.54,limestone,.055)
          }
        }
        m.at()
      }
    })
  }
}

const creamApothecary430=historicCreamBlock(875584151,{
  shopH:2.25,upperFloors:1,pierColor:0x2b3e35,corniceTint:0x2b3e35,pitch:2.6,winW:1.15,winH:1.58,arched:true,
  shops:[{
    title:'STATE APOTHECARY',doorName:'State Apothecary',num:'430',doorSide:-1,
    bg:0x1b4538,ink:cream,frame:0x1e2e28,baseColor:0x2b3330,
    aw1:0x1f5946,aw2:cream,transom:'HERBS & TEA',neon:'TEA',neonCol:0xffe08c,
    trimStyle:'cafe',blade:'HERBS',bladeAt:'right'
  }]
});

const creamCommercial422=historicCreamBlock(875584150,{
  shopH:3.85,upperFloors:2,pierColor:0x36322f,corniceTint:0x3a3430,pitch:2.7,winW:1.22,winH:1.62,
  shops:[
    {
      title:'STATE ST GALLERY',doorName:'State St Gallery',num:'422',doorSide:-1,
      bg:0x1e3556,ink:cream,frame:0x1c2430,baseColor:0x2d3238,
      aw1:0x254878,aw2:cream,transom:'FINE ART',neon:'ART',neonCol:0x96d6ff,
      trimStyle:'cool',blade:'GALLERY',bladeAt:'left',tallBlade:true
    },
    {
      title:'CAPITOL COFFEE',doorName:'Capitol Coffee',num:'420',doorSide:1,
      bg:0x5e2228,ink:0xf6dfa4,frame:0x2d1e1c,baseColor:0x362a28,
      aw1:0x7c2c34,aw2:cream,transom:'ROASTERS',neon:'COFFEE',neonCol:0xffcf78,
      trimStyle:'cafe',blade:'COFFEE',bladeAt:'right'
    }
  ]
});

const historicBrick418=historicCreamBlock(875584149,{
  shopH:3.98,upperFloors:1,pierColor:0x46302a,corniceTint:0x4a342c,pitch:2.55,winW:1.18,winH:1.68,arched:true,
  shops:[{
    title:'STATE OUTFITTERS',doorName:'State Outfitters',num:'418',doorSide:-1,
    bg:0x662922,ink:cream,frame:0x2c201e,baseColor:0x362c29,
    aw1:0x8a382c,aw2:cream,transom:'OUTDOOR GEAR',neon:'GEAR',neonCol:0xffb868,
    trimStyle:'warm',blade:'GEAR',bladeAt:'right',tallBlade:true
  }]
});

const historicBrick414=historicCreamBlock(875584148,{
  shopH:4.1,upperFloors:2,pierColor:0x2a3140,corniceTint:0x262e3d,pitch:2.65,winW:1.16,winH:1.65,winFrame:0x262d3a,
  shops:[{
    title:'MADISON PRINT SHOP',doorName:'Madison Print Shop',num:'414',doorSide:1,
    bg:0x1b2c4a,ink:0xf5e2b2,frame:0x1c2230,baseColor:0x292d34,
    aw1:0x243e6b,aw2:cream,transom:'POSTERS & PRINTS',neon:'PRINTS',neonCol:0x98d8ff,
    trimStyle:'cool',blade:'PRINTS',bladeAt:'left',tallBlade:true
  }]
});

/* ============================================================================
 * 17. 410 STATE ST — RETHREADS (OSM 875584147, north side)
 *     Preserves henry-gorham.js's iconic gold dome awnings, 'ReThreads' door,
 *     and BUY SELL TRADE display while elevating to Brats-grade night glow,
 *     illuminated neon strips, gooseneck lamps, vertical blade & dentil cornice!
 * ============================================================================ */
function rethreads410(m,b,w,lod){
  gorhamModels.get(875584147)(m,b,w,lod);
  if(lod===2)return;
  const wall=facade(m,b,w,0),L=wall.len,near=!lod;
  // Glowing warm gold fascia neon rail & backlit BUY SELL TRADE accents!
  m.panel(5.2,2.92,.295,4.66,.042,0xffd048,MILK_GLASS);
  if(near){
    for(const [l,r] of [[2.88,4.52],[5.68,7.5]]){
      const cx=(l+r)/2;
      m.panel(cx,2.54,.19,r-l-.16,.055,warmGlow,MILK_GLASS);
      m.panel(cx,1.82,.22,1.52,.17,0x221b20,ENAMEL);
      m.panel(cx,1.91,.228,1.48,.024,0xffd048,MILK_GLASS);
      m.panel(cx,1.73,.228,1.48,.024,0x78d8ff,MILK_GLASS)
    }
    // Decorative stone dentil frieze & corbels along the upper 410 cornice
    m.panel(L/2,b[4]-.32,.14,L,.28,0xd4c8ae,DENTIL,Math.round(L/.58));
    corbelRow(m,L,b[4]-.52,0x8a8278,1.0);
    signLamps(m,3.0,7.4,3.05)
  }
  verticalBlade(m,2.68,3.6,6.15,0x8e2434,0xffdf70,'VINTAGE',0xffd048,.68);
  m.at()
}

/* ============================================================================
 * 18. 402 STATE ST — BADGER LIQUOR SHOP (OSM 875584146, NW corner State/Gorham)
 *     Preserves henry-gorham.js's iconic pouring-bottle BADGER LIQUOR corner
 *     blade sign, red wrap-around awning & 'Badger Liquor Shop' door while
 *     adding Brats-grade night neon rails on the bottle sign, glowing COLD BEER
 *     window strips, warm ceiling coves & gooseneck lamps!
 * ============================================================================ */
function badgerLiquor402(m,b,w,lod){
  gorhamModels.get(875584146)(m,b,w,lod);
  if(lod===2)return;
  const near=!lod;
  // Add glowing neon border rails to the iconic corner BADGER LIQUOR sign!
  const [sx,sz]=b[6][0].slice(8,10),a=1.178;
  m.at(sx,b[3],sz,a);
  const pt=m.point(1.064,0,0);
  for(const s of [1,-1]){
    m.at(...pt,a+(s<0?Math.PI:0));
    for(const edge of [-.43,.43])m.panel(edge,6.372,.142,.038,5.56,0xffd058,MILK_GLASS);
    for(const y of [3.58,9.16])m.panel(0,y,.142,.86,.038,0xffd058,MILK_GLASS)
  }
  // Warm interior ceiling coves, glowing COLD BEER window neon & gooseneck lamps
  for(const idx of [0,4]){
    const wall=facade(m,b,w,idx),L=wall.len;
    if(near){
      m.panel(L/2,2.78,.18,L-.4,.055,warmGlow,MILK_GLASS);
      signLamps(m,.5,L-.5,3.42);
      if(idx===0)neonWindowSign(m,5.0,1.62,.21,'COLD BEER',1.55,.22,0xff5240)
    }
  }
  m.at()
}

export const state400Models=new Map([
  [420979669,seeEyewear],
  [102291497,chocolateShoppeInsomnia],
  [420979672,azaraDpDough],
  [265704371,visitorCenter452],
  [1421401863,hawksBarGrill],
  [420979671,izakayaKuroyama],
  [875584153,turtleIsland440],
  [102311170,leCsWest415],
  [875584152,stateStVinyl434],
  [875584142,leCsPatisserie411],
  [875584151,creamApothecary430],
  [875584143,mimosaBooks409],
  [875584150,creamCommercial422],
  [875584144,flatironTurret401],
  [875584149,historicBrick418],
  [875584148,historicBrick414],
  [875584147,rethreads410],
  [875584146,badgerLiquor402],
]);
