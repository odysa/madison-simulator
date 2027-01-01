import {random} from './geo.js';
import {C,mat,half,pi,sides,turn} from './college-frame.js';
import {lid} from './rathskeller-frame.js';
import {center,lab} from './college-upper-plan.js';
import {stairs,leaf,east as along} from './college-stairs-plan.js';
import {slab,duct,post,alarm,detector,exitSign} from './college-structure.js';
import {copier,outlet,dropPoint} from './college-fixtures.js';
import {chair,top,monitor,lounge,greenery,stackBook,whiteboard} from './college-study.js';
import {shelf} from './college-stacks.js';
import {taskChair,armchair} from './college-upper-furniture.js';
import {H,T,cream,black,tan,tubes,wall,pier,glazing,conduit,painted,closed,glassGate,work} from './college-upper-kit.js';

// Corridor 2209, the seats by the lake and Media Lab 2250. Photographs
// show the corridor and the help desk. The seats by the lake stand as they
// did in 2020, and the computer rows follow the library's drawing of 2022.
const tile=0xd1bb98,strip=0x56657b,border=0x3d4a5f,blue=0x4b5c78,burgundy=0x6b3b47,olive=0x77735a;
const white=painted(0xe3e1d8),paint=painted(0xdad9d2),red=0x50293c,teal=0x2f6f86,cherry=0x7c4630;
const navy=0x304772,wine=0x7b3840;
const line=22.94;
function finishes(m){
  m.section('center','Finishes · 2209');
  // The carpet strip lies along the south wall with a darker border.
  const [a,n,b]=[-10.35,20.12,11.73],e=.26;
  slab(m,-14.04,16.7,14.97,n,tile,mat.quarry);slab(m,-14.04,n,a,line,tile,mat.quarry);slab(m,b,n,14.97,line,tile,mat.quarry);
  slab(m,a,n,b,n+e,border,mat.carpet);slab(m,a,n+e,a+e,line,border,mat.carpet);slab(m,b-e,n+e,b,line,border,mat.carpet);
  slab(m,a+e,n+e,b-e,line,strip,mat.carpet);
  slab(m,...center[1],blue,mat.carpet);slab(m,...center[2],blue,mat.carpet);slab(m,...center[3],blue,mat.carpet);
  // Two burgundy fields under the lounge chairs.
  const [l,N,r,s]=center[4];
  slab(m,l,N,r,5.5,blue,mat.carpet);slab(m,l,8.3,r,s,blue,mat.carpet);
  slab(m,l,5.5,-11.9,8.3,blue,mat.carpet);slab(m,-11.9,5.5,-8.1,8.3,burgundy,mat.carpet);slab(m,-8.1,5.5,8.1,8.3,blue,mat.carpet);
  slab(m,8.1,5.5,11.9,8.3,burgundy,mat.carpet);slab(m,11.9,5.5,r,8.3,blue,mat.carpet);
  slab(m,...center[5],tile,mat.quarry);
  m.target.slabEnd=m.target.vertices;
  const xs=[-12.5,-10.67,-8.84,-7.01,-5.18,-3.35,-1.52,.3,2.13,3.96,5.79,7.62,9.45,11.28,13.11];
  tubes(m,xs,[18.33,19.6,20.87],.3);tubes(m,xs.slice(4,10),[11.6,13.43,15.26],.6);
  tubes(m,xs,[2.2,5.2,8.2],.7,lake);tubes(m,[16.76,18.59],[19.3],.3);
  for(const [x,z] of [[-7.62,18.9],[6.1,18.9],[0,13.1],[-10.06,4],[2.44,7.3],[10.06,10]])duct(m,x,z);
  for(const [x,z] of [[-3.2,19.7],[9.7,20],[0,10],[-9,9.4],[9.4,3.6],[17.2,18.7]])detector(m,x,z)
}
const lake=[[-4.79,6.95],[4.74,6.95],[12.83,6.95]];

// A glass front with an oak rail. `door` is the pane that holds the leaf.
function glassFront(m,x,z,X,Z,n,{door=-1,frame=C.frame,rail=0xb98348,name}={}){
  m.along(x,z,X,Z,w=>{
    const step=w/n,box=(x,y,w,h,d=.1)=>m.box(x,y,0,w,h,d,frame,mat.gloss);
    for(let i=0;i<=n;i++)m.box((i/n-.5)*w,H*.5,0,.07,H,.12,frame,mat.gloss,48);
    box(0,.06,w,.12);box(0,2.22,w,.07);box(0,H-.03,w,.06);
    for(let i=0;i<n;i++){
      const u=(i+.5)*step-w*.5;
      m.pane(u,1.15,0,step-.07,2.06);m.pane(u,2.51,0,step-.07,.5);
      if(rail)m.box(u,.87,0,step-.07,.3,.1,rail,mat.ash);
      if(i!==door)continue;
      for(const s of sides){
        m.rod([u+step*.5-.16,1.2,s*.05],[u+step*.5-.16,1.2,s*.1],.011,C.satin,mat.nickel);
        m.rod([u+step*.5-.16,1.2,s*.1],[u+step*.5-.16,.55,s*.1],.013,C.satin,mat.nickel)
      }
      m.rod([u+step*.5-.16,.55,.05],[u+step*.5-.16,.55,.1],.011,C.satin,mat.nickel)
    }
    if(name)m.side(0,0,pi,()=>m.letter(name,w*.5-(door+.5)*step,2.51,.02));
    m.block(0,0,w,.14)
  })
}
// Four study rooms for four people each. They are booked in advance, so
// their doors stay shut, and everything inside can be seen from outside.
function studyRooms(m){
  m.section('center','2209 · study rooms');
  const [n,s]=[10.88,16.7];
  for(const [l,mid,r,a,b] of [[-12.43,-9.45,-6.03,'2203','2205'],[5.99,9.57,12.81,'2215','2217']]){
    for(const [x,X] of [[l,mid],[mid,r]]){
      m.flat((x+X)*.5,0,(n+s)*.5,X-x,s-n,0x66696f,mat.carpet);
      m.quad([x,H,n],[X,H,n],[X,H,s],[x,H,s],C.sheet,mat.drop,[x,n,X-x,s-n])
    }
    glassFront(m,mid,s,l,s,2,{door:0,name:a});glassFront(m,r,s,mid,s,2,{door:0,name:b});
    glassFront(m,l,n,mid,n,2);glassFront(m,mid,n,r,n,2);
    // The long sides are masonry by the door and glass toward the lake.
    for(const [x,f] of [[l,1],[r,-1]]){
      wall(m,x,f>0?s:13.79,x,f>0?13.79:s,{both:true,ends:'cc'});
      f>0?glassFront(m,x,13.79,x,n,2):glassFront(m,x,n,x,13.79,2)
    }
    wall(m,mid,n,mid,s,{...paint,both:true,ends:'cc'});
    for(const [i,[x,X]] of [[l,mid],[mid,r]].entries()){
      const u=(x+X)*.5,v=13.6;
      tubes(m,[u],[12.8,14.63],.2);
      const seats=m.seats.length;
      m.side(u,v,half,()=>top(m,2.1,1.1,'stone'));
      for(const e of sides)for(const d of [-.46,.46])
        m.side(u+e*.82,v+d,-e*half,()=>chair(m,'2209',.749,(d<0)===(i>0)?navy:wine));
      m.seats.length=seats;
      const e=i?1:-1;
      m.side(mid+e*(T+.02),v,e>0?-half:half,()=>{m.box(0,1.45,0,2.1,1.1,.03,0xf1f1ec,mat.gloss,2);m.box(0,.89,.03,2.1,.03,.07,C.satin,mat.nickel)})
    }
  }
}
function openings(m,x,X,doors,opts){
  // Wall from east to west along the south side, with gaps for the doors.
  let at=x;
  for(const [u,w] of doors){wall(m,at,line,u+w*.5,line,{...opts,ends:at===x?'.c':'cc'});at=u-w*.5}
  wall(m,at,line,X,line,{...opts,ends:'c.'})
}
function corridor(m){
  m.section('center','2209 · walls');
  const ups=stairs.map(s=>along(s,s.up)),office=-.6;
  openings(m,14.97,-14.04,[[ups[1],2*leaf],[office,1.1],[ups[0],2*leaf]]);
  for(const [i,x] of ups.entries())m.side(x,line,pi,()=>{
    m.quad([-leaf,2.25,T],[leaf,2.25,T],[leaf,H,T],[-leaf,H,T],tan,mat.block,[x-leaf,2.25,2*leaf,H-2.25]);
    m.letter('2200'+stairs[i].letter,0,2.43,T+.006,0x26282b);
    m.side(1.2,T+.05,0,()=>{m.box(0,1.62,-.04,.19,.52,.016,0x525a60,mat.gloss,2);m.letter('stairsTo',0,1.62,-.0305)})
  });
  exitSign(m,ups[0]+1.7,line-.3,0);exitSign(m,ups[1]-1.7,line-.3,0);
  m.side(office,line,pi,()=>{closed(m,1.1);m.letter('2206',0,2.55,T+.006)});
  // White conduit runs along the wall under the tiles.
  const z=line-T-.012;
  conduit(m,[-11.4,2.71,z],[-5.4,2.71,z]);conduit(m,[-4.1,2.71,z],[-1.3,2.71,z]);conduit(m,[.1,2.71,z],[4.1,2.71,z]);conduit(m,[5.4,2.71,z],[11.9,2.71,z]);
  for(const x of [-9.3,-2.9,2.2,9.5]){conduit(m,[x+.9,2.71,z],[x+.9,.44,z]);outlet(m,x+.9,.38,z+.01,pi)}
  alarm(m,-1.9,line,pi);
  for(const [x,c] of [[-7.8,0x2f6f86],[-1.95,0xb98348],[3.9,0x6b3b47],[7.7,0x4f7a4a]])m.side(x,line,pi,()=>{
    // Posters of plain shapes, in place of the notices that hang there.
    m.box(0,1.62,T+.01,.62,.86,.016,0xf0ede2,mat.page,2);
    m.box(0,1.74,T+.019,.5,.5,.003,c,mat.canvas,2);m.box(-.09,1.32,T+.019,.32,.05,.003,0x3a3c40,mat.canvas,2);m.box(-.05,1.25,T+.019,.4,.025,.003,0x8b8d90,mat.canvas,2)
  });
  for(const x of [-4.72,4.72])post(m,x,22.73,0x784250,.527);
  for(const x of [-4.79,4.74])post(m,x,14.774,red,.42);
  for(const [x,z] of lake)post(m,x,z,red,.42);
  // End walls: white beside the two passages, masonry elsewhere.
  wall(m,-14.04,line,-14.04,20.56);wall(m,14.97,20.56,14.97,line);
  wall(m,-14.04,18.06,-14.04,16.7,white);wall(m,14.97,16.7,14.97,18.06,white);
  wall(m,-14.04,16.7,-14.04,.39);wall(m,14.97,.39,14.97,16.7);
  for(const [x,a,name] of [[-14.04,-half,'women'],[14.97,half,'men']])m.side(x,17.4,a,()=>{
    m.box(0,2.1,T+.01,.72,.22,.02,0x243349,mat.gloss,2);m.letter(name,0,2.1,T+.0215)
  });
  // Passage to the Media Lab.
  const men=16.9;
  wall(m,14.97,18.06,men-.55,18.06,{...white,ends:'.c'});wall(m,men+.55,18.06,19.62,18.06,{...white,ends:'c.'});
  m.side(men,18.06,0,()=>closed(m,1.1));
  wall(m,19.62,20.56,14.97,20.56);
  glassGate(m,19.62,18.06,19.62,20.56,'room2250');
  alarm(m,-14.04,21.6,-half);alarm(m,14.97,21.9,half);alarm(m,-14.04,8.9,-half);alarm(m,14.97,9.6,half);
  outlet(m,-13.94,.38,4.6,-half);outlet(m,14.87,.38,4.6,half)
}
function windows(m){
  m.section('center','2209 · windows');
  const blinds=[];blinds[3]=1.9;blinds[4]=1.55;blinds[11]=2.1;blinds[15]=1.3;blinds[16]=1.7;
  glazing(m,-14.04,.39,14.97,.39,19,{blinds})
}
// Old oak tables with a grey inset along the south wall.
export const oak=[9.5,6,2.2,-2.9,-6.3,-9.3];
const desks=[-11.9,-8,-4.1,-.2,3.7,7.6,11.5];
// [seat of the table, person, what they do]
const busy={corridor:{1:[2,6,'laptop'],4:[1,14,'book']},lake:{1:[0,3,'notes'],5:[1,10,'laptop']}};
// Beside a column, and where two tables stand close, one chair is missing.
const gone={1:1,3:1,5:3};
function table(m,x,z,rows,id,reader){
  m.side(x,z,half,()=>top(m,2.1,1.2,'stone',.74));
  const R=random(4001+id*53);
  let i=0;
  for(const e of sides)for(const v of rows){
    const who=reader?.[0]===i?reader:null,a=-e*half;
    if(gone[id]===i++)continue;
    if(who)m.readers.push([m.seats.length,who[1]]);
    const d=who?.9:.86+.07*R(),t=who?0:.2*(R()-.5);
    m.side(x+e*d,v,a+t,()=>chair(m,'2209',.74,(i+id)%2?navy:wine));
    if(who)work(m,x+e*.9,v,a,who[2],.741)
  }
}
function tables(m){
  m.section('center','2209 · tables');
  for(const [i,x] of oak.entries())table(m,x,21.8,[21.3,22.2],i,busy.corridor[i])
}
function lakeSeats(m){
  m.section('center','2209 · lake seats');
  for(const [i,x] of desks.entries())table(m,x,2.25,[1.8,2.72],10+i,busy.lake[i]);
  for(const s of sides){
    const x=s*10;
    armchair(m,x-1.05,6.3,half,'2209');armchair(m,x-1.05,7.5,half,'2209');armchair(m,x+1.05,6.3,-half,'2209');armchair(m,x+1.05,7.5,-half,'2209');
    m.side(x,6.9,0,()=>{
      m.block(0,0,.62,.62);m.box(0,.4,0,.62,.04,.62,0xa9743c,mat.ash);
      for(const i of sides)for(const j of sides)m.box(i*.27,.19,j*.27,.045,.38,.045,0x7f532a,mat.grain,32)
    });
    lounge(m,s*2.6,11.6,pi,2,1,true)
  }
  greenery(m,-13.3,9.9,2);greenery(m,14.3,10,3)
}
function things(m){
  m.section('center','2209 · books and bins');
  // Books on show in front of the east study rooms.
  m.side(8.5,17.32,0,()=>{
    top(m,1.5,.9,'maple');
    for(const [i,[x,z,a,c]] of [[-.55,.18,.1,wine],[-.2,.22,-.12,0x384e69],[.18,.17,.06,0x4f7a4a],[.55,.2,-.08,0xb98348],[-.4,-.16,.2,0x6a4a7c],[.42,-.18,-.2,navy]].entries())
      stackBook(m,x,.751,z,a,c,i%2?'cover':'text',.17);
    m.box(0,1.08,-.3,.5,.62,.02,0xe9e7df,mat.gloss);m.box(0,1.08,-.288,.43,.55,.004,0x2f6f86,mat.canvas,2);m.box(0,1.16,-.285,.28,.2,.003,0xe9b04c,mat.canvas,2)
  });
  dropPoint(m,-13.62,17.36,-half);dropPoint(m,14.55,17.36,half)
}

// Media Lab.
function labFloor(m){
  m.section('east','Finishes · 2250');
  for(const r of lab)slab(m,...r,olive,mat.carpet);
  m.target.slabEnd=m.target.vertices;
  const posts=[[23.58,23.11],[32.48,23.11]],xs=[24.08,25.91,27.74,29.57,31.39],zs=[];
  for(let z=6;z<41;z+=2.4384)zs.push(z);
  tubes(m,xs,zs,.45,posts);tubes(m,[33.22,35.05,36.88,38.71,40.54],zs.filter(z=>z>24.5),.45,posts);
  tubes(m,[20.42,22.25],[15,17.4,19.9,22.2,25,27.5],.3,posts);
  for(const [x,z] of [[26.8,9.75],[29.3,19.5],[26.8,29.26],[29.3,36.6],[36,29.26],[38.4,36.6],[21.3,16.5]])duct(m,x,z);
  for(const [x,z] of [[28.7,12.2],[24.9,18],[28.6,31.5],[34.2,34],[39.5,30],[21.2,26.3]])detector(m,x,z)
}
function labWalls(m){
  m.section('east','2250 · walls');
  const panels=(x,z,X,Z,both)=>{
    // Cherry with silver strips between the sheets.
    wall(m,x,z,X,Z,{c:cherry,f:mat.grain,both,ends:both?'cc':'..'});
    m.along(x,z,X,Z,w=>{const n=Math.max(1,Math.round(w/1.22));
      for(const s of both?sides:[1])for(let i=0;i<=n;i++)m.box((i/n-.5)*(w-.03),H*.5,s*(T+.004),.03,H,.01,C.satin,mat.nickel,48)})
  };
  wall(m,22.86,4.51,32.05,4.51);panels(22.86,13.7,22.86,4.51);
  wall(m,19.62,13.7,22.86,13.7);wall(m,19.62,18.06,19.62,13.7);wall(m,19.62,28.9,19.62,20.56);
  panels(19.62,23,22.4,23,true);
  wall(m,22.86,28.9,19.62,28.9);wall(m,22.86,41.04,22.86,28.9);
  const s=41.04,doors=[[40.2,'2258',true],[32.2,'2257',true],[25.1,'2256',false]];
  let x=41.58;
  for(const [u,name,light] of doors){
    wall(m,x,s,u+.55,s,{...paint,ends:x===41.58?'.c':'cc'});x=u-.55;
    m.side(u,s,pi,()=>{closed(m,1.1);m.letter(name,0,2.55,T+.006)})
  }
  wall(m,x,s,22.86,s,{...paint,ends:'c.'});
  wall(m,32.05,23.1,41.58,23.1);
  for(const [x,z] of [[23.58,23.11],[32.48,23.11]])post(m,x,z,teal,.42);
  // Glass fronts of the two studios, in white metal frames.
  for(const [n,z,X] of [['2252A',4.51,13.75],['2252B',13.75,23.1]])glassFront(m,32.05,X,32.05,z,6,{door:2,frame:0xe4e4df,rail:0,name:n});
  alarm(m,22.86,37.6,-half);alarm(m,33.9,23.1,0);outlet(m,22.97,.38,31.7,-half);
  exitSign(m,20.2,19.31,half);
  conduit(m,[22.86+T+.012,2.71,29.1],[22.86+T+.012,2.71,40.8]);
  m.section('east','2250 · windows');
  const blinds=[1.3,1.3,1.9,,1.1,1.5],rest=[1.7,,1.2,1.2,1.6];
  glazing(m,41.58,23.1,41.58,32,6,{blinds});pier(m,41.2,32.5,.94,1);glazing(m,41.58,33,41.58,41.04,5,{blinds:rest})
}
// Studios for classes and recording. Nobody walks in here, so a look
// through the glass is all they need.
function studios(m){
  m.section('east','2250 · studios');
  for(const [i,[n,s]] of [[4.51,13.75],[13.75,23.1]].entries()){
    const l=32.05,r=41.58,z=(n+s)*.5;
    m.flat((l+r)*.5,0,z,r-l,s-n,olive,mat.carpet);
    m.quad([l,H,n],[r,H,n],[r,H,s],[l,H,s],C.sheet,mat.drop,[l,n,r-l,s-n]);
    wall(m,l,n,r,n,paint);wall(m,r,n,r,s,painted(i?0x8fa9ad:cream));wall(m,r,s,l,s,paint);
    tubes(m,[33.83,36.27,38.71,40.54],[z-2.6,z,z+2.6],.3);
    const seats=m.seats.length;
    for(const x of [34.6,37.1]){
      m.box(x,.725,z,.76,.03,5.4,0xd6d2c6,mat.desk);
      for(const e of [-2.5,0,2.5])m.box(x,.355,z+e,.6,.71,.05,0x2a2c2f,mat.gloss,32);
      for(const v of [-1.9,-.63,.63,1.9]){
        monitor(m,x+.16,.741,z+v,half,i?'chart':'catalogue',false);
        m.side(x-.72,z+v+.07,half,()=>taskChair(m,'2250',.74,0x2a5366))
      }
    }
    m.seats.length=seats;
    m.side(r-T-.03,z,half,()=>{m.box(0,1.5,0,2.4,1.36,.05,0x17181a,mat.gloss,2);m.box(0,1.5,.027,2.3,1.26,.004,0x31424c,mat.gloss,2)})
  }
}
// One side of a computer row. Every second pair of screens turns a little.
function desk(m,x,z,w,d){
  m.block(x,z,w-.04,d-.04,.02);
  const long=d>w,l=long?d:w,n=Math.max(1,Math.round(l/2.2));
  m.box(x,.725,z,w,.03,d,0xcfcabd,mat.desk);
  for(let i=0;i<=n;i++){
    const u=(i/n-.5)*(l-.1);
    // Panels end well inside the edge, clear of everyone's knees.
    long?m.box(x,.355,z+u,Math.max(.12,w-.64),.71,.04,0x2a2c2f,mat.gloss,48):m.box(x+u,.355,z,.04,.71,.12,0x2a2c2f,mat.gloss,48)
  }
}
const screens=['catalogue','chart','notesUI'];
function computer(m,x,z,a,i,style){
  // `x, z` is the chair. The screen stands .9 m in front of it.
  const R=random(7001+i*31),seat=m.seats.length;
  m.side(x,z,a,()=>{
    monitor(m,0,.74,-.93,0,screens[i%3]);
    if(i%5===2)m.box(-.42,.94,-.95,.18,.4,.4,0x25272a,mat.gloss,32);
    m.side(0,style?.02:.07*R(),style?0:.24*(R()-.5),()=>taskChair(m,'2250',.74,0x2a5366))
  });
  if(style)m.readers.push([seat,style])
}
const range=(n,a,step)=>Array.from({length:n},(_,i)=>a+i*step);
const people={4:12,22:7,39:14,63:17};
let id=0;
function rows(name,list){
  const first=id;
  id+=list.reduce((n,[,zs])=>n+zs.length,0);
  return m=>{
    m.section('east','2250 · '+name);
    let i=first;
    for(const [x,zs,a,tables] of list){
      for(const t of tables||[])desk(m,...t);
      for(const z of zs){Array.isArray(x)?computer(m,x[zs.indexOf(z)],z,a,i,people[i]):computer(m,x,z,a,i,people[i]);i++}
    }
  }
}
// Along the walls the chairs differ in x, not in z.
const wallRow=(xs,z)=>[xs,xs.map((x,i)=>z+i*1e-6)];
const eastRows=rows('east rows',[
  [35.94,range(9,27.499,1.2978),half,[[37.1,32.69,1.56,11.68]]],[38.26,range(9,27.499,1.2978),-half],
  [40.33,range(6,25.217,1.2332),half,[[41.02,28.3,.62,7.4]]],[40.33,range(5,33.67,1.34),half,[[41.02,36.35,.62,6.7]]],
  [...wallRow(range(5,33.93,1.26),24.34),0,[[36.45,23.58,6.3,.76]]],[...wallRow(range(4,34.438,1.2747),39.86),pi,[[36.35,40.6,5.1,.7]]]
]);
const middleRows=rows('middle rows',[
  [31.27,range(8,28.78,1.3),half,[[32.43,33.33,1.56,10.4]]],[33.59,range(8,28.78,1.3),-half],
  [26.14,range(8,28.78,1.3),half,[[27.3,33.33,1.56,10.4]]]
]);
const westRows=rows('west rows',[
  [28.46,range(8,28.78,1.3),-half],[24.12,range(8,30.05,1.3),-half,[[23.35,34.6,.78,10.4]]],
  [...wallRow(range(4,27.012,1.2253),39.86),pi,[[28.85,40.6,4.9,.7]]]
]);
function design(m){
  m.section('east','2250 · DesignLab');
  const h=.74,cx=28.06,cz=13.75,r=1.58;
  m.post(cx,cz,r-.03);
  m.lathe(cx,cz,[[.01,.62],[.05,.62],[.06,.3],[h-.06,.26],[h-.05,1.2]],0x2a2c2f,mat.gloss,18);
  m.lathe(cx,cz,[[h-.03,r-.01],[h-.02,r],[h-.004,r],[h,r-.004]],0xcfcabd,mat.poly,36);
  lid(m,cx,h,cz,r-.004,0xcfcabd,mat.laminate,36);
  for(let i=0;i<12;i++){
    const a=(i+.5)*turn/12,R=random(6101+i*17),style=i===9?6:0;
    if(style)m.readers.push([m.seats.length,style]);
    const d=style?2.0:1.98+.06*R(),x=cx+d*Math.sin(a),z=cz+d*Math.cos(a);
    m.side(x,z,-a+(style?0:.3*(R()-.5)),()=>taskChair(m,'2250',h,0x2a5366));
    if(style)work(m,cx+1.88*Math.sin(a),cz+1.88*Math.cos(a),-a,'laptop',h+.002)
  }
  for(const x of [30,26.6]){
    desk(m,x,5.6,.95,1.95);
    for(const e of sides)for(const [i,v] of [5.2,6.1].entries()){
      if(e>0===(i>0))monitor(m,x-e*.09,.741,v,-e*half,screens[i],true);
      m.side(x+e*.84,v,-e*half+.1*(i-.5),()=>taskChair(m,'2250',.74,0x2a5366))
    }
  }
  whiteboard(m,24.6,5.1,pi-.2,'math');
  lounge(m,21.2,14.1,pi,3,1,true);lounge(m,20.05,15.95,-half,3,1,true);
  greenery(m,22.4,15.2,4)
}
// Help desk: two long counters, with a lower one at each end.
function help(m){
  m.section('east','2250 · help desk and printers');
  const counter=(x,z,w,d,h)=>{
    m.block(x,z,w,d);
    m.box(x,(h-.05)*.5,z,w-.06,h-.05,d-.06,cherry,mat.grain,48);
    m.box(x,h-.025,z,w,.05,d,0xcfcabd,mat.laminate);m.box(x,.05,z,w-.02,.1,d-.02,0x1d1e20,mat.rubber,32)
  };
  counter(25.5,20.75,5.8,1,1.07);counter(25.5,25.25,5.8,.9,1.07);counter(22.95,22.25,.8,1.9,.75);counter(28.05,22.25,.8,1.9,.75);
  m.side(25.5,20.25,pi,()=>{m.box(0,.62,.012,1.7,.3,.02,0x243349,mat.gloss,2);m.letter('help',0,.62,.0235)});
  monitor(m,24.4,1.071,20.9,pi);monitor(m,27,1.071,20.9,pi);
  stackBook(m,25.9,1.071,20.55,.1,0x384e69,'text',.18);
  for(const [x,c] of [[23.9,0x26282b],[24.5,0x26282b],[26.6,0x3c4a52],[27.2,0x26282b]]){
    // Camera and laptop bags ready to lend.
    m.oblong(x,1.18,25.3,.36,.22,.24,.04,c,mat.canvas,2,.02);m.tube([x-.1,1.29,25.3],[x+.1,1.29,25.3],.012,.012,c,mat.canvas,4)
  }
  for(const z of [24.6,26.1])copier(m,20.16,z,-half);
  shelf(m,20,27.9,-half,83,{bays:1,tiers:5,wood:false,one:true});
  shelf(m,21,22.72,pi,84,{bays:2,tiers:3,wood:true,one:true})
}
export const centerParts=[finishes,studyRooms,corridor,windows,tables,lakeSeats,things];
export const labParts=[labFloor,labWalls,studios,eastRows,middleRows,westRows,design,help];
// The attendant at the help desk looks over the counter at the entrance.
export const helper={x:25.5,z:21.65,yaw:0,table:1.07,reach:.418};
