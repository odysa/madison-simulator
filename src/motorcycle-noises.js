// The short and the steady noises around the engine loops of motorcycle-loops.js: a pop in the
// exhaust, the clunk of the gearbox, the starter, the chain, and slow unrest.
//   const work=makeNoises(bike,room);   // a generator like makeLoops(), the same room()
// It ends with {pops,clunk,starter,chain,signals}, each one room() of samples. An object given as
// the third gets each of them as soon as it is there, the starter first.
import {TAU,clamp} from './geo.js';
import {rate,piece,chance,filter,pass,pipe,push,outside,loudness,heat} from './motorcycle-loops.js';

const slow=8000; // samples a second of the signals that only move a gain
const fit=(q,most)=>{let top=0;for(const v of q)top=Math.max(top,Math.abs(v));for(let i=0;i<q.length;i++)q[i]*=most/top};
function* level(q,want){const g=10**((want-(yield* loudness(q)))/20);for(let i=0;i<q.length;i++)q[i]*=g}

// Three pops of unburnt fuel, one after another. They go through the same pipes as the engine.
export const popLong=.16;
function* pops(bike,room){
  const n=Math.round(popLong*rate),b=room(1,3*n),all=b.getChannelData(0),{voice:v}=bike,dice=chance(bike.id.length*977+5);
  for(let k=0;k<3;k++){
    const q=new Float32Array(3*n),[length]=v.pipes[k%v.pipes.length];
    push(q,60,(.35+.25*k)*rate/1000,1);push(q,(3.5+2*k)*rate/1000,.5*rate/1000,-.4);
    for(let i=0,low=0,e=.8;i<n;i++,e*=1-1/(90+60*k)){low+=.4*(dice.next()-low);q[60+i]+=e*low}
    yield* pipe(q,2*(length+.03)/(20.05*Math.sqrt(700)*heat(.3,.5))*rate,v.back,.55);
    let was=0;for(let i=0;i<q.length;i++){const y=q[i];q[i]=y-was;was=y}
    yield* outside(q,v,heat(.3,.5),1);
    const part=q.subarray(0,n);for(let i=0;i<n;i++)part[i]*=Math.min(1,(n-i)/800);
    fit(part,1);all.set(part,k*n);yield
  }
  return b
}
// Gears that lock: a tap, and the drum behind it. Heavy ones sound lower.
function* clunk({voice:{clunk:{heavy,bright}}},room){
  const n=Math.round(.17*rate),b=room(1,n),q=b.getChannelData(0),dice=chance(41);
  for(const [at,size] of [[.002,.6],[.024,1],[.041,.35]])for(const [hz,ms,gain] of [[118,26,1],[236,18,.9],[415,13,.7],[1240,7,.35*bright],[2650,5,.22*bright],[4300,3,.12*bright]]){
    const w=TAU*hz/heavy/rate,fall=Math.exp(-1000/ms/rate/Math.sqrt(heavy)),turn=dice.next();
    for(let i=Math.round(at*rate),k=0,e=size*gain;i<n;i++,k++,e*=fall)q[i]+=e*Math.sin(w*k)*Math.min(1,k/20+.1*turn);
    yield
  }
  for(let i=0;i<n;i++)q[i]*=Math.min(1,(n-i)/900);
  fit(q,1);yield;
  return b
}
// The starter turns the engine over: a motor that sings, and strains at each push against a cylinder.
function* starter(bike,room){
  const {voice:{starter:s},sound:{fire}}=bike,cycles=Math.max(2,Math.round(1.1*s.rpm/120)),n=Math.round(cycles*120/s.rpm*rate);
  const b=room(1,n),q=b.getChannelData(0),long=n/cycles,strain=new Float32Array(n),hits=new Float32Array(n),dice=chance(613);
  for(let c=0;c<cycles;c++)for(const [when,size] of fire)push(strain,(c+when)*long,long/fire.length*.28,size);
  yield* pass(filter('low',26,.5),strain);
  fit(strain,1);
  // Its pitch gives way at each push. The whole loop still holds a whole number of waves.
  let sum=0;for(let i=0;i<n;i++)sum+=1-s.give*strain[i];
  const turns=Math.round(s.whine*n/rate);
  for(let i=0,t=0;i<n;i++){
    if(i%piece===0)yield;
    t+=TAU*turns*(1-s.give*strain[i])/sum;
    const tone=Math.sin(t)+.5*Math.sin(2*t+.4)+.33*Math.sin(3*t)+.22*Math.sin(5*t+1)+.16*Math.sin(8*t);
    q[i]=s.sing*tone*(.6+.4*strain[i]);hits[i]=dice.next()*(.4+.6*strain[i])
  }
  yield;
  for(const [hz,gain] of [[900,.9],[2100,.8],[3900,.5]])yield* pass(filter('band',hz,1.4),hits,q,gain*s.grind);
  // Air that is pushed through the open valves.
  const breath=strain.slice();for(let i=n-1;i>0;i--)breath[i]-=breath[i-1];breath[0]=breath[1];
  yield* pass(filter('peak',95,1.2,10),breath);fit(breath,1);
  for(let i=0;i<n;i++)q[i]+=s.breath*breath[i];
  yield* pass(filter('high',40,.7),q);yield* level(q,bike.voice.loud.idle+s.level);
  return b
}
// The chain at chainAt meters per second: its links meet the sprocket, or the teeth of a shaft drive.
export const chainAt=16;
function* chain({voice:{final:{mesh,rattle}}},room){
  const waves=Math.round(mesh*chainAt),n=rate,b=room(1,n),q=b.getChannelData(0),hiss=new Float32Array(n),dice=chance(271);
  for(let i=0;i<n;i++){
    if(i%piece===0)yield;
    const t=TAU*waves*i/n,link=.5+.5*Math.cos(t+.5*Math.sin(TAU*7*i/n));
    q[i]=(Math.sin(t)+.45*Math.sin(2*t+1)+.2*Math.sin(3*t))*(1+.3*Math.sin(TAU*7*i/n)+.2*Math.sin(TAU*3*i/n+1))*.5;
    hiss[i]=dice.next()*link**3
  }
  yield;
  yield* pass(filter('band',2100,.8),hiss,q,rattle);yield* pass(filter('high',120,.7),q);yield* level(q,-24);
  return b
}
// Three signals nobody hears themselves: a steady 1, slow unrest between -1 and 1, and how much
// the limiter takes away, 0 to 1, about ten times a second.
function* signals({voice:{limit}},room){
  const n=6*slow,b=room(3,n,slow),[one,drift,off]=[0,1,2].map(i=>b.getChannelData(i)),dice=chance(1913);
  one.fill(1);
  for(let k=1;k<40;k++){
    // Each wave is worked out from its last two values.
    const a=TAU*k/n,turn=Math.PI*dice.next(),size=(.6+.4*dice.next())/Math.sqrt(1+(k/9)**2),step=2*Math.cos(a);
    let was=size*Math.sin(turn-a),now=size*Math.sin(turn);
    for(let i=0;i<n;i++){drift[i]+=now;const next=step*now-was;was=now;now=next}
    yield
  }
  fit(drift,1);
  const beats=Math.round(6*limit.hz),edge=limit.soft*slow;
  for(let k=0;k<beats;k++){
    const from=(k+.18*dice.next()+.3)*n/beats,long=(.42+.15*dice.next())*n/beats,deep=.8+.2*dice.next();
    for(let i=Math.floor(from-edge);i<from+long+edge;i++)if(i>=0&&i<n)off[i]=Math.max(off[i],deep*clamp((i-from)/edge+.5)*clamp((from+long-i)/edge+.5))
  }
  return b
}
export function* makeNoises(bike,room,made={}){
  made.starter=yield* starter(bike,room);
  made.signals=yield* signals(bike,room);made.pops=yield* pops(bike,room);made.clunk=yield* clunk(bike,room);
  made.chain=yield* chain(bike,room);
  return made
}
