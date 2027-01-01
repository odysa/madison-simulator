// Iconic curved Wienermobile-style Hot Dog Mobile (copyright-safe colors,
// no brand logos). High-detail smooth lofted exterior, real translucent
// curved panoramic windshield glass, animated right-side gullwing door (Z),
// lazy-built & passenger-culled 6-seat cabin interior, and 5-min auto-return.
import * as T from 'three';
import {Batch,unit,cross,plus,rgb} from './mesh.js';
import {finish} from './life-enamel.js';
import {clamp,mix,dist} from './geo.js';
import {HOTDOG_SPAWN} from './hotdog-audio.js';
import {HotdogRider} from './hotdog-riders.js';
import {defaultCharacter} from './characters.js';

export const HOTDOG_IDLE_RETURN_MS=5*60*1000;

// 6 captain's chairs: seat 0 = driver, seats 1..5 = passengers.
// [localX, eyeY, localZ]
export const HOTDOG_SEATS=Object.freeze([
  [-.36, 1.72, -1.04], // 0: driver (front-left)
  [ .36, 1.72, -1.04], // 1: front-right passenger
  [-.36, 1.73, -0.18], // 2: mid-left passenger
  [ .36, 1.73, -0.18], // 3: mid-right passenger
  [-.36, 1.76,  0.62], // 4: rear-left passenger
  [ .36, 1.76,  0.62], // 5: rear-right passenger
]);

const RAD=Math.PI/180,TAU=Math.PI*2;
// Copyright-safe warm roasted-crimson sausage + buttery golden bun palette.
const sausage=0xd23a18,collar=0xf7ca36,stripe=0x8a1c12;
const bunGold=0xf4b91e,bunLight=0xfad04c;
const ketchup=0x9e1b18,mustardSeat=0xf5c328,skyBlue=0x7ab4e2,cloud=0xf2f4f7;
const steel=0xc8cece,bright=0xe8eae6,iron=0x565a59,dark=0x1e2022,tire=0x1b1c1f;
const glass=0x1c2c38;
const coat=-2,metal=-3,rubber=-4,glow=-5,pane=-1,sides=[-1,1];

function wheelMesh(mat){
  const m=new Batch();
  const r=.38,w=.135;
  // Rounded tire tread + sidewall shoulder bevels
  m.tube([-w,0,0],[w,0,0],r,r,tire,24,rubber,0,true);
  m.tube([-w-.008,0,0],[w+.008,0,0],r*.88,r*.88,0x25262a,20,rubber,0,true);
  // Deep-dished chrome wheel rim + inner hub barrel
  m.tube([-w-.012,0,0],[w+.012,0,0],r*.62,r*.62,bright,20,metal,0,true);
  m.tube([-w-.016,0,0],[w+.016,0,0],r*.46,r*.46,steel,16,metal,0,true);
  m.tube([-w-.022,0,0],[w+.022,0,0],r*.19,r*.19,bright,12,metal,0,true);
  // 6 chrome lug nuts + center dust cap
  for(let k=0;k<6;k++){
    const a=k*TAU/6;
    const uy=Math.cos(a)*r*.30,uz=Math.sin(a)*r*.30;
    m.cyl(w+.022,uy,uz,.016,.024,iron,6,.014,metal);
    m.cyl(-w-.022,uy,uz,.016,.024,iron,6,.014,metal);
  }
  return m.mesh(mat,true);
}

function steeringWheelMesh(mat){
  const m=new Batch();
  const r=.195,segs=24;
  for(let k=0;k<segs;k++){
    const a0=k*TAU/segs,a1=(k+1)*TAU/segs;
    m.tube([Math.cos(a0)*r,Math.sin(a0)*r,0],[Math.cos(a1)*r,Math.sin(a1)*r,0],.020,.020,dark,8,rubber);
  }
  m.cyl(0,0,0,.056,.038,iron,12,.052,metal);
  for(const ang of [Math.PI,0,-Math.PI/2]){
    m.tube([0,0,0],[Math.cos(ang)*r,Math.sin(ang)*r,0],.014,.014,steel,6,metal);
  }
  m.box(0,0,.022,.052,.042,.018,collar,coat);
  return m.mesh(mat,false);
}

function captainsChair(m,sx,yBase,sz){
  // Contoured mustard-yellow side bolsters + ketchup-red seat cushion + headrest
  m.box(sx,yBase+.08,sz+.06,.44,.12,.42,mustardSeat);
  m.box(sx,yBase+.12,sz+.05,.28,.07,.34,ketchup);
  for(const j of sides){
    m.tube([sx+j*.19,yBase+.13,sz-.10],[sx+j*.19,yBase+.13,sz+.20],.045,.045,mustardSeat,8,0,0,true);
  }
  // Contoured backrest + rounded yellow headrest + ketchup center insert
  m.box(sx,yBase+.38,sz+.24,.42,.52,.10,mustardSeat);
  m.box(sx,yBase+.34,sz+.205,.28,.34,.05,ketchup);
  for(const j of sides){
    m.tube([sx+j*.19,yBase+.18,sz+.21],[sx+j*.17,yBase+.60,sz+.21],.042,.038,mustardSeat,8,0,0,true);
  }
  m.box(sx,yBase+.68,sz+.27,.22,.12,.06,mustardSeat);
  // Folding yellow armrests with rounded tips (lowered & widened clear of seated forearms)
  for(const j of sides){
    m.tube([sx+j*.235,yBase+.19,sz-.05],[sx+j*.235,yBase+.19,sz+.20],.026,.026,mustardSeat,8,0,0,true);
  }
  // Diagonal black seatbelt strap + brushed metal buckle
  m.tube([sx+.12,yBase+.60,sz+.18],[sx-.14,yBase+.16,sz+.16],.017,.017,dark,5);
  m.box(sx-.15,yBase+.17,sz+.15,.038,.052,.022,bright,metal);
}

// Animated upward-swinging gullwing door on the right (+X) side (hinged at roof edge).
function buildGullwingDoor(mat){
  const m=new Batch();
  const steps=12,len=.68;
  for(let k=0;k<steps;k++){
    const a0=(k/steps)*1.18,a1=((k+1)/steps)*1.18;
    const x0=Math.sin(a0)*.24,y0=-k*(.88/steps);
    const x1=Math.sin(a1)*.24,y1=-(k+1)*(.88/steps);
    const col=k<8?collar:bunGold;
    m.quad([x0,y0,-len/2],[x0,y0,len/2],[x1,y1,len/2],[x1,y1,-len/2],col,coat);
    m.quad([x1-.03,y1,-len/2],[x1-.03,y1,len/2],[x0-.03,y0,len/2],[x0-.03,y0,-len/2],mustardSeat);
  }
  // Sculpted perimeter rubber seal & lower contoured bun door lip
  for(const j of sides){
    m.tube([0,0,j*len/2],[.24,-.88,j*len/2],.014,.014,dark,6,rubber);
  }
  m.box(.24,-.98,0,.09,.36,len,bunGold,coat);
  m.box(.30,-.86,0,.04,.07,.16,dark);
  m.box(.32,-.86,0,.02,.03,.10,bright,metal);
  // Twin hydraulic gas-strut arms
  for(const j of sides){
    m.tube([-.02,-.06,j*.28],[.16,-.44,j*.28],.012,.012,iron,6,metal);
  }
  return m.mesh(mat,true);
}

// High-resolution lofted aerodynamic golden-yellow bun lower hull.
function addBunHull(m){
  const rings=40,segs=32;
  const pts=[],norms=[],cols=[],tiles=[];
  for(let i=0;i<=rings;i++){
    const t=i/rings;
    const z=mix(-2.62,2.58,t);
    let taper=1;
    if(t<.18)taper=Math.sin((t/.18)*Math.PI*.5)**.72;
    else if(t>.84)taper=Math.sin(((1-t)/.16)*Math.PI*.5)**.72;
    const rx=.98*taper+.018;
    const ry=.37*taper+.018;
    const cy=.78+(t<.15?(.15-t)*.28:0)-(t>.88?(t-.88)*.12:0);
    const ringPts=[],ringNorms=[];
    for(let j=0;j<=segs;j++){
      const a=j*TAU/segs;
      const ca=Math.cos(a),sa=Math.sin(a);
      const yScale=ca<0?.78:1.05;
      ringPts.push([sa*rx,cy+ca*ry*yScale,z]);
      ringNorms.push(unit([sa/(rx+.05),ca/(ry*yScale+.05),t<.12?-.55:t>.88?.55:0]));
    }
    pts.push(ringPts);norms.push(ringNorms);
    cols.push(rgb(t<.14?bunLight:bunGold));
    tiles.push(coat);
  }
  const base=m.tile.length;
  for(let i=0;i<=rings;i++){
    for(let j=0;j<=segs;j++){
      m.v(pts[i][j],norms[i][j],cols[i],j/segs,i/rings,tiles[i]);
    }
  }
  const stride=segs+1;
  for(let i=0;i<rings;i++){
    const tMid=(i+.5)/rings;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      // Right-side stepwell recess for gullwing door
      if(tMid>=.64&&tMid<=.77&&aMid>=.55&&aMid<=2.15)continue;
      const a=base+i*stride+j,b=a+1,c=a+stride,d=c+1;
      m.idx.push(a,b,d,a,d,c);
    }
  }

  // Diamond-plate aluminum stepwell & dark jamb frame inside doorway (+X)
  m.box(.68,.64,1.08,.52,.06,.66,bright,metal);
  m.box(.54,.84,1.08,.36,.06,.66,ketchup);
  for(const j of sides){
    m.box(.74,1.16,1.08+j*.34,.06,1.05,.05,dark);
  }

  // Smiling recessed front grille with chrome slats, chin spoiler & swept headlights
  m.box(0,.56,-2.42,.74,.14,.14,dark);
  for(const gy of [.52,.56,.60]){
    m.box(0,gy,-2.48,.66,.016,.04,bright,metal);
  }
  for(const j of sides){
    // Multi-element swept headlights (dark bezel + bright lens)
    m.tube([j*.56,.74,-2.35],[j*.79,.73,-2.10],.082,.072,dark,10,rubber,0,true);
    m.tube([j*.58,.74,-2.36],[j*.77,.73,-2.13],.065,.056,0xfff6d4,12,glow,0,true);
    m.box(j*.66,.61,-2.36,.16,.042,.08,0xff9914,glow);
    m.box(j*.96,.68,-1.68,.035,.038,.14,0xff9914,glow);
    // Rear glowing crimson taillights & chrome trim bezel
    m.box(j*.56,.78,2.45,.26,.11,.08,dark);
    m.box(j*.56,.78,2.47,.22,.08,.06,0xff241c,glow);
    m.box(j*.56,.67,2.46,.18,.055,.07,0xffa018,glow);
  }
  // Underbody chassis rail & sculpted wheel-arch wells
  m.box(0,.42,0,1.28,.16,3.4,dark);
  for(const j of sides)for(const wz of [-1.22,1.28]){
    m.box(j*.78,.56,wz,.22,.42,.92,dark);
  }
}

// Compute high-resolution sausage loft rings shared by shell & windshield glass.
function computeSausageRings(rings=52,segs=38){
  function spine(t){
    const z=mix(-2.18,3.05,t);
    const frontLift=Math.max(0,.34-t)/.34;
    const rearLift=Math.max(0,t-.46)/.54;
    const y=1.42+.18*(frontLift*frontLift)+.72*(rearLift*rearLift);
    return [0,y,z];
  }
  function radiusAt(t){
    let s=1;
    if(t<.14){
      const u=(.14-t)/.14;
      s=Math.sqrt(Math.max(0,1-u*u));
    }else if(t>.82){
      const u=(t-.82)/.18;
      s=Math.sqrt(Math.max(0,1-u*u));
    }
    return [.78*s+.004,.72*s+.004];
  }
  const ringData=[];
  for(let i=0;i<=rings;i++){
    const t=i/rings;
    const p=spine(t);
    const pPrev=spine(Math.max(0,t-.008)),pNext=spine(Math.min(1,t+.008));
    const tan=unit([pNext[0]-pPrev[0],pNext[1]-pPrev[1],pNext[2]-pPrev[2]]);
    const right=[1,0,0];
    const up=unit(cross(tan,right));
    const [rx,ry]=radiusAt(t);
    const pts=[],norms=[];
    for(let j=0;j<=segs;j++){
      const a=j*TAU/segs;
      const ca=Math.cos(a),sa=Math.sin(a);
      const offset=plus(right.map(v=>v*sa*rx),up,ca*ry);
      pts.push([p[0]+offset[0],p[1]+offset[1],p[2]+offset[2]]);
      const nLocal=unit(plus(right.map(v=>v*sa/(rx+.05)),up,ca/(ry+.05)));
      const endTilt=t<.08?-.65:t>.90?.65:0;
      norms.push(unit([nLocal[0],nLocal[1],nLocal[2]+endTilt]));
    }
    ringData.push({t,p,up,tan,rx,ry,pts,norms});
  }
  return {ringData,rings,segs};
}

function classifySausageCell(tMid,aMid){
  let ang=aMid;
  if(ang>Math.PI)ang-=TAU;
  const absA=Math.abs(ang);
  if(tMid<=.24&&absA<=1.42)return 'windshield';
  if(tMid>=.57&&tMid<=.69&&ang>=.38&&ang<=2.15)return 'doorway';
  if(absA>=.48&&absA<=1.36){
    if((tMid>=.26&&tMid<=.36)||(tMid>=.385&&tMid<=.48)||(tMid>=.505&&tMid<=.565)){
      return 'window';
    }
    if(tMid>=.245&&tMid<=.575&&absA>=.42&&absA<=1.42)return 'trim';
  }
  if(tMid>=.70&&tMid<=.81)return 'collar';
  if((tMid>=.68&&tMid<.70)||(tMid>.81&&tMid<=.83))return 'stripe';
  return 'sausage';
}

// High-detail exterior sausage shell (no interior geometry inside this batch!).
function addSausageExterior(m,{ringData,rings,segs}){
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      const kind=classifySausageCell(tMid,aMid);
      if(kind==='windshield'||kind==='doorway')continue;
      let col=sausage,matId=coat;
      if(kind==='window'){col=glass;matId=pane}
      else if(kind==='trim'){col=dark;matId=rubber}
      else if(kind==='collar'){col=collar;matId=coat}
      else if(kind==='stripe'){col=stripe;matId=coat}
      const c=rgb(col);
      const base=m.tile.length;
      m.v(r0.pts[j],r0.norms[j],c,0,0,matId);
      m.v(r0.pts[j+1],r0.norms[j+1],c,1,0,matId);
      m.v(r1.pts[j+1],r1.norms[j+1],c,1,1,matId);
      m.v(r1.pts[j],r1.norms[j],c,0,1,matId);
      m.idx.push(base,base+1,base+2,base,base+2,base+3);
    }
  }

  // Curved rubber gasket molding around the panoramic bubble windshield
  const backIdx=Math.round(rings*.24);
  const backRing=ringData[backIdx];
  for(let j=0;j<segs;j++){
    let ang=((j+.5)/segs)*TAU;if(ang>Math.PI)ang-=TAU;
    if(Math.abs(ang)<=1.44){
      m.tube(backRing.pts[j],backRing.pts[j+1],.024,.024,dark,6,rubber);
    }
  }
  // Center windshield rib & swept left/right A-pillars
  for(const jIdx of [0,Math.round(segs*.21),Math.round(segs*.79)]){
    for(let i=1;i<backIdx;i++){
      m.tube(ringData[i].pts[jIdx],ringData[i+1].pts[jIdx],.020,.020,dark,6,rubber);
    }
  }
  // Sculpted twin wiper arms & rubber blades resting on the curved glass
  for(const j of [-.32,.20]){
    m.tube([j,1.40,-2.10],[j+.06,1.48,-2.12],.010,.010,dark,6);
    m.tube([j+.04,1.46,-2.12],[j+.28,1.66,-2.06],.011,.011,dark,6,rubber);
  }
  // Aerodynamic tall side wing mirrors with reflective mirror glass
  for(const j of sides){
    m.tube([j*.77,1.44,-1.18],[j*.96,1.47,-1.24],.016,.016,dark,6);
    m.box(j*.98,1.60,-1.25,.05,.29,.14,dark);
    m.box(j*.98,1.60,-1.18,.04,.24,.02,0x89a9bf,pane);
  }
  // Subtle dual chrome horn trumpets tucked at the upper windshield brow
  for(const j of sides){
    m.tube([j*.16,2.10,-.92],[j*.20,2.12,-1.14],.025,.065,bright,10,metal,0,false);
  }
}

// Translucent curved panoramic bubble windshield glass with subtle blue upper sun-strip!
function buildWindshield({ringData,rings,segs}){
  const pos=[],norm=[],col=[],idx=[];
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      if(classifySausageCell(tMid,aMid)!=='windshield')continue;
      const base=pos.length/3;
      // Subtle blue upper sun-strip near the top brow (tMid > 0.16 & near top center)
      let ang=aMid;if(ang>Math.PI)ang-=TAU;
      const sunStrip=clamp((tMid-.14)/.10)*clamp(1-Math.abs(ang)/1.2);
      const cr=mix(.78,.22,sunStrip),cg=mix(.89,.52,sunStrip),cb=mix(.96,.92,sunStrip);
      const verts=[
        [r0.pts[j],r0.norms[j]],
        [r0.pts[j+1],r0.norms[j+1]],
        [r1.pts[j+1],r1.norms[j+1]],
        [r1.pts[j],r1.norms[j]],
      ];
      for(const [p,n] of verts){
        pos.push(p[0],p[1],p[2]);
        norm.push(n[0],n[1],n[2]);
        col.push(cr,cg,cb);
      }
      idx.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setIndex(idx);
  const mat=new T.MeshStandardMaterial({
    vertexColors:true,
    transparent:true,
    opacity:.26,
    roughness:.08,
    metalness:.18,
    depthWrite:false,
    side:T.DoubleSide,
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Windshield glass';
  mesh.renderOrder=2;
  return mesh;
}

// Detailed 6-seat cabin interior — lazy-built & rendered ONLY for riders inside
// or when the gullwing door is swung open!
function buildInterior(mat){
  const m=new Batch();

  // Mustard-yellow interior A-pillar & side window trim
  for(const j of sides){
    m.tube([j*.62,1.42,-1.56],[j*.56,1.98,-1.04],.038,.038,mustardSeat,8);
    // Side cupholder console shelves beneath front windows
    m.box(j*.66,1.26,-1.06,.16,.07,.58,dark);
    m.cyl(j*.66,1.30,-1.18,.042,.03,iron,8,.042,metal);
  }

  // Dark center aisle floor with crimson carpet runner & metallic kick strips
  m.box(0,1.02,-.18,1.22,.10,2.65,dark);
  m.box(0,1.075,-.18,.34,.02,2.50,ketchup);
  for(const j of sides){
    m.box(j*.18,1.08,-.18,.025,.018,2.50,steel,metal);
  }

  // Curved dark dashboard, center touchscreen display & AC louver vents
  m.box(0,1.32,-1.56,1.22,.18,.36,dark);
  m.box(0,1.42,-1.58,1.18,.04,.30,dark);
  m.box(.02,1.32,-1.39,.28,.15,.03,0x223648,pane);
  m.box(.02,1.32,-1.375,.24,.11,.01,0x346288,glow);
  for(const vx of [-.16,.20]){
    m.box(vx,1.34,-1.39,.07,.09,.03,iron,metal);
  }

  // Gauge binnacle in front of driver (-X = left-hand drive)
  m.box(-.36,1.46,-1.56,.34,.11,.14,dark);
  m.box(-.42,1.46,-1.485,.07,.04,.01,0xffcf40,glow);
  m.box(-.30,1.46,-1.485,.07,.04,.01,0x58e28c,glow);
  m.tube([-.36,1.26,-1.60],[-.36,1.40,-1.36],.026,.026,iron,8,metal);

  // HIGH-DETAIL MINI HOT DOG DASHBOARD TOPPER (curved bun + curved glossy sausage!)
  const miniSegs=8;
  for(let k=0;k<miniSegs;k++){
    const u0=(k/miniSegs)*2-1,u1=((k+1)/miniSegs)*2-1;
    const x0=-.35+u0*.21,x1=-.35+u1*.21;
    const lift0=.032*u0*u0,lift1=.032*u1*u1;
    m.tube([x0,1.48+lift0*.5,-1.74],[x1,1.48+lift1*.5,-1.74],.056,.056,bunGold,10,coat,0,k===0||k===miniSegs-1);
    m.tube([x0,1.545+lift0,-1.74],[x1,1.545+lift1,-1.74],.054,.054,sausage,12,coat,0,k===0||k===miniSegs-1);
  }

  // 6 Contoured Mustard-Yellow & Ketchup-Red Captain's Chairs
  for(const [sx,,sz] of HOTDOG_SEATS){
    captainsChair(m,sx,1.06,sz);
  }

  // Vaulted blue-sky & clouds headliner ceiling + dark-framed skylight
  m.quad([-.52,2.04,-1.02],[.52,2.04,-1.02],[.52,2.08,.96],[-.52,2.08,.96],skyBlue);
  for(const [cx,cz,cw,cd] of [[-.26,-.64,.30,.32],[.28,-.22,.32,.36],[-.22,.46,.34,.38],[.24,.66,.26,.28]]){
    m.quad([cx-cw/2,2.035,cz-cd/2],[cx+cw/2,2.035,cz-cd/2],[cx+cw/2,2.035,cz+cd/2],[cx-cw/2,2.035,cz+cd/2],cloud);
  }
  m.box(0,2.03,-.06,.48,.04,.64,dark);
  m.quad([-.18,2.01,-.32],[.18,2.01,-.32],[.18,2.01,.20],[-.18,2.01,.20],0xd8eefc,glow);

  return m.mesh(mat,true);
}

export class HotdogVehicle{
  constructor(scene,world,light){
    this.world=world;
    this.light=light;
    this.mat=finish(light);
    this.group=new T.Group();
    this.group.name='Hotdog mobile';
    this.group.visible=true;

    const loft=computeSausageRings();
    const extBatch=new Batch();
    addBunHull(extBatch);
    addSausageExterior(extBatch,loft);
    this.body=extBatch.mesh(this.mat,true);
    this.windshield=buildWindshield(loft);
    this.group.add(this.body,this.windshield);

    // Interior & steering wheel are lazy-built on first entry or door open,
    // and hidden whenever outside with door closed to save GPU cost.
    this.interior=null;
    this.steerWheel=null;

    this.localCharacter=defaultCharacter(0);
    this.driverCharacter=null;
    this.passengerCharacters=[];
    this.time=0;
    this.riders=HOTDOG_SEATS.map((seatPos,i)=>new HotdogRider(this.group,light,seatPos,i===0));
    this.driver=this.riders[0];

    this.doorPivot=new T.Group();
    this.doorPivot.position.set(.56,2.02,1.08);
    this.doorPivot.add(buildGullwingDoor(this.mat));
    this.group.add(this.doorPivot);
    this.doorOpen=false;
    this.doorAngle=0;

    this.wheels=[];
    this.frontPivots=[];
    const positions=[
      [-.82,.38,-1.22,true],
      [.82,.38,-1.22,true],
      [-.82,.38,1.28,false],
      [.82,.38,1.28,false],
    ];
    for(const [wx,wy,wz,front] of positions){
      const w=wheelMesh(this.mat);
      if(front){
        const pivot=new T.Group();
        pivot.position.set(wx,wy,wz);
        pivot.add(w);
        this.group.add(pivot);
        this.frontPivots.push(pivot);
      }else{
        w.position.set(wx,wy,wz);
        this.group.add(w);
      }
      this.wheels.push(w);
    }

    this.homePose=this.makeHomePose();
    this.pose={...this.homePose};
    this.occupiedBy=null;
    this.passengerIds=[];
    this.idleSince=null;
    this.steerAngle=0;
    this.spinAngle=0;
    this.group.position.set(this.pose.x,this.pose.y,this.pose.z);
    this.group.rotation.set(0,-this.pose.yaw*RAD,0);
    scene.add(this.group);
  }
  wear(character){
    this.localCharacter=character||defaultCharacter(0);
  }
  ensureInterior(){
    if(this.interior)return;
    this.interior=new T.Group();
    this.interior.name='Hotdog cabin interior';
    this.interior.add(buildInterior(this.mat));
    this.steerWheel=steeringWheelMesh(this.mat);
    this.steerWheel.position.set(-.36,1.40,-1.35);
    this.steerWheel.rotation.x=-.42;
    this.interior.add(this.steerWheel);
    this.group.add(this.interior);
  }
  toggleDoor(){
    this.doorOpen=!this.doorOpen;
    return this.doorOpen;
  }
  makeHomePose(){
    const y=this.world?this.world.floor(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z):5.42;
    return {x:HOTDOG_SPAWN.x,y,z:HOTDOG_SPAWN.z,yaw:HOTDOG_SPAWN.yaw};
  }
  atHome(){
    return dist(this.pose.x,this.pose.z,this.homePose.x,this.homePose.z)<.5;
  }
  checkIdleReturn(now=Date.now()){
    if(this.occupiedBy||this.passengerIds.length>0){
      this.idleSince=null;
      return false;
    }
    if(this.atHome()){
      this.idleSince=null;
      return false;
    }
    if(this.idleSince===null){
      this.idleSince=now;
      return false;
    }
    if(now-this.idleSince>=HOTDOG_IDLE_RETURN_MS){
      this.pose={...this.homePose};
      this.doorOpen=false;
      this.idleSince=null;
      return true;
    }
    return false;
  }
  syncRemote(peers,serverState,at=performance.now()){
    this.occupiedBy=null;
    this.driverCharacter=null;
    this.passengerIds=[];
    this.passengerCharacters=[];
    const hasServerPose=Array.isArray(serverState)&&serverState.length===5;
    if(hasServerPose){
      const [driverId,cx,cz,cy,cyaw]=serverState;
      this.pose={x:cx*.01,y:cy*.01,z:cz*.01,yaw:cyaw*.1};
      if(driverId){
        this.occupiedBy=String(driverId);
        this.idleSince=null;
      }
    }
    if(peers){
      for(const peer of peers){
        const p=peer?.motion?.samples?.at(-1)??peer;
        if(!p||p.interior||p.mode!=='hotdog')continue;
        const pid=String(peer.id??peer.peer??peer.seat??'remote');
        const ch=p.character??peer.character??defaultCharacter(peer.seat);
        // A parked server vehicle must not follow a passenger's last packet.
        const isDriver=hasServerPose?this.occupiedBy===pid:!this.occupiedBy;
        if(isDriver){
          this.occupiedBy=pid;
          this.driverCharacter=ch;
          // Keep seat assignment current, but interpolate motion between packets.
          const pose=peer.motion?.read?.(at)??p;
          const y=Number.isFinite(pose.y)?pose.y:(this.world?this.world.floor(pose.x,pose.z):this.pose.y);
          this.pose={x:pose.x,y,z:pose.z,yaw:pose.yaw};
          this.idleSince=null;
        }else if(this.passengerIds.length<HOTDOG_SEATS.length-1){
          this.passengerIds.push(pid);
          this.passengerCharacters.push(ch);
        }
      }
    }
  }
  nearRole(state,radius=4.8){
    if(!state||state.mode!=='walk')return null;
    if(dist(state.x,state.z,this.pose.x,this.pose.z)>radius)return null;
    if(!this.occupiedBy)return 'driver';
    if(this.occupiedBy!=='local'&&this.passengerIds.length<HOTDOG_SEATS.length-1)return 'passenger';
    return null;
  }
  near(state,radius=4.8){
    return this.nearRole(state,radius)==='driver';
  }
  nextPassengerSeat(){
    return Math.min(HOTDOG_SEATS.length-1,1+this.passengerIds.length);
  }
  update(player,dt,hide=false,peers=null,serverState=null,now=Date.now()){
    const s=player.state;
    const inHotdog=s.mode==='hotdog';
    const driving=inHotdog&&(player.hotdogSeat||0)===0;
    const riding=inHotdog&&(player.hotdogSeat||0)>0;

    if(driving){
      this.occupiedBy='local';
      this.driverCharacter=this.localCharacter;
      this.idleSince=null;
      this.pose={x:s.x,y:s.foot,z:s.z,yaw:s.yaw};
      this.passengerIds=[];
      this.passengerCharacters=[];
      if(peers){
        for(const peer of peers){
          const p=peer?.motion?.samples?.at(-1)??peer;
          if(p&&!p.interior&&p.mode==='hotdog'&&this.passengerIds.length<HOTDOG_SEATS.length-1){
            this.passengerIds.push(String(peer.id??peer.peer??'p'));
            this.passengerCharacters.push(p.character??peer.character??defaultCharacter(peer.seat));
          }
        }
      }
    }else{
      this.syncRemote(peers,serverState);
      if(riding){
        s.x=this.pose.x;s.z=this.pose.z;s.foot=this.pose.y;
        player.hotdogPose=this.pose;
        this.idleSince=null;
      }else if(!serverState){
        this.checkIdleReturn(now);
      }
    }

    if(hide){
      this.group.visible=false;
      return;
    }
    this.group.visible=true;
    this.group.position.set(this.pose.x,this.pose.y,this.pose.z);
    this.group.rotation.set(0,-this.pose.yaw*RAD,0);

    const targetDoor=this.doorOpen?1.45:0;
    this.doorAngle=mix(this.doorAngle,targetDoor,1-Math.exp(-dt*9));
    this.doorPivot.rotation.z=this.doorAngle;

    // Performance optimization: lazy-build & render cabin interior when riding
    // inside (1st-person), when the gullwing door is open, or while occupied nearby
    // so riders visible through the translucent windshield sit in real seats / hold the wheel.
    const far=!inHotdog&&dist(s.x,s.z,this.pose.x,this.pose.z)>26;
    const showInterior=(inHotdog&&player.hotdogView==='first')||this.doorOpen||this.doorAngle>.04||(!!this.occupiedBy&&!far);
    if(showInterior)this.ensureInterior();
    if(this.interior)this.interior.visible=showInterior;

    this.time+=Math.min(.25,Math.max(0,dt||0));
    const targetSteer=driving?-player.turn*.42:0;
    this.steerAngle=mix(this.steerAngle,targetSteer,1-Math.exp(-dt*10));
    if(this.steerWheel)this.steerWheel.rotation.z=this.steerAngle*2.4;
    for(const p of this.frontPivots)p.rotation.y=this.steerAngle;

    const localSeat=inHotdog?(player.hotdogSeat||0):-1;
    const firstPerson=inHotdog&&player.hotdogView==='first';
    const driverVisible=!!this.occupiedBy&&!(firstPerson&&localSeat===0);
    const driverChar=localSeat===0?this.localCharacter:(this.driverCharacter??defaultCharacter(0));
    this.riders[0].update(driverVisible,driverChar,this.time,this.steerAngle,far);
    let remoteIdx=0;
    for(let i=1;i<this.riders.length;i++){
      const isLocal=localSeat===i;
      if(isLocal){
        this.riders[i].update(!firstPerson,this.localCharacter,this.time,0,far);
      }else{
        const hasRemote=remoteIdx<this.passengerIds.length;
        const ch=hasRemote?(this.passengerCharacters[remoteIdx]??defaultCharacter(i)):defaultCharacter(i);
        if(hasRemote)remoteIdx++;
        this.riders[i].update(hasRemote,ch,this.time,0,far);
      }
    }

    if(driving){
      this.spinAngle=-(player.hotdogTravel||0)/.38;
    }
    for(const w of this.wheels)w.rotation.x=this.spinAngle;
  }
  dispose(){
    for(const r of this.riders)r.dispose();
  }
  sourcePosition(){
    return this.pose;
  }
}
