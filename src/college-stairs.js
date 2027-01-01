import {C,mat,pi,half,sides} from './college-frame.js';
import {storey,ceiling} from './college-upper-plan.js';
import {stairs,runs,riser,going,near,far,end,north,south,court,line,leaf,doorHeight} from './college-stairs-plan.js';
import {exitSign} from './college-structure.js';
import {crossed,sub} from './rathskeller-frame.js';

// Both stairwells from the first floor to the closed door of the third.
// They belong to the model of the second floor and share its baked light,
// but each is a page of its own and is drawn from either floor.
const roof=2*storey+2.9,block=0xb0a083,step=0xa7a49c,edge=0x6e6b66,paint=0xcfcabb,steel=0x25272a;
const deck=.22,rail=1.07;
// Everything is laid out for the west stairs. The east ones are their
// mirror image, so the corners of each face go round the other way.
class Well{
  constructor(m,s){this.m=m;this.s=s}
  x(a){return this.s.outer+this.s.dir*a}
  quad(p,q,r,t,c,f,uv){
    const k=([a,y,v])=>[this.x(a),y,v];
    if(this.s.dir>0)this.m.quad(k(p),k(q),k(r),k(t),c,f,uv);
    else this.m.quad(k(q),k(p),k(t),k(r),c,f,uv&&[uv[2],uv[3],uv[0],uv[1],uv[6],uv[7],uv[4],uv[5]])
  }
  flat(a,v,b,w,y,c,f){this.quad([a,y,w],[b,y,w],[b,y,v],[a,y,v],c,f,[a,-w,b,-w,b,-v,a,-v])}
  under(a,v,b,w,y,c=paint,f=mat.column){this.quad([a,y,v],[b,y,v],[b,y,w],[a,y,w],c,f)}
  box(a,y,v,w,h,d,c,f,open=0){
    if(this.s.dir<0)open=open&~12|(open&4)<<1|(open&8)>>1;
    this.m.box(this.x(a),y,v,w,h,d,c,f,open)
  }
  rod(p,q,r,c=steel,f=mat.gloss,n=5){
    const k=([a,y,v])=>[this.x(a),y,v];
    this.m.rod(k(p),k(q),r,c,f,n)
  }
  // A wall between two points, seen from its left.
  wall(a,v,b,w,y,t,c=block,f=mat.block){
    const l=Math.hypot(b-a,w-v);
    this.quad([a,y,v],[b,y,w],[b,t,w],[a,t,v],c,f,[0,y,l,y,l,t,0,t])
  }
}

// One straight run: treads, risers, a steel string on the side of the well
// and, from the second turn on, its underside.
function flight(w,run,y0,inner,outer,turn){
  const {along,from,way,count,base}=run,at=(t,s,y)=>along==='a'?[from+way*t,y,s]:[s,y,from+way*t];
  // Which way round a face goes depends on the way one climbs.
  const toward=(p,q,r,t,n,c,f)=>{
    const d=crossed(sub(q,p),sub(t,p)).reduce((s,x,i)=>s+x*n[i],0);
    d>0?w.quad(p,q,r,t,c,f):w.quad(q,p,t,r,c,f)
  };
  const back=along==='a'?[-way,0,0]:[0,0,-way];
  for(let i=0;i<count;i++){
    const y=y0+(base+i)*riser,t=i*going,top=y+riser;
    toward(at(t,inner,y),at(t,outer,y),at(t,outer,top),at(t,inner,top),back,step,mat.speckle);
    // A dark strip marks the edge of every tread.
    toward(at(t,inner,top),at(t,outer,top),at(t+.05,outer,top),at(t+.05,inner,top),[0,1,0],edge,mat.rubber);
    toward(at(t+.05,inner,top),at(t+.05,outer,top),at(t+going,outer,top),at(t+going,inner,top),[0,1,0],step,mat.speckle)
  }
  const nose=t=>y0+(base+t/going+1)*riser,l=count*going,a=-.06,b=l+.02;
  const mid=outer>inner?1:-1,out=along==='a'?[0,0,-mid]:[-mid,0,0],into=out.map(x=>-x);
  const up=t=>Math.min(nose(t),y0+(base+count)*riser)+.03,low=t=>nose(t)-.42;
  for(const [i,j] of [[a,l-going],[l-going,b]]){
    for(const [s,n] of [[inner-mid*.03,out],[inner+mid*.03,into]])
      toward(at(i,s,low(i)),at(j,s,low(j)),at(j,s,up(j)),at(i,s,up(i)),n,steel,mat.gloss);
    toward(at(i,inner-mid*.03,up(i)),at(j,inner-mid*.03,up(j)),at(j,inner+mid*.03,up(j)),at(i,inner+mid*.03,up(i)),[0,1,0],steel,mat.gloss)
  }
  if(turn)toward(at(a,inner,low(a)),at(b,inner,low(b)),at(b,outer,low(b)),at(a,outer,low(a)),[0,-1,0],paint,mat.column);
  // Handrail on the wall.
  const h=outer-mid*.075,r=(t,d=0)=>at(t,h,nose(t)+.84);
  w.rod(r(.02),r(l-.1),.019,0xb4b6b6,mat.nickel,6);
  for(const t of [.2,l*.5,l-.3]){const p=r(t),q=at(t,outer,nose(t)+.79);w.rod([p[0],p[1]-.02,p[2]],q,.008,steel,mat.gloss,4)}
}

// Rails follow the edge of the well. [a, v, height of the floor] per corner.
function guard(w,points,start=true){
  for(const d of [.18,.47,.76,rail])for(let i=1;i<points.length;i++){
    const [p,q]=[points[i-1],points[i]].map(([a,v,y])=>[a,y+d,v]);
    w.rod(p,q,d===rail?.022:.012,steel,mat.gloss,d===rail?6:4)
  }
  for(let i=start?0:1;i<points.length;i++){
    const [a,v,y]=points[i],prior=points[i-1];
    w.box(a,y+rail*.5-.06,v,.036,rail+.1,.036,steel,mat.gloss,48);
    if(!prior)continue;
    const l=Math.hypot(a-prior[0],v-prior[1]),n=Math.ceil(l/1.25);
    for(let k=1;k<n;k++){
      const t=k/n,mix=j=>prior[j]+(points[i][j]-prior[j])*t;
      w.box(mix(0),mix(2)+rail*.5-.06,mix(1),.03,rail+.1,.03,steel,mat.gloss,48)
    }
  }
}

// A steel leaf with a long bar on both sides, drawn from its hinge. The
// floor-1 doors look the same. `sign` faces whoever comes from the hall.
function steelLeaf(m,way,h){
  const w=leaf-.012,u=way*w*.5;
  m.box(u,h*.5,0,w,h-.018,.045,0x2c3033,mat.gloss);
  for(const s of sides)m.side(0,0,s>0?0:pi,()=>{
    const x=u*s;
    m.box(x,1.62,.026,.167,.557,.008,0x525a60,mat.gloss,2);
    m.box(x,.138,.026,w-.02,.224,.008,C.steel,mat.nickel,2);
    m.box(x,.992,.062,w*.77,.054,.05,C.sheet,mat.nickel);
    if(s<0)m.letter('stairsTo',x,1.62,.0312)
  })
}

// Frame, threshold and the short passage through the wall.
function passage(m,w,mid,y,h,open){
  const l=mid-leaf,r=mid+leaf,z=line-.104,d=north-z,t=y+h;
  w.flat(l,z,r,north,y,0x8f8a80,mat.speckle);
  w.under(l,z,r,north,t,steel,mat.gloss);
  w.wall(l,north,l,z,y,t,steel,mat.gloss);
  w.wall(r,z,r,north,y,t,steel,mat.gloss);
  // Steel trim on both faces of the wall.
  for(const [v,s] of [[z-.012,1],[north+.012,2]]){
    for(const a of [l-.035,r+.035])w.box(a,y+(h+.035)*.5,v,.075,h+.035,.03,steel,mat.gloss,s|32);
    w.box(mid,t+.02,v,r-l+.145,.07,.03,steel,mat.gloss,s)
  }
  if(!open)return;
  for(const [a,way] of [[l+.03,1],[r-.03,-1]])
    m.at(w.x(a),y,line-.15,w.s.dir*way*half,()=>steelLeaf(m,w.s.dir*way,h))
}

function stairwell(m,s){
  m.section('stairs-'+s.letter,s.name);
  m.at(0,-storey,0,0,()=>{
    const w=new Well(m,s),[r1,r2,r3,r4]=runs(s),over=s.start+7*going;
    // Ground floor, as far as one can walk or look.
    for(const [a,v,b,z] of [[0,north,s.start,court[0]],[0,court[0],near,27.27],[near,court[0],far,court[1]]])
      w.flat(a,v,b,z,0,0x9b978d,mat.speckle);
    // Walls around the well. Each storey has its doors in the north wall.
    w.wall(0,south,0,north,0,roof);w.wall(end,north,end,south,0,roof);w.wall(end,south,0,south,0,roof);
    for(const [y,t,mid,h] of [[0,storey,s.down,doorHeight],[storey,2*storey,s.up,2.25],[2*storey,roof,s.up,2.25]]){
      w.wall(0,north,mid-leaf,north,y,t);w.wall(mid+leaf,north,end,north,y,t);
      w.wall(mid-leaf,north,mid+leaf,north,y+h,t)
    }
    passage(m,w,s.down,0,doorHeight,false);
    passage(m,w,s.up,storey,2.25,true);
    // Floor 3 begins behind this door.
    passage(m,w,s.up,2*storey,2.25,false);
    for(const k of sides)m.at(w.x(s.up+k*leaf),2*storey,north-.12,0,()=>steelLeaf(m,-k*s.dir,2.25));
    w.under(0,north,end,south,roof,0xdedbd0);
    for(const turn of [0,1]){
      const y=turn*storey;
      flight(w,r1,y,court[0],north,turn);flight(w,r2,y,far,end,turn);
      flight(w,r3,y,court[1],south,turn);flight(w,r4,y,near,0,turn);
      const a=y+7*riser,b=y+14*riser,c=y+22*riser,d=y+storey;
      // Landings at the corners, then the long one by the doors.
      const plates=[[over,north,end,court[0],a],[far,court[0],end,r2.from,a],
        [far,r2.from+7*going,end,court[1],b],[r3.from,court[1],end,south,b],
        [0,court[1],r3.from-8*going,south,c],[0,r4.from,near,court[1],c],
        [0,north,turn?s.start+.6:s.start,court[0],d],[0,court[0],near,r4.from-6*going,d]];
      for(const [l,n,r,z,h] of plates){
        w.flat(l,n,r,z,h,step,mat.speckle);
        // Under the first turn only the landing of floor 2 is open.
        if(turn||h===d)w.under(l,n,r,z,h-deck)
      }
      // Edges of the landings along the well.
      const curb=(p,q,h)=>w.box((p[0]+q[0])*.5,h-deck*.5+.03,(p[1]+q[1])*.5,Math.abs(q[0]-p[0])+.06,deck+.06,Math.abs(q[1]-p[1])+.06,steel,mat.gloss);
      curb([over,court[0]],[far,court[0]],a);curb([far,court[0]],[far,r2.from],a);
      curb([far,r2.from+7*going],[far,court[1]],b);curb([far,court[1]],[r3.from,court[1]],b);
      curb([r3.from-8*going,court[1]],[near,court[1]],c);curb([near,court[1]],[near,r4.from],c);
      curb([near,r4.from-6*going],[near,court[0]],d);curb([near,court[0]],[turn?s.start+.6:s.start,court[0]],d);
      // Masonry fills the space under the first turn.
      if(!turn){
        // Nose line of a run, less the depth of its string.
        const low=(r,t)=>(r.base+t/going+1)*riser-.4;
        const fill=(q,p,h,g)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);w.quad([p[0],0,p[1]],[q[0],0,q[1]],[q[0],Math.max(0,h),q[1]],[p[0],Math.max(0,g),p[1]],block,mat.block,[0,0,l,0,l,Math.max(0,h),0,Math.max(0,g)])};
        const z0=court[0]+.01,z1=court[1]-.01,x0=near+.01,x1=far-.01,e=7*going;
        // The north run starts at the floor, so its wall is a wedge.
        fill([far,z0],[over,z0],a-deck+.05,a-deck+.05);fill([over,z0],[s.start,z0],low(r1,e)+.05,.02);
        fill([x1,r2.from],[x1,court[0]],a-deck+.05,a-deck+.05);fill([x1,r2.from+e],[x1,r2.from],low(r2,e)+.05,low(r2,0)+.05);
        fill([x1,court[1]],[x1,r2.from+e],b-deck+.05,b-deck+.05);
        fill([r3.from,z1],[far,z1],b-deck+.05,b-deck+.05);fill([r3.from-8*going,z1],[r3.from,z1],low(r3,8*going)+.05,low(r3,0)+.05);
        fill([near,z1],[r3.from-8*going,z1],c-deck+.05,c-deck+.05);
        fill([x0,r4.from],[x0,court[1]],c-deck+.05,c-deck+.05);fill([x0,r4.from-6*going],[x0,r4.from],low(r4,6*going)+.05,low(r4,0)+.05);
        fill([0,r4.from-6*going],[x0,r4.from-6*going],d-deck+.02,d-deck+.02)
      }
      guard(w,[[s.start-.05,court[0],y],[s.start+7*going,court[0],a],[far,court[0],a],[far,r2.from,a],[far,r2.from+7*going,b],[far,court[1],b],
        [r3.from,court[1],b],[r3.from-8*going,court[1],c],[near,court[1],c],[near,r4.from,c],[near,r4.from-6*going,d],[near,court[0],d],[s.start+(turn?.55:-.05),court[0],d]],!turn)
      // Strip lights on the walls, one over each landing.
      for(const [x,v,h,i,j] of [[end-.05,24.6,a,-1,0],[end-.05,31.4,b,-1,0],[.05,31.4,c,1,0],[.05,24.9,d,1,0]]){
        const g=h+2.35;
        w.box(x,g,v,.1,.13,1.24,0xe6e4da,mat.gloss);
        w.box(x+i*.056,g-.005,v,.012,.1,1.2,0xfffcf3,mat.bulb);
        m.lamp(w.x(x+i*.13),g,v,5.6,0xfff6e6,.42,2,9,[i*s.dir*.72,-.69,j])
      }
    }
    // One more light where people come in from the first floor.
    w.box(.05,2.5,24.9,.1,.13,1.24,0xe6e4da,mat.gloss);w.box(.106,2.495,24.9,.012,.1,1.2,0xfffcf3,mat.bulb);
    m.lamp(w.x(.18),2.5,24.9,4.8,0xfff6e6,.42,2,8,[s.dir*.72,-.69,0]);
    // The top landing ends at the well.
    guard(w,[[s.start+.55,court[0],2*storey],[s.start+.55,north+.05,2*storey]]);
    // The gate before the steps to floor 3.
    const g=s.start+.06,y=storey;
    for(const v of [north+.04,(north+court[0])*.5,court[0]-.06])w.box(g,y+.92,v,.05,1.84,.05,steel,mat.gloss,32);
    for(const h of [.12,1.06,1.82])w.box(g,y+h,(north+court[0])*.5,.04,.045,court[0]-north-.1,steel,mat.gloss);
    for(let i=1;i<18;i++){
      const v=north+.04+i*(court[0]-north-.1)/18;
      if(i!==9)w.rod([g,y+.14,v],[g,y+1.8,v],.008,steel,mat.gloss,4)
    }
    m.at(w.x(g-.03),y+1.36,(north+court[0])*.5,s.dir>0?half:-half,()=>{
      m.box(0,0,0,.56,.3,.012,0xe9e6da,mat.gloss,2);m.letter('gate',0,0,.0066,0x26282b)
    });
    // Level numbers opposite the doors, as on the signs of the building.
    for(const [n,y] of [[1,0],[2,storey]])m.at(w.x(0),y+1.75,24.7,s.dir>0?half:-half,()=>{
      m.box(0,0,.012,.34,.34,.02,0x243349,mat.gloss,2);m.letter('level'+n,0,0,.0225)
    });
    for(const y of [0,storey])m.at(0,y-ceiling+2.86,0,0,()=>m.side(w.x(y?s.up:s.down),north+.11,0,()=>exitSign(m,0,0,0)))
  })
}
export const stairParts=stairs.map(s=>m=>stairwell(m,s));
