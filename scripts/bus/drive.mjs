// Drives all buses of a day in steps of 0.2 s: they keep the printed times
// and still wait at lights, stop signs, stops and for each other.
import {body,place,pull,join,discs,side,vehicles} from '../../src/bus-chassis.js';
import {PAD} from '../../src/bus-net.js';
import {STEP} from '../../src/bus-plan.js';
import {signalPhase} from '../../src/road-controls.js';
import {duties,DWELL,FLOW} from './duties.mjs';
export {STEP};
// m/s2: speeding up, slowing down, the hardest braking
const FASTER=1,SLOWER=1.1,HARD=3.4;
const NEAR=2.95;                 // two middles of buses keep this far apart
const LOOK=84,LAST=LOOK/2;       // the way ahead in metres and in steps of 2
const BEHIND=10,END=BEHIND+LAST; // and the way behind the front bumper
const DOORS=1.4;
const AWAY=3.2;                  // metres between two buses side by side
// Where a bus with time to rest moves up, so that others find room behind.
const BAYS={'0269':32,'2082':36,'2916':32,'2091':45,'2076':32,'2576':32};
const FREE=1e9;

class Bus{
  constructor(duty){
    Object.assign(this,body(vehicles[duty.long?'long':'short']));
    this.duty=duty;this.id=duty.id;this.v=0;this.dwell=-1;this.waiting=true;
    this.disc=new Float32Array(20);this.way=new Float32Array(3*(END+1));
    this.ahead=this.way.subarray(3*BEHIND);this.stuck=0;this.take(0)
  }
  take(n){
    const t=this.trip=this.duty.trips[n],{line}=t;this.n=n;this.win=null;
    this.stops=t.stops??line.stops.filter(o=>o.s>=t.from-.5&&o.s<=t.to+.5);
    this.last=t.run.leaves&&!t.stops?.length?-1:this.stops.length-1;
    this.aim(line,t.from);
    this.stop=0
  }
  // the next light and stop sign from here on
  aim(line,s){
    const f=s+this.kind.front,next=(l,at)=>{
      const i=l.findIndex(o=>at(o)>f);return i<0?l.length:i
    };
    this.light=next(line.lights,o=>o.s);this.sign=next(line.signs,o=>o);
    this.stood=0;this.run=null
  }
}
// The way of a bus as x, z and extra half width, every 2 m.
function way(b){
  const r=b.line.sweep(),N=b.line.count-1,f=b.s+b.kind.front-2*BEHIND,W=b.way;
  let i=Math.max(0,Math.min(N,Math.round(f+PAD)));
  for(let k=0;k<=END;k++){
    W[k*3]=r.x[i];W[k*3+1]=r.z[i];W[k*3+2]=r.wide[i];i=Math.min(N,i+2)
  }
  if(!b.win)return;
  for(let k=0;k<=END;k++){
    const q=side(b.win,Math.round(f)+2*k);if(!q)continue;
    const m=Math.min(k,END-1)*3,u=W[m+3]-W[m],v=W[m+4]-W[m+1],l=Math.hypot(u,v)||1;
    W[k*3]+=v/l*q;W[k*3+1]-=u/l*q
  }
}

export class Fleet{
  /** on: functions called for {depart, arrive, light, vanish, knot, step}.
   *  holds: [{bus, after, wait}], extra seconds at a stop. */
  constructor(net,kind,{on={},holds=[]}={}){
    this.duties=duties(net,kind);this.buses=[];this.next=0;this.wins=new Map();
    this.on=on;this.holds=holds.map(h=>({...h}))
  }
  /** The same moment once more, to try something else from here on. */
  copy(){
    const twin=new Map(),duty=new Map(this.duties.map(d=>[d,{...d,trips:[...d.trips]}]));
    const f=Object.assign(Object.create(Fleet.prototype),this);
    f.duties=[...duty.values()];f.holds=this.holds.map(h=>({...h}));
    for(const b of this.buses){
      const c=Object.assign(Object.create(Bus.prototype),b);twin.set(b,c);
      c.duty=duty.get(b.duty);c.disc=b.disc.slice();c.way=b.way.slice();
      c.ahead=c.way.subarray(3*BEHIND);c.p={...b.p};c.boxes=b.boxes.map(o=>({...o}))
    }
    f.buses=[...twin.values()];
    for(const c of f.buses){c.by=twin.get(c.by)??null;c.to=twin.get(c.to)??null}
    f.wins=new Map([...this.wins].filter(([,b])=>twin.has(b)).map(([k,b])=>[k,twin.get(b)]));
    return f
  }
  step(k){
    const t=k*STEP,{buses,on}=this;
    while(this.next<this.duties.length&&this.duties[this.next].begin<=t)
      buses.push(new Bus(this.duties[this.next++]));
    for(const b of buses)if(b.waiting)this.enter(b);
    const here=buses.filter(b=>!b.waiting);
    for(const b of here){
      // who rests: before its first departure, or about to with time left
      const next=b.stop===b.last&&b.duty.trips[b.n+1];
      b.still=b.dwell>=0&&!!b.first&&b.due-t>30;
      b.resting=b.still||!!next&&next.t[0]-t>75&&b.stops[b.stop].s-b.s<60;
      b.discs=discs(b,b.disc);way(b);
      b.yield=FREE;b.pace=0;b.gap=FREE;b.lead=0;b.by=null
    }
    for(let i=0;i<here.length;i++)for(let j=i+1;j<here.length;j++){
      const a=here[i],b=here[j],x=a.x-b.x,z=a.z-b.z;
      if(x*x+z*z<19600)this.meet(a,b,t)
    }
    for(const b of here)this.drive(b,t);
    for(const b of here)if(b.stuck>3)this.ring(b,t);
    if(buses.some(b=>b.gone))this.buses=buses.filter(b=>!b.gone);
    on.step?.(this.buses,k)
  }
  // Come in where the start of the line is free, at an inside stop also
  // behind the buses that stand there.
  enter(b){
    const {trip,duty}=b,edge=trip.run.enters;
    for(const back of edge?[0]:duty.long?[0,20,40]:[0,14,28,40]){
      const s=trip.from-back;if(s<-46)break;
      place(b,trip.line,s);const n=discs(b,b.disc);
      const free=this.buses.every(o=>{
        if(o===b||o.waiting||o.gone||Math.hypot(o.x-b.x,o.z-b.z)>50)return true;
        const m=discs(o,o.disc),near=edge?9:3.6;
        for(let i=0;i<n;i+=2)for(let j=0;j<m;j+=2)
          if(Math.hypot(b.disc[i]-o.disc[j],b.disc[i+1]-o.disc[j+1])<near)return false;
        return true
      });
      if(!free)continue;
      b.waiting=false;b.v=edge?b.line.limit(s)*.7:0;b.aim(b.line,s);
      if(!edge)b.first=true;return
    }
  }
  // One bus is on a bridge and the other one below it.
  apart(a,s,b,q){return a.line.raised(s)!==b.line.raised(q)}
  // Where does the way of one bus touch the other bus?
  touch(a,b,near){
    const {ahead:W}=a,n=b.discs,d=b.disc;let best=FREE,lead=0;
    for(let j=0;j<n;j+=2)for(let i=0;i<=LAST;i++){
      const x=d[j]-W[i*3],z=d[j+1]-W[i*3+1],r=near+W[i*3+2],q=x*x+z*z;
      if(q>r*r){if(q>400)i+=Math.min(8,(Math.sqrt(q)-r)/2-1|0);continue}
      const e=i<LAST?i:i-1,u=(W[e*3+3]-W[e*3])*.5,v=(W[e*3+4]-W[e*3+1])*.5;
      const along=x*u+z*v;
      if(i===0&&along<.2)break;           // beside or behind the front
      const g=i*2+along-1.3,back=b.kind.tail&&j>=8;
      if(g<best){
        best=g;lead=Math.max(0,b.v*((back?b.ex:b.dx)*u+(back?b.ez:b.dz)*v))*
          Math.max(0,Math.min(1,g/2.5))
      }
      break
    }
    if(best<FREE&&this.apart(a,a.s+a.kind.front+best,b,b.s))best=FREE;
    this.lead=lead;return best
  }
  meet(a,b,t){
    const key=a.id*4096+b.id,near=b=>b.thin>t?2.62:NEAR;
    const ga=a.ghost>t?FREE:this.touch(a,b,near(a)),la=this.lead;
    const gb=b.ghost>t?FREE:this.touch(b,a,near(b)),lb=this.lead;
    if(ga<a.gap){a.gap=ga;a.lead=la;a.by=b}
    if(gb<b.gap){b.gap=gb;b.lead=lb;b.by=a}
    if(ga<FREE&&gb<FREE)return;            // face to face: see ring()
    // Two ways that cross or join. The way of a bus begins at its tail: that
    // part is not free yet, and in a turn the last axle still cuts the corner.
    let ca=FREE,cb=FREE,ja=0,jb=0;const A=a.way,B=b.way;
    for(let i=BEHIND-Math.ceil(a.kind.length/2);i<=END;i++)
      for(let j=BEHIND-Math.ceil(b.kind.length/2);j<=END;j++){
        const x=A[i*3]-B[j*3],z=A[i*3+1]-B[j*3+1],q=x*x+z*z;
        const r=NEAR+A[i*3+2]+B[j*3+2];
        if(q<r*r){if(i<ca){ca=i;ja=j}if(j<cb){cb=j;jb=i}}
        else if(q>400)j+=Math.min(8,(Math.sqrt(q)-r)/2-1|0)
      }
    const on=(o,i)=>o.s+o.kind.front+(i-BEHIND)*2;
    if(ca===FREE||this.apart(a,on(a,ca),b,on(b,ja))){this.wins.delete(key);return}
    const same=(i,j)=>{
      const m=Math.min(END-1,i)*3,n=Math.min(END-1,j)*3;
      return Math.max(0,((A[m+3]-A[m])*(B[n+3]-B[n])+(A[m+4]-A[m+1])*(B[n+4]-B[n+1]))/4)
    };
    // straight behind the other one: keeping the distance is enough
    const sa=ja<BEHIND?same(ca,ja):0,sb=jb<BEHIND?same(jb,cb):0;
    if(sa>.94||sb>.94)return;
    ca=(ca-BEHIND)*2-2;cb=(cb-BEHIND)*2-2;
    // Who is in the shared part has the way; then who cannot stop any more;
    // then who is not held by a light or a stop; then who is there first.
    const inA=ca<-2,inB=cb<-2,ia=ca<a.v*a.v/6+.3,ib=cb<b.v*b.v/6+.3;
    const ha=(a.free??FREE)<ca,hb=(b.free??FREE)<cb,won=this.wins.get(key);
    if(inA&&inB&&(ga<FREE)===(gb<FREE))return;
    let win=inA!==inB?(inA?a:b):inA?(ga<FREE?b:a):ia!==ib?(ia?a:b):
      ha!==hb?(ha?b:a):won??(ca/Math.max(a.v,2)<=cb/Math.max(b.v,2)?a:b);
    const other=win===a?b:a;
    if(!inA&&!inB&&ia===ib&&win.stuck>5&&!(other.free<(other===a?ca:cb))&&
      win.by!==other)win=other;
    this.wins.set(key,win);
    const wait=(o,c,pace,to)=>{
      if(c<o.yield){o.yield=Math.max(0,c);o.pace=pace;o.to=to}
    };
    if(win===a)wait(b,cb,a.v*sb,a);else wait(a,ca,b.v*sa,b)
  }
  // Buses that wait for each other in a ring would stand there for ever. One
  // of them goes on: first past the way of the others, then with less room
  // at the side, last through them. The check of the day refuses that.
  ring(b,t){
    const list=[];let o=b;
    while(o?.stuck>3&&!list.includes(o)){
      list.push(o);o=o.why==='meet'?o.to:/bus|full/.test(o.why)?o.by:null
    }
    if(!(o?.stuck>3))return;
    const loop=list.slice(list.indexOf(o));
    if(loop[0]!==loop.reduce((a,q)=>q.id<a.id?q:a))return;
    if(loop.some(q=>q.push>t||q.thin>t||q.ghost>t))return;
    const long=Math.min(...loop.map(q=>q.stuck)),room=q=>q.gap<FREE?q.gap:99;
    const far=l=>l.reduce((a,q)=>room(q)>room(a)?q:a);
    const meet=loop.filter(q=>q.why==='meet'),win=far(meet.length&&long<16?meet:loop);
    win.push=t+9;if(long>9)win.thin=t+9;
    if(long>22){win.ghost=t+7;this.on.knot?.(loop,win,t)}
  }
  // Who is at the stop first takes the next departure, or a bus that came in
  // the wrong order would block it.
  swap(b){
    const next=b.duty.trips[b.n+1];let best=null;if(next.run.empty)return;
    const first=o=>o.duty.trips[o.n+1];
    for(const o of this.buses){
      const q=o!==b&&!o.waiting&&!o.gone&&first(o);
      if(!q||o.kind!==b.kind||q.run.enters||q.turn!==next.turn||
        q.t[0]>=(best?first(best):next).t[0]-40)continue;
      const c=q.line.at(q.from),e=next.line.at(next.from);
      if(Math.hypot(c.x-e.x,c.z-e.z)<14&&c.dx*e.dx+c.dz*e.dz>.8)best=o
    }
    if(!best)return;
    const a=b.duty.trips.splice(b.n+1),c=best.duty.trips.splice(best.n+1);
    b.duty.trips.push(...c);best.duty.trips.push(...a)
  }
  // The part of its line where a bus drives to the left of resting ones, and
  // whether nobody comes towards it there.
  around(b,t){
    const p={};let from=FREE,to=-FREE,left=-FREE,moving=false;
    if(b.resting)return null;
    const nose=b.s+b.kind.front;
    for(const o of this.buses){
      if(o===b||o.waiting||o.gone||!o.resting||Math.hypot(o.x-b.x,o.z-b.z)>75||
        !o.still&&o.by===b)continue;
      if(!o.still)moving=true;
      for(let i=0;i<o.discs;i+=2)for(let e=0;e<70;e++){
        b.line.at(nose+e,p);const x=o.disc[i]-p.x,z=o.disc[i+1]-p.z;
        const l=x*p.dz-z*p.dx;
        if(Math.abs(x*p.dx+z*p.dz)>=.6||Math.abs(l)>=2.6)continue;
        left=Math.max(left,l);
        from=Math.min(from,nose+e-1.3);to=Math.max(to,nose+e+1.3);break
      }
    }
    if(from===FREE)return null;
    // no farther to the left than it must: Highland Avenue has a median
    const win=[from-b.kind.front-16.5,to+(b.kind.tail?24:20),
      Math.max(0,Math.min(3.7,left+AWAY))].map(v=>Math.round(v*10)/10);
    // its own next stop must not lie inside
    const o=b.stops[b.stop];
    if(o&&o.s>b.s+.5&&o.s<win[1]-15)return null;
    // stay far enough behind a bus that is about to rest, to get out later
    if(moving)return {win:[Math.max(b.s,win[0]),win[1]],free:false};
    if(b.s>win[0]+1.5){
      if(b.v>.3||from-nose<13)return null;
      win[0]=Math.floor(b.s*10)/10   // from a stand it needs less room
    }
    if(b.s<win[0]-1||b.v>4)return {win,free:false};
    for(const o of this.buses){
      if(o===b||o.waiting||o.gone||o.still||Math.hypot(o.x-b.x,o.z-b.z)>150||
        o.dx*b.dx+o.dz*b.dz>.3)continue;
      for(let s=b.s;s<win[1]+10;s+=3){
        b.line.at(s,p);const q=side(win,s),x=p.x+p.dz*q,z=p.z-p.dx*q;
        for(let k=BEHIND-6;k<=END;k++)
          if(Math.hypot(o.way[k*3]-x,o.way[k*3+1]-z)<3.1)return {win,free:false}
      }
    }
    return {win,free:true}
  }
  held(b,t){
    const h=this.holds.find(h=>h.bus===b.id&&t>=h.after&&!h.done);if(!h)return false;
    h.at??=t;if(t<h.at+h.wait)return true;h.done=true;return false
  }
  drive(b,t){
    const {trip,kind,line}=b,{on}=this;
    const speed=b.v,f=b.s+kind.front;let hold=FREE,safe=FREE,why='';
    // Every reason to slow down gives its own safe speed; the lowest counts.
    const take=(d,reason,pace=0)=>{
      d=Math.max(0,d);const a=reason==='bus'?1.5:SLOWER;
      const v=Math.sqrt(a*a*STEP*STEP*.25+2*a*d+pace*pace)-a*STEP*.5;
      if(v<safe||v===safe&&d<hold){safe=v;why=reason}
      hold=Math.min(hold,d+pace*STEP)
    };
    if(!this.board(b,t,take))return;
    if(!b.win&&b.dwell<0&&this.buses.some(o=>o.resting&&o!==b&&
      Math.hypot(o.x-b.x,o.z-b.z)<62)){
      const g=this.around(b,t);
      if(g?.free)b.win=g.win;else if(g)take(g.win[0]-b.s,'pass')
    }
    const full=b.gap<FREE&&b.lead<.6,light=line.lights[b.light];
    if(light){
      const d=light.s-f-.6;
      if(d<LOOK){
        const c=signalPhase(t,light.axis);
        // Decide once at amber; whoever cannot stop any more goes on.
        if(c==='green')b.run=null;
        else b.run??=c==='amber'&&speed>1&&d<2.4*speed;
        const run=b.run&&(c==='amber'||speed>1&&d<speed*speed/6.4);
        if(c!=='green'&&!run)take(d,'light');
        // never enter a junction that cannot be left again
        else if(full&&b.gap<d+22+kind.length&&d>-.2)take(d,'full')
      }
    }
    const sign=line.signs[b.sign];
    if(sign!==undefined){
      const d=sign-f-.5;
      if(b.stood<1.4){take(d,'sign');if(d<.6&&speed<.08)b.stood+=STEP}
      else if(full&&b.gap<d+14+kind.length&&d>-.2&&speed<1)take(d,'full')
    }
    b.free=hold;                      // what others may expect of this bus
    if(b.gap<FREE)take(b.gap-1.7-Math.min(3,.35*speed),'bus',b.lead);
    if(b.yield<FREE&&!(b.push>t))take(b.yield,'meet',b.pace);
    const late=t-trip.when(b.s);
    const part=Math.max(.6,Math.min(1,FLOW+(late>0?late/200:late/150)));
    const top=Math.min(line.limit(b.s),line.limit(b.s+speed*STEP))*part;
    const least=Math.max(0,speed-HARD*STEP);
    const v=Math.max(least,Math.min(top,safe,speed+(speed>8?.7:FASTER)*STEP));
    let ds=(speed+v)*.5*STEP;if(ds>hold)ds=Math.max(hold,(speed+least)*.5*STEP);
    b.v=hold<.02&&v<.3?0:v;b.why=v<top-.05?why:'';
    b.stuck=b.v<.1&&why!=='boarding'?b.stuck+STEP:0;
    const s=b.s+ds;if(b.win&&s>b.win[1])b.win=null;
    pull(b,s,b.win);
    const F=s+kind.front;
    if(light&&F>light.s){on.light?.(b,light,t);b.light++;b.run=null}
    if(sign!==undefined&&F>sign){b.sign++;b.stood=0}
    if(b.last>=0||s<trip.to)return;
    if(trip.then)this.turn(b,b.duty.trips[b.n+1]);
    else{b.gone=true;on.leave?.(b,t)}
  }
  // Goes over to the line of its next trip where it is now.
  turn(b,q){
    const p=q.line.at(q.from),x=b.fx-p.x,z=b.fz-p.z;
    join(b,q.line,Math.max(-46,q.from+x*p.dx+z*p.dz));
    b.take(b.n+1);b.aim(q.line,b.s)
  }
  // At a stop. Returns false when the bus has begun its next trip or is gone.
  board(b,t,take){
    const {trip}=b,{on}=this;let o=b.stops[b.stop];
    // a late bus passes a stop where nobody waits, never a printed one
    const skips=()=>o&&b.dwell<0&&b.stop!==b.last&&!b.first&&o.kind!=='rapid'&&
      !trip.printed(o.s)&&o.s-b.s>8&&o.s-b.s<48&&
      t-trip.when(b.s)>trip.patience(b.s);
    while(skips())o=b.stops[++b.stop];
    if(!o)return true;
    const end=b.stop===b.last,next=end&&b.duty.trips[b.n+1];
    const bay=next&&next.t[0]-t>150?BAYS[o.stop.id]??0:0,d=o.s+bay-b.s;
    if(b.dwell<0){
      take(d,'stop');
      // behind a bus at the same stop it opens its doors where it stands
      // and on its way home so far back that it can get out past it
      const back=next&&next.run.empty?17:0,row=!b.first&&b.by?.dwell>=0;
      const behind=row&&b.gap<back+5&&d<(end?48:21+bay);
      if(back&&row&&d<70)take(b.gap-back,'stop');
      if(b.v>=.06||d>=.12&&!behind)return true;
      b.dwell=t;b.due=b.first?trip.start:end?FREE:trip.when(o.s,true);
      if(end)on.arrive?.(b,t,trip.t.at(-1))
    }
    take(0,'boarding');
    const stood=t-b.dwell,late=t-b.due;
    if(end&&next){
      this.swap(b);const q=b.duty.trips[b.n+1];this.turn(b,q);
      // It departs from here, or first moves up to the stop.
      const from={s:q.run.empty?b.s:Math.max(b.s,q.from-6),kind:'terminal',stop:o.stop};
      b.stops=[from,...b.stops.filter(o=>o.s>q.from+1)];
      b.last=q.run.leaves?-1:b.stops.length-1;
      b.due=q.run.empty?Math.min(q.start,t+30):q.start;
      b.dwell=t;b.first=true;b.v=0;b.moveUp=from.s-b.s>1;return false
    }
    if(end){if(stood>40){b.gone=true;on.vanish?.(b,t);return false}return true}
    if(b.moveUp){
      if(stood>=20){b.dwell=-1;b.moveUp=false}return true
    }
    const least=late>25?Math.min(o.kind==='stop'?5:8,DWELL[o.kind]):DWELL[o.kind];
    if(stood<least+DOORS||t<b.due&&(b.first||trip.printed(o.s)||stood<=45)||
      this.held(b,t))return true;
    on.depart?.(b,t,b.due,o,b.first&&!trip.turn||trip.printed(o.s));
    b.dwell=-1;b.stop++;b.first=false;return true
  }
}
