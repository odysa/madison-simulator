// How the buses near the visitor drive. A bus on time only follows the stored
// day. When somebody or something is in its way it stops, runs late and
// drives by itself, as the script did that made the day, until it has caught
// up. It is never ahead of the stored day.
import {body,follow,place,discs,side} from './bus-chassis.js';
import {clamp} from './geo.js';
import {PAD} from './bus-net.js';
import {at} from './bus-plan.js';
import {signalPhase} from './road-controls.js';

// m/s2: speeding up, slowing down, the hardest braking, and for a person
const FASTER=1.1,SLOWER=1.2,CALLED=1.6,HARD=3.4,HARDEST=6.5;
const NEAR=2.95;                 // two middles of buses keep this far apart
export const BEHIND=10;          // its way in steps of 2 m, from its tail on
const AHEAD=36,END=BEHIND+AHEAD;
const DOORS=1.3,BOARDING=6,FREE=1e9;
const CLEAR=/light|sign|stop|boarding|full/;

/** The stands with open doors of a trip: [{s, from, until}]. */
function stands(leg){
  if(leg.doors)return leg.doors;
  const {t,s,open}=leg,list=leg.doors=[];
  for(let i=leg.from;i<leg.to-1;i++){
    if(!open[i]||s[i+1]!==s[i])continue;
    const o=list.at(-1);
    if(o&&o.s===s[i])o.until=t[i+1];else list.push({s:s[i],from:t[i],until:t[i+1]})
  }
  // it leaves when it moves, not when the doors shut
  for(const o of list)for(let i=leg.from;i<leg.to;i++)
    if(s[i]===o.s)o.until=Math.max(o.until,t[i]);
  return list
}
/** When the stored bus leaves metre m of a trip. */
export function when(leg,m){
  const {t,s,from,to}=leg;let a=from,b=to-1;
  while(b-a>1){const k=a+b>>1;if(s[k]<=m+.05)a=k;else b=k}
  return t[a]+(t[b]-t[a])*clamp((m-s[a])/(s[b]-s[a]||1))
}

export class Bus{
  constructor(duty,second){
    Object.assign(this,body(duty.kind));
    this.duty=duty;this.id=duty.id;this.bus=true;this.plan={};
    this.speed=this.distance=this.late=this.door=this.braking=this.alpha=0;
    this.clear=0;                  // how far it may go but for others
    this.told=new Map();           // cars that let it go first, by lane
    this.hold=this.over=false;this.why='';
    this.disc=new Float32Array(20);this.way=new Float32Array(3*(END+1));
    this.toPlan(second)
  }
  /** Puts the bus where the stored day has it. False when it is not out. */
  toPlan(second){
    const p=at(this.duty,second,this.plan);this.loose=false;this.debt=this.slip=0;
    this.late=0;if(!p)return false;
    this.take(p.leg);this.speed=p.v;this.door=p.doors;
    // At the start of a trip it still stands as the trip before has left it.
    const {leg,line,s}=p,first=leg.s[leg.from],old=this.duty.legs[leg.n-1];
    if(!old||s>first+34)place(this,line,s,p.win);
    else{
      const end=old.s[old.to-1];
      place(this,old.line,end,old.wins.find(w=>end>=w[0]&&end<=w[1])??null);
      for(let q=first;q<s;q++)follow(this,line,q,this.win(q));
      follow(this,line,s,p.win)
    }
    this.look();return true
  }
  take(leg){
    this.leg=leg;this.run=leg.run;this.served=this.call=this.go=null;
    this.signed=this.stood=this.open=0
  }
  win(s){return this.leg.wins.find(w=>s>=w[0]&&s<=w[1])??null}
  // Its way as x, z and extra half width, from its tail to 72 m ahead, and
  // the room that its body fills.
  look(){
    const {line,way:W}=this,r=line.sweep(),N=line.count-1;
    const f=this.s+this.kind.front-2*BEHIND;
    let i=clamp(Math.round(f+PAD),0,N);this.off=clamp(f+PAD,0,N)-i;
    for(let k=0;k<=END;k++,i=Math.min(N,i+2)){
      W[k*3]=r.x[i];W[k*3+1]=r.z[i];W[k*3+2]=r.wide[i]
    }
    if(this.leg.wins.length)for(let k=0;k<=END;k++){
      const m=f+2*k,q=side(this.win(m),m);if(!q)continue;
      const e=Math.min(k,END-1)*3,u=W[e+3]-W[e],v=W[e+4]-W[e+1],l=Math.hypot(u,v)||1;
      W[k*3]+=v/l*q;W[k*3+1]-=u/l*q
    }
    // in a turn the front bumper swings out
    const swing=this.kind.front**2/16;
    for(let m=3;m<END*3;m+=3)W[m+2]+=swing*Math.abs(
      (W[m]-W[m-3])*(W[m+4]-W[m+1])-(W[m+1]-W[m-2])*(W[m+3]-W[m]));
    this.discs=discs(this,this.disc);
    this.gap=this.yield=this.person=FREE;this.lead=this.pace=0;this.by=this.to=null
  }
  /** How far ahead of the front bumper something stands in its way. */
  reach(x,z,room,far=END){
    const W=this.way;
    for(let k=BEHIND;k<far;k++){
      const m=k*3,u=(W[m+3]-W[m])/2,v=(W[m+4]-W[m+1])/2;
      const p=x-W[m],q=z-W[m+1],along=p*u+q*v,d=(k-BEHIND)*2+along-this.off;
      if(k===BEHIND&&d<-.2||!u&&!v)return FREE;
      if(along>-1&&along<=2&&Math.abs(q*u-p*v)<room+W[m+2])return Math.max(0,d);
      k+=Math.max(0,(Math.hypot(p,q)-room-4)/2|0)
    }
    return FREE
  }
  /** Is this place inside the bus? */
  holds({x,z},room=0){
    return this.boxes.some(o=>{
      const u=x-o.x,v=z-o.z;
      return Math.abs(u*o.dx+v*o.dz)<o.half+room&&Math.abs(v*o.dx-u*o.dz)<o.width+room
    })
  }
  /** Someone in the way, or about to step into it. Not who is in the bus. */
  meets(p){
    const v=this.speed,reach=6+v*v/(2*SLOWER),x=p.x-this.fx,z=p.z-this.fz;
    // nor who is on a bridge above it. A street may rise by 8 in 100.
    if(Math.abs(x)>reach+8||Math.abs(z)>reach+8||
      Math.abs(p.y-this.y)>2+.08*Math.hypot(x,z))return;
    if(this.holds(p)){
      // Just inside the front of a bus that has nearly stopped: stay there.
      if(v<1&&!this.ridden&&x*this.dx+z*this.dz>this.kind.front-1)this.person=0;
      return
    }
    const room=this.width+p.radius,far=Math.min(END,BEHIND+Math.ceil(reach/2)+2);
    // Many curbs are 1.6 m from the middle of the lane. Whoever stands still
    // there is only in the way of the bus itself.
    const still=!(p.vx**2+p.vz**2>.4);
    let d=this.reach(p.x,p.z,still?this.width+.35:room+.25,far);
    // Where they will be when the bus comes past, or while it still does:
    // a long bus in a turn needs its time.
    const long=v<5&&Math.hypot(x,z)<14?5:2;
    if(!still)for(let t=.5;t<=long;t+=.5){
      const e=this.reach(p.x+p.vx*t,p.z+p.vz*t,room,far);
      if(e<d&&e<v*(t+.7)+3&&e+this.kind.length>v*(t-.5))d=e
    }
    this.person=Math.min(this.person,d-p.radius-.9)
  }
  /** A car on its way. */
  follows(v){
    const x=v.x-this.fx,z=v.z-this.fz,{dx,dz}=this,room=this.width+v.width+.1;
    if(Math.abs(x)>70||Math.abs(z)>70)return;
    const along=x*dx+z*dz;
    // let one beside it go first when both come into the same lane
    if(v.speed>3&&along>-9&&along<4&&v.dx*dx+v.dz*dz>.7)for(const t of [.7,1.4]){
      const m=1.35+v.speed*t,e=this.reach(v.x+v.dx*m,v.z+v.dz*m,room);
      if(e<this.speed*t+3&&this.gap>1.7){this.gap=1.7;this.by=v;this.lead=v.speed-2.5}
    }
    for(const e of [-1.35,0,1.35]){
      const d=this.reach(v.x+v.dx*e,v.z+v.dz*e,room);if(d===FREE)continue;
      const g=Math.max(0,d-.95);if(g>=this.gap)continue;
      this.gap=g;this.by=v;this.lead=v.speed*clamp(v.dx*this.dx+v.dz*this.dz)*clamp(g/3)
    }
  }
}

const apart=(a,s,b,q)=>a.line.raised(s)!==b.line.raised(q);
/** Which of two buses waits for the other one. Only needed when one of them
 *  is late: the stored day has no such meeting. `wins` remembers who goes. */
export function meet(a,b,wins){
  const key=a.id*4096+b.id;
  const touch=(a,b)=>{
    let best=FREE,back=false,part=0;
    for(let j=0;j<b.discs;j+=2){
      const d=a.reach(b.disc[j],b.disc[j+1],a.thin>0?2.62:NEAR);
      if(d<best){best=d;part=j/(b.discs-2);back=b.kind.tail&&j>=8}
    }
    // the part of b that is ahead may still be on the bridge, or not yet
    if(best===FREE||apart(a,a.s+a.kind.front+best,
      b,b.s+b.kind.front-part*b.kind.length))return FREE;
    const g=Math.max(0,best-1.3);if(g>=a.gap)return best;
    const u=back?b.ex:b.dx,v=back?b.ez:b.dz,m=Math.min(END-1,BEHIND+(best/2|0))*3,W=a.way;
    a.gap=g;a.by=b;
    a.lead=b.speed*clamp(((W[m+3]-W[m])*u+(W[m+4]-W[m+1])*v)/2)*clamp(g/2.5);
    return best
  };
  const ga=touch(a,b),gb=touch(b,a);
  if(ga<FREE&&gb<FREE)return;              // face to face: see untie()
  // Two ways that cross or join. The way of a bus begins at its tail: that
  // part is not free yet, and in a turn the last axle still cuts the corner.
  const A=a.way,B=b.way;let ca=FREE,cb=FREE,ja=0,jb=0;
  for(let i=BEHIND-Math.ceil(a.kind.length/2);i<=END;i++)
    for(let j=BEHIND-Math.ceil(b.kind.length/2);j<=END;j++){
      const x=A[i*3]-B[j*3],z=A[i*3+1]-B[j*3+1],q=x*x+z*z;
      const r=NEAR+A[i*3+2]+B[j*3+2];
      if(q<r*r){if(i<ca){ca=i;ja=j}if(j<cb){cb=j;jb=i}}
      else if(q>400)j+=Math.min(8,(Math.sqrt(q)-r)/2-1|0)
    }
  const on=(o,i)=>o.s+o.kind.front+(i-BEHIND)*2;
  if(ca===FREE||apart(a,on(a,ca),b,on(b,ja))){wins.delete(key);return}
  const same=(i,j)=>{
    const m=Math.min(END-1,i)*3,n=Math.min(END-1,j)*3;
    return clamp(((A[m+3]-A[m])*(B[n+3]-B[n])+(A[m+4]-A[m+1])*(B[n+4]-B[n+1]))/4)
  };
  // straight behind the other one: keeping the distance is enough
  const sa=ja<BEHIND?same(ca,ja):0,sb=jb<BEHIND?same(jb,cb):0;
  if(sa>.94||sb>.94)return;
  ca=(ca-BEHIND)*2-2;cb=(cb-BEHIND)*2-2;
  // Who is in the shared part has the way; then who cannot stop any more;
  // then who is not held by a light or a stop; then who is there first.
  const inA=ca<-2,inB=cb<-2,ia=ca<a.speed**2/6+.3,ib=cb<b.speed**2/6+.3;
  if(inA&&inB&&(ga<FREE)===(gb<FREE))return;
  const ha=a.free<ca,hb=b.free<cb,won=wins.get(key);
  let win=inA!==inB?(inA?a:b):inA?(ga<FREE?b:a):ia!==ib?(ia?a:b):
    ha!==hb?(ha?b:a):won??(ca/Math.max(a.speed,2)<=cb/Math.max(b.speed,2)?a:b);
  const other=win===a?b:a;
  if(!inA&&!inB&&ia===ib&&win.stuck>5&&!(other.free<(other===a?ca:cb))&&win.by!==other)
    win=other;
  wins.set(key,win);
  const wait=(o,c,pace,to)=>{
    if(c<o.yield){o.yield=Math.max(0,c);o.pace=pace;o.to=to}
  };
  if(win===a)wait(b,cb,a.speed*sb,a);else wait(a,ca,b.speed*sa,b)
}
/** Buses that wait for each other in a ring would stand there for ever: one
 *  of them goes on, then with less room at the side. If that is not enough
 *  it leaves the street and starts again where the stored day has it. */
export function untie(b){
  const list=[];let o=b;
  while(o?.stuck>3&&!list.includes(o)){
    list.push(o);o=o.why==='meet'?o.to:/bus|full/.test(o.why)&&o.by?.bus?o.by:null
  }
  if(!(o?.stuck>3))return;
  const loop=list.slice(list.indexOf(o));
  if(loop[0]!==loop.reduce((a,q)=>q.id<a.id?q:a)||
    loop.some(q=>q.push>0||q.quit))return;
  const long=Math.min(...loop.map(q=>q.stuck)),met=loop.filter(q=>q.why==='meet');
  const win=(met.length&&long<16?met:loop).reduce((a,q)=>q.gap>a.gap?q:a);
  win.push=9;if(long>9)win.thin=9;if(long>22)win.quit=true
}

/** Moves one bus by dt. second: the time of the day after that step, phase:
 *  the clock of the signals, waiting: where the visitor stands still. */
export function drive(b,second,phase,dt,waiting){
  const plan=at(b.duty,second,b.plan),{kind}=b,v0=b.speed;
  let safe=FREE,hold=FREE,clear=FREE,why='';
  // Every reason to slow down gives its own safe speed; the lowest counts.
  const take=(d,reason,a=SLOWER,pace=0,lag=0)=>{
    d=Math.max(0,d);const c=a*(dt/2+lag),v=Math.sqrt(c*c+2*a*d+pace*pace)-c;
    if(v<safe){safe=v;why=reason}
    hold=Math.min(hold,d+pace*dt);
    if(CLEAR.test(reason))clear=Math.min(clear,d)
  };
  if(b.person<FREE)take(b.person,'person',1.6);
  if(b.gap<FREE)take(b.gap-1.7,b.by.bus?'bus':'car',1.5,b.lead,.4);
  // A standing bus does not start for a few metres only.
  if(b.yield<FREE&&!(b.push>0))take(v0<.1&&b.yield<9?0:b.yield,'meet',SLOWER,b.pace);
  for(const k of ['push','thin'])if(b[k]>0)b[k]-=dt;
  if(!plan&&!b.loose){b.over=true;return}
  call(b,plan,waiting);
  const same=plan&&plan.leg===b.leg,goal=same?plan.s-b.s:FREE;
  if(!b.loose){
    if(plan&&!same)b.take(plan.leg);           // the next trip begins
    const s=plan?.s-b.slip,ds=same?s-b.s:0;
    if(plan&&!b.call&&!(b.hold&&b.door>0)&&
      (!ds||plan.v<=safe+.05&&ds<=hold+.05)){
      b.slip=Math.max(0,b.slip-.25*dt);
      move(b,plan.s-b.slip,plan.v,dt,plan.win);
      b.clear=b.free=nextStand(plan)-b.s;door(b,plan.doors,dt);b.stuck=0;b.why='';b.late=0;
      b.open=plan.doors>0?second-plan.since:0;return
    }
    b.loose=true;
    // The stored bus has just left this stand or this stop sign: so may we.
    const at=o=>Math.abs(o.s-b.s)<.5&&second>=o.until-DOORS;
    b.served=b.hold?null:stands(b.leg).findLast(at)??null;b.stood=0;
    b.signed=plan.stands?0:b.leg.line.signs.find(s=>Math.abs(s-b.s-kind.front)<1);
    if(!same)follow(b,b.leg.line,plan.s)
  }
  // so does the next one when the bus before it stops for a person
  const {leg,line}=b,f=b.s+kind.front,urgent=why==='bus'?b.by.why:why;
  const least=v0-(urgent==='person'?HARDEST:HARD)*dt;
  if(same)take(goal-plan.v*dt,'plan',1,plan.v);
  // lights: decide once at amber; whoever cannot stop any more goes on
  const light=line.lights.find(o=>o.s>f);
  if(light){
    const d=light.s-f-.6,c=signalPhase(phase,light.axis);
    if(b.light!==light){b.light=light;b.go=null}
    if(d<2*AHEAD){
      if(c==='green')b.go=null;else b.go??=c==='amber'&&v0>1&&d<2.4*v0;
      const go=b.go&&(c==='amber'||v0>1&&d<v0*v0/6.4);
      if(c!=='green'&&!go)take(d,'light');
      // never enter a junction that cannot be left again
      else if(b.lead<.6&&b.gap<d+22+kind.length&&d>-.2)take(d,'full')
    }
  }
  const sign=line.signs.find(s=>s>f);
  if(sign!==undefined&&b.signed!==sign){
    const d=sign-f-.5;take(d,'sign');
    if(d<.6&&v0<.08){b.stood+=dt;if(b.stood>1.4){b.signed=sign;b.stood=0}}
  }
  // Does it drive on at the end, off the map or on another line?
  const last=leg.to-1,end=leg.s[last],goes=leg.v[last]>0,next=b.duty.legs[leg.n+1];
  if(!goes)take(end-b.s,'stop');
  b.free=hold;
  let o=stands(leg).find(o=>o.s>b.s-.12&&o!==b.served);
  if(b.call&&!(o?.s<b.call.s))o=b.call;
  let open=0;
  if(o){
    const d=o.s-b.s;take(d,'stop',o===b.call?CALLED:SLOWER);b.free=hold;
    // or a little before it, when somebody stands there in its way
    if((d<.12||d<7&&b.person<.3)&&v0<.06){
      take(0,'boarding');b.open+=dt;
      if(b.hold||b.open<BOARDING+DOORS||second<(o.until??0)-DOORS)open=1;
      else if(b.door<.02&&second>=(o.until??0)){
        if(o===b.call)b.call=null;else b.served=o;b.open=0
      }
    }
  }
  if(b.door>.02&&!open)take(0,'boarding');
  b.clear=clear;
  door(b,open,dt);
  const top=Math.min(line.limit(b.s),line.limit(b.s+v0*dt));
  let v=Math.max(0,least,Math.min(top,safe,v0+(v0>8?.7:FASTER)*dt));
  let ds=(v0+v)/2*dt;if(ds>hold)ds=Math.max(0,hold,(v0+Math.max(0,least))/2*dt);
  if(ds>goal){ds=Math.max(0,goal);v=Math.min(v,plan.v)}
  if(hold<.02&&v<.1&&v0<.3)v=0;
  b.why=v<top-.05?why:'';
  b.stuck=v<.1&&!/boarding|plan/.test(why)?b.stuck+dt:0;
  move(b,b.s+ds,v,dt,b.win(b.s+ds));
  if(b.s>=end-.12&&(goes||v<.06)){
    if(next){b.take(next);follow(b,next.line,next.s[next.from])}else b.over=true
  }
  // The stored bus waits here for the stand of its next trip: join it there.
  else if(next&&plan?.leg===next&&end-b.s<60){
    const p=next.line.at(plan.s),x=b.fx-p.x,z=b.fz-p.z;
    const on=x*p.dx+z*p.dz,near=on>-6&&on<.02&&Math.abs(z*p.dx-x*p.dz)<.1;
    if(near&&p.dx*b.dx+p.dz*b.dz>.99){b.take(next);follow(b,next.line,plan.s+on)}
  }
  b.late=Math.max(0,second-when(b.leg,b.s));
  if(why==='person'||b.call||b.hold)b.debt+=dt;
  const left=plan&&plan.leg===b.leg?plan.s-b.s:FREE;
  // Behind another bus it may rest half a metre before its place.
  if(!b.call&&!b.hold&&left<.5&&Math.abs(plan.v-b.speed)<.12&&
    (plan.v>0?left<.4:left<.05||why==='bus')){
    b.loose=false;b.slip=left;b.debt=0
  }
}
function move(b,s,v,dt,win){
  const {fx,fz}=b;
  if(dt){
    const brake=v<b.speed-.08*dt||v<.1?1:0;
    b.braking+=(brake-b.braking)*Math.min(1,dt*8)
  }
  follow(b,b.leg.line,s,win);b.speed=v;
  b.distance+=Math.min(2,Math.hypot(b.fx-fx,b.fz-fz))
}
const door=(b,open,dt)=>{b.door+=clamp(open-b.door,-dt/DOORS,dt/DOORS)};
// Where the stored bus stands next.
function nextStand({leg,s:m}){
  const {s,to}=leg;
  for(let i=leg.from;i<to-1;i++)if(s[i]===s[i+1]&&s[i]>=m)return s[i];
  return s[to-1]
}
// The sign of a stop stands beside the front bumper of a bus with open doors.
function waits({line,kind,y},{s,left},me){
  const p=line.at(s+kind.front-1),u=me.x-p.x,v=me.z-p.z;
  const aside=(v*p.dx-u*p.dz)*(left?-1:1);
  return Math.abs(u*p.dx+v*p.dz)<6&&aside>-1&&aside<9.5&&!(Math.abs(me.y-y)>6)
}
/** Metres that a bus needs to stop for somebody at a stop or on board. */
export const enough=b=>b.speed**2/(2*CALLED)+.5;
// Somebody waits at a stop which the stored bus passes, or the visitor on
// board has asked for it: stop there too.
function call(b,plan,me){
  const wants=o=>b.ridden?o===b.asked:me&&waits(b,o,me);
  if(b.call){if(!b.open&&!wants(b.call))b.call=null;return}
  if(!me&&!b.ridden||b.run.empty)return;
  const {leg,line,s}=b,far=s+enough(b),most=b.ridden?far+25:s+60;
  const o=line.stops.find(o=>o.s>=far&&o.s<most&&wants(o));
  if(!o||o.s>leg.s[leg.to-1]-1||stands(leg).some(q=>Math.abs(q.s-o.s)<30))return;
  b.call=o
}
