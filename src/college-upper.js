import {C,mat,half,pi,sides} from './college-frame.js';
import {west,lobby,gate,alcove} from './college-upper-plan.js';
import {slab,duct,post,alarm,detector,exitSign,utility} from './college-structure.js';
import {copier,outlet} from './college-fixtures.js';
import {chair} from './college-study.js';
import {shelf} from './college-stacks.js';
import {signSize} from './college-upper-signs.js';
import {H,T,tile,glow,cream,black,silver,columns,UpperLibrary,strips,wall,pier,sill,glazing,darkGlass,conduit,painted,closed,glassGate,floorBox,work} from './college-upper-kit.js';
import {centerParts,labParts} from './college-upper-east.js';
import {stairParts} from './college-stairs.js';
import {flipPair,longTable,highTable,counter,stool,tallCarrel,greyCarrel,booth,highBack,pebble,ringSofa,
  pod,eggChair,armchair,sideTable,board,cornPlant,pairSize,longSize,tucked} from './college-upper-furniture.js';

// Same kit and grid as the first floor. Heights count from the second
// floor, so y=0 is its carpet.
const room='2191';
function finishes(m){
  m.section('west','Finishes · 2191');
  for(const [l,n,r,s] of [...west,study])slab(m,l,n,r,s,0x8d8984,mat.plank);
  slab(m,...lobby,0xd1bb98,mat.quarry);
  m.target.slabEnd=m.target.vertices;
  for(const [l,n,r,s] of west)strips(m,l,n,r,s,n===16.43?.3:0);
  strips(m,...lobby,1);
  for(const [x,z] of [[-37.49,5.79],[-28.35,5.79],[-22.25,10.06],[-37.49,18.9],[-28.35,22.25],[-37.49,30.78],[-28.35,34.44],
    [-37.49,43.89],[-28.35,48.16],[-44.5,37.5],[-17.98,19.2]])duct(m,x,z);
  for(const [x,z] of [[-32.9,9.8],[-37.2,25.3],[-29.6,30.1],[-36,39.6],[-22.86,18.7],[-44.5,8.5]])detector(m,x,z)
}

const study=[-36.81,51.66,-24.25,57.08];
function envelope(m){
  m.section('west','2191 · windows');
  glazing(m,-42.42,.39,-34.3,.39,6);pier(m,-33.8,.77,1,.92);
  glazing(m,-33.3,.39,-25.1,.39,6);pier(m,-24.6,.77,1,.92);
  glazing(m,-24.1,.39,-19.65,.39,3);
  glazing(m,-46.2,8.17,-46.2,4.51,2,{blinds:[1.02,.92],tone:0xd8d5ca});
  glazing(m,-46.2,12.2,-46.2,8.17,3,{blinds:[1.35,.98,sill]});
  glazing(m,-46.2,40.52,-46.2,33.3,5,{blinds:[0,0,1.1,2.1,1.35]});pier(m,-45.83,32.8,.92,1);
  glazing(m,-46.2,32.3,-46.2,23.35,6,{blinds:[1.62,1.05,1.9,.95,1.02,1.5]});
  glazing(m,-42.42,23.35,-42.42,20.1,2,{blinds:[1.5,1.5]});
  glazing(m,-42.42,50.2,-42.42,49,1,{blinds:[1.3]});
  glazing(m,-42.42,44.4,-42.42,41.2,2,{blinds:[1.02,1.02]});
  // The game has a solid wing where this glass faces the court, so its
  // blinds are shut.
  m.along(-24.25,33,-24.25,51.66,w=>{
    for(const [a,b,n] of [[-w*.5+.1,-w*.5+9.35,6],[-w*.5+9.85,w*.5-.76,5]]){
      const step=(b-a)/n;
      m.box((a+b)*.5,.35,0,b-a,.7,.12,black,mat.gloss,50);
      m.box((a+b)*.5,.715,.09,b-a,.03,.26,black,mat.poly,2);
      for(let i=0;i<=n;i++)m.box(a+i*step,(.7+H)*.5,.02,i%n?.064:.11,H-.7,.14,C.frame,mat.gloss,50);
      for(const [y,h] of [[2.44,.05],[H-.03,.06]])m.box((a+b)*.5,y,.03,b-a,h,.11,C.frame,mat.gloss,2);
      for(let i=0;i<n;i++){
        const l=a+i*step,r=l+step;
        m.quad([l,.7,0],[r,.7,0],[r,H,0],[l,H,0],0xe2ded2,mat.rubber,[.35,l,.35,r,H*.5,r,H*.5,l])
      }
      m.box((a+b)*.5,.3,.27,b-a-.02,.6,.38,black,mat.paint,2);
      m.box((a+b)*.5,.612,.27,b-a-.02,.024,.36,0x232427,mat.rubber,2)
    }
    m.block(0,.2,w,.53);
    for(let i=0;i<8;i++)m.lamp(-w*.5+(i+.5)*w/8,1.6,.09,.42,0xeef2ff,.7,1,6.4,[0,-.1,1])
  });
  pier(m,-24.25,51.2,.32,.92,cream,mat.column);
  for(const z of [32.98,42.6])post(m,-24.3,z,0x50293c,.395);

  m.section('west','2191 · walls');
  darkGlass(m,-19.65,.39,-19.65,6.4);
  wall(m,-19.65,6.4,-19.65,16.43);
  darkGlass(m,-19.65,16.43,gate,16.43);
  // Real glass between the reading room and the copier.
  m.along(gate,16.43,-24.25,16.43,w=>{
    for(const u of [-.5,0,.5])m.box(u*w,H*.5,0,.08,H,.13,C.frame,mat.gloss,48);
    for(const y of [.05,H-.04])m.box(0,y,0,w,.1,.12,C.frame,mat.gloss);
    for(const s of sides)m.pane(s*w*.25,1.4,0,w*.5-.07,2.62);
    m.box(0,.87,0,w-.06,.3,.1,0xb98348,mat.ash)
  });
  wall(m,-24.25,17.96,-24.25,16.43,{both:true,ends:'c.'});
  wall(m,-24.25,20.51,-24.25,33.2);
  wall(m,-42.42,4.51,-42.42,.39);
  wall(m,-46.2,4.51,-42.42,4.51);
  wall(m,-42.42,12.2,-46.2,12.2);
  wall(m,-42.42,20.1,-42.42,12.2);
  wall(m,-46.2,23.35,-42.42,23.35);
  wall(m,-42.42,40.52,-46.2,40.52);
  wall(m,-42.42,41.2,-42.42,40.52);
  wall(m,-42.42,49,-42.42,44.4);
  wall(m,-42.42,51.66,-42.42,50.2);
  // Storage in the corner, painted white, with its own locked door.
  for(const [x,z,X,Z] of [[-21.1,6.6,-21.1,12.5],[-19.65,12.5,-21.1,12.5],[-21.1,6.6,-19.65,6.6]])
    wall(m,x,z,X,Z,painted(0xe1dfd5));
  m.block(-20.375,9.55,1.45,5.9);
  m.side(-20.4,6.6,pi,()=>{
    m.box(0,1.06,T,.92,2.12,.03,0xd9d7cd,mat.gloss,2);
    for(const s of sides)m.box(s*.49,1.08,T+.01,.05,2.16,.05,C.frame,mat.gloss,2);
    m.box(0,2.15,T+.01,1.03,.05,.05,C.frame,mat.gloss,2);
    m.rod([.36,1,T+.02],[.36,1,T+.075],.012,C.satin,mat.nickel);
    m.box(.31,1,T+.075,.12,.02,.018,C.satin,mat.nickel)
  });
  for(const [x,z] of columns)post(m,x,z,0x50293c,.395);
  // Exit door in the west wall and the red cabinet beside it.
  m.side(-42.42,45.95,half,()=>m.side(0,0,pi,()=>closed(m,1.1,{steel:true})));
  exitSign(m,-42.18,45.95,half);
  m.box(-42.27,1.25,46.98,.17,.62,.26,0xa3271f,mat.gloss,4);
  exitSign(m,-24.62,19.24,half);
  alarm(m,-24.25,26.2,half);alarm(m,-42.42,3.05,-half);alarm(m,-34.36,51.66,pi);alarm(m,-42.42,18.2,-half);alarm(m,-33.8,1.14,0);
  // White conduit runs along the block walls just under the tiles.
  const w=-24.25-T-.012;
  conduit(m,[w,2.71,20.7],[w,2.71,32.5]);conduit(m,[w,2.71,26.2],[w,2.25,26.2]);
  const v=-42.42+T+.012;
  conduit(m,[v,H,3.05],[v,2.25,3.05]);conduit(m,[v,2.71,.9],[v,2.71,4.4]);conduit(m,[v,H,1.1],[v,1.02,1.1]);outlet(m,v,.98,1.1,-half);
  conduit(m,[v,2.71,12.4],[v,2.71,19.9]);conduit(m,[v,2.71,18.2],[v,2.25,18.2]);
  conduit(m,[-44.7,H,4.51+T+.012],[-44.7,.03,4.51+T+.012]);
  for(const [x,z,a] of [[-24.25,26.62,half],[-42.42,2.62,-half]])
    m.side(x,z,a,()=>m.box(0,2.24,T+.004,.115,.17,.008,0xdcd8c8,mat.poly,2));
  outlet(m,-24.36,.36,31.5,half);outlet(m,-42.31,.36,16.2,-half)
}
// Study rooms A to D. Their front is a painted wall with walnut doors, as
// in the library's photographs. A light in each door shows the room.
const rooms=[['A',-26.97,-24.25,-25.73,4],['B',-29.95,-26.97,-28.9,4],['C',-32.89,-29.95,-32.07,4],['D',-36.81,-32.89,-35.35,6]];
function studyRooms(m){
  m.section('west','2191 · study rooms');
  const z=51.66,back=study[3],leaf=1.06,paint=painted(cream),pale=painted(0xdad9d2);
  const doors=[...rooms.map(r=>[r[3],leaf,'2191'+r[0]]),[-39.04,leaf,'2191E'],[-41.21,1.86,'2191G']];
  let x=-24.25;
  for(const [u,w] of doors){wall(m,x,z,u+w*.5,z,{...paint,both:true,ends:x===-24.25?'.c':'cc'});x=u-w*.5}
  wall(m,x,z,-42.42,z,{...paint,both:true,ends:'c.'});
  for(const [i,[u,w,name]] of doors.entries())m.side(u,z,pi,()=>{
    closed(m,w,{light:i<4,leaves:w>1.5?2:1});
    m.letter(name,0,2.55,T+.006);
    if(i<4){
      m.box(-w*.5-.2,1.6,T+.008,.21,.14,.018,0x17181a,mat.gloss,2);
      m.letter('tablet'+name.at(-1),-w*.5-.2,1.6,T+.019)
    }
  });
  post(m,-33.64,z,0x50293c,.395);
  wall(m,-24.25,z,-24.25,back,pale);wall(m,-24.25,back,study[0],back,pale);wall(m,study[0],back,study[0],z,pale);
  for(const [k,l,r,,n] of rooms){
    const mid=(l+r)*.5,v=54.55,long=n>4?2.6:2.1;
    if(k!=='A')wall(m,r,back,r,z,{...pale,both:true});
    const X=(Math.round(mid/tile-.5)+.5)*tile;
    m.quad([X-.15,H-.02,v-1.2],[X+.15,H-.02,v-1.2],[X+.15,H-.02,v+1.2],[X-.15,H-.02,v+1.2],0xfffcf3,mat.panel);
    m.lamp(X,H-.03,v,glow*2.4,0xfff9f0,.588,2,7.53);
    // An older oak table with a grey top, and oak chairs.
    m.side(mid,v,half,()=>{
      m.box(0,.72,0,long,.05,1.2,0xa9743c,mat.ash);m.flat(0,.746,0,long-.16,1.04,0x958e99,mat.speckle);
      for(const s of sides)m.box(s*(long*.5-.28),.35,0,.06,.7,.84,0xa9743c,mat.grain,48);
      m.box(0,.3,0,long-.6,.12,.04,0xa9743c,mat.grain)
    });
    const seats=m.seats.length;
    for(let i=0;i<n;i++){
      const s=i%2?1:-1,j=Math.floor(i/2)-(n/2-1)*.5;
      m.side(mid+s*.83,v+j*.92,-s*half,()=>chair(m,'study-room',.745,i%3?0x304772:0x7b3840))
    }
    // These rooms are booked in advance. Nobody can sit down in here.
    m.seats.length=seats;
    m.side(r-T-.03,v,half,()=>{m.box(0,1.45,0,2.1,1.1,.03,0xf1f1ec,mat.gloss);m.box(0,.89,.03,2.1,.03,.07,silver,mat.nickel)})
  }
}
function directory(m,x,y,z,name){
  const [w,h]=signSize(name);
  m.box(x,y,z,w+.02,h+.02,.022,0x243349,mat.gloss,2);
  m.box(x-w*.5-.018,y,z,.024,h+.02,.026,0xc29a5e,mat.gloss,2);
  m.letter(name,x,y,z+.0125)
}
function entry(m){
  m.section('west','2191 · elevator lobby');
  const [l,n,r,s]=lobby;
  wall(m,r,s,-24.25,s);
  const white=painted(0xe3e1d8),women=-15.8;
  wall(m,l,n,women-.55,n,{...white,ends:'.c'});wall(m,women+.55,n,r,n,{...white,ends:'c.'});
  m.side(women,n,0,()=>closed(m,1.1));
  // A steel guard protects the corner where carts turn.
  m.box(r+T+.004,.75,n+T-.03,.012,1.3,.07,C.satin,mat.nickel);m.box(r+T-.03,.75,n+T+.004,.07,1.3,.012,C.satin,mat.nickel);
  wall(m,gate,16.43,gate,n,{ends:'..'});
  utility(m,-20.669,s,pi,'elevator',1.485);
  // The shared doors show floor 1. Here the car has come up.
  m.side(-20.669,s,pi,()=>{m.box(0,2.312,.214,.3,.12,.006,C.dark,mat.gloss,2);m.letter('floor2',0,2.312,.2185,0xff9c60)});
  m.side(-18.95,s,pi,()=>directory(m,0,1.62,T+.012,'down'));
  // Black frame with "Room 2191" over two glass leaves that stand open.
  glassGate(m,gate,s,gate,n,'room2191');
  // The inner frame has no doors.
  m.along(-24.25,20.51,-24.25,17.96,w=>{
    for(const e of sides){m.box(e*(w*.5-.05),H*.5,0,.1,H,.2,C.frame,mat.gloss,48);m.block(e*(w*.5-.05),0,.1,.2)}
    m.box(0,2.4,0,w,.09,.13,C.frame,mat.gloss);m.box(0,H-.03,0,w,.06,.13,C.frame,mat.gloss);
    m.pane(0,2.6,0,w-.14,.33)
  });
  copier(m,-23.1,16.98,0)
}
function reflection(m){
  m.section('west','Prayer and Reflection Space');
  // Partition 1.79 m high: walnut below, a fabric band and frosted glass.
  const panel=()=>{
    const w=1.17,frame=(y,h,d=.06)=>m.box(0,y,0,w,h,d,silver,mat.nickel);
    m.block(0,0,w,.075);
    for(const s of sides){m.box(s*(w*.5-.018),.92,0,.036,1.66,.064,silver,mat.nickel,48);m.box(s*(w*.5-.1),.05,0,.05,.1,.06,silver,mat.nickel)}
    frame(.1,.03);frame(.435,.03);frame(1.13,.04);frame(1.45,.06);frame(1.73,.06);
    m.box(0,1.775,0,w,.03,.075,0x8f9293,mat.nickel);
    for(const s of sides)m.side(0,0,s>0?0:pi,()=>{
      m.face(0,.79,.028,w-.05,.68,s>0?0x433d3d:0x968c85,s>0?mat.grain:mat.cloth);
      m.face(0,1.285,.026,w-.05,.27,0x968c85,mat.cloth)
    });
    for(const [y,h] of [[.27,.3],[1.6,.2]])m.sheer(()=>m.face(0,y,0,w-.07,h,0xd5dbda,mat.reeded))
  };
  const [,n,r,s]=alcove,x=r+.0375,z=s+.0375;
  for(let i=0;i<3;i++)m.side(x,n+(i+.5)*(z-n)/3,-half,panel);
  m.side(x-.045-1.17*.5,z,0,panel);
  m.box(x,.895,z,.09,1.79,.09,0x6b5f58,mat.gloss,32);
  m.side(x-.7,z,0,()=>{
    m.box(0,1.3,.036,.25,.32,.012,silver,mat.nickel,2);
    m.box(0,1.3,.043,.216,.279,.004,0xf2f1ec,mat.page,2);
    m.letter('notice',0,1.3,.0465,0x26282b)
  });
  // Board and two small panels on the block wall. Both are plain shapes
  // of our own, in place of the paintings that hang there.
  const y=2.295,b=4.51+T;
  m.box(-44.63,y,b+.012,1.4,.29,.024,0x141517,mat.poly,2);
  m.letter('reflection',-44.63,y,b+.026);
  for(const [u,c,trunk,crown] of [[-45.3,0xe0a83c,0x8f3f22,0xc2502a],[-44.79,0xd6783a,0xf0d9a6,0xe9b04c]]){
    m.box(u,1.67,b+.014,.44,.5,.028,c,mat.canvas,2);
    for(const [i,[dx,h,q]] of [[-.1,.2,.085],[.09,.25,.1]].entries()){
      m.box(u+dx,1.45+h*.5,b+.03,.022,h,.004,trunk,mat.canvas,2);
      m.at(u+dx,1.46+h+q*.4,b+.033+.002*i,0,()=>{for(let k=0;k<10;k++){
        const s=k*pi/5,t=s+pi/5;m.tri([0,0,0],[q*Math.sin(t),q*Math.cos(t),0],[q*Math.sin(s),q*Math.cos(s),0],crown,mat.canvas)}})
    }
  }
  m.box(-44.55,.007,6.55,1.5,.014,2.1,0x3c3c3f,mat.carpet,32);
  cornPlant(m,-43.62,4.98);
  m.side(-45.25,5.4,1.5,()=>chair(m,'reflection',.75,0x304772));
  // Two rolled mats for anyone who needs one.
  m.block(-44.27,4.86,.58,.3);
  for(const [a,c,q] of [[4.79,0x2f7a78,.06],[4.93,0x6a4a7c,.055]])m.rod([-44.55,q+.002,a],[-44.0,q+.002,a+.03],q,c,mat.cloth,10,true);
  floorBox(m,-45.1,7.55);
  highBack(m,-43.11,9.72,pi);highBack(m,-41.8,9.72,pi);
  pebble(m,-43.4,10.55,.6);pebble(m,-42.1,10.5,.4);
  eggChair(m,-41.6,8.55,pi*.72);eggChair(m,-42.1,6.45,pi*.66);
  floorBox(m,-41,10.55)
}
// Two-table groups. Positions come from one wide photograph of the north
// half and one of the south half. The rows south of the entrance are the
// less certain ones. `reader` is the seat, the person and what they do.
export const groups=[
  ['north-west',[[-39.45,4.6],[-36.5,4.6,1,6,'laptop'],[-39.4,7.95,3,14,'book'],[-36.5,7.65],[-39.45,10.75],[-36.6,10.6]]],
  ['north-east',[[-31.95,4.6],[-28.7,4.55],[-25.75,4.4],[-31.65,7.75],[-28.6,7.75,2,12,'notes'],[-25.7,7.65]]],
  ['north',[[-31.65,10.6,0,17,'laptop'],[-28.6,10.6],[-25.7,10.6],[-31.85,13.55],[-28.85,13.5,3,3,'book'],[-25.85,13.55],
    [-30.1,16.85,1,10,'laptop'],[-27.35,16.85]]],
  ['south',[[-28.6,27.4],[-37.6,28.6],[-37.6,33.2,0,14,'notes'],[-37.6,37.4],[-30.3,37.6,1,6,'book'],[-30.3,41.4],[-37.6,41.6]]]
];
let id=0;
function pairs([name,list],start){
  return m=>{
    m.section('west','2191 · tables '+name);
    for(const [i,[x,z,slot,style,kind]] of list.entries()){
      flipPair(m,x,z,room,start+i,style?{[slot]:style}:{});
      if(!style)continue;
      const k=slot<2?1:-1;
      work(m,x+(slot%2?.46:-.46),z+k*(pairSize[1]*.5+.3),k===1?0:pi,kind,pairSize[2])
    }
  }
}
const pairParts=groups.map(g=>{const part=pairs(g,id);id+=g[1].length;return part});
function atWork(m,x,z,a,l,n,slot,kind){
  // Same arithmetic as the chairs of a long table.
  const k=slot%2?1:-1,i=slot>>1;
  m.side(x,z,a,()=>work(m,k*(longSize[0]*.5+tucked+.06),((i+.5)/n-.5)*(l-.1),-k*half,kind,longSize[1]))
}
function windowTables(m){
  m.section('west','2191 · window tables');
  const z=1.76;
  // The first one stands against the west wall. Where two tables are close
  // some chairs are missing, so every chair that is there can be reached.
  longTable(m,-41.2,z,0,1.83,2,room,1,{skip:[0]});
  longTable(m,-38,z,0,1.83,2,room,2,{skip:[1]});
  longTable(m,-35.8,z,0,1.83,2,room,3,{skip:[0,2]});
  longTable(m,-31.9,z,0,1.83,2,room,4,{reader:{2:3}});atWork(m,-31.9,z,0,1.83,2,2,'laptop');
  longTable(m,-29.2,z,0,1.83,2,room,5);
  longTable(m,-26.7,z,0,1.83,2,room,6,{skip:[0,2]});
  board(m,-33.54,2.35,0);
  highTable(m,-34.5,15.2);
  for(const [x,z] of [[-34.05,6.1],[-34.05,9.2],[-30.2,6.15],[-27.2,12.1],[-37.9,14.2]])floorBox(m,x,z)
}
function middleBay(m){
  m.section('west','2191 · middle bay');
  // Two tables long, from the heater to the edge of the bay.
  for(const [i,z] of [27.9,30.7,35.4,38.6].entries())
    longTable(m,-44,z,half,3.46,3,room,10+i,{reader:i===0?{3:12}:i===3?{0:17}:{}});
  atWork(m,-44,27.9,half,3.46,3,3,'book');atWork(m,-44,38.6,half,3.46,3,0,'laptop')
}
function corner(m){
  m.section('west','2191 · north-east corner');
  counter(m,-21.75,1.12,4);
  for(const [i,[x,a]] of [[-20.3,.1],[-21.2,-.08],[-22.2,.05],[-23.1,-.12]].entries())
    m.side(x,1.74,a,()=>stool(m,i===3?0x2a5366:0xb9b4a8));
  booth(m,-20.72,3.72,2.46);booth(m,-20.72,15.32,1.98);
  for(const [x,z] of [[-21.76,7.5],[-21.78,8.98],[-21.75,10.46],[-21.78,11.93]])pod(m,x,z,306*pi/180)
}
function soft(m){
  m.section('west','2191 · seating around the columns');
  ringSofa(m,-33.8,32.8);
  pebble(m,-35.1,31.75,.5);pebble(m,-32.5,31.9,2.6);pebble(m,-35,33.95,4);
  armchair(m,-28.7,31.9,half);sideTable(m,-28.75,32.7);armchair(m,-28.7,33.5,half);
  eggChair(m,-25.65,45.3,-half);eggChair(m,-25.7,47.3,-half-.2);pebble(m,-25.9,46.3,1,.62);
  shelf(m,-39.6,47.6,pi,71,{bays:4,tiers:3,wood:true});
  for(const [x,z] of [[-32.1,29.6],[-36.2,31],[-31.4,35.2],[-28.1,44.2]])floorBox(m,x,z)
}
function carrels(m){
  m.section('west','2191 · carrels');
  for(const [i,z] of [20.98,22.76,24.54,26.32,28.1,29.88].entries())tallCarrel(m,-24.92,z,0,room,i);
  // Sixteen felt carrels stand near the study rooms. Two positions are
  // known, the others are an estimate.
  const list=[];
  for(const x of [-27.75,-28.68])list.push([x,46,pi],[x,46.84,0]);
  for(const x of [-31.4,-32.33,-35.6,-36.53])list.push([x,48,pi],[x,48.84,0],[x,45.35,pi]);
  for(const [i,[x,z,a]] of list.entries()){
    const style=i===1?10:0;
    greyCarrel(m,x,z,a,room,i,style);
    if(style)work(m,x,z+(a?-.51:.51),a,'laptop',.74)
  }
}
export const parts=[finishes,envelope,studyRooms,entry,reflection,...pairParts,windowTables,middleBay,corner,soft,carrels,
  ...centerParts,...labParts,...stairParts];
export {UpperLibrary,glow};
export function upperModel(bake=false){
  const m=new UpperLibrary(bake);
  for(const part of parts)part(m);
  return m.finish()
}
