// The engine of a motorcycle as loops of sound, worked out from its numbers. No recordings.
//   const work=makeLoops(bike,{room});   // a generator: next() does a small piece of the work
//   while(!(part=work.next()).done);      // at the end part.value.steps is [{rpm,cycles,buffer}]
// Each step is one speed of the crank: whole cycles, so its end fits its start, and none of them
// like the next. All steps begin at the same point of the cycle. Played at rpm/step.rpm they stay
// together, and motorcycle-sound.js fades from one to the next. Its layers are the exhaust with a
// shut throttle, the exhaust wide open, the intake wide open, the metal parts, and for a dry clutch
// its plates. What the numbers in voice:{} mean stands in motorcycle-sport.js.
import {TAU,clamp,mix} from './geo.js';

export const rate=32000;
export const piece=2048; // samples between two pauses
const settle=3600; // samples until a filter has forgotten its start
export const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
// The same numbers on every device. uneven() is spread like a bell, about 1 wide.
export function chance(seed){
  const next=()=>{
    seed=seed+0x9e3779b9|0;let t=Math.imul(seed^seed>>>16,0x21f0aaad);t=Math.imul(t^t>>>15,0x735a2d97);
    return ((t^t>>>15)>>>0)/2147483648-1
  };
  return {next,uneven:()=>(next()+next()+next()+next())*.866}
}
// Second order filters as in the Web Audio API, on a loop: it hears the end before the start.
export function filter(type,hz,q=.707,gain=0,fs=rate){
  const w=TAU*Math.min(hz,fs*.46)/fs,c=Math.cos(w),s=Math.sin(w)/(2*q),A=10**(gain/40);
  const [b0,b1,b2,a0,a2]={
    low:[(1-c)/2,1-c,(1-c)/2,1+s,1-s],high:[(1+c)/2,-1-c,(1+c)/2,1+s,1-s],band:[s,0,-s,1+s,1-s],
    peak:[1+s*A,-2*c,1-s*A,1+s/A,1-s/A]}[type];
  return [b0/a0,b1/a0,b2/a0,-2*c/a0,a2/a0]
}
export function* pass([b0,b1,b2,a1,a2],from,to=from,share=0){
  const n=from.length;let x1=0,x2=0,y1=0,y2=0;
  for(let i=-Math.min(settle,n);i<0;i++){
    const x=from[n+i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y
  }
  for(let o=0;o<n;o+=piece){
    const end=Math.min(n,o+piece);
    if(share)for(let i=o;i<end;i++){const x=from[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;to[i]+=share*y}
    else for(let i=o;i<end;i++){const x=from[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;to[i]=y}
    yield
  }
}
// A pipe, shut at one end and open at the other: what comes back is upside down and duller.
export function* pipe(q,delay,back,soft){
  const n=q.length,whole=Math.floor(delay),part=delay-whole,ring=new Float32Array(whole+2);let at=0,held=0;
  const run=x=>{
    let a=at+1;if(a>=ring.length)a=0;
    let b=a+1;if(b>=ring.length)b=0;
    held+=soft*(ring[b]+(ring[a]-ring[b])*part-held);
    // a is the oldest but one, whole+1 samples ago; b is a sample younger.
    const y=ring[at]=x-back*held;at=a;return y
  };
  for(let i=-Math.min(settle,n);i<0;i++)run(q[n+i]);
  for(let o=0;o<n;o+=piece){for(let i=o,end=Math.min(n,o+piece);i<end;i++)q[i]=run(q[i]);yield}
}
// A push that comes fast and goes slowly: x e^(1-x), at its highest after rise samples.
export function push(q,start,rise,size){
  const n=q.length,first=Math.ceil(start),step=1/rise,fall=Math.exp(-step);
  let x=(first-start)*step,e=size*Math.exp(1-x),i=((first%n)+n)%n;
  for(let k=Math.ceil(9*rise);k>0;k--){q[i]+=x*e;x+=step;e*=fall;if(++i===n)i=0}
}
// A slow swell, half a sine long.
function swell(q,start,long,size){
  const n=q.length,first=Math.ceil(start),k=2*Math.cos(Math.PI/long),t=(first-start)/long*Math.PI;
  let a=Math.sin(t-Math.PI/long),b=Math.sin(t),i=((first%n)+n)%n;
  for(let m=Math.floor(long-(first-start));m>0;m--){q[i]+=size*b;const c=k*b-a;a=b;b=c;if(++i===n)i=0}
}
// How loud the ear finds it, in dB: the usual A curve.
const ear=[filter('high',20.6,.5),filter('high',281.9,.333),filter('low',12194,.5)];
export function* loudness(q){
  const heard=q.slice();
  for(const f of ear)yield* pass(f,heard);
  let sum=0;for(const v of heard)sum+=v*v;
  return 10*Math.log10(sum/q.length*1.59+1e-20)
}

// The gas gets hotter with load and speed. Sound runs faster in it, and all pipes sound higher.
export const heat=(load,r)=>Math.sqrt((620+250*load*(.3+.7*r)+80*r)/700);
const tones=[70,140,280,560,1120,2240,4480];
// The silencer and the tone of the whole motorcycle, the same at every speed.
export function* outside(q,{box,dull,tone},hot,open){
  yield* pass(filter('high',24,.7),q);
  for(const [hz,width,gain] of box)yield* pass(filter('peak',hz*hot,width,gain),q);
  yield* pass(filter('low',mix(dull[0],dull[1],open)*hot,.6),q);
  for(let i=0;i<tones.length;i++)if(tone[i])yield* pass(filter('peak',tones[i],i&&i<tones.length-1?1:.7,tone[i]),q)
}
function* exhaust(bike,rpm,cycles,n,open,dice){
  const {voice:v,sound:{fire},engine:{limiter:[limiter],fuel:[off,back]}}=bike,r=rpm/limiter,long=n/cycles,degree=long/720;
  const hot=heat(open,r),out=new Float32Array(n);
  // Shut at speed the fuel is off and the pistons only push air. Near idle it still fires.
  const lit=open?1:1-ease(back,off,rpm),calm=ease(.05,.45,r);
  const body=mix(.3,1,lit),snap=(open?mix(v.crack[0],v.crack[1],ease(.1,.8,r)):v.crack[0]*mix(.2,1,lit)),slow=mix(.8,v.push,lit);
  const vary=open?mix(.08,.035,calm):mix(.10,v.loose,lit),shake=open?mix(.8,.25,calm):mix(.5,1.6,lit);
  const rush=open?v.rush[1]*mix(.4,1,ease(.05,.8,r)):v.rush[0];
  for(const [length,...cylinders] of v.pipes){
    const q=new Float32Array(n),air=new Float32Array(n);
    for(const i of cylinders){
      const [when,strength]=fire[i];
      for(let c=0;c<cycles;c++){
        const a=strength*Math.max(.15,1+vary*dice.uneven()),start=(c+when+.19)*long+shake*degree*dice.uneven();
        const rise=(v.rise[0]*degree+v.rise[1]*rate/1000)*(1+vary*dice.uneven());
        push(q,start,rise,a*body);push(air,start,rise*1.3,a*body);
        push(q,start,v.snap*rate/1000,a*snap);
        swell(q,start,235*degree,a*slow*.35);swell(air,start,235*degree,a*slow*.25);
        if(c%9===8)yield
      }
      yield
    }
    // Gas that rushes out is rough, and only while it rushes.
    for(let i=0,low=0;i<n;i++){if(i%piece===0)yield;low+=.3*(dice.next()-low);q[i]+=air[i]*low*rush*2}
    yield;
    yield* pipe(q,2*(length+.03)/(20.05*Math.sqrt(700)*hot)*rate,v.back,.55);
    // What the ear gets from an outlet is the change of the flow.
    let was=q[n-1];for(let i=0;i<n;i++){const y=q[i];out[i]+=y-was;was=y}
    yield
  }
  yield* outside(out,v,hot,open);
  return out
}
function* intake(bike,rpm,cycles,n,dice){
  const {voice:v,sound:{fire}}=bike,{length,air,rush}=v.intake,long=n/cycles,degree=long/720,r=rpm/bike.engine.limiter[0];
  const q=new Float32Array(n),flow=new Float32Array(n);
  for(const [when,strength] of fire){
    for(let c=0;c<cycles;c++)swell(flow,(c+when+.47)*long+.6*degree*dice.uneven(),235*degree,(.6+.4*strength)*(1+.03*dice.uneven()));
    yield
  }
  for(let i=0,last=0;i<n;i++){if(i%piece===0)yield;const w=dice.next();q[i]=flow[i]*(1+rush*(.4+.6*r)*(w-.7*last));last=w}
  yield* pipe(q,2*length/345*rate,.62,.4);
  let was=q[n-1];for(let i=0;i<n;i++){const y=q[i];q[i]=y-was;was=y}
  yield* pass(filter('high',45,.7),q);
  for(const [hz,width,gain] of air)yield* pass(filter('peak',hz,width,gain),q);
  yield* pass(filter('low',2600,.5),q);
  return q
}
// Valves and chains tick, gears sing. The metal rings at its own notes, whatever the speed.
function* metal(bike,rpm,cycles,n,dice){
  const {voice:v,sound:{fire}}=bike,{ring,tick,whine,rustle}=v.metal,long=n/cycles,r=rpm/bike.engine.limiter[0];
  const hits=new Float32Array(n),q=new Float32Array(n);
  const hit=(at,size,length=14)=>{
    let i=Math.round(at)%n;
    for(let k=0,e=size;k<length*4;k++,e*=1-1/length){hits[i]+=e*dice.next();if(++i===n)i=0}
  };
  for(let c=0;c<cycles;c++)for(const [when] of fire){
    if(c%9===0)yield;
    hit((c+when+.51)*long,tick*(1+.5*dice.uneven()));hit((c+when+.82)*long,tick*(.8+.5*dice.uneven()));
    hit((c+when+.012)*long,tick*.7*(1+.4*dice.uneven()),30)
  }
  yield;
  for(const [hz,gain] of ring)yield* pass(filter('band',hz,9),hits,q,gain);
  for(let i=0,low=0;i<n;i++){if(i%piece===0)yield;low+=.35*(dice.next()-low);q[i]+=.12*hits[i]+rustle*low*(.6+.4*Math.sin(TAU*2*cycles*i/n))}
  yield;
  for(const [order,gain] of whine){
    // Never above what the loop can hold.
    if(order*cycles/n>.45)continue;
    const g=gain*(.3+.7*r),wave=.2*dice.next();
    for(let o=0;o<n;o+=piece){
      for(let i=o,end=Math.min(n,o+piece);i<end;i++){const t=TAU*cycles*i/n;q[i]+=g*(1+.35*Math.sin(2*t+wave)+.15*Math.sin(t))*Math.sin(order*t)}
      yield
    }
  }
  return q
}
// The plates of a dry clutch, loose while it is open: each push of the engine throws them about.
// They clatter. If each rang longer, all of it would run together into a whistle.
function* plates(bike,rpm,cycles,n,dice){
  const {sound:{fire}}=bike,long=n/cycles,hits=new Float32Array(n),q=new Float32Array(n);
  for(let c=0;c<cycles;c++,yield)for(const [when] of fire)for(let k=2+Math.floor(2.5*(1+dice.next()));k>0;k--){
    let i=Math.round((c+when+.06+.07*Math.abs(dice.uneven())+.012*k)*long)%n;
    for(let m=0,e=(.5+.5*Math.abs(dice.uneven()));m<18;m++,e*=.8){hits[i]+=e*dice.next();if(++i===n)i=0}
  }
  yield;
  for(const [hz,gain] of [[1830,.5],[2370,1],[3140,.9],[3890,.8],[4760,.6],[5930,.5]])yield* pass(filter('band',hz,TAU*hz*.0011),hits,q,gain);
  return q
}

// Crank speeds of the loops, from a little below idle to the limiter. Where the last gear may
// rev higher, the last loop is played a little faster.
function speeds({engine:{idle,limiter:[limiter]}}){
  const low=idle*.94,high=limiter*1.01,n=Math.ceil(Math.log(high/low)/Math.log(1.16));
  return Array.from({length:n+1},(_,i)=>low*(high/low)**(i/n))
}
// How loud each layer is at a crank speed, in dB. What a closed flap will take from the engine at
// idle is added before, or left out for what is heard after it.
function levels(bike,rpm,after=false){
  const {voice:{loud,intake,metal,flap},engine:{idle,limiter:[limiter],flap:opens}}=bike;
  const up=Math.log2(rpm/idle),open=loud.full-loud.fall*Math.log2(limiter/rpm);
  return [loud.idle+loud.climb*up+(flap&&!after?flap.loss*(1-ease(...opens,rpm)):0),open,open+intake.level,loud.idle+metal.level+3.6*up,loud.idle+(metal.plates??0)+1.5*up]
}
// How loud all of it is, in dB, with so much of each layer: exhaust shut and open, intake, metal.
export function heard(bike,rpm,shares){
  const all=levels(bike,rpm,true);
  return 10*Math.log10(shares.reduce((sum,share,i)=>sum+share*share*10**(all[i]/10),1e-12))
}
// room(channels,n) gives the place for a loop, such as an AudioBuffer.
export function* makeLoops(bike,room){
  const steps=[];
  for(const [s,rpm] of speeds(bike).entries()){
    // At least a second, at idle longer: nobody should hear it come round.
    const cycles=Math.max(9,Math.round(mix(1.7,1.05,ease(0,2,Math.log2(rpm/bike.engine.idle)))*rpm/120)),n=Math.round(cycles*120/rpm*rate);
    const dice=k=>chance(7919*s+104729*k+bike.id.length*31+bike.id.charCodeAt(0)),level=levels(bike,rpm);
    const made=[exhaust(bike,rpm,cycles,n,0,dice(1)),exhaust(bike,rpm,cycles,n,1,dice(2)),intake(bike,rpm,cycles,n,dice(3)),metal(bike,rpm,cycles,n,dice(4))];
    if(bike.voice.metal.plates!==undefined)made.push(plates(bike,rpm,cycles,n,dice(5)));
    const buffer=room(made.length,n);
    for(const [i,work] of made.entries()){
      const q=yield* work,g=10**((level[i]-(yield* loudness(q)))/20),to=buffer.getChannelData(i);
      for(let k=0;k<n;k++)to[k]=g*q[k];
      yield
    }
    steps.push({rpm:cycles*120*rate/n,cycles,buffer})
  }
  return steps
}
