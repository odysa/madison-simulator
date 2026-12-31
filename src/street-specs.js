/** Street elevations described from open street-level photographs.
 *
 * Observations come from Panoramax contributors' 2025-26 panoramas of State
 * Street, University Avenue, Johnson, Gilman, Langdon, Bassett and Dayton
 * (CC BY-SA 4.0, https://panoramax.xyz). They guided colors, rhythm, floor
 * treatment and signs. No photograph is included in the game, and
 * dimensions are estimates. Outlines and roof heights remain those of the
 * surveyed database, so the baked daylight still matches. */
import {closest,random} from './geo.js';
import {shade} from './mesh.js';
import {ENAMEL,CUT_STONE,PAINTED_SASH,IRON_SASH,STREET_BRICK,PANELS,SIDING,GRANITE,OAK,LOUVRES} from './landmark-surfaces.js';
import {offset,course,lettering,entrance} from './street-kit.js';
import {face,doors,recess,canopy} from './landmark-corridor-kit.js';
import {houseSpec,lot} from './street-house.js';
import {towers} from './street-towers.js';
import {students} from './street-students.js';
import {henryApartments} from './henry-apartments.js';
import {henryShops} from './henry-shops.js';
import {regentShops} from './street-regent.js';
import {regentCorner} from './street-regent-corner.js';
import {mcdonalds} from './street-mcdonalds.js';
import {finishes,paint} from './street-finishes.js';

const B=STREET_BRICK,P=PANELS,S=CUT_STONE,W=PAINTED_SASH,I=IRON_SASH;
// A bay: pitch, window width, height and sill, in metres.
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});
const blank=p=>({p});
const door=(p,w,balcony,o)=>({p,w,h:2.25,y:.1,c:2,balcony,...o});
const red=0x9c4f38,tan=0xb79a75,cream=0xd9c8a6,brown=0x775745,charcoal=0x43474b,
  black=0x232527,white=0xe9e6dd,stone=0xc9b99b,stucco=0xc5a884;

const shops={
  sichuan:{name:'TASTE OF SICHUAN',sign:0x1f1f21,awning:[0x222224]},
  noodles:{name:"CHEN'S NOODLES",sign:0x7a2027},
  puffin:{name:'PUFFIN',sign:0x1e3353},
  plain:{sign:0x2b2c2e},
  green:{sign:0x1f4a3b,awning:[0x24523f]},
  blue:{sign:0x223a63,awning:[0x2a4a86]},
  rust:{sign:0x6e2f25,awning:[0x9d3a2c]},
  teal:{sign:0x1e5c5c,awning:[0x1f9a9b]},
  black:{sign:0x202123,awning:[0x252628]},
};
const row=(...s)=>({type:'shop',h:4.3,wall:[B,0x6d5a4d],shops:s});

/* Shared recipes, refined per building below. */
const seventies=(brick,strip,o={})=>({
  zones:[{h:2.9,wall:[S,shade(strip,1.1)],bays:[bay(3.4,1.7,1.25,.9)],belt:strip},
    {wall:[B,brick],strip:[S,strip],pier:.34,floor:2.85,bays:[bay(3.5,1.55,1.3,.95,{ac:true})],margin:1.1}],
  crown:{type:'coping',tint:0x5b4c41},...o});
const walkup=(brick,trim,o={})=>({
  zones:[{wall:[B,brick],sill:trim,bays:[bay(3.5,1.75,1.35,.95),bay(2.7,1.1,1.35,.95,{c:1})],sash:W}],
  crown:{type:'coping',tint:trim,tile:S},...o});

function spanFrames(m,b,plan){
  // Three open steel frames stand over the brick front of The James.
  const e=plan.walls.find(e=>e.index===7&&!e.ring);
  if(!e||m.buildingLod===2)return;
  m.at(e.x,b[3]+b[4],e.z,e.angle);
  for(const x of [6.2,16.1,28.6]){
    for(const u of [-2.3,2.3])for(const d of [.75,-3.1])m.box(x+u,-.35,d,.17,4.6,.17,black,ENAMEL);
    for(const y of [-2.55,1.92]){
      for(const d of [.75,-3.1])m.box(x,y,d,4.77,.19,.19,black,ENAMEL);
      for(const u of [-2.3,2.3])m.box(x+u,y,-1.17,.17,.17,3.7,black,ENAMEL)
    }
    m.box(x,-2.62,.3,4.6,.12,1.1,black,ENAMEL)
  }
}
function vColumns(edges){
  return (m,b,plan)=>{
    if(m.buildingLod===2)return;
    for(const e of plan.walls)if(!e.ring&&edges.includes(e.index)){
      m.at(e.x,b[3],e.z,e.angle);
      const n=Math.max(1,Math.round(e.len/8));
      for(let i=0;i<n;i++){
        const x=e.len*(i+.5)/n;
        for(const s of [-1,1])m.tube([x,-.3,.42],[x+s*1.45,4.75,.42],.27,.27,0xe6e2d8,8,CUT_STONE,2)
      }
    }
  }
}
function mosaic(m,b,plan){
  // The tall arch over the State Street doors, with its two saints reduced
  // to color fields in gold tile.
  const e=plan.walls.filter(e=>!e.ring&&e.len>6).sort((a,c)=>(c.nz<-.6)-(a.nz<-.6)||c.len-a.len)[0];
  if(!e||m.buildingLod===2)return;
  m.at(e.x,b[3],e.z,e.angle);
  const x=e.len/2,y=12.1,r=Math.min(3.9,e.len*.33),n=28;
  const at=(a,k,d)=>[x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,d];
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n,c=(i+1)*Math.PI*2/n;
    m.tri([x,y,.12],at(a,.86,.12),at(c,.86,.12),i<n/2?0x2f5674:0xd3a13c,ENAMEL);
    m.quad(at(a,.86,.3),at(a,1.02,.3),at(c,1.02,.3),at(c,.86,.3),i%2?0xd8c8a8:0xc2ad89,CUT_STONE);
  }
  for(const s of [-1,1]){
    const X=x+s*r*.32;
    m.panel(X,y-.55,.15,r*.44,r*.95,s<0?0x3a6148:0xa8743a,ENAMEL);
    m.panel(X,y-.8,.16,r*.18,r*.72,s<0?0xb98848:0xe2d3ae,ENAMEL);
    m.oval(X,y+r*.23,.17,r*.19,r*.19,.02,0xe6bd57,14,4,ENAMEL);
    m.oval(X,y+r*.21,.2,r*.11,r*.13,.02,0xb78a68,10,4)
  }
  // Five small arches beneath the gable cross.
  for(let i=0;i<5;i++)m.panel(x+(i-2)*1.25,b[4]-1.75,.08,1.02,1.9,0xded2ba,19);
  m.box(x,b[4]+.95,-.3,.16,1.75,.16,0x66665e,ENAMEL);m.box(x,b[4]+1.2,-.3,.95,.16,.16,0x66665e,ENAMEL)
}
const patch=(m,p,tint,tile=ENAMEL)=>{for(let i=1;i<p.length-1;i++)m.tri(p[0],p[i],p[i+1],tint,tile)};
function stateStreetBrats(m,b,plan){
  // 603 State: a gabled bay between two shingled skirts, with the red door
  // tucked against the west side of the brick block below it.
  const e=plan.front,h=b[4],L=e.len,brick=0x6d352b,timber=0x3a2620,cream=0xe9e5da,slate=0x59645f;
  m.at(e.x,b[3],e.z,e.angle);
  const l=3.25,r=7.85,c=(l+r)/2,box=(x,y,z,w,H,d,t,k=OAK)=>m.box(x,y,z,w,H,d,t,k);
  const door=r+.62;
  entrance(m,b[1],door,0,.04);
  if(m.buildingLod===2){
    // Keep the outline and the broad bands of the front from far away.
    const strip=(x,y,w,H,d,t)=>m.panel(x,y,d,w,H,t,ENAMEL),top=h+1.75,glass=0x2f3a3d;
    box(L/2,h/2,.15,L,h,.3,brick,STREET_BRICK);
    m.quad([0,2.98,.98],[L,2.98,.98],[L,3.95,.3],[0,3.95,.3],slate,13,L/3,.5);
    box(L/2,2.86,.5,L,.26,.96,timber);
    strip(1.65,1.62,2.6,1.35,.34,glass);strip(11.3,1.62,3.9,1.35,.34,glass);strip(door,1.13,1,2.2,.34,0x7d2024);
    strip(L/2,5.45,L-1.2,1.6,.34,glass);strip(L/2,h-.75,L,.9,.36,cream);strip(c,3.68,r-l,.95,1,cream);
    m.tri([l-.25,h-.2,.62],[r+.25,h-.2,.62],[c,top,.62],cream,ENAMEL);
    for(const k of [-1,1]){
      const x=k>0?r+.45:l-.45,p=[[x,h-.35,.95],[c,top+.12,.95],[c,top+.12,-3.4],[x,h-.35,-3.4]];
      m.quad(...(k>0?p:[p[1],p[0],p[3],p[2]]),slate,13,1.2,1.2)
    }
    box(r-.75,6.2,1.12,.24,4.1,.75,0xb3261f,ENAMEL);
    return
  }
  const near=m.buildingLod===0;
  // Ground floor: windows, the blind brick block, and the door.
  for(const [a,z] of [[.35,2.95],[9.35,13.3]]){
    m.panel((a+z)/2,1.62,.03,z-a,1.35,0xb7c2c2,IRON_SASH,Math.round((z-a)/1.3),1);
    box((a+z)/2,.9,.08,z-a+.2,.12,.18,timber)
  }
  box(c,1.05,.21,r-l,3.3,.42,brick,STREET_BRICK);
  box(c,2.3,.25,r-l,.72,.44,timber);
  if(near)for(let i=0;i<7;i++){
    const x=l+.36+i*(r-l-.72)/6;
    for(const s of [-1,1])patch(m,[[x-s*.2-.04,2.06,.475],[x-s*.2+.04,2.06,.475],[x+s*.2+.04,2.54,.475],[x+s*.2-.04,2.54,.475]],cream)
  }
  box(door,1.13,.03,1.18,2.36,.1,0x5a1518,ENAMEL);
  box(door,1.08,.07,.94,2.16,.08,0x7d2024,ENAMEL);
  m.panel(door,1.45,.115,.3,.95,0x9fa9a8,IRON_SASH,1,1);
  if(near)box(door-.34,1.05,.14,.05,.36,.05,0xb9b2a2,ENAMEL);
  // Shingled skirt with a small half-timbered gablet over each side.
  box(L/2,2.88,.45,L,.22,.9,timber);box(L/2,2.72,.8,L,.12,.06,cream,ENAMEL);
  m.quad([0,2.98,.98],[L,2.98,.98],[L,3.95,.04],[0,3.95,.04],slate,13,L/3,.5);
  for(const x of [1.75,11.2]){
    m.tri([x-.85,3.05,1],[x+.85,3.05,1],[x,4.4,1],timber,OAK);
    m.tri([x-.5,3.2,1.02],[x+.5,3.2,1.02],[x,4.05,1.02],cream,ENAMEL);
    for(const s of [-1,1]){
      const p=[[x+s*.95,3,1.06],[x,4.5,1.06],[x,4.5,.02],[x+s*.95,3.9,.02]];
      m.quad(...(s>0?p:[p[1],p[0],p[3],p[2]]),slate,13,.6,.4)
    }
    if(near)m.tube([x,3.2,1.03],[x,3.62,1.03],.045,.045,timber,4,OAK)
  }
  // Upper floor: windows under a band of white panels.
  const lo=h-1.2,hi=h-.3,band=(a,z,d)=>{
    m.panel((a+z)/2,(lo+hi)/2,d,z-a,hi-lo,cream,ENAMEL);
    for(const y of [lo,hi])box((a+z)/2,y,d+.03,z-a,.17,.1,timber);
    const n=Math.max(2,Math.round((z-a)/1.5)),u=(z-a)/n;
    for(let i=0;i<=n;i++)box(a+i*u,(lo+hi)/2,d+.03,.16,hi-lo,.1,timber);
    if(near)for(let i=0;i<n;i++){const s=i%2?1:-1,x=a+(i+.5)*u;m.tube([x-s*u*.42,lo+.08,d+.05],[x+s*u*.42,hi-.08,d+.05],.05,.05,timber,4,OAK)}
  };
  const panes=(a,z,d,n)=>{const u=(z-a)/n;for(let i=0;i<n;i++)m.panel(a+(i+.5)*u,5.45,d,u-.22,1.75,0xaab6bd,IRON_SASH,1,1)};
  band(0,l,.04);band(r,L,.04);panes(.3,l-.1,.04,2);panes(r+1.1,L-.3,.04,4);
  box(c,(3.1+h)/2,.28,r-l,h-3.1,.56,brick,STREET_BRICK);
  m.panel(c,3.68,.575,r-l-.3,.95,cream,ENAMEL);
  for(const x of [l+.1,c,r-.1])box(x,3.68,.58,.17,1.05,.08,timber);
  if(near)for(const s of [-1,1])m.tube([c+s*.1,4.05,.61],[c+s*1.5,3.24,.61],.06,.06,timber,4,OAK);
  panes(l+.2,r-.2,.57,3);band(l,r,.575);
  // The gable carries on back over the main roof.
  const top=h+1.75;
  m.tri([l-.25,h-.2,.62],[r+.25,h-.2,.62],[c,top,.62],cream,ENAMEL);
  for(const s of [-1,1]){
    const x=s>0?r+.45:l-.45,p=[[x,h-.35,.95],[c,top+.12,.95],[c,top+.12,-3.4],[x,h-.35,-3.4]];
    m.quad(...(s>0?p:[p[1],p[0],p[3],p[2]]),slate,13,1.2,1.2);
    m.tube([x,h-.35,.9],[c,top+.1,.9],.1,.1,timber,4,OAK);
    m.tube([c,h-.1,.66],[c+s*1.25,h+.62,.66],.07,.07,timber,4,OAK)
  }
  box(c,h+.7,.64,.17,1.9,.08,timber);
  // Neon in the windows and the vertical blade sign.
  lettering(m,'STATE',1.6,5.55,.09,1.1,.3,0xf0452f);
  lettering(m,'STREET',10.95,5.55,.09,1.1,.3,0xf0452f);
  lettering(m,'BRATS',12.35,5.55,.09,1,.3,0xf0452f);
  const sx=r-.75;
  box(sx,6.2,1.12,.24,4.1,.75,0xb3261f,ENAMEL);
  for(const s of [-1,1]){
    const [X,,Z]=m.point(sx+s*.13,0,1.12);
    const {x,y,z,cos,sin}=m;
    m.at(X,b[3],Z,e.angle-s*Math.PI/2);
    [...'TAVERN'].forEach((t,i)=>lettering(m,t,0,7.85-i*.6,.012,.42,.42,0xf6efe0));
    Object.assign(m,{x,y,z,cos,sin})
  }
}
function raisingCanes(m,b){
  // 579 State: the door is in the second bay east of the corner cafe.
  m.at(364.2,b[3],245.3,Math.PI);
  const w=1.6,u=w/2;
  entrance(m,"RAISING CANE'S",u,.02,.05);
  if(m.buildingLod===2)return;
  m.box(u,1.15,.03,w-.08,2.4,.1,0x8d9092,ENAMEL);
  for(const s of [-1,1])m.panel(u+s*.36,1.17,.09,.6,2.1,0xb5c0c0,IRON_SASH,1,1);
  // A steel canopy joins the piers and carries the sign.
  m.box(u,3.5,.72,3.7,.75,.95,0x25282a,ENAMEL);
  lettering(m,"RAISING CANE'S",u,3.5,1.21,3.4,.42,0xf3f1ea)
}
function turret(m,b){
  // The green, two-storey oriel at the corner of State and Gorham.
  // The surveyed outline already rounds this corner.
  const x=650.2,z=252.4,n=m.buildingLod===2?8:14,r=2.15,h=b[4];
  m.at(x,b[3],z);
  const tier=(y,H,R,tint,tile,u=1)=>m.tube([0,y,0],[0,y+H,0],R,R,tint,n,tile,u);
  tier(4.1,.8,r,0x2c5142,ENAMEL);tier(4.9,1.9,r-.05,0x8ea2a6,W,1);tier(6.8,1.15,r,0x2c5142,ENAMEL);
  tier(7.95,1.9,r-.05,0x8ea2a6,W,1);tier(9.85,h-9.7,r,0x2c5142,ENAMEL);
  m.cyl(0,h+.2,0,r+.32,.34,0x2a4a3e,n,r+.32,ENAMEL);
  if(m.buildingLod)return;
  for(const y of [4.86,6.82,7.93,9.86])m.cyl(0,y,0,r+.07,.14,white,n,r+.07,ENAMEL);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;for(const y of [5.85,8.9])m.box(Math.cos(a)*r,y,Math.sin(a)*r,.2,1.9,.2,white,ENAMEL)}
}
function gables(list){
  // Tudor gable fronts and a carved stone door surround.
  return (m,b,plan)=>{
    if(m.buildingLod===2)return;
    const e=plan.walls.filter(e=>!e.ring).sort((a,c)=>(c.nz<-.5?c.len:0)-(a.nz<-.5?a.len:0))[0];
    m.at(e.x,b[3],e.z,e.angle);
    for(const [f,w,rise,tint] of list){
      const x=e.len*f;
      m.tri([x-w/2,b[4],.06],[x+w/2,b[4],.06],[x,b[4]+rise,.06],tint,STREET_BRICK);
      m.tri([x+w/2,b[4],-.4],[x-w/2,b[4],-.4],[x,b[4]+rise,-.4],shade(tint,.8),STREET_BRICK);
      for(const s of [-1,1])m.tube([x+s*(w/2+.1),b[4]-.05,-.1],[x,b[4]+rise+.12,-.1],.2,.2,0xd8c9a9,5,CUT_STONE)
    }
  }
}
function visor(depth,tint,soffit){
  return (m,b)=>course(m,b[6][0],b[3]+b[4]+.1,b[3]+b[4]+.62,depth,tint,ENAMEL,soffit)
}

const hubTower={wall:[P,0xcab692],strip:[P,0x5f8197],bays:[bay(2.9,1.1,2.3,.4,{c:1}),bay(2.9,1.1,2.3,.4,{c:1}),bay(4.2,3,2.5,.3,{c:3})]};
const hubBrick={h:11.8,n:3,margin:.12,wall:[B,0x4b4745],bays:[bay(1.55,1.12,2.5,.6,{c:1})]};
const hub=(ground,...upper)=>[{h:4.7,...ground},...upper,hubTower];
const paulBase={h:5.6,wall:[S,0xc6b79a],n:1,bays:[bay(4.4,1.7,3.3,.9,{c:2,r:4,arch:0xd8caad})],belt:0xd4c6a9,beltDepth:.3};
// The 2017 survey and 2024 overhead show two low classroom wings and
// the long rooftop air-handling enclosure. Keep the mapped main door
// on the east side of the podium, independent of tower setbacks.
const extBase=4.15;
const extLow={
  zones:[{h:extBase,n:1,wall:[S,0xcfc6b5],sash:W,bays:[
    bay(4.2,3.48,2.56,.51,{c:4,r:2,blind:false})]}],
  crown:{type:'coping',tint:0xdcd6c8,d:.26,h:.48,tile:S},roof:0x858788,
  extra(m,b,plan,lod,w){
    if(lod===2)return;
    const e=plan.walls.find(e=>e.index===6),u=4.27;
    m.at(e.x,b[3],e.z,e.angle);
    const [x,,z]=m.point(u,0,.4),y=w.floor(x,z)-b[3];
    entrance(m,b[1],u,y,.032);
    doors(m,u,y,.032,1,0x55524b);
    if(!lod){
      m.box(u,y+2.63,.12,2.36,.37,.24,0xe2dbcc,CUT_STONE);
      lettering(m,'EXTENSION',u,y+2.63,.25,1.76,.17,0x383a3d)
    }
  }
};
const extHigh={
  from:extBase,zones:[
    {h:extBase,wall:[S,0xcfc6b5]},
    {wall:[B,0xc3a57e],strip:[P,0xe3dfd3],pier:.16,n:7,bays:[
      bay(2.7,2.05,1.55,.95),bay(2.7,2.05,1.55,.95,{strip:[B,0xc3a57e]})]}],
  crown:{type:'coping',tint:0xc6c6c1,h:.47,d:.17},plant:null,roof:0x797b7d,
  extra(m,b,plan,lod){
    m.at(171.47,b[3]+b[4],310.93,.024);
    m.box(0,2.07,0,8.5,4.14,16.5,0x968e7e,ENAMEL,2.8,true);
    if(lod===2)return;
    m.box(0,4.15,0,8.6,.12,16.63,0x777878,ENAMEL);
    for(const z of [-6.9,-3.84,-.75,2.43,5.8])
      m.box(.04,4.35,z,1.42,.31,.81,0xa9aeaf,ENAMEL);
    // An open screen surrounds the cooling fan on the north end.
    for(const x of [-4.18,4.18])m.box(x,1.73,-11.57,.14,3.46,6.55,0x505154,LOUVRES,2);
    m.box(0,1.73,-14.82,8.5,3.46,.14,0x505154,LOUVRES,2);
    m.box(0,1.44,-10.47,3.6,2.88,3.4,0x87888a,ENAMEL);
    m.tube([0,2.88,-10.47],[0,4.54,-10.47],1.21,1.21,0x9ea1a3,12,ENAMEL)
  }
};
const extension={
  masses:b=>{
    const p=b[6][0];
    // The end walls follow the narrow returns. The main wings stay below.
    const bar=[...p.slice(2,10),180.8,291.24,180.05,324.71,...p.slice(14,22)];
    return [[p,extBase,extLow],[bar,b[4],extHigh]]
  }
};

export const streetSpecs=new Map(Object.entries({
  // The James: black podium, red brick piers above, grey panels to the north.
  422842901:{
    pick:e=>e.nz>.55||e.nz>.2&&Math.abs(e.nx)>.5?0:1,
    zones:[[
      {h:5.2,type:'shop',wall:[P,black],unit:7.4,band:1.1,shops:[{sign:black},{sign:black},{sign:black}],belt:black,beltDepth:.5},
      {h:6.4,wall:[P,0x3a3e42],strip:[P,black],bays:[bay(4.2,2.7),bay(2.6,1.1,1.7,.7,{c:1})],belt:black,beltDepth:.3},
      {wall:[B,0xa65a3e],strip:[P,0x33373b],pier:.16,margin:.4,bays:[bay(3.5,2.6,2,.55,{c:3}),bay(2.05,.95,1.6,.7,{c:1})],belt:black,beltDepth:.24},
      {h:6.2,wall:[P,0x55595d],strip:[P,black],bays:[bay(3.5,2.6,2,.55,{c:3}),bay(2.05,.95,1.6,.7,{c:1})]}],[
      {h:5.2,type:'shop',wall:[P,black],unit:7.4,band:1.1,shops:[{sign:black},{sign:black}]},
      {h:6.4,wall:[P,0x3a3e42],strip:[P,black],bays:[bay(4.2,2.7),bay(2.6,1.1,1.7,.7,{c:1})]},
      {wall:[P,0xa9adae],strip:[P,0x5a5f64],bays:[bay(3.6,2.1),bay(2.3,.95,1.55,.86,{c:1}),door(4,2.6,{d:1.5,w:3.4,tint:0x9da2a4,rail:'glass'})]}]],
    crown:{type:'eave',tint:black,d:.7},plant:0x46494c,extra:spanFrames},
  // The Rive: warm panels to the corner, slate elsewhere, on V columns.
  1117495011:{
    pick:e=>e.nz>.25&&e.nx>.2||e.nx>.6||e.index===2?0:1,
    zones:[[{h:5,type:'shop',always:true,wall:[P,black],unit:6.8,shops:[{sign:black},{sign:black}]},
      {wall:[P,0xc0b49e],n:11,bays:[bay(1.75,1.05,1.75,.62,{c:1}),bay(1.55,.62,1.75,.62,{c:1})],sash:I}],
      [{h:5,type:'shop',wall:[P,black],unit:6.8,shops:[{sign:black}]},
      {wall:[P,0x4a4e52],n:11,bays:[bay(1.75,1.05,1.75,.62,{c:1}),bay(1.55,.62,1.75,.62,{c:1})],sash:I}]],
    corner:{2:[2.4,0],3:[0,2.4]},cornerGlass:0x5b7078,crown:{type:'coping',tint:0x8c857a},extra:vColumns([2,3,6])},
  // The Embassy: red brick, cream base course and stacked balcony slots.
  102730964:{
    zones:[{h:3.5,wall:[S,cream],bays:[bay(3.6,1.6),bay(3.1,1.5)],sash:W,belt:0xd9ccb1,beltDepth:.2},
      {wall:[B,red],sash:W,sill:0xcdbd9f,bays:[bay(3.1,1.5,1.6),bay(3.1,1.5,1.6),door(3.7,2.9,null,{depth:.9,strip:[S,0xb4ab9b],juliet:0x5d6163,c:3})],belt:0xd0bfa0,beltDepth:.12},
      {h:3.1,wall:[B,red],sash:W,sill:0xcdbd9f,bays:[bay(3.1,1.5,1.6),bay(3.1,1.5,1.6),door(3.7,2.9,null,{depth:.9,strip:[S,0xb4ab9b],juliet:0x5d6163,c:3})]}],
    crown:{type:'coping',tint:0xcfbf9f,h:.6,d:.18,tile:S}},
  // The Palisades: buff brick with projecting white balconies.
  102737836:{
    zones:[{h:3,wall:[S,0xb9a27c],bays:[bay(3.7,1.8)]},
      {wall:[B,0xe2c48e],sash:W,bays:[bay(2.6,1.15,1.6),door(4,2.4,{d:1.6,w:3.2,rail:'picket',tint:0xe6e2d6,slab:0xd9cdb4}),bay(2.6,1.15,1.6),bay(3.6,2.3,1.75,.7,{c:3,frame:0xefe6d1})]}],
    crown:{type:'cornice',tint:0xdcc9a2,d:.45},plant:0xc9b48b},
  // Aberdeen: brown brick shaft on an arched stone base, slate mansard.
  102753416:{
    zones:[{h:5.1,wall:[S,0xbfb094],bays:[bay(4.2,2,2.7,.9,{c:2,r:2,glass:0xb7bfc0,arch:0xcdbfa3})],n:1,sash:I,belt:0xcfc0a4,beltDepth:.3},
      {wall:[B,0xa38a6d],sash:I,sill:0xb9a88a,bays:[bay(2.7,1.25,1.6),bay(2.7,1.25,1.6),bay(3.4,2.1,1.9,.5,{depth:.7,juliet:0x3c3d3e})]}],
    mansard:{tint:0x7a7670,trim:0xb3a589,pitch:3.6}},
  // Hampton Inn: terracotta end walls, long strips of glass, cream piers.
  245020875:{
    pick:(e,b)=>e.len>24||Math.abs(e.nx+.7)<.2&&e.len>15?0:1,
    zones:[[{h:7.2,wall:[S,0x9d8263],bays:[bay(3.7,2)],belt:0xb49b78},
      {wall:[S,0xd2bd99],strip:[P,0xa9bdc0],bays:[bay(2,1.25,2.3,.5,{c:1}),bay(2.2,.5,.6,1.5,{c:1,strip:[S,0xd2bd99]})]}],
      [{h:7.2,wall:[S,0x9d8263],bays:[bay(3.7,2)],belt:0xb49b78},{wall:[P,0xb5745a],bays:[bay(6,.62,.62,1.6,{c:1})]}]],
    crown:{type:'eave',tint:0xaab0ae,d:.95}},
  // The Statesider: plain red brick over the old green and oxblood shopfronts.
  102352930:{
    zones:[{h:7.1,type:'shop',wall:[ENAMEL,0x5e2429],unit:5.4,band:3.6,shops:[{name:'POTBELLY',sign:0x20372f,awning:[0x24473a]},{sign:0x20372f,awning:[0x24473a]}],belt:0x2a4a3f,beltTile:ENAMEL,beltDepth:.36},
      {wall:[B,0xaa5c3d],floor:2.8,bays:[bay(3.6,1.35,1.3,.95,{c:1}),bay(3.3,1.35,1.3,.95,{c:1})],sill:0xa99a83}],
    signs:[{edge:2,x:.72,y:9.4,w:5.4,h:2.5,bg:0xc93043,text:'THE STATESIDER',size:.24},{edge:1,x:.8,y:9.4,w:5.4,h:2.5,bg:0xc93043,text:'THE STATESIDER',size:.24}]},
  // The Towers: dark brown brick, narrow fins and grouped openings.
  102316970:{
    zones:[{h:5.4,type:'shop',wall:[B,0x5a4a43],unit:5.8,shops:[{sign:0x2f3032},{sign:0x2f3032},{sign:0x2f3032}],belt:0x3f3733},
      {wall:[B,0x7d6355],pier:.3,strip:[B,0x6d564b],floor:2.75,bays:[bay(2.7,1.35,1.3,.9),bay(1.7,.8,1.3,.9,{c:1})]}],
    signs:[{edge:3,x:.8,y:8.4,w:4.9,h:2.4,bg:0xc92f40,text:'THE TOWERS',size:.27}],crown:{type:'coping',tint:0x51443d}},
  // Hub: limestone and bronze portal on State Street, tan tower behind.
  245018515:{
    // The State Street side reads as six buildings, each with its own front.
    pick:e=>e.ring||e.z>247.2||e.mz>247.2?0:e.mx<359?1:e.mx<373.71?2:e.mx<410.39?3:e.mx<420.41?4:5,
    zones:[hub({type:'shop',wall:[S,0x9a8a76],unit:7.5,shops:[{sign:0x30302f},{sign:0x363433},{sign:0x2c2c2c}],belt:0x3a3430,beltTile:ENAMEL,beltDepth:.4,beltHeight:.05},
      {h:4.2,wall:[S,0xa29280],strip:[ENAMEL,0x3a3532],bays:[bay(7.5,6.2,2.7,.6,{c:5,r:2})]}),
    hub({type:'shop',always:true,wall:[B,0x4b4745],unit:9,shops:[{name:'COLECTIVO',entry:'mid',sign:0x2a3231,ink:0x58b7a8}]},hubBrick),
    hub({wall:[B,0x4b4745],n:1,margin:.12,bays:[bay(1.5,1.2,2.5,.6,{c:1,r:2})]},hubBrick),
    hub({type:'shop',always:true,wall:[P,0x74787a],unit:6.1,shops:[{name:'SO GONG DONG',entry:'mid',sign:0x26282a},{name:"CONRAD'S GRILL",entry:'mid',sign:0x26282a},{entry:'none',sign:0x3a3d3f},{sign:0x222425},{sign:0x222425},{sign:0x222425}]},
      {h:4.6,wall:[P,0x74787a],bays:[bay(6.1,4.6,3.1,.6,{c:4,r:1})]}),
    hub({type:'shop',always:true,wall:[B,0xd2c8b4],unit:11,shops:[{name:'NAF NAF',entry:'mid',sign:0x2b2b2b,ink:0xf07a3c}]},
      {h:7.6,n:2,wall:[B,0xd2c8b4],bays:[bay(3.2,2.35,2.5,.7,{c:2})]},{h:2.9,n:1,wall:[B,0xd2c8b4],bays:[bay(1.6,.75,1.6,.7,{c:1})]}),
    hub({type:'shop',always:true,wall:[S,0xcfc3a8],unit:10,shops:[{name:'EUROPEAN WAX CENTER',sign:0x34383b}]},
      {h:4.2,wall:[S,0xcfc3a8],bays:[bay(4.4,2.9,1.8,1,{c:3})]})],
    crown:{type:'eave',tint:0x4c4744,d:1.25},extra:raisingCanes},
  // Domain: tan stucco, oxide-red infill and white hung balconies.
  670996463:{
    zones:[{h:4.2,type:'shop',wall:[B,0x6b5648],unit:6.4,shops:[{sign:black},{sign:black}],belt:0x54483f},
      {wall:[P,0xcda77d],bays:[bay(3.7,2,1.75,.7,{c:2}),door(4.4,2.5,{d:1.45,w:3.9,tint:0xd8d9d5,slab:0xb9b9b3},{strip:[P,0xa8452f]}),bay(2.9,1.35,1.75,.7,{c:2})]},
      {h:3.4,wall:[P,0x8f6f55],strip:[P,0x7a5e4a],bays:[bay(3.4,2.5,2.1,.4,{c:3})]}],
    crown:{type:'eave',tint:0x5b4b40,d:.8}},
  101606150:extension,
  // Saint Paul: banded brick, limestone arches, and the mosaic.
  360719081:{
    pick:e=>e.nz<-.6&&e.len>6?1:0,
    zones:[[paulBase,{wall:[B,0x8d5a4b],n:4,lintel:0xcbbb9c,sill:0xcbbb9c,bays:[bay(4.6,1.25,1.9,.7)]}],
      // The mosaic and its arcade take the whole wall above the doors.
      [paulBase,{wall:[B,0x8d5a4b]}]],
    crown:{type:'coping',tint:0xcdbd9e,h:.7,d:.24,tile:S},extra:mosaic},
  // Gordon Dining: long red brick wall on rubble, wood soffit over glass.
  193492268:{
    pick:e=>e.nx<-.6||e.nz>.7&&e.len<30&&e.mx<120?1:0,
    zones:[[{h:1.7,wall:[S,0xb89d74],belt:0xcab48e},{wall:[B,0xa0674b],n:2,strip:[ENAMEL,0x2d2b2a],bays:[bay(13,6.5,1.25,1.4,{c:5}),bay(7,.95,3.2,.4,{c:1,frame:0xd9cdb3})]}],
      [{h:1.5,wall:[S,0xb89d74]},{wall:[ENAMEL,0x34322f],n:2,glass:0x9cae93,bays:[bay(2,1.75,4,.2,{c:1,r:2,tight:true})]}]],
    crown:{type:'coping',tint:0x5e5750},extra:visor(2.7,0x6d675f,0x9a5f34)},
  // Nicholas Recreation Center: blue curtain wall between zinc bands.
  1000383053:{
    zones:[{h:3.9,wall:[S,0xaa9c87],n:1,bays:[bay(7,4.2,2.5,.7,{c:4}),blank(3)],belt:0x9a9c9c,beltTile:ENAMEL,beltDepth:.5,beltHeight:.9},
      {n:2,wall:[ENAMEL,0x565b5f],strip:[ENAMEL,0x6f7b82],glass:0x9cc0d8,margin:.1,bays:[bay(1.8,1.72,5.2,.15,{c:1,r:3,tight:true}),bay(1.8,1.72,5.2,.15,{c:1,r:3,tight:true}),bay(1.8,1.72,5.2,.15,{c:1,r:3,tight:true}),blank(.55)]}],
    crown:{type:'eave',tint:0x5c6064,d:1.7,soffit:0x7d7f80}},
  // The university's concrete parking ramp on Lake and Johnson streets.
  103242253:{zones:[{type:'deck',wall:[S,0xc1ab82]}],crown:{type:'coping',tint:0xb8a37d,tile:S}},
  // Fluno Center: brick base with a precast frieze.
  103242254:{
    zones:[{h:4.4,wall:[B,0xa9735c],n:1,bays:[bay(6.6,4.6,2.2,1.2,{c:5,r:2,glass:0xa9b6bf})],belt:0xd5c5a4,beltHeight:1.1,beltDepth:.2},
      {wall:[B,0xc79673],bays:[bay(6.6,4.9,2,.8,{c:5,r:2,glass:0x86a0b8}),bay(3,1.4,1.7,.9)]}],
    crown:{type:'cornice',tint:0xd9caab,d:.5}},
  // Hub Bassett, topped out behind hoardings in the photographs.
  1531128913:{
    zones:[{h:5,type:'shop',wall:[B,0x8a5640],unit:7,shops:[{sign:black}],belt:0x9a6a52,beltTile:B},
      {wall:[P,0x50555a],strip:[P,0x32363a],bays:[bay(3.2,2.3,2.1,.5,{c:3}),bay(2,.9,2.1,.5,{c:1})]}],crown:{type:'coping',tint:0x2f3336}},
  // Langdon Street: brown brick with cream Tudor upper storeys.
  102316965:{
    zones:[{h:3.4,wall:[S,0xb5a387],sash:W,bays:[bay(3.7,2.2,1.7),bay(3,1.1,1.7)],belt:0xcdbc9a},
      {wall:[B,0x9a8067],sash:W,sill:0xd2c3a4,bays:[bay(3.2,1.7,1.6),bay(2.4,.95,1.6,.86,{c:1}),bay(3.2,1.7,1.6)],belt:0xd6c7a7},
      {h:3.1,wall:[S,0xdac79c],sash:W,sill:0xcab78f,bays:[bay(3.2,1.7,1.45),bay(2.4,.95,1.45,.86,{c:1}),bay(3.2,1.7,1.45)]}],
    crown:{type:'coping',tint:0xcfbf9d,h:.4,d:.2,tile:S},extra:gables([[.22,8,3,0x9a8067],[.72,9,3.3,0x9a8067]])},
  // Ambassador West: tan and chocolate brick in a checkerboard.
  102757593:{
    zones:[{wall:[B,0xc8ab80],bays:[bay(2.9,1.8,1.3,.95,{ac:true}),bay(1.7,.02),bay(2.9,1.8,1.3,.95,{ac:true,strip:[B,0x5b463a]})]}],crown:{type:'coping',tint:0xb8a27e,d:.3}},
  // Park Place: red-brown brick frames, charcoal bays and roof canopies.
  102732301:{
    zones:[{h:3.7,wall:[B,0x7c4a3b],n:1,bays:[bay(4.6,3,2.3,.6,{c:3})],belt:0xb9a88e},
      {wall:[B,0x8a5341],bays:[bay(3.4,2,1.7,.75),door(4.2,2.6,{d:1.4,w:3.6,tint:0x2d2f31},{strip:[P,0x474c54]}),bay(3.4,2,1.7,.75,{strip:[P,0x474c54]})]}],crown:{type:'eave',tint:0x3e4146,d:.85}},
  762664947:{ // Mifflander
    zones:[{h:3.3,wall:[B,0xa85a41],n:1,bays:[bay(3.4,1.9,1.9,.7)],sash:W,belt:0xd3c3a3},
      {wall:[B,0xb05f45],sash:W,sill:0xd3c3a3,bays:[bay(3.3,1.8,1.7),door(4.1,2.3,{d:1.4,w:3.5,tint:0x2b2c2d}),bay(3.3,1.8,1.7)]}],crown:{type:'cornice',tint:0xbfb39c,d:.42}},
  102754391:{ // Lexington
    zones:[{wall:[B,0x9b533d],sash:W,sill:0xd8d1c0,bays:[bay(3.4,1.75,1.35,.95),bay(2.6,1,1.35,.95,{c:1})]}],crown:{type:'cornice',tint:white,d:.35}},
  577786443:{ // Inez
    zones:[{wall:[B,0xcba872],bays:[bay(3,1.7,1.35,.95,{strip:[B,0x6b4a3a]}),bay(2.8,1.7,1.35,.95,{strip:[B,0x6b4a3a]}),bay(3.8,.9,.7,1.5,{ac:true,c:1})]}],crown:{type:'coping',tint:0x6b4e3e}},
  // The University Book Store: ribbed buff concrete and red awnings.
  101606148:{
    zones:[{h:4.5,type:'shop',wall:[S,0xb9a78d],unit:8,post:2.2,band:.9,shops:[{name:'UNIVERSITY BOOK STORE',sign:0x8f8371,awning:[0xc2332f]},{sign:0xa2937d}]},
      {wall:[S,0xbfae94],n:2,bays:[bay(8,6.3,.95,1.5,{c:7,glass:0x6c757a})],belt:0xa99a82}],crown:{type:'coping',tint:0xa99a84,h:.7,tile:S}},
  // Graduate: red brick with thin buff bands and slots of glass.
  102316973:{
    zones:[{h:3.9,type:'shop',wall:[S,0xcbbda4],unit:5,shops:[{sign:0x23272a},{sign:0x23272a,awning:[0x2b2d30]}],belt:0xd8cbb1},
      {wall:[B,0xa95d47],lintel:0xc79a80,bays:[bay(3.7,1.5,1.7,.7),bay(3.7,1.5,1.7,.7),bay(2.4,1.7,2.4,.3,{c:2,r:2,strip:[P,0x9eb0b0]})]}],crown:{type:'coping',tint:0xb9b6aa,h:.5}},
  102316962:{ // UW Hillel
    zones:[{h:4.2,wall:[P,0xc9b79b],n:1,bays:[bay(4.4,3.4,3.1,.3,{c:3,r:2})],belt:0x6e2f2a,beltTile:ENAMEL},
      {wall:[P,0xd2c3aa],n:3,bays:[bay(9,7.8,3.5,.3,{c:6,r:2,glass:0xa8bccb}),bay(3.4,1,2.6,.5,{c:1})]}],crown:{type:'coping',tint:0xb0a692}},
  102730959:{ // Doyle Administration Building
    zones:[{wall:[B,0xb0835c],n:2,sash:W,sill:0xd6cbb4,bays:[bay(4.6,2.8,2.1,.95,{c:3,r:3}),bay(4.6,2.8,2.1,.95,{c:3,r:3})]}],crown:{type:'coping',tint:0xd0c3aa,tile:S}},
  435129812:{ // Lark at Kohl
    zones:[{h:4.6,wall:[P,0x8d8a82],n:1,bays:[bay(6,4.9,3.3,.4,{c:4,r:2,glass:0x8ea6ac})],belt:0x5a5e60,beltTile:ENAMEL},
      {wall:[P,0xbdb3a2],strip:[P,0x7fa3a6],bays:[bay(3.2,1.1,1.75,.7,{c:1}),bay(2.5,1.1,1.75,.7,{c:1})],belt:0x33373a,beltTile:ENAMEL,beltDepth:.5,beltHeight:.6},
      {h:9.3,wall:[P,0xdadddb],strip:[P,0x7fa3a6],bays:[bay(3.2,1.1,1.75,.7,{c:1}),bay(2.5,1.1,1.75,.7,{c:1})]}],crown:{type:'coping',tint:0xc9cecd}},
  880849780:{ // Stepped brick apartments on Gorham
    zones:[{wall:[B,0xc08a5e],floor:3,bays:[bay(4.1,1.4,1.4,.95),bay(3.4,1.4,1.4,.95),bay(2.4,.02)]}],crown:{type:'coping',tint:0x8a634a}},
  102371707:seventies(0x94533c,0x776657),
  102734833:seventies(0x99583c,0x78654f),
  102744376:seventies(0x8f4e39,0x6f5c4b),
  102376944:{ // Varsity Campus Apartments
    zones:[{h:4.2,type:'shop',wall:[B,0x77614e],shops:[shops.teal,shops.green],belt:0xc2af8d},{wall:[B,0xa48b6c],sash:W,sill:0xc9b896,bays:[bay(3.2,1.35,1.55),bay(3.2,1.35,1.55),bay(3.8,2.1,1.55)]}],crown:{type:'cornice',tint:0xb8a684,d:.45}},
  102376949:{ // Rally House
    zones:[{h:4.2,type:'shop',wall:[B,0x5f3d33],unit:9,band:.94,
      shops:[{name:'RALLY HOUSE',header:true,sign:0xc62831,awning:[0x302d2e]},
        {sign:0xcfb98f,awning:[0x28292a]},{sign:0xc6ae87,awning:[0x29292b]}],belt:0xb39b7e},{wall:[B,0x86493a],sash:W,sill:0xc3b190,lintel:0xa8634c,bays:[bay(3.6,1.9,1.6),bay(3,1.1,1.6)]}],crown:{type:'cornice',tint:0x5c4334,d:.7}},
  102377604:{ // Pinkus Market
    zones:[{h:4.2,type:'shop',wall:[S,0x5b6663],shops:[{name:'PINKUS MARKET',sign:0x20302c},{sign:0x23332f}]},{wall:[S,0xc9b79a],bays:[bay(4.6,3,1.35,1,{c:2})]}],crown:{type:'coping',tint:0xa88f6c}},
  415152479:{ // Hawthorne Apartments
    zones:[{h:3.9,type:'shop',wall:[S,0xb7a485],shops:[{name:'POPEYES',ink:0xf08a24,sign:0x2a2a2c,awning:[0x23a6b4]},{sign:0x7c2429,name:'STOP AND SHOP'},{sign:0x2b2b2d,awning:[0x2b2b2d]}],belt:0xcbb992},{wall:[B,0xb99a6c],sash:W,sill:0xd5c6a5,bays:[bay(3.4,2,1.45,.9)]}],crown:{type:'coping',tint:0x8d734f,h:.6}},
  415152476:{ // Brick apartments with cream quoins on Lake Street
    zones:[{h:3.5,wall:[S,0xc7b79c],n:1,sash:W,bays:[bay(3,1.3,2,.8)],belt:0xd9ccb2},{wall:[B,0x96513f],sash:W,bays:[bay(2.7,1.25,1.9,.7,{frame:0xe2d8c2}),bay(2.7,1.25,1.9,.7,{frame:0xe2d8c2})]}],mansard:{tint:0x7fae99,trim:0xe0d5be,pitch:4.4}},
  415152478:{zones:[{h:4.3,type:'shop',wall:[ENAMEL,0x23473c],shops:[{sign:0x1d3a31},{sign:0xb32834}]},{wall:[B,0xa65e4a],bays:[bay(3.6,2.4,1.6,.7,{c:3,frame:0x2a4a3f})]}],crown:{type:'cornice',tint:0xd7cbb4,d:.4}},
  415152481:{zones:[{h:4.2,type:'shop',wall:[B,0x6a4b3d],unit:5.5,shops:[{sign:0x33221d},{sign:0x2b2b2c},{sign:0x5d1f24}]},{wall:[S,0xcdbb9b]}],crown:{type:'cornice',tint:0x43332c,d:.45}},
  886357869:{ // State Street Brats
    // The front is drawn by hand; the other sides use a plain rhythm.
    pick:e=>!e.ring&&e.mz<245?1:0,
    zones:[[{h:3.1,wall:[B,0x6d352b]},{wall:[B,0x6d352b],bays:[bay(3.4,2,1.7,1.2,{c:2}),blank(1)]}],[{wall:[B,0x6d352b],bays:[blank(3)]}]],crown:{type:'eave',tint:0x3a2620,d:.45},extra:stateStreetBrats},
  886357871:{zones:[{h:4.2,type:'shop',wall:[B,0x4c3a33],unit:5,shops:[{sign:0x24332c,awning:[0x24523f]},{sign:0x7a3327}]},{wall:[B,0xb8956b],sash:W,sill:0xcdbb98,bays:[bay(4,2.6,1.6,.85,{c:3})]}],crown:{type:'coping',tint:0xa48863}},
  102378263:{zones:[{h:4.2,type:'shop',wall:[B,0x4c3a33],unit:5,shops:[{name:'FASHION SALON',sign:0x231f1f,ink:0xd9453a},{name:'STUDS',sign:0x1d1d1f}]},{wall:[B,0xb18f6a],pier:.12,sash:W,sill:0xcdbb98,bays:[bay(4.2,2.7,1.8,.75,{c:3})]}],crown:{type:'coping',tint:0xa48863}},
  1304263832:{ // Whiskey Jacks
    zones:[{h:4,type:'shop',wall:[ENAMEL,0x28282a],unit:9,shops:[{name:'WHISKEY JACKS SALOON',sign:0x161617},{sign:0x1d1d1f}]},{wall:[B,0xa9563a],sash:W,bays:[bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae}),bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae})]}],crown:{type:'cornice',tint:0x6b5a45,d:.55}},
  265142745:{zones:[{h:4.2,type:'shop',wall:[B,0x4d3a31],unit:5,shops:[shops.noodles,shops.plain,shops.puffin]},{wall:[B,0x8c6a50],sash:W,sill:0xcabb9b,bays:[bay(3.9,2.3,1.75,.7,{c:3})]}],crown:{type:'coping',tint:0xc7b595,h:.5,d:.16,tile:S}},
  265142744:{zones:[{h:4.2,type:'shop',wall:[S,0xcfcac0],unit:8,shops:[shops.sichuan]},{wall:[S,0xdedad0],bays:[door(6.4,4.6,{d:1.3,w:5.8,tint:0xd5d1c6,rail:'panel'},{strip:[B,0xa4543a],c:4,depth:.8})]}],crown:{type:'coping',tint:0xcfcac0}},
  265142749:{zones:[{h:4,type:'shop',wall:[B,0xb79b77],shops:[{sign:0x8f3b22},{sign:0xe0d9c9,name:'GROCERY',ink:0x8f2a22}]},{wall:[B,0xb99a72],sash:W,sill:0xcdbb98,bays:[bay(3.4,1.9,1.6)]}],crown:{type:'cornice',tint:0x6d5a45,d:.4}},
  1395332551:{zones:[{h:4.1,type:'shop',wall:[B,0x55382f],shops:[{sign:0x263b33},{sign:0x263b33,awning:[0x1e6a55]},{sign:0x2a2523,name:"JIMMY JOHN'S"}]},{wall:[B,0x7d5a45],sash:W,sill:0xc3b190,bays:[bay(4,2.3,1.75,.7,{c:3}),bay(2.7,1.1,1.6)]}],crown:{type:'cornice',tint:0x4c3a30,d:.75}},
  868538168:{ // Limestone corner bank
    zones:[{h:4.3,type:'shop',wall:[S,0xd3c6ab],unit:4.4,post:1.1,shops:[{sign:0xcbbda0,awning:[0x2c57a4]},{sign:0xcbbda0,awning:[0x2c57a4]},{sign:0x2a2b2d}],belt:0xe0d5bd,beltDepth:.22},{wall:[S,0xd8ccb2],sash:I,bays:[bay(2.6,1.15,2,.7,{frame:0xe6dcc5})]}],crown:{type:'cornice',tint:0xdacdb2,d:.5}},
  102291497:{ // Cream-brick Italianate block
    zones:[{h:4.1,type:'shop',wall:[B,0xa99a80],unit:6.6,shops:[{name:'CHOCOLATE SHOPPE',sign:0x2a2a2b,awning:[0x2a2b2d,0xd6487f]},{sign:0x2a2a2b,awning:[0x2a2b2d,0xd6487f]},{name:'INSOMNIA COOKIES',sign:0x5b4a9c,awning:[0x6a55b4]}]},{wall:[B,0xe6dab9],sash:W,sill:0xd8ccab,lintel:0xcfbf98,bays:[bay(3.1,1.05,1.9,.65)]}],crown:{type:'cornice',tint:0xd5c9a9,d:.7}},
  420979669:{zones:[{h:4,type:'shop',wall:[S,0xe7e6e2],unit:7,post:2.2,shops:[{name:'SEE',sign:0xe7e6e2,ink:0x1f1f20}]},{wall:[S,0xe9e8e4],sash:W,sill:0x2a2a2b,bays:[bay(3.2,1.05,1.9,.6,{frame:0x2b2c2e})]}],crown:{type:'cornice',tint:0x33302e,d:.6}},
  420979672:{zones:[{h:4,type:'shop',wall:[S,0xe7e6e2],unit:7,post:2.2,shops:[{sign:0xe7e6e2}]},{wall:[S,0xe9e8e4],sash:W,sill:0x2a2a2b,bays:[bay(3.2,1.05,1.9,.6,{frame:0x2b2c2e})]}],crown:{type:'cornice',tint:0x33302e,d:.6}},
  102352927:{zones:[{h:4,wall:[S,0xe3e0d8],n:1,bays:[bay(4.4,2.4,2.5,.4,{c:3})],belt:0xd4cfc4},{wall:[S,0xe6e3da],sash:I,bays:[bay(3.2,1.3,1.6)]}],crown:{type:'coping',tint:0xd9d5ca}},
  875584144:{ // Flatiron corner with a green oriel
    zones:[{h:4,type:'shop',wall:[S,0xe4e0d5],unit:4.8,shops:[{sign:0xe9e5da,sash:I}],belt:0xe9e5da,beltDepth:.3},{wall:[B,0x7e4335],n:2,sash:W,sill:0xd2bd95,lintel:0xd2bd95,bays:[bay(3.4,1.35,1.8,.7),bay(2.8,1,1.3,1.2)]}],crown:{type:'cornice',tint:0x2d4f42,d:.6},extra:turret},
  875584138:{zones:[{h:4,type:'shop',wall:[B,0x40312b],shops:[{sign:0x2b2420,name:'HAIR FORUM'},{sign:0x1f1f20}]},{wall:[B,0x74503f],sash:W,sill:0xb7a283,bays:[bay(3.7,2,1.7,.75)]}],crown:{type:'coping',tint:0xb08a5d,h:.6}},
  875584140:{zones:[{h:4,type:'shop',wall:[S,0xd7cdb9],shops:[{sign:0x3b2a26},{sign:0xe36f98,base:0xe06d96}]},{wall:[B,0x8a4a3b],sash:W,sill:0xcfc0a2,bays:[bay(3.5,1.5,1.75,.75)]}],crown:{type:'coping',tint:0xcdbf9f,h:.5,tile:S}},
  875584153:{zones:[{h:3.6,type:'shop',wall:[S,0xb9b0a0],unit:7,shops:[{name:'CULTURE COLLECTIVES',sign:0x1c1c1e,awning:[0x1f1f21]}]},{wall:[B,0xcda56c],bays:[bay(4.6,2.7,1.8,.5,{c:3,r:2})]}],crown:{type:'coping',tint:0xb18f60}},
  1421401863:{zones:[{h:4.2,type:'shop',wall:[B,0x7b4032],shops:[{sign:0x1f2c3c},{sign:0x23211f}]},{wall:[B,0x8b4d3b],sash:W,sill:0xc9b896,bays:[bay(3,1.25,1.75,.7)]}],crown:{type:'cornice',tint:0xc9b896,d:.4}},
  102291502:{ // The Eleanor
    zones:[{h:4.1,type:'shop',wall:[B,0x54372e],shops:[shops.black,shops.plain,shops.blue],belt:0xd8cab0},{wall:[B,0x86483a],sash:W,sill:0xd2c3a5,bays:[bay(3.8,2.2,1.7,.75,{c:3}),bay(3,1.2,1.7,.75)]}],crown:{type:'cornice',tint:0xddd1ba,d:.55}},
  733711345:{zones:[{h:3.1,wall:[B,0x8e4a3a],bays:[bay(4,1.8,.9,1.3)],belt:0xd8c49b},{wall:[S,0xdbc79c],sash:W,bays:[bay(3.7,2.2,1.4,.9,{c:3})]}],crown:{type:'coping',tint:0xcdb88d}},
}).map(([id,spec])=>[Number(id),spec]).concat(towers,students,[...henryApartments],[...henryShops],[...regentShops],[...regentCorner],[...mcdonalds]));

/* ---- Everything without a clear photograph ------------------------------
 * These recipes summarise what the surveyed streets have in common. They
 * are chosen by use, height and a stable per-building seed. */
const bricks=[red,0xa9634a,0x8a5a45,brown,0xb18d66,0xc2a071,0x7c4a3b];
const awnings=[shops.plain,shops.green,shops.black,shops.blue,shops.rust,shops.plain,shops.teal];
const pickOne=(r,list)=>list[Math.floor(r()*list.length)];

const slab=r=>({
  zones:[{h:4,wall:[S,0xa99a84],n:1,bays:[bay(4,2.8,2.6,.5,{c:3})],belt:0xb9ab94},
    {wall:[S,shade(stucco,.95+.16*r())],bays:[bay(3.3,1.8,1.45,.9,{ac:true}),bay(3.3,1.8,1.45,.9),door(3.9,2.3,{d:1.4,w:3.3,tint:0xd2cec2,slab:0xbdb3a0})]}],
  crown:{type:'coping',tint:0x9b8c77}});
function tower(r,known){
  const brick=pickOne(r,bricks),kind=known??Math.floor(r()*4);
  if(kind===0)return seventies(brick,pickOne(r,[0x776657,0x8b7a66,0x6a5a50]));
  if(kind===1)return {
    zones:[{h:4.3,type:'shop',wall:[P,black],unit:6.6,shops:[{sign:black},shops.plain],belt:0x4b4e50},
      {h:6.2,wall:[B,brick],strip:[P,0x3a3e42],bays:[bay(3.6,2.4,1.9,.6,{c:3}),bay(2.3,1,1.9,.6,{c:1})],belt:shade(brick,1.1)},
      {wall:[P,pickOne(r,[0x9ea2a2,0xc4b9a5,0x595e63,0xb9b3a6])],strip:[P,0x3f4449],bays:[bay(3.4,2.1,1.8,.65,{c:2}),door(4,2.4,{d:1.4,w:3.4,tint:0x3b3e40,rail:r()<.5?'glass':'picket'}),bay(2.2,1,1.8,.65,{c:1})]}],
    crown:{type:'eave',tint:0x3c3f42,d:.7}};
  if(kind===2)return {
    zones:[{h:3.8,wall:[S,stone],n:1,bays:[bay(3.8,2.3,2.4,.6)],belt:0xd3c5a9},
      {wall:[B,brick],sash:W,sill:stone,bays:[bay(3.1,1.45,1.6),door(3.7,2.4,{d:1.3,w:3.1,tint:0x4a4d4f}),bay(3.1,1.45,1.6)]}],
    crown:{type:'coping',tint:stone,h:.55,d:.16,tile:S}};
  return slab(r)
}
function apartments(r,known){
  const brick=pickOne(r,bricks),kind=known??Math.floor(r()*5);
  if(kind===0)return seventies(brick,pickOne(r,[0x776657,0x8b7a66]));
  if(kind===1)return walkup(brick,stone);
  if(kind===2)return {zones:[{wall:[B,pickOne(r,[tan,0xc8ab80,0xb99a72])],bays:[bay(3,1.8,1.35,.95,{ac:true,strip:[B,0x68503f]}),bay(3.3,1.2,1.35,.95)]}],crown:{type:'coping',tint:0x806a55}};
  if(kind===3)return {
    zones:[{h:3.4,wall:[S,0xa9987e],n:1,bays:[bay(3.7,2,1.7,.8)],belt:stone},
      {wall:[B,brick],sash:W,sill:stone,bays:[bay(3.2,1.7,1.6),door(3.9,2.2,{d:1.35,w:3.3,tint:0x303234}),bay(3.2,1.7,1.6)]}],crown:{type:'cornice',tint:stone,d:.4}};
  return {
    zones:[{h:3.6,wall:[B,shade(brick,.86)],n:1,bays:[bay(4.2,2.8,2.2,.6,{c:3})],belt:0x4a4d50,beltTile:ENAMEL},
      {wall:[B,brick],bays:[bay(3.4,2,1.75,.7),door(4,2.4,{d:1.4,w:3.5,tint:0x2e3032},{strip:[P,0x50555a]}),bay(3.4,2,1.75,.7,{strip:[P,0x50555a]})]}],crown:{type:'eave',tint:0x43464a,d:.7}}
}
function shopRow(r,n){
  const brick=pickOne(r,[...bricks,0xd9c596,0xe2ddd0]),trim=pickOne(r,[stone,0xd9ccb2,0x4a3b32,0x33302e]);
  const list=[0,1,2,3].map(()=>pickOne(r,awnings));
  const front={type:'shop',h:4.2,wall:[B,shade(brick,.62)],shops:list,unit:5+r()*2,belt:trim};
  if(n<2)return {zones:[front,{wall:[B,brick]}],crown:{type:'coping',tint:trim}};
  return {zones:[front,{wall:[B,brick],sash:W,sill:stone,lintel:r()<.4?trim:0,bays:r()<.5?[bay(3,1.15,1.75,.75)]:[bay(3.9,2.3,1.7,.75,{c:3}),bay(2.8,1.1,1.7,.75)]}],
    crown:r()<.6?{type:'cornice',tint:trim,d:.4+.3*r()}:{type:'coping',tint:trim,h:.5,d:.14}}
}
const walkups=(r,brick,trim)=>r()<.5?walkup(brick,trim):{
  zones:[{wall:[B,brick],sill:trim,sash:W,bays:r()<.5?[bay(3.2,1.6,1.5),bay(3.2,1.6,1.5),bay(2.6,.95,1.5)]:[bay(3.9,2.2,1.5,.85,{c:3}),bay(2.9,1.1,1.5,.85)]}],
  crown:r()<.5?{type:'cornice',tint:trim,d:.4}:{type:'coping',tint:trim,tile:S}};
const balconies=(brick,trim)=>({
  zones:[{h:3.4,wall:[B,shade(brick,.86)],n:1,bays:[bay(3.7,2,1.7,.8)],belt:trim},
    {wall:[B,brick],bays:[bay(3.2,1.7,1.6),door(3.9,2.2,{d:1.35,w:3.3,tint:0x303234}),bay(3.2,1.7,1.6)]}],
  crown:{type:'coping',tint:trim,h:.5,d:.14}});
/** A general type chosen from a photograph. Bay layouts still vary by building. */
function observed(b,w,r,{type,balcony},house){
  const [,,,,h,n]=b,trim=house.trim??stone;
  // Drawn first, so that a block with shops keeps the signs it had.
  if(type==='shop'){
    const s=shopRow(r,n);
    // State Street has an apartment block over a glazed shop. Keep the
    // original frontage, including its unit widths and recessed door.
    if(balcony){
      s.zones[0].belt=trim;
      s.zones[1]=apartments(r,3).zones[1];
      s.zones[1].sill=trim;
      s.crown={type:'coping',tint:trim}
    }
    return s
  }
  const brick=pickOne(r,bricks);
  if(type==='house'){const s=houseSpec(b,w,house);if(s)return s}
  if(type==='slab')return balcony?slab(r):seventies(brick,pickOne(r,[0x776657,0x8b7a66]));
  if(type==='modern'){
    // A modern residential address never rolls the mixed-use tower.
    const s=h>19&&r()<.5?tower(r,2):apartments(r,3+Math.floor(r()*2));
    const [base,upper]=s.zones;
    // Keep the surveyed floor count above the lobby. On shorter floors
    // leave enough height for the upper balcony doors and lintels.
    upper.n=Math.max(1,n-1);
    base.h=Math.min(base.h,Math.max(2.9,h-upper.n*2.55));
    if(house.trim){
      base.belt=upper.trim=s.crown.tint=trim;
      if(base.wall[0]===S&&h>19)base.wall[1]=trim;
      if(upper.sill)upper.sill=trim
    }
    if(balcony===false)upper.bays=upper.bays.filter(q=>!q.balcony);
    return s
  }
  return balcony?balconies(brick,trim):walkups(r,brick,trim)
}
// Upper walls take the observed color. Shop fronts and brick below are darker.
function painted(spec,[tile,tint]){
  const {zones}=spec,top=zones.at(-1);
  if(top.type==='deck')return spec;
  const below=tile===SIDING?B:tile;
  for(const z of zones){
    if(z===top)break;
    if(z.type==='shop')z.wall=[below,shade(tint,.62)];
    else if(z.wall[0]===B)z.wall=[below,shade(tint,.86)]
  }
  top.wall=[tile,tint];
  return spec
}
// Low blocks on State Street have shops below, whatever their map tag says.
function onStateStreet(b,w){
  if(!/^(apartments|yes|commercial)$/.test(b[2]))return false;
  const p=b[6][0];
  for(const road of w.street.near(b.x,b.z,b.r+14)){
    if(road[3]!=='State Street')continue;
    for(let i=0;i<p.length;i+=2)if(closest(road[4],p[i],p[i+1]).dist<13)return true
  }
  return false
}
// Houses and flats that are plain to see in the photographs.
const frameHouses=new Map([
  [102371708,{tint:0xb9cbe0,brick:false,hip:false,two:true}],
  [102746075,{tint:0x8a4a3c,brick:false,hip:true,two:false}],
  [878041888,{tint:0xe6dcb4,brick:false,hip:true,two:false,dormer:true}],
  [102737844,{tint:0xe4dcc4,brick:false,hip:false,dormer:true,two:false}],
  [102726292,{tint:0xeae6da,brick:false,hip:false,dormer:true}],
  [102316443,{tint:0xeeede8,brick:false,hip:false,dormer:true}],
  [102746065,{tint:0xdccfa6,brick:false,hip:false,two:true}],
  [102737828,{tint:0xe9e8e2,brick:false,hip:true,dormer:true}],
]);
const homes=new Set(['house','detached','semidetached_house','residential','garage','garages','shed']);
// Untagged outlines are houses in the neighborhoods, but sheds and plant
// rooms on the campus itself. Leave those to the original generator.
const onCampus=b=>b.x>-2300&&b.x<60&&b.z>-560&&b.z<560;
// An untagged building among shops and offices is probably one of them.
const trade=/^(retail|commercial|office|hotel|parking|industrial|warehouse|civic|government)$/;
function amongShops(b,w){
  const seen=new Set([b]);let shops=0;
  for(let dx=-36;dx<=36;dx+=12)for(let dz=-36;dz<=36;dz+=12)for(const o of w.solid.get(b.x+dx,b.z+dz)){
    if(o.type!=='building'||!o.b||seen.has(o.b))continue;
    seen.add(o.b);
    if(homes.has(o.b[2]))return false;
    if(trade.test(o.b[2]))shops++
  }
  return shops>0
}
/** The general type that a building's use, height and lot suggest. */
function general(b,w,house){
  const [id,name,kind,,h,n]=b,r=random(id^0x1f35);
  for(let i=0;i<3;i++)r();
  if(kind==='parking'&&h>5)return {zones:[{type:'deck',wall:[S,pickOne(r,[0xc1b395,0xb9b2a4,0xaba392])]}],crown:{type:'coping',tint:0xa9a08e,tile:S}};
  if(kind==='retail'||kind==='mixed_use'||h>3.4&&n<5&&onStateStreet(b,w))return shopRow(r,n);
  if(kind==='hotel'||kind==='apartments'&&h>19)return h>9?tower(r):null;
  // Most of the old frame houses downtown are let as flats and mapped as
  // apartments. Tell them from walk-ups by the size of the lot.
  if(kind==='apartments'&&n<=3&&h<14&&(lot(b[6][0])?.size??0)<340){
    const spec=houseSpec(b,w,house);if(spec)return spec
  }
  if(kind==='apartments'&&h>6.4&&b.r>8)return apartments(r);
  if((homes.has(kind)||kind==='yes'&&!name&&!onCampus(b)&&!amongShops(b,w)||kind==='apartments')&&h<13.5&&n<=3&&b.r<17)return houseSpec(b,w,house);
  return null
}
// Fieldstone shows its blocks. Stone is smooth, as on shops and new blocks.
const walls={brick:B,fieldstone:9,stone:S,concrete:S,panel:P,stucco:SIDING,clapboard:SIDING,shingle:SIDING};
// The two Langdon apartment entrances face the short ends of their
// lots. The street survey otherwise prefers the much longer side walls.
function langdonLobby(s,id,trim){
  const brown=id===102343067,edge=brown?5:0,[base,upper]=s.zones;
  const lobby={...base,draw(m,e,h,level,foot){
    const x=e.len/2,y=level(x),d=m.buildingLod?0:.47;
    const l=x-1.09,r=x+1.09,t=y+2.48;
    face(m,0,l,foot,h,trim,S);
    face(m,r,e.len,foot,h,trim,S);
    face(m,l,r,foot,y,trim,S);
    face(m,l,r,t,h,trim,S);
    recess(m,l,r,y,t,d,trim);
    face(m,l,r,y,t,black,ENAMEL,-d);
    doors(m,x,y,-d+.03,1,0x373739,0xaeb7b9);
    if(!brown)canopy(m,x-2.1,x+2.1,t+.16,-.03,1.1,0x34383b)
  }};
  const side={...upper,bays:upper.bays.filter(q=>!q.balcony)};
  const front=brown?{...upper,bays:[door(5.2,3.6,{d:1.14,w:4.9,tint:charcoal,slab:trim})]}:upper;
  s.pick=e=>!e.ring&&e.index===edge?1:0;
  s.zones=[[base,side],[lobby,front]];
  return s
}
/** The same choice, corrected by what a photograph shows. Anything that
 * the photograph does not show is left to the general type. */
function finished(b,w,seen){
  const {wall,roof,porch,dormer}=seen,tile=walls[wall];
  const tint=paint(b[0],wall,seen.color),trim=seen.trim&&paint(b[0],'stone',seen.trim);
  const house={tint,tile,brick:tile===B,trim,hip:roof&&roof==='hip',flat:roof&&roof==='flat',
    porch:porch===undefined?undefined:porch>0,two:porch===undefined?undefined:porch===2,dormer,floors:4,snug:true};
  const r=random(b[0]^0x1f35);
  for(let i=0;i<3;i++)r();
  const spec=seen.type?observed(b,w,r,seen,house):general(b,w,house);
  if(spec&&!spec.eave){
    painted(spec,[tile,tint]);
    if(b[0]===102322712||b[0]===102343067)return langdonLobby(spec,b[0],trim)
  }
  return spec
}
// A relation can describe several detached footprints. House plans
// close over their own roof coordinates, slope and entrance height.
const chosen=new WeakMap();
/** Description of a street building, or null for the original generator. */
export function streetSpec(b,w){
  const id=b[0];
  if(chosen.has(b))return chosen.get(b);
  let spec=streetSpecs.get(id)||(frameHouses.has(id)?houseSpec(b,w,frameHouses.get(id)):null);
  if(!spec){
    const seen=finishes.get(id);
    spec=seen?finished(b,w,seen):general(b,w)
  }
  chosen.set(b,spec);
  return spec
}
