// Plays back a stored day. scripts/bus-plan.mjs has driven every bus of that
// day through all lights and stops; the file keeps a few points of each trip
// (second, metre, speed). Between two points the bus drives by one formula
// that the script and the game share.
import {vehicles} from './bus-chassis.js';
import {nativeKernels} from './walk-bridge.js';
export const STEP=.2;            // seconds between two steps of the script
const FAST=8,SLOWER=1.1,LATER=1.5;
const more=v=>v<FAST?1:.7;       // m/s2 when speeding up
/** The highest share of the speed limit in a stored drive. */
export const MOST=1.01;

// A changed leg needs one profile. Preserve the same per-metre speed
// lookup (including bends and bridge approaches), then solve in one pass.
// No retained view into shared memory, including after another line opens.
const failed=new WeakSet();
function profile(wasm,line,a,va,vb,time,n,h,need){
  if(!wasm?.drive_profile||failed.has(wasm)||n>16384||!(h>0)||!Number.isFinite(need)||
     !(time>0)||!Number.isFinite(time))return;
  try{
    // line.limit can lazily expand the route, growing the same memory.
    const first=line.limit(a);
    const ptr=wasm.drive_limits(n),memory=wasm.memory.buffer;
    const limits=new Float64Array(memory,ptr,n+1);
    limits[0]=first;
    for(let i=1;i<=n;i++)limits[i]=line.limit(a+i*h);
    if(memory!==wasm.memory.buffer)return;
    const out=wasm.drive_profile(va,vb,h,need,time,MOST);
    const values=new Float64Array(wasm.memory.buffer,out,2*(n+1)+1);
    const f=values.at(-1);
    if(!Number.isFinite(f))return;
    return {a,h,n,V:values.slice(0,n+1),T:values.slice(n+1,-1),f}
  }catch{failed.add(wasm)}
}

/** A drive from metre a with speed va to metre b with speed vb in exactly
 *  `time` seconds: one share c of the speed limit, found by halving, and
 *  never quicker up or down than a bus, unless the two ends ask for it. */
export function drive(line,a,va,b,vb,time,wasm=nativeKernels('bus')){
  const n=Math.max(4,Math.ceil(b-a)),h=(b-a)/n,need=(vb*vb-va*va)/(2*(b-a));
  const native=profile(wasm,line,a,va,vb,time,n,h,need);
  if(native)return native;
  const down=Math.max(SLOWER,-need),up=v=>Math.max(more(v),need);
  const V=new Float64Array(n+1),limit=new Float64Array(n+1);
  // most and least: what still fits to the speed at both ends
  const most=new Float64Array(n+1),least=new Float64Array(n+1);
  least[n]=vb;most[n]=vb*vb;
  for(let i=n-1;i>=0;i--){
    most[i]=most[i+1]+2*down*h;
    least[i]=Math.sqrt(Math.max(0,least[i+1]**2-2*up(least[i+1])*h))
  }
  const slow=Math.max(LATER,down);
  for(let i=0;i<=n;i++){
    limit[i]=line.limit(a+i*h);most[i]=Math.sqrt(most[i]);
    least[i]=Math.max(least[i],Math.sqrt(Math.max(0,va*va-2*slow*i*h)))
  }
  const run=c=>{
    let t=0;V[0]=va;
    for(let i=1;i<=n;i++){
      const v=V[i-1];
      V[i]=Math.min(most[i],Math.sqrt(v*v+2*up(v)*h),
        Math.max(c*limit[i],least[i]));
      t+=2*h/(v+V[i]||1e-3)
    }
    return t
  };
  let lo=.01,hi=MOST;
  for(let k=0;k<20;k++){const c=(lo+hi)/2;if(run(c)>time)lo=c;else hi=c}
  const f=time/run(hi),T=new Float64Array(n+1);
  for(let i=1;i<=n;i++)T[i]=T[i-1]+2*h/(V[i]+V[i-1]||1e-3)*f;
  return {a,h,n,V,T,f}
}
/** Metre and speed of a drive after t seconds. */
export function driven(d,t,out={}){
  const {T,V,h,f}=d;let a=0,b=d.n;
  while(b-a>1){const m=a+b>>1;if(T[m]<=t)a=m;else b=m}
  const all=T[b]-T[a],q=Math.max(0,Math.min(1,all?(t-T[a])/all:1));
  const v=V[a],w=V[b],sum=v+w;
  out.s=d.a+(a+(sum?(2*v*q+(w-v)*q*q)/sum:q))*h;
  out.v=sum>1e-3?(v+(w-v)*q)/Math.max(1,f):h/(all||1);return out
}

/** Reads a stored day: {kind, duties}. A duty is one bus; it drives its legs
 *  (trips) one after the other. */
export function readPlan(buffer,net){
  const bytes=new Uint8Array(buffer),cut=bytes.indexOf(10);
  const head=JSON.parse(new TextDecoder().decode(bytes.subarray(0,cut)));
  if(head.stamp!==net.stamp)throw Error('The stored day does not fit the bus lines.');
  let p=cut+1;
  const next=()=>{
    let n=0,k=1,b;do{b=bytes[p++];n+=(b&127)*k;k*=128}while(b>127);
    return n&1?-(n+1)/2:n/2
  };
  const {legs:count,points:total}=head;
  const t=new Float64Array(total),s=new Float32Array(total),v=new Float32Array(total);
  const open=new Uint8Array(total),duties=[],legs=[];let from=0,id=0;
  for(let i=0;i<count;i++){
    const same=next(),long=next(),r=next(),first=next(),n=next();
    const run=net.runs[r]??net.empty[r-net.runs.length];
    if(!same)duties.push({id:id++,kind:vehicles[long?'long':'short'],long:!!long,legs:[]});
    const duty=duties.at(-1),wins=[];
    for(let k=next();k--;){
      const a=next()/10;wins.push([a,a+next()/10,next()/10])
    }
    const leg={duty,n:duty.legs.length,run,line:run.line,wins,from,to:from+n,first,
      t,s,v,open,drive:null,at:-1};
    duty.legs.push(leg);legs.push(leg);from+=n
  }
  for(const l of legs){let k=l.first;for(let i=l.from;i<l.to;i++)t[i]=(k+=next())*STEP}
  for(const l of legs){let m=0;for(let i=l.from;i<l.to;i++)s[i]=(m+=next())/10}
  for(let i=0;i<total;i++){const c=next();open[i]=c<0?1:0;v[i]=c<0?0:c/10}
  // A bus that rests away from its stops keeps its doors shut.
  for(const l of legs){
    const {calls}=l.run;
    if(calls.length)for(let i=l.from;i<l.to;i++)
      if(open[i]&&calls.every(o=>Math.abs(o.s-s[i])>50))open[i]=0
  }
  for(const l of legs){l.begin=t[l.from];l.end=t[l.to-1]}
  for(const d of duties){
    d.begin=d.legs[0].begin;d.end=d.legs.at(-1).end;
    // the route that it drives for, also on its empty way there and home
    const named=d.legs.filter(l=>!l.run.empty);
    for(const l of d.legs)l.route=l.run.route||
      (l.n<named[0].n?named[0]:named.at(-1)).run.route
  }
  return {kind:head.kind,duties}
}
const find=(list,from,to,second)=>{
  let a=from,b=to-1;
  while(b-a>1){const m=a+b>>1;if(list[m]<=second)a=m;else b=m}return a
};
const legAt=(duty,second)=>{
  if(second<duty.begin||second>duty.end)return null;
  let leg=duty.legs[0];
  for(const l of duty.legs)if(l.begin<=second)leg=l;else break;return leg
};
/** Where a bus is at a second of the day, or null when it is not out. Doors:
 *  0 shut to 1 open. since, until: when it stands, the seconds between which
 *  it does so. */
export function at(duty,second,out={}){
  const leg=legAt(duty,second);if(!leg)return null;
  const {t,s,v,open,line}=leg,i=find(t,leg.from,leg.to,second),j=i+1<leg.to?i+1:i;
  out.leg=leg;out.run=leg.run;out.line=line;out.doors=0;out.since=out.until=0;
  if(s[i]===s[j]){
    out.s=s[i];out.v=0;out.stands=true;
    let a=i,b=j;while(a>leg.from&&s[a-1]===s[i])a--;while(b<leg.to-1&&s[b+1]===s[i])b++;
    out.since=t[a];out.until=t[b];
    if(open[i]){
      a=i;b=j;while(a>leg.from&&open[a-1])a--;while(b<leg.to-1&&open[b])b++;
      out.doors=Math.max(0,Math.min(1,(second-t[a])/1.4,(t[b]-second)/1.4))
    }
  }else{
    if(leg.at!==i){leg.drive=drive(line,s[i],v[i],s[j],v[j],t[j]-t[i]);leg.at=i}
    driven(leg.drive,Math.max(0,second-t[i]),out);out.stands=false
  }
  out.win=null;for(const w of leg.wins)if(out.s>=w[0]&&out.s<=w[1])out.win=w;
  return out
}
/** About where it is, to a few metres, without unfolding its line. */
export function roughly(duty,second,out={}){
  const leg=legAt(duty,second);if(!leg)return null;
  const {t,s}=leg,i=find(t,leg.from,leg.to,second),j=i+1<leg.to?i+1:i;
  out.leg=leg;out.line=leg.line;
  out.s=s[i]+(s[j]-s[i])*Math.min(1,(second-t[i])/(t[j]-t[i]||1));
  return leg.line.rough(out.s,out)
}
