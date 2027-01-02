// Authentic Madison State Street pedestrian-mall streetscape fixtures &
// micro-details (blocks 700–100): curved shepherd's-crook lamps with
// block-color semicircular banners & block medallions, arched Downtown Madison
// wayfinding kiosks, paired charcoal trash + blue recycling bins, fluted steel
// bollards, publication box clusters, painted art utility cabinets, flush
// cast-iron circular tree grates, black slatted steel benches, and storefront
// wooden A-frame chalkboards.
//
// Uses existing street-batch tile IDs (0, -2, -3, -6, 12, 37) for 100% WebGPU
// and WebGL 2 parity, seasonal snow integration, and strict LOD falloff.
import {PI,TAU,random} from './geo.js';
import {shade} from './mesh.js';
import {streetCenter} from './state-street.js';

const steel=0x202326,seam=0x35393d,iron=0x2b2f33,silver=0xb4bcc0,cream=0xf5efe2;
const blueRecycle=0x1c60ba,granite=0x7c7974,darkGranite=0x52504c;

// Block identity along State Street (Library Mall east to Capitol Square).
// Colors follow Madison's Downtown BID / State Street corridor block coding.
export function stateBlock(x){
  if(x<213.5)return {num:'700',color:0x9e1b24,accent:0xf4ead4};
  if(x<344.3)return {num:'600',color:0xa31c24,accent:0xf4ead4};
  if(x<543.3)return {num:'500',color:0x862438,accent:0xf2d492};
  if(x<677.4)return {num:'400',color:0xc48b24,accent:0x222528};
  if(x<820.3)return {num:'300',color:0x274c72,accent:0xf4ecdc};
  if(x<972.8)return {num:'200',color:0x17736e,accent:0xf4ecdc};
  return {num:'100',color:0x1e4378,accent:0xf2d488};
}

// Compact vector stroke font rendered as solid quads inside the street batch
// (zero extra textures or draw calls; identical on WebGPU and WebGL 2).
const GLYPHS={
  0:[[0,1],[0,5],[1,6],[3,6],[4,5],[4,1],[3,0],[1,0],[0,1]],
  1:[[1,5],[2,6],[2,0],[0,0],[4,0]],
  2:[[0,5],[1,6],[3,6],[4,5],[4,4],[0,0],[4,0]],
  3:[[0,5],[1,6],[3,6],[4,5],[4,3.5],[2,3],[4,2.5],[4,1],[3,0],[1,0],[0,1]],
  4:[[3.5,0],[3.5,6],[0,2],[4,2]],
  5:[[4,6],[0,6],[0,3.2],[3,3.2],[4,2.3],[4,1],[3,0],[0,0]],
  6:[[4,5.5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1],[4,2.5],[3,3.2],[0,3.2]],
  7:[[0,6],[4,6],[1.2,0]],
  8:[[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3]],
  A:[[0,0],[2,6],[4,0],[3.2,2.2],[.8,2.2]],
  B:[[0,0],[0,6],[3,6],[4,5],[4,3.8],[3,3.1],[0,3.1],[3.2,3.1],[4,2.3],[4,1],[3,0],[0,0]],
  C:[[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1]],
  D:[[0,0],[0,6],[2.6,6],[4,4.8],[4,1.2],[2.6,0],[0,0]],
  E:[[4,6],[0,6],[0,3.1],[3.1,3.1],[0,3.1],[0,0],[4,0]],
  F:[[4,6],[0,6],[0,3.1],[3,3.1],[0,3.1],[0,0]],
  G:[[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1],[4,2.8],[2.2,2.8]],
  H:[[0,0],[0,6],[0,3.1],[4,3.1],[4,6],[4,0]],
  I:[[0,6],[4,6],[2,6],[2,0],[0,0],[4,0]],
  K:[[0,0],[0,6],[0,3],[4,6],[1.4,3.6],[4,0]],
  L:[[0,6],[0,0],[4,0]],
  M:[[0,0],[0,6],[2,2.8],[4,6],[4,0]],
  N:[[0,0],[0,6],[4,0],[4,6]],
  O:[[0,1],[0,5],[1,6],[3,6],[4,5],[4,1],[3,0],[1,0],[0,1]],
  P:[[0,0],[0,6],[3,6],[4,5],[4,3.8],[3,3],[0,3]],
  R:[[0,0],[0,6],[3,6],[4,5],[4,3.8],[3,3],[0,3],[2.2,3],[4,0]],
  S:[[4,5.2],[3,6],[1,6],[0,5.2],[0,4],[1,3.2],[3,2.8],[4,2],[4,1],[3,0],[1,0],[0,.8]],
  T:[[0,6],[4,6],[2,6],[2,0]],
  U:[[0,6],[0,1],[1,0],[3,0],[4,1],[4,6]],
  V:[[0,6],[2,0],[4,6]],
  W:[[0,6],[1,0],[2,3.4],[3,0],[4,6]],
  Y:[[0,6],[2,3.2],[4,6],[2,3.2],[2,0]],
};

export function mallText(m,text,cx,cy,z,scale,ink,side=1,stroke=.52){
  const chars=[...text.toUpperCase()],adv=5.6;
  for(const [i,ch] of chars.entries()){
    const pts=GLYPHS[ch];
    if(!pts)continue;
    const ox=(i-(chars.length-1)/2)*adv;
    const pt=([u,v])=>[cx+side*(ox+u-2)*scale,cy+(v-3)*scale];
    for(let j=1;j<pts.length;j++){
      const [x0,y0]=pt(pts[j-1]),[x1,y1]=pt(pts[j]);
      const d=Math.hypot(x1-x0,y1-y0);
      if(d<1e-5)continue;
      const f=side*stroke*scale/d,nx=(y1-y0)*f,ny=(x0-x1)*f;
      m.quad([x0+nx,y0+ny,z],[x1+nx,y1+ny,z],[x1-nx,y1-ny,z],[x0-nx,y0-ny,z],ink)
    }
  }
}

// Iconic State Street semicircular block-color banner, circular block-number
// crest, optional hanging flower basket, and optional Speed 15 / Buses & Bikes
// regulatory plaque mounted on the lamp pole.
// Always aligns in world-space perpendicular to State Street (projecting away
// from the carriageway over the sidewalk) so both faces of the curved banner,
// the circular block medallion, and the regulatory sign face east & west straight
// down the corridor regardless of the underlying pole's yaw.
export function stateLampBanner(m,worldX,lod,side=1,regSign=false,basket=false){
  if(lod===2)return;
  const blk=stateBlock(worldX),near=!lod;
  // Save current batch transform and align local +x across State Street (south)
  // and local +z west/east along State Street (so banner & medallion face E/W!).
  const {x:mx,y:my0,z:mz,cos:mc,sin:ms}=m;
  // World axis of State Street is ~0.022 rad (east = +x, south = +z).
  // Setting yaw = .022 - PI/2 puts local +x = south (+z world) and local +z = east (+x world).
  m.at(mx,my0,mz,.022-PI/2);
  // side > 0 means north side of street -> project north (-x local);
  // side < 0 means south side of street -> project south (+x local).
  const dir=side>=0?-1:1;
  const yMid=3.02,rOut=.38,xOff=.085*dir;
  // Upper & lower horizontal clamp arms + wrought-iron semicircular outer rim.
  m.box(xOff+dir*.18,yMid+rOut,0,.36,.032,.034,steel);
  m.box(xOff+dir*.18,yMid-rOut,0,.36,.032,.034,steel);
  m.cyl(0,yMid+rOut,0,.084,.055,seam,8,.084);
  m.cyl(0,yMid-rOut,0,.084,.055,seam,8,.084);
  const segs=near?8:5;
  const rim=(i,r)=>{
    const a=-PI/2+PI*i/segs;
    return [xOff+dir*(.06+Math.cos(a)*r),yMid+Math.sin(a)*r]
  };
  for(let i=0;i<segs;i++){
    const [x0,y0]=rim(i,rOut),[x1,y1]=rim(i+1,rOut);
    m.tube([x0,y0,0],[x1,y1,0],.018,.018,steel,near?5:4);
    const [a0,b0]=rim(i,rOut-.03),[a1,b1]=rim(i+1,rOut-.03);
    const [c0,d0]=rim(i,rOut-.10),[c1,d1]=rim(i+1,rOut-.10);
    const inX=xOff+dir*.06;
    // Double-sided colored cloth banner inside the curved D-frame.
    for(const f of [-1,1]){
      const z=f*.011;
      const q=(p0,p1,p2,p3,col)=>f>0?m.quad(p0,p1,p2,p3,col,-2):m.quad(p3,p2,p1,p0,col,-2);
      q([inX,b0,z],[a0,b0,z],[a1,b1,z],[inX,b1,z],blk.color);
      if(near)q([c0,d0,z+f*.004],[a0,b0,z+f*.004],[a1,b1,z+f*.004],[c1,d1,z+f*.004],shade(blk.color,1.16));
    }
  }
  // Subtle cream/accent vertical stripe inside the curved banner.
  if(near)for(const f of [-1,1])
    m.panel(xOff+dir*.19,yMid,f*.016,.042,rOut*1.45,blk.accent);

  // Circular block-number medallion crest right above the curved banner.
  const my=yMid+rOut+.17,mxC=xOff+dir*.20,mr=.148;
  m.cyl(mxC,my,0,.024,.09,steel,6);
  const dn=near?12:8;
  for(const f of [-1,1]){
    const z=f*.018;
    for(let i=0;i<dn;i++){
      const a0=i*TAU/dn,a1=(i+1)*TAU/dn;
      const p0=[mxC,my,z],p1=[mxC+Math.cos(a0)*mr,my+Math.sin(a0)*mr,z],p2=[mxC+Math.cos(a1)*mr,my+Math.sin(a1)*mr,z];
      if(f>0)m.tri(p0,p1,p2,steel,-2);else m.tri(p0,p2,p1,steel,-2);
      const q1=[mxC+Math.cos(a0)*mr*.82,my+Math.sin(a0)*mr*.82,z+f*.004];
      const q2=[mxC+Math.cos(a1)*mr*.82,my+Math.sin(a1)*mr*.82,z+f*.004];
      if(f>0)m.tri([mxC,my,z+f*.004],q1,q2,blk.color,-2);else m.tri([mxC,my,z+f*.004],q2,q1,blk.color,-2)
    }
    if(near)mallText(m,blk.num,mxC,my,z+f*.009,.0115,blk.accent,f)
  }

  // Optional hanging seasonal flower basket projecting parallel to the sidewalk.
  if(basket&&near){
    const bz=.40,by=3.18;
    m.tube([0,by+.32,0],[0,by+.32,bz],.016,.016,steel,5);
    m.tube([0,by+.12,0],[0,by+.32,bz*.55],.012,.012,steel,4);
    for(const a of [0,TAU/3,2*TAU/3])
      m.tube([0,by+.32,bz],[Math.cos(a)*.17,by+.02,bz+Math.sin(a)*.17],.006,.006,seam,3);
    m.cyl(0,by-.06,bz,.12,.15,0x4a3525,10,.19);
    m.oval(0,by+.04,bz,.22,.11,.22,0x355828,8,4);
    const blooms=[0xc93530,0xf0b238,0xede6d4,0xb8385a];
    for(let k=0;k<7;k++){
      const a=k*2.39,rr=k?(.09+.08*(k%2)):0;
      m.oval(Math.cos(a)*rr,by+.09+(k?0:.04),bz+Math.sin(a)*rr,.055,.045,.055,blooms[k%blooms.length],5,3)
    }
  }

  // Optional "SPEED LIMIT 15 / BUSES & BIKES" regulatory pole plaque mounted
  // facing oncoming eastbound/westbound corridor traffic (local ±z)!
  if(regSign&&near){
    const sy=2.44,f=dir>0?-1:1,sz=f*.092;
    // Sleek dark-aluminum sign backplate + white reflective sign face.
    m.box(0,sy,sz,.38,.50,.024,0x4a5054,-3);
    m.panel(0,sy,sz+f*.014,.36,.48,0xf2efe6,-2);
    m.panel(0,sy+.14,sz+f*.017,.33,.14,0x222528,-2);
    mallText(m,'SPEED',0,sy+.165,sz+f*.022,.0075,cream,f);
    mallText(m,'LIMIT',0,sy+.11,sz+f*.022,.007,cream,f);
    mallText(m,'15',0,sy-.045,sz+f*.021,.024,0x1c1e21,f);
    m.panel(0,sy-.195,sz+f*.017,.33,.065,0x9e1b24,-2);
    mallText(m,'BUS BIKE',0,sy-.195,sz+f*.022,.0055,cream,f)
  }
  Object.assign(m,{x:mx,y:my0,z:mz,cos:mc,sin:ms})
}

// Upgraded State Street curved shepherd's-crook pedestrian lamp with fluted
// pedestal base, wrought-iron crook scroll brace, warm glowing globe, and
// signature State Street block-color curved banner + block-number crest.
export function mallLampFull(m,o,lod){
  const n=lod===0?10:6;
  m.cyl(0,2.394,0,.082,4.89,steel,n,.05,0,false);
  if(lod<2){
    m.cyl(0,.344,0,.197,.815,steel,n,.141);
    m.cyl(0,.798,0,.141,.098,seam,n,.089);
    if(!lod){
      for(const [y,r] of [[.06,.228],[.13,.212],[.696,.153],[.781,.159],[4.241,.074],[4.835,.093]])
        m.cyl(0,y,0,r,.041,seam,n,r,0,false);
      // Subtle cast fluting ribs on the lower pedestal.
      for(let k=0;k<8;k++){
        const a=k*TAU/8,c=Math.cos(a),s=Math.sin(a);
        m.tube([c*.18,.15,s*.18],[c*.14,.69,s*.14],.01,.01,seam,3)
      }
      // Curved wrought-iron scroll brace beneath the crook arm.
      m.tube([0,4.08,.05],[0,4.38,.44],.016,.016,seam,4);
      m.tube([0,4.28,.12],[0,4.41,.72],.015,.015,seam,4)
    }
    m.box(0,4.412,.434,.067,.056,.853,steel)
  }
  // Shepherd's crook with flared bell shade and warm frosted glass globe.
  // Keep luminaire head coordinates exact for NightLights (reach 1.107, y 4.34).
  const arc=t=>[0,4.157+.912*Math.sin(t),.935-.935*Math.cos(t)];
  const steps=lod===0?9:4;
  for(let i=0;i<steps;i++)m.tube(arc(i*1.756/steps),arc((i+1)*1.756/steps),.0435,.0435,steel,lod===0?6:4);
  const [,y,z]=arc(1.756);
  m.cyl(0,y-.181,z,.089,.379,steel,n,.035);
  m.cyl(0,y-.444,z,.238,.192,steel,n,.09);
  m.cyl(0,y-.591,z,.286,.112,seam,n,.227);
  if(lod<2){
    m.cyl(0,y-.662,z,.307,.043,steel,n,.307);
    // Warm cream frosted luminaire globe.
    m.cyl(0,y-.738,z,.178,.116,0xfff0c8,n,.244,-2);
    if(!lod)m.oval(0,y-.80,z,.165,.048,.165,0xfff4d4,8,4,-2)
  }
  stateLampBanner(m,o.x,lod,o.bannerSide??1,!!o.regSign,!!o.basket)
}

// Single State Mall receptacle (charcoal trash bin or vivid blue-hood recycling).
function binUnit(m,ox,lod,recycling){
  const n=lod?8:12,body=0x23272a,hood=recycling?blueRecycle:0x1f2326;
  // Ground skirt & tapered slatted steel cylinder body.
  m.cyl(ox,.06,0,.29,.12,iron,n,.28);
  m.cyl(ox,.48,0,.265,.76,body,n,.29);
  // Domed rain hood with side throw opening.
  m.cyl(ox,.93,0,.305,.16,hood,n,.285,-2);
  m.oval(ox,1.01,0,.285,.12,.285,hood,n,4,-2);
  // Dark recessed throw mouth on front/back.
  for(const s of [-1,1])m.box(ox,.93,s*.275,.28,.11,.05,0x0e1012);
  if(lod)return;
  // Crisp vertical steel slats around the drum.
  for(let i=0;i<14;i++){
    const a=i*TAU/14,u=Math.sin(a),v=Math.cos(a);
    m.tube([ox+u*.275,.11,v*.275],[ox+u*.298,.85,v*.298],.014,.014,0x3a4045,4)
  }
  // Brushed rim collar + white recycling stripe & triangle emblem on blue bin.
  m.cyl(ox,.855,0,.306,.026,silver,n,.306,-3);
  if(recycling){
    m.cyl(ox,.78,0,.296,.052,cream,n,.296,-2);
    for(const s of [-1,1]){
      const z=s*.304;
      m.tri([ox-.055,.61,z],[ox+.055,.61,z],[ox,.70,z],cream,-2);
      m.tri([ox-.028,.63,z+s*.004],[ox+.028,.63,z+s*.004],[ox,.678,z+s*.004],blueRecycle,-2)
    }
  }
}

export function mallBinSingle(m,o,lod){
  binUnit(m,0,lod,!!o.recycling)
}

// Paired State Street black trash + blue-hood recycling station (side by side).
export function mallBins(m,o,lod){
  binUnit(m,-.36,lod,false);
  binUnit(m,.36,lod,true)
}

// Iconic Downtown Madison "STATE STREET" arched wayfinding & poster kiosk
// (modeled from real State Street 200-block kiosk geometry).
export function mallKiosk(m,o,lod){
  const near=!lod,blk=stateBlock(o.x);
  // Stepped dark granite base plinth.
  m.box(0,.07,0,1.46,.14,.44,darkGranite,37);
  m.box(0,.16,0,1.38,.05,.38,granite,37);
  // Side architectural steel uprights & main cabinet box.
  for(const sx of [-.64,.64])m.box(sx,1.26,0,.095,2.14,.30,steel);
  m.box(0,1.24,0,1.20,1.98,.22,iron);
  // Arched vaulted canopy roof (barrel arch along local x).
  const segs=near?10:5,yArch=2.26,rX=.72,rY=.26;
  for(let i=0;i<segs;i++){
    const a0=PI*i/segs,a1=PI*(i+1)/segs;
    const x0=-Math.cos(a0)*rX,y0=yArch+Math.sin(a0)*rY;
    const x1=-Math.cos(a1)*rX,y1=yArch+Math.sin(a1)*rY;
    m.quad([x0,y0,-.22],[x1,y1,-.22],[x1,y1,.22],[x0,y0,.22],shade(steel,1.12),-2);
    if(near){
      for(const f of [-1,1]){
        const z=f*.19;
        if(f>0)m.tri([0,yArch,z],[x0,y0,z],[x1,y1,z],0x272c30);
        else m.tri([0,yArch,z],[x1,y1,z],[x0,y0,z],0x272c30)
      }
    }
  }
  if(lod===2)return;
  // Decorative silver-gray scrollwork header band & circular STATE ST emblem.
  for(const f of [-1,1]){
    const z=f*.196;
    m.panel(0,yArch+.06,z,1.16,.11,0x202428);
    if(near){
      // Brushed silver decorative wave bars flanking the circular badge.
      m.panel(.36,yArch+.07,z+f*.006,.34,.024,silver,-3);
      m.panel(-.36,yArch+.07,z+f*.006,.34,.024,silver,-3);
      m.panel(.32,yArch+.03,z+f*.006,.24,.018,blk.color,-2);
      m.panel(-.32,yArch+.03,z+f*.006,.24,.018,blk.color,-2)
    }
    // Circular "STATE ST" emblem badge on the crown.
    const dn=near?12:8,cr=.125,cy=yArch+.11;
    for(let i=0;i<dn;i++){
      const a0=i*TAU/dn,a1=(i+1)*TAU/dn;
      const p0=[0,cy,z+f*.012],p1=[Math.cos(a0)*cr,cy+Math.sin(a0)*cr,z+f*.012],p2=[Math.cos(a1)*cr,cy+Math.sin(a1)*cr,z+f*.012];
      if(f>0)m.tri(p0,p1,p2,blk.color,-2);else m.tri(p0,p2,p1,blk.color,-2)
    }
    if(near)mallText(m,'STATE',0,cy,z+f*.018,.0065,cream,f)
  }
  // Double-sided glass-framed display panels: Side +z = Downtown Madison Map,
  // Side -z = Vibrant Madison Cultural / Arts / Event Poster.
  const zF=.116,zB=-.116;
  // Front (+z): Wayfinding Map
  m.panel(0,1.32,zF,1.08,1.56,0xf4efe3,-2);
  m.panel(0,1.98,zF+.005,1.04,.20,blk.color,-2);
  if(near){
    mallText(m,'STATE STREET',0,2.00,zF+.011,.011,cream,1);
    mallText(m,'DOWNTOWN MAP',0,1.91,zF+.011,.0065,0xffe8b5,1);
    // Stylized Madison isthmus map: Lake Mendota (top), Lake Monona (bottom),
    // State Street crimson corridor, Capitol Square gold star!
    m.panel(0,1.62,zF+.005,.96,.30,0x7da7c4);
    m.panel(0,.88,zF+.005,.96,.24,0x7da7c4);
    m.panel(0,1.25,zF+.005,.96,.48,0xe6decc);
    // Grid streets
    for(let k=-3;k<=3;k++)m.panel(k*.12,1.25,zF+.008,.012,.44,0xb8b0a0);
    for(let k=-1;k<=1;k++)m.panel(0,1.25+k*.14,zF+.008,.90,.012,0xb8b0a0);
    // State Street axis highlight + Capitol Square diamond
    m.panel(-.06,1.27,zF+.011,.66,.032,0xc4242b);
    m.panel(.28,1.27,zF+.013,.13,.13,0xd99b26);
    m.panel(.28,1.27,zF+.016,.06,.06,cream);
    // Bottom legend strip
    m.panel(0,.66,zF+.006,.96,.12,0x272c30);
    mallText(m,'BLOCK '+blk.num,0,.66,zF+.011,.008,cream,1)
  }
  // Back (-z): Vibrant Madison Cultural / Arts / Overture Poster
  const pCols=[[0x1e354d,0xd88e2c,0xc93830],[0x2c2238,0x1e8a7d,0xf0c24b],[0x4a1f28,0xd96b2b,0x2a6c7d]];
  const pal=pCols[(Math.abs(Math.round(o.x))>>4)%pCols.length];
  m.panel(0,1.32,zB,1.08,1.56,pal[0],-2);
  m.panel(0,1.42,zB-.005,.96,1.10,pal[1],-2);
  if(near){
    m.panel(0,1.46,zB-.009,.62,.62,pal[2],-2);
    m.oval(0,1.50,zB-.012,.22,.22,.01,cream,10,4);
    m.panel(0,1.98,zB-.007,1.02,.18,0x1a1d20,-2);
    mallText(m,'MADISON ARTS',0,1.98,zB-.013,.0095,cream,-1);
    m.panel(0,.74,zB-.007,1.02,.24,cream,-2);
    mallText(m,'OVERTURE',0,.78,zB-.013,.009,0x1e2226,-1);
    mallText(m,'STATE ST',0,.68,zB-.013,.008,pal[2],-1)
  }
}

// Fluted cast-iron/steel pedestrian gateway bollard with silver reflective collar.
export function mallBollard(m,lod){
  const n=lod?7:12;
  m.cyl(0,.04,0,.145,.08,seam,n,.12);
  m.cyl(0,.46,0,.098,.84,steel,n,.086);
  // Dual brushed-silver reflective safety collars near top.
  m.cyl(0,.77,0,.091,.042,silver,n,.091,-3);
  if(!lod){
    m.cyl(0,.68,0,.093,.024,silver,n,.093,-3);
    for(let k=0;k<8;k++){
      const a=k*TAU/8,c=Math.cos(a),s=Math.sin(a);
      m.tube([c*.096,.09,s*.096],[c*.089,.64,s*.089],.008,.008,seam,3)
    }
  }
  m.oval(0,.88,0,.089,.072,.089,steel,n,4)
}

// 3-box Madison publication stand (Isthmus, Badger Herald, Daily Cardinal).
export function mallNewsbox(m,o,lod){
  const near=!lod;
  // Ground steel bar rail tying the three boxes neatly together.
  m.box(0,.035,0,1.42,.07,.44,iron);
  const specs=[
    {x:-.45,body:0xb5242b,head:'CARDINAL',accent:cream},
    {x:0,body:0x1b568e,head:'ISTHMUS',accent:0xf4d584},
    {x:.45,body:0x226846,head:'HERALD',accent:cream},
  ];
  for(const s of specs){
    m.box(s.x,.21,0,.22,.28,.22,iron);
    m.box(s.x,.68,0,.40,.68,.36,s.body,-2);
    // Slanted top hood.
    m.box(s.x,1.04,-.01,.42,.06,.38,shade(s.body,.82),-2);
    // Front display window showing miniature front page.
    m.panel(s.x,.74,.186,.30,.38,0xf2ede0,-2);
    m.panel(s.x,.88,.190,.27,.07,s.body,-2);
    if(near){
      mallText(m,s.head,s.x,.88,.194,.0055,s.accent,1);
      for(let k=0;k<4;k++)m.panel(s.x,.79-k*.055,.190,.24,.014,0x45494e);
      // Chrome handle bar below window.
      m.box(s.x,.50,.195,.22,.024,.032,silver,-3)
    }
  }
}

// Madison painted local-art traffic/utility cabinet at State St corners.
export function mallUtility(m,o,lod){
  const near=!lod;
  m.box(0,.05,0,1.02,.10,.66,granite,37);
  m.box(0,.76,0,.84,1.32,.50,0x2c3238);
  // Sloped top rain cap & brushed trim collar.
  m.box(0,1.45,0,.90,.055,.56,iron,-3);
  if(lod===2)return;
  const themes=[
    [0x243b55,0xc96b3b,0xe8b85a,0x1e6b6b], // Isthmus Dusk Bands
    [0x254944,0x438c7e,0xe6be5c,0x913238], // Lakes & Botanical
    [0x2b2c3d,0xb83845,0xe5a242,0x33768f], // Madison Modernist
  ];
  const p=themes[Math.abs(o.seed)%themes.length];
  // Wrap cabinet sides in crisp geometric Madison mural art panels with dark
  // recessed cabinet door seam, louver slats, and brushed stainless latch.
  for(const f of [-1,1]){
    const z=f*.256;
    m.panel(0,.76,z,.78,1.22,p[0],-2);
    m.panel(0,.38,z+f*.004,.78,.34,p[1],-2);
    m.panel(0,.76,z+f*.004,.78,.22,p[2],-2);
    m.panel(0,1.02,z+f*.004,.78,.16,p[3],-2);
    if(near){
      // Crisp geometric accent stripes & recessed cabinet door seam.
      m.panel(-.18,.82,z+f*.007,.16,.72,cream,-2);
      m.panel(0,.76,z+f*.008,.012,1.18,0x1b1e22);
      for(let k=0;k<4;k++)m.panel(.22,.28+k*.045,z+f*.008,.22,.014,0x1b1e22)
    }
    const x=f*.426;
    m.box(x,.76,0,.012,1.20,.44,p[0],-2);
    m.box(x,.42,0,.016,.36,.44,p[1],-2);
    if(near){
      m.box(x,.86,0,.016,.20,.44,p[2],-2);
      for(let k=0;k<5;k++)m.box(x,1.14+k*.034,0,.020,.014,.32,0x1e2226)
    }
  }
  if(near)m.box(.30,.76,.27,.036,.15,.036,silver,-3)
}

// Flush circular cast-iron slotted tree grate set cleanly into sidewalk around
// State Street tree trunks (matches State Street photo foreground grates).
export function mallTreeGrate(m,o,lod,world){
  const ironCol=0x2c2825,rimCol=0x3f3833;
  const rOut=o.radius??.84,rMid=rOut*.62,rIn=Math.max(.22,rOut*.32);
  const segs=lod?10:16,cA=Math.cos(o.a),sA=Math.sin(o.a);
  const pt=(x,z,lift=.017)=>{
    const wx=o.x+x*cA-z*sA,wz=o.z+x*sA+z*cA;
    return [x,world.altitude(wx,wz)-o.y+lift,z]
  };
  const ring=(r0,r1,col,lift=.017)=>{
    for(let i=0;i<segs;i++){
      const a0=i*TAU/segs,a1=(i+1)*TAU/segs;
      const c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
      m.quad(pt(c0*r0,s0*r0,lift),pt(c0*r1,s0*r1,lift),pt(c1*r1,s1*r1,lift),pt(c1*r0,s1*r0,lift),col)
    }
  };
  // Outer recessed cast-iron frame ring, concentric slotted rings & trunk collar.
  ring(rOut-.095,rOut,rimCol,.017);
  ring(rMid-.048,rMid+.038,ironCol,.018);
  ring(rIn,rIn+.058,rimCol,.019);
  // Radial cast-iron spokes bridging inner collar to outer frame.
  const spokes=lod?8:16,w=lod?.025:.020;
  for(let i=0;i<spokes;i++){
    const a=i*TAU/spokes,ca=Math.cos(a),sa=Math.sin(a),px=-sa*w,pz=ca*w;
    m.quad(
      pt(ca*rIn-px,sa*rIn-pz,.019),pt(ca*rOut-px,sa*rOut-pz,.019),
      pt(ca*rOut+px,sa*rOut+pz,.019),pt(ca*rIn+px,sa*rIn+pz,.019),
      ironCol
    )
  }
}

// Authentic State Street matte-black powder-coated horizontal-slat steel bench
// with curved cast-iron armrests and center divider arm (from real State St photos).
export function mallBench(m,lod){
  const fine=lod===0,coat=0x22262b,trim=0x343a40;
  for(const x of [-.72,0,.72]){
    const end=x!==0;
    if(end){
      for(const f of [-1,1])m.tube([x,-.12,f*.22],[x,.42,f*.195],.032,.032,coat,5);
      m.tube([x,.39,-.24],[x,.39,.255],.036,.036,coat,5);
      m.tube([x,.29,-.185],[x,.95,-.345],.030,.030,coat,5)
    }
    // Curved armrests at both ends + iconic State Street center divider armrest.
    if(fine||end){
      m.tube([x,.39,.20],[x,.62,.20],.020,.020,trim,4);
      m.tube([x,.62,.20],[x,.62,-.24],.022,.022,trim,4);
      if(fine)m.oval(x,.62,.20,.023,.023,.023,trim,6,3)
    }
  }
  const n=fine?6:3;
  for(let i=0;i<n;i++){
    const c=i%2?coat:trim;
    // Horizontal powder-coated steel seat & backrest slats.
    m.box(0,.445,.245-(i+.5)*.48/n,1.88,.034,.48/n-.014,c,-2);
    m.box(0,.505+(i+.5)*.46/n,-.225-i*.115/n,1.88,.46/n-.012,.032,c,-2)
  }
  if(fine)m.tube([-.73,.21,0],[.73,.21,0],.020,.020,coat,4)
}

// Wooden storefront A-frame chalkboard sign (inspired by State Street Brats
// quality bar: dark walnut frame, hinged A-easel, slate board, chalk specials).
const CHALK_MENUS=[
  {head:'TONIGHT',l1:'BRATS',l2:'STEINS',accent:0xf0b842},
  {head:'FRESH',l1:'COFFEE',l2:'PASTRY',accent:0x78c7b8},
  {head:'OPEN',l1:'DAILY',l2:'SPECIALS',accent:0xe86c5a},
  {head:'LUNCH',l1:'NOODLES',l2:'BOWLS',accent:0xf2cb5c},
  {head:'SCOOPS',l1:'CONES',l2:'SHAKES',accent:0xe87ea8},
  {head:'HAPPY',l1:'HOUR',l2:'PATIO',accent:0x88c96b},
];

export function mallAFrame(m,o,lod){
  const near=!lod,wood=0x825734,board=0x1b1f22,chalk=0xf6f3ea;
  const menu=CHALK_MENUS[(o.variant??0)%CHALK_MENUS.length];
  // Two angled wooden easel panels meeting at y = 0.96 m, splayed ±0.24 m at base.
  const h=.96,w=.58,splay=.24,tilt=Math.atan2(splay,h);
  for(const s of [-1,1]){
    const at=(u,v,d)=>{
      // Local v in [0, h] along board, d perpendicular outward
      const z=s*(splay*(1-v/h))+s*d*Math.cos(tilt);
      const y=v+d*Math.sin(tilt);
      return [u,y,z]
    };
    const q=(u0,u1,v0,v1,d,col,mat=0)=>s>0
      ?m.quad(at(u0,v0,d),at(u1,v0,d),at(u1,v1,d),at(u0,v1,d),col,mat)
      :m.quad(at(u1,v0,d),at(u0,v0,d),at(u0,v1,d),at(u1,v1,d),col,mat);
    // Wooden easel legs & outer frame + recessed slate chalkboard face.
    q(-w/2,w/2,.10,h,.0,wood,12);
    q(-w/2,-w/2+.055,0,.12,.0,wood,12);
    q(w/2-.055,w/2,0,.12,.0,wood,12);
    q(-w/2+.05,w/2-.05,.16,h-.05,.006,board);
    if(near){
      // Inner gold/colored chalk border bar + hand-chalked header & specials!
      q(-w/2+.075,w/2-.075,h-.19,h-.165,.010,menu.accent);
      q(-w/2+.075,w/2-.075,.21,.228,.010,menu.accent);
      // Chalk text projected onto the angled slate surface.
      const drawLine=(txt,vPos,sc,col)=>{
        const chars=[...txt],adv=5.6;
        for(const [i,ch] of chars.entries()){
          const pts=GLYPHS[ch];
          if(!pts)continue;
          const ox=(i-(chars.length-1)/2)*adv;
          const p=([gu,gv])=>at(s*(ox+gu-2)*sc,vPos+(gv-3)*sc,.012);
          for(let j=1;j<pts.length;j++){
            const a=p(pts[j-1]),b=p(pts[j]);
            const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
            if(len<1e-5)continue;
            // Perpendicular in the tilted board plane.
            const t=.55*sc/len,nx=dy*t*s,ny=-dx*t*s;
            const p0=[a[0]+nx,a[1]+ny,a[2]],p1=[b[0]+nx,b[1]+ny,b[2]],p2=[b[0]-nx,b[1]-ny,b[2]],p3=[a[0]-nx,a[1]-ny,a[2]];
            if(s>0)m.quad(p0,p1,p2,p3,col);else m.quad(p3,p2,p1,p0,col)
          }
        }
      };
      drawLine(menu.head,h-.12,.011,menu.accent);
      drawLine(menu.l1,.54,.0105,chalk);
      drawLine(menu.l2,.36,.010,chalk)
    }
  }
  // Top hinge rail + side brass stay-bars.
  m.box(0,h,.0,w+.02,.038,.045,wood,12);
  if(near)for(const sx of [-w/2+.02,w/2-.02])m.tube([sx,.32,-.14],[sx,.32,.14],.008,.008,0xb8964c,4,-3)
}

// Helper for State Street storefront A-frames: finds the building wall offset
// and tucks the wooden chalkboard neatly 0.52 m in front of the facade, well
// clear of every mapped walk centerline, roadway, and doorway.
function placeAFrameAt(w,x0,side,variant,tiles,add){
  for(const dx of [0,.75,-.75,1.5,-1.5]){
    const x=x0+dx,cz=streetCenter(x);
    let wallOff=null;
    for(let off=6.5;off<=11.2;off+=.15){
      if(w.collide(x,cz+side*off,.22)==='building'){wallOff=off;break}
    }
    if(wallOff==null)continue;
    for(const back of [.72,.56,.86]){
      const off=wallOff-back;
      if(off<5.8)continue;
      const z=cz+side*off;
      if(w.collide(x,z,.30))continue;
      // Keep clear of all mapped sidewalk centerlines so guided walk/bike/recumbent
      // routes (radius up to 0.33 m) pass with generous room.
      let clear=true;
      for(const [code,width,,,p] of w.street.get(x,z)){
        if(code===7)continue;
        const minGap=code===1||code===2||code===3?width*.5+.8:.68;
        for(let i=2;i<p.length;i+=2){
          const ax=p[i-2],az=p[i-1],bx=p[i],bz=p[i+1];
          const ux=bx-ax,uz=bz-az,l2=ux*ux+uz*uz;
          const t=l2>1e-6?Math.max(0,Math.min(1,((x-ax)*ux+(z-az)*uz)/l2)):0;
          if(Math.hypot(x-(ax+ux*t),z-(az+uz*t))<minGap){clear=false;break}
        }
        if(!clear)break
      }
      if(!clear)continue;
      if([...tiles.near(x,z,2.0)].some(o=>o.kind!=='tree-grate'&&Math.hypot(o.x-x,o.z-z)<1.6))continue;
      // Slightly angled toward oncoming State Street pedestrians for readability.
      const item=add('a-frame',x,z,.022+(side>0?PI:0)+(side>0?.18:-.18));
      if(item){item.variant=variant;return item}
    }
  }
  return null
}

// Style State Mall lamps (including road-lamps placed by postRoadLamps).
export function styleStateLamps(tiles){
  for(const items of tiles.cells.values())for(const o of items){
    if(o.kind!=='street_lamp')continue;
    if(o.x<209||o.x>1024||Math.abs(o.z-streetCenter(o.x))>=10.68)continue;
    o.mall=true;
    o.bannerSide=o.z>streetCenter(o.x)?-1:1
  }
}

// Corridor-wide State Street streetscape & micro-details placement called by
// furnishMall(). Respects carriageway clearance, crosswalks, BRT stations,
// doorway swing, and tests/state-street.mjs + tests/henry.mjs invariants.
export function furnishStateDetails(w,tiles,add){
  // 1. Style existing OSM State Mall fixtures (benches, lamps, bike racks,
  //    paired waste + recycling bins) with authentic State Street details.
  const mallBinsList=[];
  for(const items of tiles.cells.values())for(const o of items){
    if(o.x<209||o.x>1024||Math.abs(o.z-streetCenter(o.x))>=10.68)continue;
    if(o.kind==='bench'||o.kind==='bicycle_parking'||o.kind==='street_lamp'||o.kind==='waste_basket'){
      o.mall=true;
      if(o.kind==='street_lamp')o.bannerSide=o.z>streetCenter(o.x)?-1:1;
      if(o.kind==='waste_basket')mallBinsList.push(o)
    }
  }
  // Pair adjacent OSM waste baskets into charcoal trash + blue recycling cans!
  const paired=new Set();
  for(let i=0;i<mallBinsList.length;i++){
    const a=mallBinsList[i];
    if(paired.has(a))continue;
    for(let j=i+1;j<mallBinsList.length;j++){
      const b=mallBinsList[j];
      if(paired.has(b))continue;
      if(Math.hypot(a.x-b.x,a.z-b.z)<2.8){
        b.recycling=true;
        paired.add(a);paired.add(b);
        break
      }
    }
  }

  // Helper to place a curb-zone fixture cleanly inside 4.25..6.4 m from streetCenter,
  // staying well clear of BRT shelters, existing fixtures, and collision solids.
  const nearShelter=(x,z)=>Math.hypot(x-717.01,z-238.47)<6.2||Math.hypot(x-876.15,z-250.95)<6.2;
  const placeCurb=(kind,x0,side,off,a,minSep,extra)=>{
    for(const dx of [0,.75,-.75,1.5,-1.5,2.4,-2.4]){
      const x=x0+dx,z=streetCenter(x)+side*off;
      if(nearShelter(x,z))continue;
      if([...tiles.near(x,z,minSep)].some(o=>Math.hypot(o.x-x,o.z-z)<minSep))continue;
      const item=add(kind,x,z,a);
      if(item){if(extra)Object.assign(item,extra);return item}
    }
    return null
  };

  // 2. Iconic Downtown Madison "STATE STREET" arched wayfinding kiosks at
  //    major block gateways (Lake, Frances Plaza, mid-500, Gilman, Gorham, Henry, 200).
  for(const [x0,side] of [
    [228,-1],[346.5,1],[452,-1],[556,1],[666,-1],[798,1],[862,-1]
  ]){
    placeCurb('mall-kiosk',x0,side,5.15,.022,2.4)
  }

  // 3. Paired charcoal trash + vivid blue-hood recycling stations across all
  //    blocks where OSM doesn't already have a bin nearby on that side (including
  //    right outside State Street Brats at x=321.5!).
  for(const [x0,side] of [
    [238,1],[274,-1],[321.5,1],[374,-1],[416,1],[472,-1],
    [516,1],[605,-1],[648,1],[738,-1],[782,1],[858,-1],[915,1]
  ]){
    const tz=streetCenter(x0)+side*4.8;
    const hasBin=[...tiles.near(x0,tz,10)]
      .some(o=>(o.kind==='waste_basket'||o.kind==='mall-bins')&&Math.hypot(o.x-x0,o.z-tz)<8.5);
    if(hasBin)continue;
    for(const off of [4.62,5.05,4.42]){
      if(placeCurb('mall-bins',x0,side,off,.022+(side>0?PI:0),1.8))break
    }
  }

  // 4. Fluted black steel bollards with reflective collars at pedestrian plaza
  //    & cross-street gateways (Lake, Frances, Gilman, Gorham, Henry, Fairchild).
  for(const [x0,side] of [
    [221.5,-1],[221.5,1],[334.5,1],[351.2,-1],[351.2,1],
    [535.5,-1],[535.5,1],[551.5,-1],[551.5,1],
    [669.5,-1],[669.5,1],[685.5,-1],[685.5,1],
    [806.5,-1],[806.5,1],[831.5,-1],[831.5,1]
  ]){
    placeCurb('mall-bollard',x0,side,4.28,.022,1.2)
  }

  // 5. Madison publication box clusters (Isthmus / Badger Herald / Daily Cardinal)
  //    and painted local-art utility cabinets near cross-street intersections.
  for(const [x0,side] of [
    [225.5,-1],[354.5,-1],[528.5,1],[662,1],[794,-1],[844,1]
  ]){
    placeCurb('mall-newsbox',x0,side,5.05,.022+(side>0?PI:0),2.2)
  }
  for(const [x0,side] of [
    [219.5,1],[532.5,-1],[664.5,-1],[802,-1]
  ]){
    placeCurb('mall-utility',x0,side,5.45,.022+(side>0?PI:0),2.4)
  }

  // 6. Fill missing black slatted steel benches on the 600 block (previously 0!)
  //    and sparse pockets along 500, 400, 300, and 200 blocks.
  for(const [x0,side] of [
    [248,-1],[266,1],[288,-1],[306,1],[314,-1],
    [392,-1],[432,1],[492,-1],[618,1],[748,1],[850,-1],[888,1]
  ]){
    const hasBench=[...tiles.near(x0,streetCenter(x0)+side*5.0,12)].some(o=>o.kind==='bench');
    if(hasBench)continue;
    placeCurb('bench',x0,side,5.10,.022+(side>0?PI:0),2.4,{mall:true})
  }

  // 7. Fill missing black square-tube bike racks + parked bikes on the 600 block
  //    (including right beside State Street Brats, matching the quality bar!)
  //    and sparse blocks toward Capitol Square.
  for(const [x0,side] of [
    [258,1],[295,-1],[315.8,1],[405,-1],[464,1],[612,-1],[760,-1],[848,-1],[906,1]
  ]){
    const rz=streetCenter(x0)+side*5.1;
    const hasRack=[...tiles.near(x0,rz,14)].some(o=>o.kind==='bicycle_parking'&&Math.hypot(o.x-x0,o.z-rz)<12);
    if(hasRack)continue;
    placeCurb('bicycle_parking',x0,side,4.95,.022,2.2,{mall:true})
  }

  // 8. Flush circular cast-iron slotted tree grates around ALL State Mall
  //    sidewalk trees (non-colliding flush decor under existing tree trunks).
  for(const [tx,tz,th] of w.trees){
    if(tx<209||tx>1024)continue;
    const off=Math.abs(tz-streetCenter(tx));
    if(off<3.75||off>10.2)continue;
    const y=w.altitude(tx,tz);
    const radius=.72+Math.min(.24,th*.013);
    tiles.insert({kind:'tree-grate',x:tx,y,z:tz,a:.022,radius},tx,tz)
  }

  // 9. Storefront-side wooden A-frame chalkboards tucked cleanly beside key
  //    600–200 block shops (starting with State Street Brats 603, clear of all
  //    doorways and pedestrian walkways).
  for(const [x0,side,variant] of [
    [328.2,1,0],  // State Street Brats (603) — "TONIGHT / BRATS / STEINS"
    [244.5,1,1],  // 661 Starbucks — "FRESH / COFFEE / PASTRY"
    [298.5,1,1],  // 625 Espresso Royale
    [358.2,1,1],  // 583 Colectivo
    [422.0,-1,5], // 552 Whiskey Jack's — "HAPPY / HOUR / PATIO"
    [492.5,-1,2], // 512 B-Side Records — "OPEN / DAILY / SPECIALS"
    [568.5,-1,4], // 468 Chocolate Shoppe — "SCOOPS / CONES / SHAKES"
    [592.5,1,5],  // 425 Hawk's Bar & Grill
    [604.0,1,3],  // 419 Izakaya Kuroyama
    [731.5,-1,3], // 334 Ru Yi Hand Pulled Noodle
    [756.5,-1,2], // 316 Parthenon Gyros
    [852.0,-1,3], // 232 Noodles & Company
  ]){
    placeAFrameAt(w,x0,side,variant,tiles,add)
  }
}
