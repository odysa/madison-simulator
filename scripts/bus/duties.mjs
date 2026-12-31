// Which trips run on a kind of day, and which bus drives them one after
// another. Only the script needs this: the game reads the finished days.
import {PAD,EDGE,runsOf} from '../../src/bus-net.js';
export const DWELL={rapid:14,stop:10,busy:16,terminal:20}; // seconds, estimates
export const FLOW=.86;     // share of the limit that a bus on time drives
const SKIP=45,SHORT=20,GO=1,SLOW=1.05;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** How long a bus on time needs along a line: seconds from the start until
 *  it leaves each metre, with stops, signs and the usual wait at lights. */
const paces=new Map();
export function pace(line){
  if(paces.has(line))return paces.get(line);
  line.open();
  const N=line.count,v=new Float64Array(N),wait=new Float64Array(N);
  const spot=s=>clamp(Math.ceil(s)+PAD,0,N-1),nose=line.kind.front;
  for(let i=0;i<N;i++)v[i]=line.cap[i]*FLOW;
  for(const o of line.stops){v[spot(o.s)]=.3;wait[spot(o.s)]+=DWELL[o.kind]}
  for(const s of line.signs){v[spot(s-nose)]=.3;wait[spot(s-nose)]+=2}
  for(const o of line.lights){
    const red=o.axis==='EW'?32:46;wait[spot(o.s-nose)]+=red*red/132+4*red/66
  }
  for(let i=1;i<N;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*GO));
  for(let i=N-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*SLOW));
  const time=new Float64Array(N);
  for(let i=1;i<N;i++)time[i]=time[i-1]+2/(v[i]+v[i-1])+wait[i];
  const p={
    clock(s){const p=line.index(s),i=p|0;return time[i]+(p-i)*(time[i+1]-time[i])},
    leave:s=>time[clamp(Math.ceil(s-.01)+PAD,0,N-1)],
    where(c){
      let a=0,b=N-1;while(b-a>1){const m=a+b>>1;if(time[m]<=c)a=m;else b=m}
      return a+(c-time[a])/(time[b]-time[a]||1)-PAD
    }
  };
  paces.set(line,p);return p
}

/** A printed trip with the seconds that the bus should keep on its way.
 *  turn: it first turns around at the hospital. */
export class Trip{
  constructor(run,shift=null,turn=false){
    const {line}=run,p=this.pace=pace(line),end=line.length+EDGE;
    this.run=run;this.line=line;this.turn=turn;
    // Outside the map: go on at the usual 24 km/h.
    const clock=(s,last)=>s<-EDGE?p.clock(-EDGE)+(s+EDGE)/6.7:
      s>end?p.clock(end)+(s-end)/6.7:last?p.clock(s-1.5):p.leave(s);
    this.c=run.s.map((s,i)=>clock(s,i===run.s.length-1&&!run.leaves));
    this.t=run.minute.map((m,i)=>m*60+(shift?shift[i]:0));
    this.from=run.enters?-EDGE:turn?START:run.s[0];
    this.to=run.leaves?end:run.s.at(-1);
    this.begin=this.when(this.from,true);this.end=this.when(this.to);
    this.start=turn?this.begin:this.t[0]    // when it leaves its first stop
  }
  /** Planned second at a place; leave: when it goes on from a stop there. */
  when(s,leave=false){
    const {c:C,t}=this,n=C.length,c=leave?this.pace.leave(s):this.pace.clock(s);
    if(c<=C[0])return t[0]+(c-C[0])*1.05;
    for(let i=1;i<n;i++)if(c<=C[i])
      return t[i-1]+(c-C[i-1])*(t[i]-t[i-1])/(C[i]-C[i-1]||1);
    return t[n-1]+(c-C[n-1])*1.05
  }
  /** How many seconds late a bus is when it begins to pass empty stops: early
   *  on where the printed minutes are short, for then few people get on. */
  patience(s){
    const {s:S}=this.run,{c,t}=this;let i=1;while(i<S.length-1&&S[i]<=s)i++;
    return t[i]-t[i-1]<(c[i]-c[i-1])*1.02?SHORT:SKIP
  }
  printed(s){return this.run.s.some(o=>Math.abs(o-s)<.2)}
}

// An empty bus on a part of a line: from the edge of the map to its first
// trip, or home. then: it goes over to another line without stopping.
class Way{
  constructor(net,{line,from,to},start,then,stop){
    this.run=net.empty[line.i];this.line=line;this.from=from;this.to=to;
    this.turn=false;this.then=then;this.stops=stop?[{s:to,kind:'terminal',stop}]:[];
    this.begin=this.start=start;this.end=this.when(to);this.t=[start,this.end]
  }
  when(s){return this.start+(s-this.from)/PACE}
  patience(){return Infinity}
  printed(){return false}
}
const PACE=7,EARLY=150;    // m/s with lights; seconds before the first trip
/** Finds the shortest way between a stop and the edge of the map along the
 *  lines of other buses, with at most one change of the line. */
class Ways{
  constructor(net){
    this.cells=new Map();const {runs}=net;
    this.out=new Set(runs.filter(r=>r.leaves).map(r=>r.line));
    this.in=new Set(runs.filter(r=>r.enters).map(r=>r.line));
    const p={};
    for(const l of net.lines)if(!('as' in l.data))for(let s=0;s<l.length;s+=3){
      l.at(s,p);const k=Math.floor(p.x/9)+','+Math.floor(p.z/9);
      if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push([l,s])
    }
  }
  /** All lines that run through this place in the same lane: [line, metre].
   *  slack: metres that a standing bus may be beside or before it. */
  here(line,s,slack=.7){
    const p=line.at(s),q={},list=[],i=Math.floor(p.x/9),j=Math.floor(p.z/9);
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
      for(const [l,m] of this.cells.get(a+','+b)??[]){
        l.at(m,q);const x=p.x-q.x,z=p.z-q.z,along=x*q.dx+z*q.dz;
        if(Math.abs(along)>2+slack*2||Math.abs(x*q.dz-z*q.dx)>slack||
          p.dx*q.dx+p.dz*q.dz<(slack>1?.9:.985))continue;
        // a loop comes here twice
        const at=Math.max(0,Math.min(l.length,m+along));
        if(!list.some(o=>o[0]===l&&Math.abs(o[1]-at)<9))list.push([l,at])
      }
    return list
  }
  /** Parts of lines from a stop to the edge (sign 1), or, in the order of
   *  driving, from the edge to a stop (sign -1). */
  find(line,s,sign){
    const ends=sign>0?this.out:this.in;let best=null,least=1e9;
    const left=(l,s)=>sign>0?l.length-s:s;
    const part=(l,a,b)=>sign>0?{line:l,from:a,to:b}:{line:l,from:b,to:a};
    const edge=l=>sign>0?l.length+EDGE:-EDGE;
    for(const [l,a] of this.here(line,s,2.5)){
      if(ends.has(l)&&left(l,a)<least){least=left(l,a);best=[part(l,a,edge(l))]}
      for(let d=12;d<left(l,a)-12&&d<least;d+=12){
        const b=a+sign*d;
        for(const [m,c] of this.here(l,b))if(m!==l&&ends.has(m)&&d+left(m,c)+20<least){
          least=d+left(m,c)+20;best=[part(l,a,b),part(m,c,edge(m))]
        }
      }
    }
    return best&&sign<0?best.reverse():best
  }
}
const ways=new Map();
function empties(net,trips){
  if(!ways.has(net))ways.set(net,new Ways(net));
  const w=ways.get(net),first=trips[0],last=trips.at(-1),before=[],after=[];
  if(!first.run.enters){
    const l=w.find(first.line,first.from,-1)??[];let t=first.t[0]-EARLY;
    for(let i=l.length-1;i>=0;i--){
      t-=(l[i].to-l[i].from)/PACE;
      before.unshift(new Way(net,l[i],t,i<l.length-1,i===l.length-1&&first.run.stop[0]))
    }
  }
  if(!last.run.leaves){
    const l=w.find(last.line,last.to,1)??[];let t=last.t.at(-1)+30;
    l.forEach((o,i)=>{const e=new Way(net,o,t,i<l.length-1);after.push(e);t=e.end})
  }
  return [...before,...trips,...after]
}

// Longest rest between two trips. At Memorial Union there is no room for
// more: after a longer break the bus leaves and another one comes.
const REST=2100,rests={'0010':600};
const START=.5;            // where a line with a turn begins
const sameBus=(a,b)=>a.kind===b.kind||/^8[04]$/.test(a.route)&&/^8[04]$/.test(b.route);
// The next trip of a bus: the route that the timetable names, from the same
// stop, first come first served.
function chain(trips){
  const starts=trips.filter(t=>!t.run.enters).sort((a,b)=>a.t[0]-b.t[0]);
  const taken=new Set(),next=new Map();
  for(const t of trips.filter(t=>!t.run.leaves).sort((a,b)=>a.end-b.end)){
    const p=t.line.at(t.to),last=t.t.at(-1),{after}=t.run;
    const stop=t.line.stops.findLast(o=>o.s<=t.to+1)?.stop.id;
    const n=starts.find(o=>{
      if(taken.has(o)||!sameBus(o.line,t.line)||o.t[0]<last-1||
        o.t[0]>last+(rests[stop]??REST))return false;
      if(after&&after!==o.run.route||o.run.before&&o.run.before!==t.run.route)
        return false;
      const here=s=>{
        const q=o.line.at(s);
        return Math.hypot(p.x-q.x,p.z-q.z)<14&&p.dx*q.dx+p.dz*q.dz>.8
      };
      return here(o.from)||!!o.line.lead&&here(START)
    });
    if(n){taken.add(n);next.set(t,n)}
  }
  return {taken,next}
}
/** All buses of a day: {id, long, trips, begin, end}. */
export function duties(net,kind){
  let runs=runsOf(net,kind);
  // Buses with the same minute at the same stop leave one after the other
  // within that minute, in the order in which they came.
  const came=new Map();
  for(const [t,n] of chain(runs.map(r=>new Trip(r))).next)came.set(n.run,t.t.at(-1));
  const key=new Map(runs.map(r=>[r,came.get(r)??r.minute[0]*60]));
  runs=runs.sort((a,b)=>a.minute[0]-b.minute[0]||key.get(a)-key.get(b)||a.id-b.id);
  const same=new Map(),shifts=runs.map(r=>r.s.map((s,j)=>{
    if(s<0||s>r.line.length)return 0;
    const p=r.line.at(s),k=[Math.round(p.x/25),Math.round(p.z/25),r.minute[j]].join();
    const n=same.get(k)??0;same.set(k,n+1);return Math.min(50,n*25)
  }));
  const trips=runs.map((r,i)=>new Trip(r,shifts[i]));
  const {taken,next}=chain(trips),list=[];
  for(const t of trips)if(!taken.has(t)){
    const d={trips:[t]};
    for(let q=next.get(t),last=t;q;last=q,q=next.get(q)){
      // Route C turns around at the hospital between the two printed stops
      const a=last.line.at(last.to),b=q.line.at(q.from);
      const turn=!!q.line.lead&&Math.hypot(a.x-b.x,a.z-b.z)>14;
      d.trips.push(turn?new Trip(q.run,shifts[runs.indexOf(q.run)],true):q)
    }
    d.long=d.trips.every(t=>t.line.long);
    d.trips=empties(net,d.trips);const [a]=d.trips;
    // at an inside stop the bus stands there for a moment before
    d.begin=a.run.enters?a.begin:a.t[0]-60;d.end=d.trips.at(-1).end;list.push(d)
  }
  list.sort((a,b)=>a.begin-b.begin);list.forEach((d,i)=>d.id=i);
  return list
}
