// node scripts/bus-plan.mjs [kind of day ...] [--repair] [--draft]
// Drives every bus of a kind of day through lights, stops and each other,
// and stores it in public/world/bus-<kind>.gz. A day with a fault is refused:
// an early departure, a red light, two buses in each other, a long stand.
// --repair: looks for short waits at a stop that keep buses out of trouble
// and keeps them in scripts/bus/waits.json. --draft: stores the day in spite
// of its faults.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,runsOf} from '../src/bus-net.js';
import {readPlan} from '../src/bus-plan.js';
import {dayKinds} from '../src/bus-clock.js';
import {Fleet,STEP} from './bus/drive.mjs';
import {Recorder,points,pin,pack} from './bus/store.mjs';
import {check} from './bus/check.mjs';
import {mend} from './bus/mend.mjs';

const at=n=>new URL('../'+n,import.meta.url),WAITS=at('scripts/bus/waits.json');
const load=n=>JSON.parse(gunzipSync(readFileSync(at('public/world/'+n+'.gz'))));
const net=network(load('bus-lines'),load('bus-times'));
const clock=s=>`${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}`;
const bytes=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);

function drive(kind,holds,on){
  const fleet=new Fleet(net,kind,{holds,on});
  let k=Math.floor(fleet.duties[0].begin/STEP);
  const busy=()=>fleet.buses.length||fleet.next<fleet.duties.length;
  for(const last=k+30*3600/STEP;k<last&&busy();k++)fleet.step(k)
}
/** One day: drive it, store it, look at it, mend the storing. */
function make(kind,holds){
  const film=new Recorder(),knots=[];
  drive(kind,holds,{
    step:(buses,k)=>film.step(buses,k),
    knot:(loop,b,t)=>knots.push(clock(t)+' '+loop.map(q=>q.line.key).join(', ')+
      ` at ${Math.round(b.x)} ${Math.round(b.z)}`)
  });
  const legs=[...film.legs.values()].sort((a,b)=>a.bus-b.bus||a.n-b.n);
  for(const g of legs)g.points=points(g);
  let file,plan,found,added=0;
  for(let round=0;round<6;round++){
    file=pack(kind,net.stamp,legs);plan=readPlan(bytes(gunzipSync(file)),net);
    found=check(plan);
    const driven=new Map(plan.duties.flatMap(d=>d.legs).map((l,i)=>[l,legs[i]]));
    // Where only the stored bus is wrong, keep more of the driven one.
    let more=0;const near=(leg,second,wide,step)=>{
      const g=driven.get(leg),k=Math.round(second/STEP);
      for(let i=k-wide;i<=k+wide;i+=step)
        if(i>g.first&&i<g.first+g.s.length-1)more+=pin(g,i)
    };
    for(const p of found.touches)for(const leg of [p.la,p.lb])
      for(const k of [p.first,p.last])near(leg,k*STEP,15*(round+1),round>2?2:5);
    for(const f of found.faults)if(f.what==='red light')
      for(const d of plan.duties)for(const leg of d.legs)
        if(leg.line.key===f.line&&leg.begin<f.second&&leg.end>f.second)near(leg,f.second,4,2);
    added+=more;if(!more)break
  }
  return {...found,file,plan,legs,knots,added,trips:runsOf(net,kind).length}
}
function report(kind,r){
  const {plan,times}=r;
  const late=(name,f)=>{
    const l=times.filter(p=>!p.end&&f(p)).map(p=>p.left-p.due).sort((a,b)=>a-b);
    if(!l.length)return;
    const q=p=>l[Math.min(l.length-1,Math.floor(l.length*p))].toFixed(0);
    const slow=l.filter(v=>v>120).length/l.length*100;
    console.log(`  ${name.padEnd(14)}${String(l.length).padStart(5)} departures, late: `+
      `middle ${q(.5)} s, 90% ${q(.9)}, 95% ${q(.95)}, 99% ${q(.99)}, most ${q(1)}; `+
      `over 2 min ${slow.toFixed(1)}%`)
  };
  const points=r.legs.reduce((a,g)=>a+g.points.length,0);
  console.log(`${kind}: ${r.trips} trips, ${plan.duties.length} buses, ${points} points `+
    `(${r.added} added), ${r.file.length} bytes, ${r.lights} lights passed`);
  late('all',()=>true);
  for(const [name,a,b] of [['until 9 am',0,9],['9 am to 3 pm',9,15],
    ['3 to 7 pm',15,19],['after 7 pm',19,48]])
    late(name,p=>p.due>=a*3600&&p.due<b*3600);
  for(const route of [...new Set(times.map(p=>p.run.route))].sort())
    late('Route '+route,p=>p.run.route===route);
  late('80 at night',p=>p.run.route==='80'&&p.due>=19*3600);
  console.log(`  speeding up at most ${r.fastest.toFixed(2)}, braking ${r.hardest.toFixed(2)} m/s2`);
  const long=[...r.stands].sort((a,b)=>b.long-a.long);
  console.log(`  stands without a printed reason: ${long.length} over 60 s; `+long.slice(0,8)
    .map(o=>`${o.leg.line.key} at ${o.s.toFixed(0)} m, ${clock(o.second)}, ${o.long.toFixed(0)} s`).join('; '));
  if(r.knots.length)console.log('  buses in a ring: '+r.knots.join('; '));
  const kinds={};for(const f of r.faults)(kinds[f.what]??=[]).push(f);
  for(const [what,l] of Object.entries(kinds))console.log(`  FAULT ${what}: ${l.length}; `+l.slice(0,12)
    .map(f=>`${f.line} ${clock(f.second)} at ${f.s||f.x+' '+f.z} ${f.text}`).join('; '));
}

const args=process.argv.slice(2);
const flag=n=>args.includes(n)&&!!args.splice(args.indexOf(n),1);
const repair=flag('--repair'),draft=flag('--draft');
const kept=()=>existsSync(WAITS)?JSON.parse(readFileSync(WAITS)):{};
let bad=0;
for(const kind of args.length?args:Object.keys(dayKinds)){
  if(!dayKinds[kind])throw Error('no such day: '+kind);
  if(repair){
    const found=mend(net,kind,text=>console.log(`  ${kind}: ${text}`));
    const waits={...kept(),[kind]:found}; // read again: another run may have written
    writeFileSync(WAITS,'{\n'+Object.entries(waits).map(([k,l])=>
      `"${k}":[`+l.map(o=>'\n '+JSON.stringify(o)).join(',')+']').join(',\n')+'}\n')
  }
  const r=make(kind,kept()[kind]??[]);report(kind,r);
  if(r.faults.length&&!draft){bad++;console.log(`  REFUSED: ${r.faults.length} faults`);continue}
  writeFileSync(at(`public/world/bus-${kind}.gz`),r.file)
}
if(bad)process.exitCode=1
