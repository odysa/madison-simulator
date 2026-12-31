// The body of a bus. The front axle runs on the line, the other axles are
// pulled along behind it, so a long bus cuts corners like a real one.
export const HALF=1.295;
// Metres: front axle to front bumper, wheelbase, last axle to rear bumper.
// A long bus bends `joint` behind the second axle; `tail` more to the third.
// `door` is the way from the front bumper to the middle of the front door.
export const vehicles={
  short:{length:12.19,front:2.13,base:7.62,joint:0,tail:0,rear:2.44,door:1.05},
  long:{length:18.55,front:2.22,base:5.82,joint:1.86,tail:5.58,rear:3.07,door:1}
};

// A bus passes another one that rests at its last stop. `win` is the part of
// its line, [from,to,away], where it drives `away` metres farther left.
const RAMP=15;
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
export const side=(win,s)=>win?win[2]*Math.min(
  ease((s-win[0])/RAMP),ease((win[1]-s)/RAMP)):0;

const box=()=>({x:0,z:0,dx:1,dz:0,half:0,width:HALF});
/** An empty body. kind: vehicles.short or vehicles.long. */
export function body(kind){
  return {kind,line:null,s:0,x:0,z:0,dx:1,dz:0,half:0,width:HALF,
    fx:0,fz:0,rx:0,rz:0,hx:0,hz:0,tx:0,tz:0,ex:1,ez:0,ox:0,oz:0,
    boxes:kind.tail?[box(),box()]:[box()],p:{x:0,z:0,dx:1,dz:0}}
}
function put(o,x,z,dx,dz,front,rear){
  const m=(front-rear)/2;
  o.x=x+dx*m;o.z=z+dz*m;o.dx=dx;o.dz=dz;o.half=(front+rear)/2
}
function settle(b){
  const k=b.kind,[a,c]=b.boxes;
  put(b,b.fx,b.fz,b.dx,b.dz,k.front,k.base+(k.tail?k.joint:k.rear));
  put(a,b.fx,b.fz,b.dx,b.dz,k.front,k.base+(k.tail?k.joint:k.rear));
  if(c)put(c,b.hx,b.hz,b.ex,b.ez,0,k.tail+k.rear)
}
function drag(b,s,win){
  const k=b.kind,p=b.line.at(s,b.p),q=side(win,s);
  const x=b.fx=p.x+p.dz*q+b.ox,z=b.fz=p.z-p.dx*q+b.oz;
  let u=x-b.rx,v=z-b.rz,l=Math.hypot(u,v)||1;u/=l;v/=l;
  b.rx=x-u*k.base;b.rz=z-v*k.base;b.dx=u;b.dz=v;b.s=s;
  if(!k.tail)return;
  b.hx=b.rx-u*k.joint;b.hz=b.rz-v*k.joint;
  u=b.hx-b.tx;v=b.hz-b.tz;l=Math.hypot(u,v)||1;u/=l;v/=l;
  b.tx=b.hx-u*k.tail;b.tz=b.hz-v*k.tail;b.ex=u;b.ez=v
}
/** Puts the front axle at metre s of the line, all axles as if it had
 *  driven there. */
export function place(b,line,s,win=null){
  const k=b.kind,from=Math.max(-48,s-34),p=line.at(from,b.p);
  const {dx,dz}=p,h=k.base+k.joint;
  b.line=line;b.ox=b.oz=0;
  b.rx=p.x-dx*k.base;b.rz=p.z-dz*k.base;
  b.tx=p.x-dx*(h+k.tail);b.tz=p.z-dz*(h+k.tail);
  for(let q=from;q<s;q++)drag(b,q,win);
  drag(b,s,win);settle(b);return b
}
/** Drives the front axle on to metre s. After a jump use place(). */
export function pull(b,s,win=null){
  if(b.ox||b.oz){
    const left=Math.max(0,1-Math.abs(s-b.s)/9);
    b.ox*=left;b.oz*=left;
    if(Math.abs(b.ox)+Math.abs(b.oz)<.004)b.ox=b.oz=0
  }
  drag(b,s,win);settle(b);return b
}
/** Goes on with the next trip from the same stop: keeps the bus where it
 *  stands and lets it glide onto the new line. */
export function join(b,line,s){
  const p=line.at(s,b.p),x=b.fx-p.x,z=b.fz-p.z;
  if(!b.line||Math.hypot(x,z)>8||p.dx*b.dx+p.dz*b.dz<.5)return place(b,line,s);
  b.line=line;b.s=s;b.ox=x;b.oz=z;return b
}
/** Whichever of the three fits: the call for every frame. */
export function follow(b,line,s,win=null){
  // a loop may begin again on the same line
  if(b.line!==line||s<b.s-60)join(b,line,s);
  return s<b.s-.05||s-b.s>4?place(b,line,s,win):pull(b,s,win)
}

/** Discs of 1.3 m along the body as x,z,x,z… Returns how many numbers. */
export function discs(b,out){
  const k=b.kind;let n=0;
  const row=(x,z,u,v,a,e)=>{
    const m=Math.ceil((a-e)/2.6);
    for(let i=0;i<=m;i++){
      const t=a+(e-a)*i/m;out[n++]=x+u*t;out[n++]=z+v*t
    }
  };
  if(k.tail){
    row(b.fx,b.fz,b.dx,b.dz,k.front-1.3,1.3-k.base-k.joint);
    row(b.hx,b.hz,b.ex,b.ez,-1.3,1.3-k.tail-k.rear)
  }else row(b.fx,b.fz,b.dx,b.dz,k.front-1.3,1.3-k.base-k.rear);
  return n
}
function into(a,b){
  const x=b.x-a.x,z=b.z-a.z;let best=1e9;
  const along=(o,u,v)=>o.half*Math.abs(o.dx*u+o.dz*v)+
    o.width*Math.abs(o.dx*v-o.dz*u);
  for(const o of [a,b])for(const [u,v] of [[o.dx,o.dz],[-o.dz,o.dx]])
    best=Math.min(best,along(a,u,v)+along(b,u,v)-Math.abs(x*u+z*v));
  return best
}
/** How deep two buses are in each other, in metres; below 0 they are apart. */
export function overlap(a,b){
  let most=-1e9;
  for(const p of a.boxes)for(const q of b.boxes)most=Math.max(most,into(p,q));
  return most
}

/** Where the wheels stand: out.axles = [{x,y,z,pitch,roll}] from front to
 *  back, out.bodies = the same for the middle of each box. pitch: up at the
 *  front, roll: up at the left, both as slopes. */
export function stand(b,world,upper,out={axles:[],bodies:[]}){
  const k=b.kind,{line,s}=b;
  // Every axle asks for itself whether it is on a bridge. East of x=1020
  // the ground of the map drops 4 m: keep the height of the edge.
  const axle=(i,x,z,u,v,at)=>{
    const a=out.axles[i]??={x:0,y:0,z:0,pitch:0,roll:0};
    const deck=line.raised(at)?upper(x,z):null;
    const level=(x,z)=>x>1020?world.floor(1020,z):
      deck===null?world.floor(x,z):upper(x,z)??deck;
    const l=level(x+v*1.05,z-u*1.05),r=level(x-v*1.05,z+u*1.05);
    a.x=x;a.z=z;a.y=(l+r)/2;a.roll=(l-r)/2.1;return a
  };
  const rest=(i,o,x,z,y,pitch,roll)=>{
    const a=out.bodies[i]??={x:0,y:0,z:0,pitch:0,roll:0};
    a.x=o.x;a.z=o.z;a.pitch=pitch;a.roll=roll;
    a.y=y+pitch*((o.x-x)*o.dx+(o.z-z)*o.dz)
  };
  const f=axle(0,b.fx,b.fz,b.dx,b.dz,s),r=axle(1,b.rx,b.rz,b.dx,b.dz,s-k.base);
  const up=f.pitch=r.pitch=(f.y-r.y)/k.base;
  rest(0,b.boxes[0],r.x,r.z,r.y,up,(f.roll+r.roll)/2);
  if(k.tail){
    const t=axle(2,b.tx,b.tz,b.ex,b.ez,s-k.base-k.joint-k.tail);
    t.pitch=(r.y-up*k.joint-t.y)/k.tail;
    rest(1,b.boxes[1],t.x,t.z,t.y,t.pitch,t.roll)
  }
  return out
}
