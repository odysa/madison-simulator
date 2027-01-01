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
const _zAxis=new T.Vector3(0,0,1),_strutDir=new T.Vector3();
// Copyright-safe warm roasted-crimson sausage + toasted golden bun palette.
const sausage=0xd23a18,sausageDark=0xb62b10,collar=0xf7ca36,stripe=0x8a1c12;
const bunGold=0xf4b91e,bunLight=0xfad45a,bunToast=0xd89216;
const ketchup=0x9e1b18,mustardSeat=0xf5c328,skyBlue=0x7ab4e2,cloud=0xf2f4f7;
const steel=0xc8cece,bright=0xe8eae6,iron=0x565a59,dark=0x1e2022,tire=0x1b1c1f;
const glass=0x1c2c38,amber=0xff9914,redAccent=0xb8241c;
const coat=-2,metal=-3,rubber=-4,glow=-5,pane=-1,sides=[-1,1];
// Shared doorway Z-window so sausage & bun cutouts and gullwing door match to 0 mm.
const DOOR_Z0=.72,DOOR_Z1=1.38;

function wheelMesh(mat){
  const m=new Batch();
  const r=.38,w=.14;
  // Rounded tire tread + shoulder bevels + subtle tread rib bands
  m.tube([-w+.015,0,0],[w-.015,0,0],r,r,tire,28,rubber,0,true);
  m.tube([-w-.006,0,0],[w+.006,0,0],r*.90,r*.90,0x24252a,24,rubber,0,true);
  for(const tx of [-.06,0,.06]){
    m.tube([tx-.010,0,0],[tx+.010,0,0],r+.003,r+.003,0x16171a,24,rubber,0,false);
  }
  // Deep-dished polished chrome rim lip + inner barrel + brake rotor & caliper
  m.tube([-w-.012,0,0],[w+.012,0,0],r*.64,r*.64,bright,24,metal,0,true);
  m.tube([-w-.015,0,0],[w+.015,0,0],r*.55,r*.55,0x2b2e33,20,metal,0,true);
  m.tube([-.04,0,0],[.04,0,0],r*.45,r*.45,steel,18,metal,0,true);
  m.box(0,.12,-.12,.09,.11,.08,ketchup,coat);
  // 5 sculpted chrome spokes + center hub barrel on both wheel faces
  for(const side of sides){
    const fx=side*(w+.012);
    m.tube([side*(w-.01),0,0],[side*(w+.024),0,0],r*.20,r*.18,bright,14,metal,0,true);
    m.cyl(side*(w+.026),0,0,.042,.010,collar,12,.042,coat);
    for(let k=0;k<5;k++){
      const a=k*TAU/5;
      const y0=Math.cos(a)*r*.16,z0=Math.sin(a)*r*.16;
      const y1=Math.cos(a)*r*.57,z1=Math.sin(a)*r*.57;
      m.tube([fx,y0,z0],[fx-side*.010,y1,z1],.028,.020,bright,6,metal,0,true);
    }
    for(let k=0;k<6;k++){
      const a=k*TAU/6;
      m.cyl(side*(w+.022),Math.cos(a)*r*.12,Math.sin(a)*r*.12,.013,.018,iron,6,.012,metal);
    }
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

function shiftPt(p,pivot){
  return [p[0]-pivot[0],p[1]-pivot[1],p[2]-pivot[2]];
}
function insetPt(p,n,d,pivot){
  return [p[0]-n[0]*d-pivot[0],p[1]-n[1]*d-pivot[1],p[2]-n[2]*d-pivot[2]];
}
function emitDoorPatch(m,ringData,cells,pivot,innerCol,thickness=.036){
  if(!cells.length)return;
  const set=new Set(cells.map(c=>`${c.i},${c.j}`));
  const cIn=rgb(innerCol);
  const cEdge=rgb(dark);
  const emitQuad=(p0,p1,p2,p3,n0,n1,n2,n3,col,matId)=>{
    const base=m.tile.length;
    m.v(p0,n0,col,0,0,matId);
    m.v(p1,n1,col,1,0,matId);
    m.v(p2,n2,col,1,1,matId);
    m.v(p3,n3,col,0,1,matId);
    m.idx.push(base,base+1,base+2,base,base+2,base+3);
  };
  const emitEdgeWall=(pa,pb,na,nb)=>{
    const oa=shiftPt(pa,pivot),ob=shiftPt(pb,pivot);
    const ia=insetPt(pa,na,thickness,pivot),ib=insetPt(pb,nb,thickness,pivot);
    // Outward-facing edge normal (flipped cross order so thickness walls catch light).
    const en=unit(cross([ia[0]-oa[0],ia[1]-oa[1],ia[2]-oa[2]],[ob[0]-oa[0],ob[1]-oa[1],ob[2]-oa[2]]));
    emitQuad(oa,ob,ib,ia,en,en,en,en,cEdge,rubber);
    // Sleek perimeter rubber weatherstrip bead along the outer shut-line
    m.tube(oa,ob,.013,.013,dark,6,rubber);
  };
  for(const {i,j,col,matId} of cells){
    const r0=ringData[i],r1=ringData[i+1];
    const p0=r0.pts[j],p1=r0.pts[j+1],p2=r1.pts[j+1],p3=r1.pts[j];
    const n0=r0.norms[j],n1=r0.norms[j+1],n2=r1.norms[j+1],n3=r1.norms[j];
    // Outer skin (exact shared loft vertices -> 0.000 mm gap when closed!)
    emitQuad(
      shiftPt(p0,pivot),shiftPt(p1,pivot),shiftPt(p2,pivot),shiftPt(p3,pivot),
      n0,n1,n2,n3,rgb(col),matId
    );
    // Inner upholstered door card (reversed winding, inset by thickness)
    const inv=n=>[-n[0],-n[1],-n[2]];
    emitQuad(
      insetPt(p3,n3,thickness,pivot),insetPt(p2,n2,thickness,pivot),
      insetPt(p1,n1,thickness,pivot),insetPt(p0,n0,thickness,pivot),
      inv(n3),inv(n2),inv(n1),inv(n0),cIn,0
    );
    // Close all 4 exposed perimeter edges with solid thickness walls + weatherstrip
    if(!set.has(`${i-1},${j}`))emitEdgeWall(p1,p0,n1,n0);
    if(!set.has(`${i+1},${j}`))emitEdgeWall(p3,p2,n3,n2);
    if(!set.has(`${i},${j-1}`))emitEdgeWall(p0,p3,n0,n3);
    if(!set.has(`${i},${j+1}`))emitEdgeWall(p2,p1,n2,n1);
  }
}

// Compute exact hinge pivot along the upper edge of the sausage doorway cutout.
function computeDoorPivot(sausageLoft){
  const {ringData,rings,segs}=sausageLoft;
  let sx=0,sy=0,sz=0,count=0;
  let minJ=Infinity;
  const topCells=[];
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5,zMid=(r0.p[2]+r1.p[2])*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      if(classifySausageCell(tMid,aMid,zMid)!=='doorway')continue;
      if(j<minJ){minJ=j;topCells.length=0}
      if(j===minJ)topCells.push(i);
    }
  }
  for(const i of topCells){
    const p0=ringData[i].pts[minJ],p1=ringData[i+1].pts[minJ];
    sx+=(p0[0]+p1[0])*.5;sy+=(p0[1]+p1[1])*.5;sz+=(p0[2]+p1[2])*.5;count++;
  }
  if(!count)return [.56,2.02,1.05];
  return [sx/count,sy/count,sz/count];
}

// Animated upward-swinging gullwing door on the right (+X) side, lofted from
// the exact shared sausage & bun cutout vertices for a watertight 0 mm shut-line.
function buildGullwingDoor(mat,sausageLoft,bunLoft,pivot){
  const m=new Batch();
  const sCells=[],bCells=[];
  {
    const {ringData,rings,segs}=sausageLoft;
    for(let i=0;i<rings;i++){
      const r0=ringData[i],r1=ringData[i+1];
      const tMid=(r0.t+r1.t)*.5,zMid=(r0.p[2]+r1.p[2])*.5;
      for(let j=0;j<segs;j++){
        const aMid=((j+.5)/segs)*TAU;
        if(classifySausageCell(tMid,aMid,zMid)!=='doorway')continue;
        // Preserve seamless yellow collar & crimson stripe across the closed door!
        const col=tMid>=.70&&tMid<=.81?collar:(tMid>=.68&&tMid<.70)||(tMid>.81&&tMid<=.83)?stripe:sausage;
        sCells.push({i,j,col,matId:coat});
      }
    }
  }
  {
    const {ringData,rings,segs}=bunLoft;
    for(let i=0;i<rings;i++){
      const r0=ringData[i],r1=ringData[i+1];
      const zMid=(r0.z+r1.z)*.5;
      for(let j=0;j<segs;j++){
        const aMid=((j+.5)/segs)*TAU;
        if(!isBunDoorCell(zMid,aMid))continue;
        bCells.push({i,j,col:bunGold,matId:coat});
      }
    }
  }
  emitDoorPatch(m,sausageLoft.ringData,sCells,pivot,mustardSeat,.038);
  emitDoorPatch(m,bunLoft.ringData,bCells,pivot,dark,.042);

  // Continuous inner/outer structural waist web bridging the sausage lower lip
  // and bun upper shoulder so the open gullwing door is one solid cohesive panel.
  const zA=DOOR_Z0-.01-pivot[2],zB=DOOR_Z1+.01-pivot[2],zMidW=(zA+zB)*.5,zLen=zB-zA;
  // Inner structural waist bulkhead & upholstered trim bar spanning the step
  m.box(.66-pivot[0],1.11-pivot[1],zMidW,.26,.14,zLen,dark,rubber);
  m.box(.58-pivot[0],1.14-pivot[1],zMidW,.14,.10,zLen-.04,mustardSeat);
  // Front & rear vertical structural end-ribs tying sausage and bun halves together
  for(const rz of [zA+.02,zB-.02]){
    m.tube([.65-pivot[0],1.18-pivot[1],rz],[.76-pivot[0],1.02-pivot[1],rz],.028,.028,dark,8,rubber,0,true);
    m.tube([.62-pivot[0],1.14-pivot[1],rz],[.54-pivot[0],1.10-pivot[1],rz],.026,.026,dark,8,rubber,0,true);
    m.tube([.54-pivot[0],1.10-pivot[1],rz],[.82-pivot[0],.96-pivot[1],rz],.026,.026,dark,8,rubber,0,true);
  }

  // Recessed chrome exterior pull handle on the lower bun flank
  const hx=.98-pivot[0],hy=.92-pivot[1],hz=1.05-pivot[2];
  m.box(hx,hy,hz,.04,.075,.19,dark,rubber);
  m.box(hx+.022,hy,hz,.022,.028,.13,bright,metal);
  // Interior armrest pull bar
  m.box(hx-.09,hy+.26,hz,.045,.048,.28,ketchup);
  return m.mesh(mat,true);
}

// Contoured inset rubber door-jamb flange following the exact curved sausage & bun
// cutout edges strictly inside the outer skin (zero poke-through closed, no posts open).
function addDoorJambs(m,sausageLoft,bunLoft){
  const emitJambEdges=(ringData,rings,segs,testFn)=>{
    const set=new Set();
    const cells=[];
    for(let i=0;i<rings;i++){
      const r0=ringData[i],r1=ringData[i+1];
      for(let j=0;j<segs;j++){
        if(!testFn(r0,r1,j,segs))continue;
        set.add(`${i},${j}`);
        cells.push({i,j});
      }
    }
    const cJamb=rgb(dark);
    const emitStrip=(pa,pb,na,nb)=>{
      const o0=plus(pa,na,-.012),o1=plus(pb,nb,-.012);
      const i0=plus(pa,na,-.062),i1=plus(pb,nb,-.062);
      const en=unit(cross([i0[0]-o0[0],i0[1]-o0[1],i0[2]-o0[2]],[o1[0]-o0[0],o1[1]-o0[1],o1[2]-o0[2]]));
      const base=m.tile.length;
      m.v(o0,en,cJamb,0,0,rubber);
      m.v(o1,en,cJamb,1,0,rubber);
      m.v(i1,en,cJamb,1,1,rubber);
      m.v(i0,en,cJamb,0,1,rubber);
      m.idx.push(base,base+1,base+2,base,base+2,base+3);
      // Reverse face so jamb flange is solid from both cabin and exterior angles
      const inv=[-en[0],-en[1],-en[2]];
      const b2=m.tile.length;
      m.v(i0,inv,cJamb,0,1,rubber);
      m.v(i1,inv,cJamb,1,1,rubber);
      m.v(o1,inv,cJamb,1,0,rubber);
      m.v(o0,inv,cJamb,0,0,rubber);
      m.idx.push(b2,b2+1,b2+2,b2,b2+2,b2+3);
    };
    for(const {i,j} of cells){
      const r0=ringData[i],r1=ringData[i+1];
      if(!set.has(`${i-1},${j}`))emitStrip(r0.pts[j],r0.pts[j+1],r0.norms[j],r0.norms[j+1]);
      if(!set.has(`${i+1},${j}`))emitStrip(r1.pts[j+1],r1.pts[j],r1.norms[j+1],r1.norms[j]);
    }
  };
  emitJambEdges(sausageLoft.ringData,sausageLoft.rings,sausageLoft.segs,(r0,r1,j,segs)=>{
    const tMid=(r0.t+r1.t)*.5,zMid=(r0.p[2]+r1.p[2])*.5,aMid=((j+.5)/segs)*TAU;
    return classifySausageCell(tMid,aMid,zMid)==='doorway';
  });
  emitJambEdges(bunLoft.ringData,bunLoft.rings,bunLoft.segs,(r0,r1,j,segs)=>{
    const zMid=(r0.z+r1.z)*.5,aMid=((j+.5)/segs)*TAU;
    return isBunDoorCell(zMid,aMid);
  });
}

// Sample exact inner-skin door attachment and doorframe jamb anchor from sausageLoft
// so telescoping gas struts seat flush against both surfaces with 0 mm gap when open.
function computeStrutAnchors(sausageLoft,pivot){
  const {ringData,rings,segs}=sausageLoft;
  let minI=Infinity,maxI=-1,minJ=Infinity,maxJ=-1;
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5,zMid=(r0.p[2]+r1.p[2])*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      if(classifySausageCell(tMid,aMid,zMid)!=='doorway')continue;
      if(i<minI)minI=i;
      if(i>maxI)maxI=i;
      if(j<minJ)minJ=j;
      if(j>maxJ)maxJ=j;
    }
  }
  const pickJ=(ring,targetY)=>{
    let bestJ=minJ,bestD=Infinity;
    for(let j=minJ;j<=maxJ+1;j++){
      const d=Math.abs(ring.pts[j][1]-targetY);
      if(d<bestD){bestD=d;bestJ=j}
    }
    return bestJ;
  };
  const pairs=[];
  // Front & rear edges of the doorway (nudged slightly inside the door edge)
  const edgeIndices=[
    [minI,Math.min(minI+1,maxI)],
    [maxI+1,Math.max(maxI,minI+1)],
  ];
  for(const [frameIdx,doorIdx] of edgeIndices){
    const rFrame=ringData[frameIdx],rDoor=ringData[doorIdx];
    const jBody=pickJ(rFrame,1.80);
    const jDoor=pickJ(rDoor,1.62);
    // Body anchor seated flush on the inset rubber door-jamb flange (-0.048 along normal)
    const bodyAnchor=plus(rFrame.pts[jBody],rFrame.norms[jBody],-.048);
    // Door anchor seated flush on the inner upholstered door card (-0.038 along normal)
    const doorWorld=plus(rDoor.pts[jDoor],rDoor.norms[jDoor],-.038);
    pairs.push({
      bodyAnchor,
      doorLocal:shiftPt(doorWorld,pivot),
    });
  }
  return pairs;
}

// Unit-length (+Z, 0..1) cylinder for articulated telescoping gullwing gas struts.
function makeStrutTube(mat,radius,hex,matId){
  const m=new Batch();
  m.tube([0,0,0],[0,0,1],radius,radius,hex,8,matId,0,true);
  return m.mesh(mat,false);
}

function isBunDoorCell(zMid,aMid){
  return zMid>=DOOR_Z0&&zMid<=DOOR_Z1&&aMid>=.48&&aMid<=2.25;
}

// Compute high-resolution golden-yellow bun loft rings shared by hull & gullwing door.
function computeBunRings(rings=52,segs=36){
  const ringData=[];
  for(let i=0;i<=rings;i++){
    const t=i/rings;
    const z=mix(-2.62,2.58,t);
    let taper=1;
    if(t<.18)taper=Math.sin((t/.18)*Math.PI*.5)**.72;
    else if(t>.84)taper=Math.sin(((1-t)/.16)*Math.PI*.5)**.72;
    const rx=.98*taper+.018;
    const ry=.37*taper+.018;
    const cy=.78+(t<.15?(.15-t)*.28:0)-(t>.88?(t-.88)*.12:0);
    const pts=[],norms=[];
    for(let j=0;j<=segs;j++){
      const a=j*TAU/segs;
      const ca=Math.cos(a),sa=Math.sin(a);
      const yScale=ca<0?.78:1.05;
      pts.push([sa*rx,cy+ca*ry*yScale,z]);
      norms.push(unit([sa/(rx+.05),ca/(ry*yScale+.05),t<.12?-.55:t>.88?.55:0]));
    }
    ringData.push({t,z,rx,ry,cy,pts,norms});
  }
  return {ringData,rings,segs};
}

// High-resolution lofted aerodynamic golden-yellow bun lower hull + bumpers, lights, arches & exhaust.
function addBunHull(m,{ringData,rings,segs}){
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5,zMid=(r0.z+r1.z)*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      if(isBunDoorCell(zMid,aMid))continue;
      // Subtle toasted-bun top crease shading & bright brioche nose highlight
      const ca=Math.cos(aMid);
      const hex=tMid<.14?bunLight:ca>.65?bunToast:bunGold;
      const c=rgb(hex);
      const base=m.tile.length;
      m.v(r0.pts[j],r0.norms[j],c,j/segs,r0.t,coat);
      m.v(r0.pts[j+1],r0.norms[j+1],c,(j+1)/segs,r0.t,coat);
      m.v(r1.pts[j+1],r1.norms[j+1],c,(j+1)/segs,r1.t,coat);
      m.v(r1.pts[j],r1.norms[j],c,j/segs,r1.t,coat);
      m.idx.push(base,base+1,base+2,base,base+2,base+3);
    }
  }

  // Diamond-plate aluminum stepwell & ribbed rubber tread (+X doorway)
  m.box(.68,.62,1.05,.54,.06,.66,bright,metal);
  for(let k=0;k<4;k++){
    m.box(.74+k*.05,.655,1.05,.022,.012,.58,dark,rubber);
  }
  m.box(.54,.84,1.05,.38,.06,.66,ketchup);

  // Sculpted chrome front bumper hugging the tapered bun nose + underbody brackets
  m.tube([-.44,.68,-2.38],[.44,.68,-2.38],.035,.035,bright,10,metal,0,true);
  m.tube([-.44,.68,-2.38],[-.64,.63,-2.20],.032,.028,bright,8,metal,0,true);
  m.tube([ .44,.68,-2.38],[ .64,.63,-2.20],.032,.028,bright,8,metal,0,true);
  m.tube([-.64,.63,-2.20],[-.78,.58,-2.02],.028,.024,bright,8,metal,0,true);
  m.tube([ .64,.63,-2.20],[ .78,.58,-2.02],.028,.024,bright,8,metal,0,true);
  for(const j of sides){
    m.box(j*.26,.69,-2.41,.050,.084,.040,dark,rubber);
    // Steel underbody mounting brackets connecting bumper to chassis rail
    m.tube([j*.28,.67,-2.36],[j*.28,.50,-1.86],.024,.024,iron,6,metal,0,true);
  }
  // Blank front license-plate frame (no real plate numbers)
  m.box(0,.68,-2.42,.24,.105,.018,bright,metal);
  m.box(0,.68,-2.43,.20,.078,.01,0xf3efe4);

  // Smiling recessed front grille tucked above the front bumper
  m.box(0,.77,-2.40,.58,.12,.12,dark);
  for(const gy of [.73,.755,.78,.805]){
    m.box(0,gy,-2.455,.52,.011,.030,bright,metal);
  }
  for(const j of sides){
    // Multi-element swept headlights (dark housing + chrome bezel + bright projector lens)
    m.tube([j*.50,.79,-2.32],[j*.76,.76,-2.08],.082,.072,dark,12,rubber,0,true);
    m.tube([j*.51,.79,-2.33],[j*.74,.76,-2.11],.070,.060,bright,12,metal,0,true);
    m.tube([j*.52,.79,-2.34],[j*.73,.76,-2.12],.058,.050,0xfff6d4,12,glow,0,true);
    // Front amber turn signal tucked flush into the tapered bun cheek
    m.box(j*.60,.69,-2.22,.15,.040,.08,amber,glow);
    m.box(j*.96,.68,-1.68,.035,.038,.15,amber,glow);
    m.box(j*.96,.68,1.76,.035,.038,.15,0xff241c,glow);
    // Rear glowing multi-element taillight pods tucked flush on the tapered bun tail
    m.box(j*.46,.78,2.34,.24,.11,.08,dark);
    m.box(j*.46,.78,2.355,.22,.095,.05,bright,metal);
    m.box(j*.48,.79,2.37,.16,.068,.04,0xff241c,glow);
    m.box(j*.37,.79,2.37,.050,.068,.04,0xf4f8ff,glow);
    m.box(j*.48,.68,2.33,.17,.046,.07,amber,glow);
  }
  // Sculpted rear chrome bumper hugging the tapered bun tail + underbody brackets & dual exhaust
  m.tube([-.44,.64,2.36],[.44,.64,2.36],.035,.035,bright,10,metal,0,true);
  m.tube([-.44,.64,2.36],[-.64,.60,2.18],.032,.028,bright,8,metal,0,true);
  m.tube([ .44,.64,2.36],[ .64,.60,2.18],.032,.028,bright,8,metal,0,true);
  m.tube([-.64,.60,2.18],[-.78,.56,2.02],.028,.024,bright,8,metal,0,true);
  m.tube([ .64,.60,2.18],[ .78,.56,2.02],.028,.024,bright,8,metal,0,true);
  for(const j of sides){
    m.tube([j*.28,.63,2.34],[j*.28,.48,1.86],.024,.024,iron,6,metal,0,true);
  }
  for(const j of [-.22,.22]){
    m.tube([j,.40,2.04],[j,.40,2.38],.030,.034,bright,10,metal,0,false);
    m.tube([j,.40,2.35],[j,.40,2.39],.022,.022,dark,8);
  }
  // Chrome beltline molding along the flanks + subtle fuel-filler cap
  m.tube([-.95,.96,-1.85],[-.95,.96,1.85],.014,.014,bright,6,metal,0,true);
  m.tube([ .95,.96,-1.85],[ .95,.96,DOOR_Z0-.02],.014,.014,bright,6,metal,0,true);
  m.tube([ .95,.96,DOOR_Z1+.02],[ .95,.96,1.85],.014,.014,bright,6,metal,0,true);
  m.cyl(-.96,.84,.46,.055,.018,bright,12,.055,metal);

  // Underbody chassis rail & sculpted rubber + chrome wheel-arch fender flares
  m.box(0,.42,0,1.28,.16,3.4,dark);
  for(const j of sides)for(const wz of [-1.22,1.28]){
    m.box(j*.78,.56,wz,.22,.42,.92,dark);
    const archSegs=12,archR=.47;
    for(let k=0;k<archSegs;k++){
      const a0=Math.PI*(k/archSegs),a1=Math.PI*((k+1)/archSegs);
      const y0=.38+Math.sin(a0)*archR,z0=wz-Math.cos(a0)*archR;
      const y1=.38+Math.sin(a1)*archR,z1=wz-Math.cos(a1)*archR;
      m.tube([j*.95,y0,z0],[j*.95,y1,z1],.028,.028,dark,6,rubber);
      m.tube([j*.97,y0,z0],[j*.97,y1,z1],.011,.011,bright,6,metal);
    }
  }
}

// Compute high-resolution sausage loft rings shared by shell, windshield & gullwing door.
function computeSausageRings(rings=64,segs=44){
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

function classifySausageCell(tMid,aMid,zMid=mix(-2.18,3.05,tMid)){
  let ang=aMid;
  if(ang>Math.PI)ang-=TAU;
  const absA=Math.abs(ang);
  if(tMid<=.24&&absA<=1.42)return 'windshield';
  if(zMid>=DOOR_Z0&&zMid<=DOOR_Z1&&ang>=.36&&ang<=2.18)return 'doorway';
  if(absA>=.48&&absA<=1.36){
    if((tMid>=.26&&tMid<=.36)||(tMid>=.385&&tMid<=.48)||(tMid>=.505&&tMid<=.55)){
      return 'window';
    }
    if(tMid>=.245&&tMid<=.565&&absA>=.42&&absA<=1.42)return 'trim';
  }
  if(tMid>=.70&&tMid<=.81)return 'collar';
  if((tMid>=.68&&tMid<.70)||(tMid>.81&&tMid<=.83))return 'stripe';
  return 'sausage';
}

// High-detail exterior sausage shell (no interior geometry inside this batch!).
function addSausageExterior(m,{ringData,rings,segs}){
  for(let i=0;i<rings;i++){
    const r0=ringData[i],r1=ringData[i+1];
    const tMid=(r0.t+r1.t)*.5,zMid=(r0.p[2]+r1.p[2])*.5;
    for(let j=0;j<segs;j++){
      const aMid=((j+.5)/segs)*TAU;
      const kind=classifySausageCell(tMid,aMid,zMid);
      if(kind==='windshield'||kind==='doorway')continue;
      const ca=Math.cos(aMid);
      let col=ca<-.45?sausageDark:sausage,matId=coat;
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
  // Sculpted twin wiper arms, pivot hubs & rubber blades resting on the curved glass
  for(const j of [-.32,.20]){
    m.cyl(j,1.40,-2.09,.018,.022,dark,8,.018,rubber);
    m.tube([j,1.40,-2.10],[j+.06,1.48,-2.12],.010,.010,dark,6);
    m.tube([j+.04,1.46,-2.12],[j+.28,1.66,-2.06],.011,.011,dark,6,rubber);
  }
  // Aerodynamic dual-arm side wing mirrors with reflective mirror glass & amber turn strips
  for(const j of sides){
    m.tube([j*.77,1.44,-1.18],[j*.96,1.48,-1.24],.015,.015,dark,6);
    m.tube([j*.76,1.64,-1.16],[j*.96,1.68,-1.24],.013,.013,dark,6);
    m.box(j*.98,1.59,-1.25,.055,.30,.14,dark,coat);
    m.box(j*1.01,1.59,-1.26,.014,.04,.10,amber,glow);
    m.box(j*.98,1.59,-1.175,.042,.25,.02,0x89a9bf,pane);
  }
  // Twin chrome roof-brow air horns raised clear of the upper windshield bubble + pedestals
  for(const j of sides){
    m.tube([j*.17,2.14,-.94],[j*.17,2.21,-.94],.012,.012,iron,6,metal,0,true);
    m.tube([j*.17,2.21,-.92],[j*.20,2.23,-1.14],.020,.046,bright,10,metal,0,false);
  }
  // 5 amber cab clearance marker lights contoured to the curved roof brow
  for(const [mx,my] of [[-.34,2.115],[-.17,2.158],[0,2.175],[.17,2.158],[.34,2.115]]){
    m.box(mx,my,-.96,.055,.022,.038,amber,glow);
  }
  // High-mount third brake light perched cleanly on the upper rear sausage tail crown
  m.box(0,2.49,2.55,.24,.055,.08,dark);
  m.box(0,2.525,2.56,.28,.056,.075,dark);
  m.box(0,2.525,2.60,.24,.036,.024,0xff241c,glow);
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
    const bunLoft=computeBunRings();
    const extBatch=new Batch();
    addBunHull(extBatch,bunLoft);
    addSausageExterior(extBatch,loft);
    addDoorJambs(extBatch,loft,bunLoft);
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

    const doorPivotPos=computeDoorPivot(loft);
    this.doorPivotPos=doorPivotPos;
    this.doorPivot=new T.Group();
    this.doorPivot.position.set(...doorPivotPos);
    this.doorPivot.add(buildGullwingDoor(this.mat,loft,bunLoft,doorPivotPos));
    this.group.add(this.doorPivot);

    // Articulated telescoping gas struts sampled directly from the doorway loft
    // so both ends seat flush on the inner doorframe and upholstered door card.
    this.doorStruts=[];
    for(const {bodyAnchor,doorLocal} of computeStrutAnchors(loft,doorPivotPos)){
      const barrel=makeStrutTube(this.mat,.013,iron,metal);
      const rod=makeStrutTube(this.mat,.008,bright,metal);
      barrel.visible=false;
      rod.visible=false;
      this.group.add(barrel,rod);
      this.doorStruts.push({bodyAnchor,doorLocal,barrel,rod});
    }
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
  canBoard(state,radius=4.8){
    return this.doorOpen?this.nearRole(state,radius):null;
  }
  nextPassengerSeat(){
    return Math.min(HOTDOG_SEATS.length-1,1+this.passengerIds.length);
  }
  update(player,dt,hide=false,peers=null,serverState=null,now=Date.now()){
    const s=player.state;
    const inHotdog=s.mode==='hotdog';
    const driving=inHotdog&&(player.hotdogSeat||0)===0;
    const riding=inHotdog&&(player.hotdogSeat||0)>0;
    player.hotdogDoorOpen=!!this.doorOpen;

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

    // Update articulated telescoping gas struts between body frame and open gullwing door.
    const showStruts=this.doorAngle>.03;
    const cDoor=Math.cos(this.doorAngle),sDoor=Math.sin(this.doorAngle);
    const [px,py,pz]=this.doorPivotPos;
    for(const st of this.doorStruts){
      st.barrel.visible=showStruts;
      st.rod.visible=showStruts;
      if(!showStruts)continue;
      const [bx,by,bz]=st.bodyAnchor;
      const [lx,ly,lz]=st.doorLocal;
      const dx=px+lx*cDoor-ly*sDoor;
      const dy=py+lx*sDoor+ly*cDoor;
      const dz=pz+lz;
      const vx=dx-bx,vy=dy-by,vz=dz-bz;
      const len=Math.hypot(vx,vy,vz);
      if(len<1e-3)continue;
      st.barrel.position.set(bx,by,bz);
      _strutDir.set(vx/len,vy/len,vz/len);
      st.barrel.quaternion.setFromUnitVectors(_zAxis,_strutDir);
      st.barrel.scale.set(1,1,Math.min(.42,len*.62));
      st.rod.position.set(dx,dy,dz);
      _strutDir.negate();
      st.rod.quaternion.setFromUnitVectors(_zAxis,_strutDir);
      st.rod.scale.set(1,1,len);
    }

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
