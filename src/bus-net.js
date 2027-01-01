// Where the buses of Madison drive and when: 36 one-way lines through the
// map and all printed trips. Made by scripts/bus-lines.mjs from the readable
// sources in scripts/bus/. A line is only unfolded when a bus comes near.
import {body,place,pull,vehicles} from './bus-chassis.js';
import {nativeKernels} from './walk-bridge.js';
export {vehicles};
export const PAD=50;       // straight metres added at both ends of a line
export const EDGE=22;      // buses come in and leave this far outside
export const MPH=.44704;
const SIDE=1.15,SLOW=1.05; // pull in a curve and braking in m/s2

/** Smooth line through a few nodes, one point a metre. */
export function spline(nodes){
  const n=nodes.length,t=[0],xz=[0,1];
  for(let i=1;i<n;i++)t.push(t[i-1]+
    Math.hypot(nodes[i][0]-nodes[i-1][0],nodes[i][1]-nodes[i-1][1]));
  const between=(i,k)=>(nodes[i+1][k]-nodes[i][k])/(t[i+1]-t[i]);
  const slope=nodes.map((_,i)=>{
    if(!i||i===n-1)return xz.map(k=>between(i?n-2:0,k));
    const h=t[i]-t[i-1],g=t[i+1]-t[i];
    return xz.map(k=>(between(i-1,k)*g+between(i,k)*h)/(h+g))
  });
  const fine=[nodes[0]],run=[0];
  for(let i=1;i<n;i++){
    const h=t[i]-t[i-1],parts=Math.max(1,Math.ceil(h/.5));
    for(let j=1;j<=parts;j++){
      const u=j/parts,v=1-u,p=fine.at(-1);
      const a=v*v*(1+2*u),b=u*v*v*h,c=u*u*(3-2*u),d=-u*u*v*h;
      const q=xz.map(k=>a*nodes[i-1][k]+b*slope[i-1][k]+c*nodes[i][k]+d*slope[i][k]);
      fine.push(q);run.push(run.at(-1)+Math.hypot(q[0]-p[0],q[1]-p[1]))
    }
  }
  const length=run.at(-1),count=Math.floor(length)+1;
  const x=new Float32Array(count),z=new Float32Array(count);
  for(let s=0,j=1;s<count;s++){
    while(j<fine.length-1&&run[j]<s)j++;
    const f=Math.min(1,(s-run[j-1])/(run[j]-run[j-1]||1)),[a,b]=[fine[j-1],fine[j]];
    x[s]=a[0]+f*(b[0]-a[0]);z[s]=a[1]+f*(b[1]-a[1])
  }
  return {x,z,length}
}

// Only the newly unfolded line is copied. The rest of the service day,
// including the live timetable and dwell decisions, stays in JS.
const failed=new WeakSet();
function unfold(line,nodes,wasm){
  const {speeds}=line.data;
  if(failed.has(wasm)||!speeds.length||speeds.length%2)return;
  try{
    const pos=wasm.bus_points(nodes.length),limits=wasm.bus_speeds(speeds.length/2);
    const points=new Float64Array(wasm.memory.buffer,pos,nodes.length*2);
    for(let i=0;i<nodes.length;i++){
      points[i*2]=nodes[i][0];points[i*2+1]=nodes[i][1]
    }
    new Float64Array(wasm.memory.buffer,limits,speeds.length).set(speeds);
    const count=wasm.bus_spline(PAD);
    if(count<2*PAD+5)return;
    const x=wasm.bus_x(),z=wasm.bus_z();
    const field=ptr=>new Float32Array(wasm.memory.buffer,ptr,count);
    line.extend(field(x),field(z),count-2*PAD);
    const cap=wasm.bus_limits(PAD,Math.round(line.kind.base),MPH,SIDE,SLOW);
    return {count,x:field(x).slice(),z:field(z).slice(),cap:field(cap).slice()}
  }catch{failed.add(wasm)}
}

const KIND=['stop','rapid','busy','terminal'];
export class Line{
  constructor(d,i,stops){
    this.i=i;this.key=d.key;this.route=d.route;this.long=!!d.long;
    this.kind=vehicles[d.long?'long':'short'];this.data=d;
    this.length=d.length;this.lead=d.lead??0;
    this.box=d.box;        // x0,z0,x1,z1 around everything, 20 m wider
    this.stops=d.stops.map(([n,s,kind,left])=>
      ({s,stop:stops[n],kind:KIND[kind],left:!!left}));
    this.lights=d.lights.map(([s,ns,own])=>({s,axis:ns?'NS':'EW',own:!!own}));
    this.signs=d.signs;this.deck=d.deck
  }
  /** Can any part of this line be within r metres of a place? */
  near(x,z,r=0){
    const [a,b,c,d]=this.box;return x>a-r&&x<c+r&&z>b-r&&z<d+r
  }
  nodes(){
    if(this.node)return this.node;
    const l=[];let a=0,b=0;
    for(let i=0;i<this.data.way.length;i+=2)
      l.push([(a+=this.data.way[i])*.05,(b+=this.data.way[i+1])*.05]);
    const run=new Float32Array(l.length);
    for(let i=1;i<l.length;i++)run[i]=run[i-1]+
      Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]);
    for(let i=0;i<l.length;i++)run[i]*=this.length/run.at(-1);
    return this.node={l,run}
  }
  /** About where metre s is, a few metres off. Cheap: nothing is unfolded. */
  rough(s,out={}){
    const {l,run}=this.nodes();let a=0,b=run.length-1;
    while(b-a>1){const m=a+b>>1;if(run[m]<=s)a=m;else b=m}
    const f=(s-run[a])/(run[b]-run[a]||1);
    out.x=l[a][0]+f*(l[b][0]-l[a][0]);out.z=l[a][1]+f*(l[b][1]-l[a][1]);
    return out
  }
  /** Unfolds the line: a point and the highest speed for every metre. */
  open(wasm){
    if(this.x)return this;
    if(wasm===undefined)wasm=nativeKernels('bus');
    const nodes=this.nodes().l;
    if(wasm){
      const route=unfold(this,nodes,wasm);
      if(route)return Object.assign(this,route)
    }
    const {x,z}=spline(nodes),n=x.length,N=n+2*PAD;
    const X=new Float32Array(N),Z=new Float32Array(N);
    X.set(x,PAD);Z.set(z,PAD);
    this.extend(X,Z,n);
    // the street, the curve, and what the bus can still slow down from
    const {speeds}=this.data,most=new Float32Array(N);
    for(let i=0,j=0;i<N;i++){
      while(j+2<speeds.length&&speeds[j+2]<=i-PAD)j+=2;
      const p=Math.max(4,Math.min(N-5,i));
      const e=X[p]-X[p-4],f=Z[p]-Z[p-4],g=X[p+4]-X[p],h=Z[p+4]-Z[p];
      const bend=2*Math.abs(e*h-f*g)/
        (Math.hypot(e,f)*Math.hypot(g,h)*Math.hypot(e+g,f+h)||1);
      most[i]=Math.min(speeds[j+1]*MPH,Math.sqrt(SIDE/Math.max(bend,1e-4)))
    }
    // the rear axle is still in the curve when the front has left it
    const hold=Math.round(this.kind.base),cap=new Float32Array(N);
    for(let i=0;i<N;i++){
      cap[i]=most[i];
      for(let q=Math.max(0,i-hold);q<i;q++)cap[i]=Math.min(cap[i],most[q]*1.25)
    }
    for(let i=N-2;i>=0;i--)
      cap[i]=Math.min(cap[i],Math.sqrt(cap[i+1]**2+2*SLOW));
    this.cap=cap;this.count=N;this.z=Z;this.x=X;return this
  }
  extend(X,Z,n){
    for(const [end,back,step] of [[0,3,-1],[n-1,n-4,1]]){
      const k=PAD+end,j=PAD+back;
      const u=X[k]-X[j],v=Z[k]-Z[j],l=Math.hypot(u,v);
      for(let i=1;i<=PAD;i++){
        X[k+i*step]=X[k]+u/l*i;Z[k+i*step]=Z[k]+v/l*i
      }
    }
    this.close(X,Z,n)
  }
  /** A loop goes on as it began, not straight ahead into the grass. */
  close(X,Z,n){
    const a=PAD,b=PAD+n-1,x=X[b]-X[a],z=Z[b]-Z[a];if(Math.hypot(x,z)>8)return;
    const u=X[a+4]-X[a],v=Z[a+4]-Z[a],k=Math.round((x*u+z*v)/Math.hypot(u,v));
    const e=X[b]-X[a+k],f=Z[b]-Z[a+k];
    for(let i=1;i<=PAD;i++){
      const m=Math.max(0,1-i/12);
      X[b+i]=X[a+k+i]+e*m;Z[b+i]=Z[a+k+i]+f*m;
      X[a-i]=X[b-k-i]-e*m;Z[a-i]=Z[b-k-i]-f*m
    }
  }
  index(s){return Math.max(0,Math.min(this.count-1.001,s+PAD))}
  /** Place and direction of metre s, from -50 to length+50. */
  at(s,out={}){
    if(!this.x)this.open();
    const {x,z}=this,p=this.index(s),i=p|0,f=p-i;
    const a=Math.max(0,i-1),b=Math.min(this.count-1,i+2);
    const u=x[b]-x[a],v=z[b]-z[a],l=Math.hypot(u,v)||1;
    out.x=x[i]+f*(x[i+1]-x[i]);out.z=z[i]+f*(z[i+1]-z[i]);
    out.dx=u/l;out.dz=v/l;return out
  }
  /** Highest speed there in m/s. */
  limit(s){
    if(!this.x)this.open();
    const p=this.index(s),i=p|0;
    return this.cap[i]+(p-i)*(this.cap[i+1]-this.cap[i])
  }
  /** Is this part on a bridge? */
  raised(s){
    for(let i=0;i<this.deck.length;i+=2)
      if(s>=this.deck[i]&&s<=this.deck[i+1])return true;
    return false
  }
  /** The room the whole bus needs when its front axle passes: for every metre
   *  (index s+50) the middle x, z and `wide`, metres more than half a bus. */
  sweep(){
    if(this.room)return this.room;
    this.open();
    const {x:X,z:Z,count:N,kind:k}=this,off=new Float32Array(N);
    const x=X.slice(),z=Z.slice(),wide=new Float32Array(N),b=body(k);
    const note=(px,pz,i)=>{
      let best=1e9,j=i;
      for(let q=Math.max(1,i-7);q<=Math.min(N-2,i+7);q++){
        const e=(X[q]-px)**2+(Z[q]-pz)**2;if(e<best){best=e;j=q}
      }
      const u=X[j+1]-X[j-1],v=Z[j+1]-Z[j-1],l=Math.hypot(u,v)||1;
      const o=((pz-Z[j])*u-(px-X[j])*v)/l;
      if(Math.abs(o)>Math.abs(off[j]))off[j]=o
    };
    place(b,this,36-PAD);
    for(let i=37;i<N-1;i++){
      pull(b,i-PAD);note(b.rx,b.rz,Math.round(i-k.base));
      if(!k.tail)continue;
      note(b.hx,b.hz,Math.round(i-k.base-k.joint));
      note(b.tx,b.tz,Math.max(2,Math.round(i-k.base-k.joint-k.tail)))
    }
    for(let i=2;i<N-2;i++){
      let o=0;for(let q=i-2;q<=i+2;q++)if(Math.abs(off[q])>Math.abs(o))o=off[q];
      if(Math.abs(o)<.05)continue;
      const u=X[i+1]-X[i-1],v=Z[i+1]-Z[i-1],l=Math.hypot(u,v)||1;
      x[i]-=v/l*o/2;z[i]+=u/l*o/2;wide[i]=Math.abs(o)/2
    }
    return this.room={x,z,wide}
  }
}

/** One printed trip through the map. s: metres of its printed points on the
 *  line, below 0 or beyond the end when the point is outside the map.
 *  minute: their printed minutes, counted from the midnight before noon.
 *  stop: the stop there, or null outside. */
class Run{
  constructor(line,g,first,sign){
    this.line=line;this.route=line.route;[this.label,this.text]=sign;
    this.days=g.days;this.s=g.s;this.minute=g.minute.map(m=>m+first);
    this.stop=g.stop;[this.before,this.after]=g.routes;
    this.enters=g.s[0]<0;this.leaves=!!g.on||g.s.at(-1)>line.length
  }
  /** Its stops on the map, in order. */
  get calls(){
    return this.on??=this.line.stops.filter(o=>o.s>this.s[0]-.3&&o.s<this.s.at(-1)+.3)
  }
}
/** A bus without a sign on its way to its first trip or home from its last
 *  one. It stops nowhere and nobody can get on. */
class Empty{
  constructor(line,id){
    this.line=line;this.id=id;this.route=this.label=this.text='';
    this.before=this.after='';this.days=0;this.s=[];this.minute=[];
    this.stop=this.calls=[];this.empty=this.enters=this.leaves=true
  }
}
/** Lines, trips and stops. `times` may be missing: then there are no runs. */
export function network(lines,times=null){
  const stops=lines.stops.map(([id,name,x,z,dx,dz],i)=>
    ({i,id,name,x,z,dx,dz,routes:[],calls:[]}));
  const net={stops,stop:new Map(stops.map(o=>[o.id,o])),runs:[],
    lines:lines.lines.map((d,i)=>new Line(
      'as' in d?{...lines.lines[d.as],...d}:d,i,stops)),
    calendar:times?.calendar,valid:times?.valid,stamp:times?.stamp};
  for(const line of net.lines)line.stops.forEach((o,n)=>{
    o.stop.calls.push({line,n,s:o.s});
    if(!o.stop.routes.includes(line.route))o.stop.routes.push(line.route)
  });
  for(const g of times?.runs??[]){
    const line=net.lines[g.line];let first=0;
    g.stop=g.s.map(s=>line.stops.find(o=>Math.abs(o.s-s)<.2)?.stop??null);
    for(const d of g.first)
      net.runs.push(new Run(line,g,first+=d,times.signs[g.sign]))
  }
  net.runs.sort((a,b)=>a.minute[0]-b.minute[0]||a.line.i-b.line.i);
  net.runs.forEach((r,i)=>r.id=i);
  net.empty=net.lines.map((l,i)=>new Empty(l,net.runs.length+i));return net
}

const bits={class:1,friday:2,saturday:4,sunday:8,break:16,
  'break-saturday':32,'break-sunday':64,holiday:128};
/** The printed trips of a kind of day. On January 18 the City's routes run as
 *  on Saturday, Route D west with rows of its own, Route 80 as in a UW break
 *  until midnight, 81 to 84 not. */
export const runsOf=(net,kind)=>net.runs.filter(kind==='holiday'?
  r=>r.route==='80'?r.days&bits.break&&r.minute[0]<1440:
    r.days&(r.line.key==='D west'?bits.holiday:bits.saturday)&&!/^8/.test(r.route):
  r=>r.days&bits[kind]);
