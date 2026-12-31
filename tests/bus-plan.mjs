// The stored days of the buses, as the game plays them, checked from the
// shipped files alone.
import assert from 'node:assert/strict';
import {world as w,net,load,json} from './bus-near.mjs';
import {upperLevel} from '../src/overpasses.js';
import {dayKinds} from '../src/bus-clock.js';
import {network,runsOf,PAD} from '../src/bus-net.js';
import {body,place,follow,stand,overlap,vehicles} from '../src/bus-chassis.js';
import {readPlan,at,roughly,drive,driven,STEP} from '../src/bus-plan.js';
import {check} from '../scripts/bus/check.mjs';

const lines=json('bus-lines'),times=json('bus-times');
const line=key=>net.lines.find(l=>l.key===key);

// ---- lines and trips
assert.deepEqual([net.lines.length,net.stops.length],[36,152]);
assert.deepEqual([...new Set(net.lines.map(l=>l.route))].sort(),
  '28 38 65 80 81 82 84 A B C D E F J O R'.split(' '));
assert.equal(network(lines).runs.length,0,'stops and lines work without the times');
for(const l of net.lines){
  assert.ok(!l.x,'nothing is unfolded before it is needed');
  const [a,b,c,d]=l.box;
  for(let s=0;s<=l.length;s+=9){
    const p=l.at(s),q=l.rough(s);
    assert.ok(p.x>a&&p.x<c&&p.z>b&&p.z<d&&l.near(p.x,p.z));
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<3,l.key);
    assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-6&&l.limit(s)>.8&&l.limit(s)<=13.42)
  }
}
// Route 84 has its printed minutes at a stop where the City counts its riders.
assert.deepEqual(net.stop.get('2023').routes,['80']);
{
  const {stop,minute}=net.runs.find(r=>r.route==='84'&&r.minute[0]===9*60+14);
  assert.equal(minute[stop.indexOf(net.stop.get('2125'))],9*60+37)
}
const signs=new Set(net.runs.map(r=>r.label+' '+r.text));
for(const name of ['A1 1-SUN PRAIRIE','D2 2-AIRPORT','80 MEMORIAL UNION','84 EAGLE HEIGHTS VIA U.W. CAMPUS'])
  assert.ok(signs.has(name),name);
// On January 18 most D2 buses go on to Epic, at the minutes of a Saturday.
{
  const west=kind=>runsOf(net,kind).filter(r=>r.line.key==='D west');
  const epic=west('holiday').filter(r=>r.text==='2-EPIC CAMPUS').length;
  assert.equal(epic,13);
  assert.deepEqual(west('holiday').map(r=>r.minute),west('saturday').map(r=>r.minute))
}
for(const r of net.runs){
  assert.ok(!/ or |ending|stop/i.test(r.text));
  assert.ok(r.s.length>1&&r.s.length===r.minute.length&&r.s.length===r.stop.length);
  assert.ok(r.minute.every((m,i)=>!i||m>=r.minute[i-1])&&r.s.every((s,i)=>!i||s>r.s[i-1]));
  assert.ok(r.stop.every((o,i)=>!!o===(r.s[i]>=0&&r.s[i]<=r.line.length)))
}

// ---- the body: x, z is the middle of the front part, as other code reads it
for(const [key,kind] of [['80 short loop','short'],['A west','long']]){
  const l=line(key),k=vehicles[kind],b=place(body(k),l,700),[a,c]=b.boxes;
  assert.ok(Math.hypot(b.fx-l.at(700).x,b.fz-l.at(700).z)<1e-3,'front axle on the line');
  assert.deepEqual([a.x,a.z,a.half],[b.x,b.z,b.half]);assert.equal(!!c,kind==='long');
  const nose=[b.x+b.dx*b.half,b.z+b.dz*b.half];
  assert.ok(Math.abs(Math.hypot(nose[0]-b.fx,nose[1]-b.fz)-k.front)<1e-6);
  assert.ok(Math.abs((a.half+(c?.half??0))*2-k.length)<1e-6);
  for(let s=700;s<1500;s+=.4)follow(b,l,s);
  const jump=place(body(k),l,b.s);
  assert.ok(Math.hypot(b.x-jump.x,b.z-jump.z)<.05,'placed or driven: the same')
}
// Heights: on the bridges of Campus Drive the wheels stand on the deck.
{
  const l=line('A west'),b=body(vehicles.long);let raised=0;
  for(let s=0;s<l.length;s+=2){
    follow(b,l,s);const {axles,bodies}=stand(b,w,upperLevel);
    assert.deepEqual([axles.length,bodies.length],[3,2]);
    for(const p of [...axles,...bodies])
      assert.ok(Number.isFinite(p.y)&&Math.abs(p.pitch)<.2&&Math.abs(p.roll)<.2,`${s}`);
    if(l.raised(s)){raised++;assert.ok(axles[0].y>w.floor(b.fx,b.fz)-.6)}
  }
  assert.ok(raised>20)
}
// The drive formula takes exactly its time and never lurches.
{
  const l=line('80 short loop'),o={};
  for(const [a,va,b,vb,t] of [[400,0,1016,0,140],[60,5,130,9,14],[2100,8,3000,3,130]]){
    const d=drive(l,a,va,b,vb,t);
    assert.ok(Math.abs(d.T[d.n]-t)<1e-9);assert.ok(Math.abs(d.f-1)<.05,`${d.f}`);
    let v=va,s=a;
    for(let i=.2;i<=t;i+=.2){
      driven(d,i,o);
      assert.ok(o.s>=s-1e-6&&o.v-v<=.23&&v-o.v<=.36,`${a} ${i} ${v} ${o.v}`);v=o.v;s=o.s
    }
    assert.ok(Math.abs(driven(d,t,o).s-b)<1e-6)
  }
}

// ---- the stored days, all of them from the first to the last bus in every step
const tell=(kind,f)=>
  `${kind} ${Math.floor(f.second/3600)}:${String(Math.floor(f.second/60)%60).padStart(2,'0')} `+
  `${f.what} ${f.line} at ${f.s} m ${f.text}`;
const middle=(l,q)=>l[Math.floor(l.length*q)];
for(const kind of Object.keys(dayKinds)){
  const plan=readPlan(load('bus-'+kind),net),runs=runsOf(net,kind);
  const legs=plan.duties.flatMap(d=>d.legs),trips=legs.filter(l=>!l.run.empty);
  assert.deepEqual(trips.map(l=>l.run.id).sort((a,b)=>a-b),runs.map(r=>r.id),
    kind+': every printed trip, and none twice');
  // An empty bus only comes before the first trip and after the last one.
  for(const d of plan.duties){
    const e=d.legs.map(l=>+!!l.run.empty).join('');
    assert.match(e,/^1*0+1*$/,kind);
    assert.ok(d.legs.every(l=>l.run.empty?!l.run.text&&!l.run.label&&!l.run.s.length&&
      d.legs.some(q=>q.run.route===l.route):l.route===l.run.route))
  }
  const found=check(plan),late=[];
  assert.deepEqual(found.faults.map(f=>tell(kind,f)),[],kind);
  // What the City prints, minute for minute, is what the buses keep.
  for(const p of found.times){
    if(p.end)continue;
    assert.ok(p.left>=p.due-.05,`${kind}: ${p.run.label} leaves ${p.stop.name} early`);
    late.push(p.left-p.due)
  }
  const inside=runs.reduce((n,r)=>n+r.s.filter((m,i)=>m>=0&&m<=r.line.length&&
    (r.leaves||i<r.s.length-1)).length,0);
  assert.equal(late.length,inside,kind+': every printed departure');
  late.sort((a,b)=>a-b);
  assert.ok(middle(late,.5)<30&&middle(late,.95)<100&&late.at(-1)<240,
    `${kind}: ${middle(late,.5)} ${middle(late,.95)} ${late.at(-1)} s late`);
  assert.ok(found.lights>5000);
  // Nobody can get on far from a stop, so nobody sees open doors there.
  for(const {run,s,open,from,to} of trips)for(let i=from;i<to;i++)
    assert.ok(!open[i]||run.calls.some(o=>Math.abs(o.s-s[i])<=50),`${kind}: open doors at ${s[i]} m of ${run.line.key}`);
  // where a bus is, with and without unfolding its line
  const o={},r={};let out=0;
  for(const d of plan.duties){
    assert.equal(at(d,d.begin-1,o),null);assert.equal(at(d,d.end+1,o),null);
    const t=d.begin+(d.end-d.begin)*.4;
    if(!at(d,t,o)||!roughly(d,t,r))assert.fail(kind);
    assert.ok(o.leg===r.leg&&o.doors>=0&&o.doors<=1&&(!o.stands||o.v===0));
    const p=o.line.at(o.s);if(Math.hypot(p.x-r.x,p.z-r.z)>90)out++
  }
  assert.ok(out<plan.duties.length*.02,`${kind}: ${out} rough places are far off`)
}
// The check sees every fault that it is there for.
{
  const hour={from:8*3600,to:8.5*3600},fresh=()=>readPlan(load('bus-class'),net);
  const what=(plan,o=hour)=>new Set(check(plan,o).faults.map(f=>f.what));
  const shift=(leg,by)=>{
    for(let i=leg.from;i<leg.to;i++)leg.t[i]+=by;leg.begin+=by;leg.end+=by
  };
  let plan=fresh();
  for(const d of plan.duties){for(const l of d.legs)shift(l,-90);d.begin-=90;d.end-=90}
  let seen=what(plan);assert.ok(seen.has('early')&&seen.has('red light'),[...seen].join());
  plan=fresh();plan.duties.push(...plan.duties.slice(0,90).map(d=>({...d,id:d.id+1e4})));
  assert.ok(what(plan).has('touch'));
  plan=fresh();
  for(const d of plan.duties){d.legs=d.legs.filter(l=>!l.run.empty);
    d.begin=d.legs[0].begin;d.end=d.legs.at(-1).end}
  seen=what(plan,{from:16*3600,to:19*3600,every:9});
  assert.ok(seen.has('appears')&&seen.has('vanishes'),[...seen].join());
  plan=fresh();
  for(const d of plan.duties)for(const l of d.legs)if(l.run.route==='80')
    for(let i=l.from;i<l.to;i++)if(l.begin>19*3600)l.t[i]+=150;
  assert.ok(what(plan,{from:19*3600,to:26*3600,every:1e4}).has('late 80s at night'))
}
{
  const plan=load('bus-class');
  assert.throws(()=>readPlan(plan,{...net,stamp:'other'}),/does not fit/)
}
console.log(`bus plan: ${net.runs.length} printed rows, ${Object.keys(dayKinds).length} stored days`);
