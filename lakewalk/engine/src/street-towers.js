/** Two downtown towers whose shape the shared recipes cannot describe.
 * Both follow open street photographs, listed in tests/street-references.md.
 * Outlines and roof heights are the surveyed ones. */
import {shade} from './mesh.js';
import {ENAMEL,CUT_STONE,PAINTED_SASH,IRON_SASH,STREET_BRICK,PANELS,PICKETS} from './landmark-surfaces.js';
import {offset,lettering,part} from './street-kit.js';

const B=STREET_BRICK,P=PANELS,S=CUT_STONE,W=PAINTED_SASH,I=IRON_SASH;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

/* ---- The Lux ------------------------------------------------------------
 * The front is a deep curve. Nine metal balconies run its full width above
 * a two-story brick base, and stop against a brick pier at the south end. */
const umber=0x664840,zinc=0xaebac1,slate=0x8d979d,gloom=0x34373a;
const BASE=8.3,FLOORS=10;
/** The curved front as a smooth line, moved outward by d. Runs left to right. */
function curve(b,d){
  const p=b[6][0],q=offset(p,d),n=p.length/2;
  let line=[0,8,7,6,5,4].filter(i=>i<n).map(i=>[q[2*i],q[2*i+1]]);
  // Square ends: a little past the street corner, and up to the brick pier.
  const end=(i,from,to,shift)=>{
    const dx=p[2*to]-p[2*from],dz=p[2*to+1]-p[2*from+1],len=Math.hypot(dx,dz);
    return [p[2*i]+(shift*dx-d*dz)/len,p[2*i+1]+(shift*dz+d*dx)/len]
  };
  line[0]=end(0,0,8,-Math.min(d,.7));
  line[line.length-1]=end(4,5,4,-1.1);
  // Cut the corners twice, which keeps the ends where they are.
  for(let pass=0;pass<2;pass++){
    const next=[line[0]];
    for(let i=0;i+1<line.length;i++){
      const [a,c]=[line[i],line[i+1]],len=Math.hypot(c[0]-a[0],c[1]-a[1]),t=Math.min(.25,1.4/len);
      if(i)next.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]);
      if(i+2<line.length)next.push([c[0]+(a[0]-c[0])*t,c[1]+(a[1]-c[1])*t])
    }
    next.push(line.at(-1));line=next
  }
  return line
}
function ribbon(m,line,y0,y1,tint,tile,unit){
  for(let i=0;i+1<line.length;i++){
    const [a,c]=[line[i],line[i+1]],len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    m.quad([a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]],tint,tile,len/unit,tile===PICKETS?1:(y1-y0)/unit)
  }
}
function slab(m,inner,outer,y,tint,up){
  for(let i=0;i+1<outer.length;i++){
    const a=[inner[i][0],y,inner[i][1]],c=[inner[i+1][0],y,inner[i+1][1]];
    const A=[outer[i][0],y,outer[i][1]],C=[outer[i+1][0],y,outer[i+1][1]];
    if(up)m.quad(A,C,c,a,tint,ENAMEL);else m.quad(a,c,C,A,tint,ENAMEL)
  }
}
function luxFront(m,b,plan,lod){
  const base=b[3],h=b[4],H=(h-BASE)/FLOORS;
  const wall=plan.walls.find(e=>e.index===0&&!e.ring),south=plan.walls.find(e=>e.index===5&&!e.ring);
  const street=plan.walls.find(e=>e.index===1&&!e.ring);
  if(!wall||!south||!street)return;
  const inner=curve(b,0),outer=curve(b,1.45),brow=curve(b,.12);
  m.at();
  // The third floor opens onto a terrace behind the brick parapet.
  ribbon(m,brow,base+BASE-.1,base+BASE+.72,umber,B,3.25);
  if(lod<2)ribbon(m,brow,base+BASE+.72,base+BASE+1.02,0xdcdcd6,PICKETS,.25);
  for(let k=1;k<FLOORS;k++){
    const y=base+BASE+k*H;
    ribbon(m,outer,y-.3,y+.82,zinc,lod===2?ENAMEL:P,3);
    slab(m,inner,outer,y-.3,0x77736c,false);
    if(lod===2)continue;
    ribbon(m,outer,y+.82,y+1.1,0xdfe2e1,PICKETS,.25);
    slab(m,inner,outer,y+.02,0x8f8d88,true);
    // The ends return to the building.
    for(const [a,c] of [[inner[0],outer[0]],[outer.at(-1),inner.at(-1)]])
      m.quad([a[0],y-.3,a[1]],[c[0],y-.3,c[1]],[c[0],y+.82,c[1]],[a[0],y+.82,a[1]],shade(zinc,.86),P,.5,.4)
  }
  const top=base+h,lip=curve(b,1.6);
  ribbon(m,lip,top-.28,top+.2,0x5d544e,ENAMEL,3);
  slab(m,inner,lip,top-.28,0x6a5f57,false);
  slab(m,inner,lip,top+.2,0x8c8780,true);
  // Brick pier, full height, at the south end of the curve.
  m.at(south.x,base,south.z,south.angle);
  m.box(south.len-.55,h/2-.4,.8,1.1,h+.8,1.7,umber,B);
  // The upper floors step out over the brick on the street side.
  m.at(street.x,base,street.z,street.angle);
  m.box(street.len/2,BASE+H-.05,.55,street.len+.1,.62,1.1,zinc,P);
  if(lod===2)return;
  // Two small corner balconies. The lower one carries the name.
  m.at(wall.x,base,wall.z,wall.angle);
  for(const y of [4.75,BASE+.05]){
    m.box(.45,y+.45,.5,2.7,1.1,2.8,zinc,P);
    m.panel(.45,y+1.17,1.88,2.6,.34,0xdfe2e1,PICKETS,11,1)
  }
  lettering(m,'LUX',.75,5.1,1.925,1.35,.42,0xf4f5f3)
}
const luxBase=(ground,upper,margin=.5)=>[
  {h:4.7,n:1,wall:[B,umber],margin,bays:ground},
  {h:BASE-4.7,n:1,wall:[B,umber],margin,bays:upper}];
const metal={n:FLOORS,wall:[P,slate],sash:I};
const curved=margin=>[...luxBase([bay(2.75,1.75,3.5,.35,{c:2,r:2,depth:.7,glass:0x9aa1a3,blind:false})],
  [bay(2.75,1.75,1.95,.95,{depth:1.1,glass:0x565b5e,blind:false,juliet:0xdcdcd6})],margin),
  {n:FLOORS,wall:[P,gloom],sash:I,margin:Math.min(margin,.2),bays:[bay(2.7,2.2,2.35,.12,{c:2,glass:0xa9b4b8}),bay(1.5,.8,2.35,.12,{c:1,glass:0xa9b4b8})]}];
const lux={
  split:e=>e.index===1&&!e.ring?[part(e,0,4.1,1),part(e,4.1,7.9,2),part(e,7.9,e.len,3)]:null,
  pick:e=>e.part||[0,0,4,5,5,0,6,6,6][e.index],
  zones:[
    // Curved front: tall openings, then square ones, then dark glass.
    curved(.5),
    // Street side, from the north corner: balconies, a glass bay, metal.
    [...luxBase([bay(4,2.4,2.2,1.1,{depth:.8})],[bay(4,2.9,2.2,.6,{depth:1,glass:0x565b5e,blind:false,juliet:0xdcdcd6})]),
      {n:FLOORS,wall:[P,gloom],margin:.2,bays:[bay(3.7,2.8,2.35,.12,{c:3,glass:0x9aa6ab,balcony:{d:1.25,w:3.6,rail:'panel',tint:zinc,slab:0x77736c,up:true}})]}],
    [...luxBase([bay(3.8,2.6,2.2,1.1,{c:3})],[bay(3.8,2.8,1.9,.8,{c:3})]),
      {...metal,strip:[P,0x7e8d96],margin:.1,bays:[bay(3.6,3.3,2.5,.4,{c:3,r:2,glass:0xc3d6df})]}],
    [...luxBase([bay(3,2.1,1.5,1.9),bay(3,2.1,1.5,1.9),bay(3.4,2.7,3.6,.3,{c:2,r:3,blind:false})],[bay(3.9,2.6,1.9,.8,{c:3})]),
      {...metal,bays:[bay(3,.7,.8,1.25,{c:1}),bay(3.2,1.7,1.9,.6,{c:2,glass:0xc3d6df}),bay(3,.7,.8,1.25,{c:1})]}],
    // North side: brown brick, with a gray line at every floor.
    [...luxBase([bay(5.4,1,2,1.3,{c:1})],[bay(5.4,1.5,1.7,.9)]),
      {n:FLOORS,wall:[B,0x86634f],bays:[bay(5.4,1.5,1.7,.8,{c:2}),bay(4.2,.8,1.7,.8,{c:1})]}],
    // The south and east sides are behind a building site in the photographs.
    [...luxBase([bay(4.6,2,1.6,1.7)],[bay(4.6,2,1.7,.9)]),
      {...metal,bays:[bay(3.6,1.8,1.85,.6),bay(2.8,.9,1.85,.6,{c:1})]}],
    // The short walls in the middle of the curve hold one opening each.
    curved(.1)],
  crown:{type:'coping',tint:0x6f777b,h:.4},plant:0x7c8285,
  extra(m,b,plan,lod){
    luxFront(m,b,plan,lod);
    const e=plan.walls.find(e=>e.index===2&&!e.ring);
    if(!e||lod===2)return;
    m.at(e.x,b[3],e.z,e.angle);
    for(let k=1;k<FLOORS;k++)m.panel(e.len/2,BASE+k*(b[4]-BASE)/FLOORS,.03,e.len,.2,0xa5a9a8,ENAMEL)
  }
};

/* ---- City View ----------------------------------------------------------
 * Yellow walls under blue-gray upper floors, tall narrow white windows, a
 * stack of balconies at the southwest corner and a vaulted west end. */
const straw=0xe6c78c,mist=0xa3b2c3,ecru=0xeadfc6;
const slim=bay(1.9,.72,2.15,.6,{c:1,r:3}),twin=bay(3.1,1.5,2.15,.6,{c:2,r:3}),wide=bay(3.9,2.7,1.95,.75,{c:3,r:2});
const yellow=(...bays)=>[{h:9.6,n:3,wall:[S,ecru],sash:W,bays,belt:0xd9cba9},
  {n:6,wall:[S,straw],sash:W,bays},{h:10.3,n:3,wall:[P,mist],sash:W,bays}];
const blue=(...bays)=>[{h:9.6,n:3,wall:[S,ecru],sash:W,bays},{n:9,wall:[P,mist],sash:W,bays}];
const stack=bay(3.3,2.2,2.3,.1,{c:2,balcony:{d:1.4,w:3,rail:'picket',tint:0xe4e6e4,slab:0xd4d3cc,up:true}});
function vault(m,b,plan,lod){
  const w=plan.walls.find(e=>e.index===1&&!e.ring);
  if(!w)return;
  // Local x runs along the west wall, and the vault runs back from it.
  m.at(w.x,b[3]+b[4],w.z,w.angle);
  const n=lod===2?4:10,L=w.len,rise=1.5,back=-9,at=i=>[L*i/n,.14+rise*(1-(2*i/n-1)**2)];
  for(let i=0;i<n;i++){
    const [x,y]=at(i),[X,Y]=at(i+1);
    m.quad([x,y,.5],[X,Y,.5],[X,Y,back],[x,y,back],0x6d7880,ENAMEL);
    m.quad([x,.1,0],[X,.1,0],[X,Y,0],[x,y,0],mist,P,L/n/3,.4);
    m.quad([X,.1,back],[x,.1,back],[x,y,back],[X,Y,back],mist,P,L/n/3,.4);
    if(lod<2)m.quad([x,y-.22,.5],[X,Y-.22,.5],[X,Y,.5],[x,y,.5],0x59636b,ENAMEL)
  }
}
const cityView={
  split:e=>e.ring?null:e.index===2?[part(e,0,15.6,0),part(e,15.6,23.2,1),part(e,23.2,e.len,2)]:
    e.index===0?[part(e,0,3.6,3),part(e,3.6,11.4,1),part(e,11.4,e.len,0)]:
    e.index===3?[part(e,0,4,3),part(e,4,e.len,0)]:[part(e,0,e.len,4)],
  pick:e=>e.part||0,
  zones:[yellow(twin),blue(twin),yellow(slim),blue(stack),yellow(wide)],
  crown:{type:'coping',tint:0x7d8890,h:.35,d:.16},plant:0xa9b3ba,extra:vault
};

export const towers=[[670996462,lux],[102737840,cityView]];
