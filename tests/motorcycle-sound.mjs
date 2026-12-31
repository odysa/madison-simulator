// node tests/motorcycle-sound.mjs, or BIKE=<id> node tests/motorcycle-sound.mjs
// Gears and revs of each motorcycle, and its sound, listened to on the sound card of
// sound-card.mjs. What the numbers must be comes from recordings of the real ones.
import assert from 'node:assert/strict';
import {Engine} from '../src/motorcycle-engine.js';
import {MotorcycleSound,blend} from '../src/motorcycle-sound.js';
import {earOf} from '../src/motorcycle-seat.js';
import {SoundCard} from './sound-card.mjs';
import {TONES,judge,judgeAlso,loudness,measure,whistle} from './motorcycle-tones.mjs';
import {each,chosen} from './motorcycles.mjs';

const mph=.44704,near=(a,b,e,text)=>assert(Math.abs(a-b)<=e,`${text}: ${a}, not ${b}`);
// From quiet to loud when standing, as published, and how much louder wide open is than idle.
const order=['tourer','sport','cruiser','racer','vfour'];
// An engine that does what the test says. The real one has the same fields.
class Stand{
  constructor(bike){this.opens=bike.engine.flap;this.rest={rpm:bike.engine.idle,load:0,gear:0,clutch:1,cut:0,limiting:false,running:true,speed:0};this.update()}
  update(values){
    Object.assign(this,this.rest,values);
    this.flap=this.opens?Math.max(0,Math.min(1,(this.rpm-this.opens[0])/(this.opens[1]-this.opens[0]))):1
  }
}
const setup=()=>{const ctx=new SoundCard(48000),mix=ctx.createGain();mix.connect(ctx.destination);return {enabled:true,zone:'game',ctx,mix}};
const begin=(bike,engine=new Stand(bike),ready=true)=>{
  const audio=setup(),sound=new MotorcycleSound(audio,engine,bike);
  if(ready){sound.prepare();clearTimeout(sound.later);while(!sound.push(50));}
  return {audio,sound,ctx:audio.ctx}
};
const join=parts=>{const all=new Float32Array(parts.reduce((n,q)=>n+q.length,0));let at=0;for(const q of parts){all.set(q,at);at+=q.length}return all};
// In the game ride.js moves the engine, and the sound only reads it.
const move=(sound,{ear,...values},dt=1/60)=>{sound.engine.update(values,dt);sound.update({ear},dt)};
// Rides for so many seconds, 60 pictures each, and returns what came out.
const hear=({sound,ctx},seconds,values,each)=>join(Array.from({length:Math.round(seconds*60)},(_,i)=>{
  const now=typeof values==='function'?values(i/60):values;
  if(now)move(sound,now);each?.(i/60);return ctx.play(1/60)[0]
}));
const rms=q=>Math.sqrt(q.reduce((s,v)=>s+v*v,0)/q.length);
const top=q=>q.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
// A click is a jump from one sample to the next that the engine itself never makes. Returns the
// largest one, after taking away what the ear would not call a click: everything below 5 kHz.
function snap(q){
  let most=0;
  for(let i=4;i<q.length;i++)most=Math.max(most,Math.abs(q[i]-4*q[i-1]+6*q[i-2]-4*q[i-3]+q[i-4]));
  return most
}
{
  const calm=Float32Array.from({length:4800},(_,i)=>.3*Math.sin(i*.05)),cut=calm.map((v,i)=>i<2415?v:0);
  assert(snap(cut)>100*snap(calm),'the test does not find a click')
}
const levels={};

await each(bike=>{
// ---- Gears
{
  const {engine:{idle,redline,ratios,shift},perMeter}=bike,e=new Engine(bike);
  const run=(seconds,ride,each,dt=1/60)=>{for(let t=0;t<seconds;t+=dt){e.update(ride(t),dt);each?.(t)}};
  let low=Infinity,high=0,last=0;
  run(3,()=>({speed:0}),()=>{low=Math.min(low,e.rpm);high=Math.max(high,e.rpm)});
  assert.equal(e.gear,0);assert(low>idle-60&&high<idle+60&&high-low>5,`idle from ${low} to ${high}`);
  // Pull away gently to 25 mph and on to 45: up through the gears, one by one.
  const ups=[];let v=0;
  const step=(to,rate,ride)=>run(12,()=>{v+=Math.max(-rate/60,Math.min(rate/60,to-v));return {speed:v,...ride()}},()=>{
    assert(e.rpm>idle*.85&&e.rpm<=redline,'revs '+e.rpm);
    if(e.gear!==last){ups.push(e.gear);last=e.gear}
  });
  step(25*mph,3,()=>({throttle:v<25*mph-.2?1:.56}));
  near(e.rpm,Math.max(idle,25*mph*perMeter[e.gear]),20,'revs at 25 mph');assert(ups.length>1);
  step(45*mph,6.5,()=>({throttle:1}));
  assert(ups.length>2&&ups.every((g,i)=>g===i+1),'up through '+ups);assert(e.load>.4);
  // Where it shifts up at an easy pace the next gear is not too long.
  assert.equal(shift.length,ratios.length-1);
  shift.forEach((kmh,i)=>assert(kmh/3.6*perMeter[i+2]>=1.2*idle,`gear ${i+2} at ${kmh} km/h gives only ${kmh/3.6*perMeter[i+2]}`));
  // Brake to a stop: back down, shut, and into neutral after a moment.
  ups.length=0;step(0,5,()=>({brake:1}));
  assert(ups.at(-1)===0&&ups.at(-2)===1&&ups.every((g,i)=>!i||g<ups[i-1]),'down through '+ups);
  assert(e.load<.05);
  // A steady speed with a little wobble never hunts between two gears.
  for(let speed=1;speed<=46;speed++){
    e.reset();run(5,t=>({speed:Math.min(speed*mph,t*6),throttle:.6}));
    let gear=e.gear,shifts=0;
    run(20,t=>({speed:speed*mph+.18*Math.sin(t*3),throttle:.6}),()=>{if(e.gear!==gear){gear=e.gear;shifts++}});
    assert(shifts<2,'hunts between gears at '+speed+' mph');
    assert(e.rpm<=.6*redline&&e.rpm>.85*idle,e.rpm+' revs at '+speed+' mph')
  }
  // The same ride at 15, 60 and 144 pictures a second ends the same way.
  const ends=[15,60,144].map(fps=>{e.reset();run(9,t=>({speed:Math.min(15,t*2.5),throttle:.7}),null,1/fps);return [e.gear,e.rpm]});
  for(const [gear,rpm] of ends){assert.equal(gear,ends[0][0]);near(rpm,ends[0][1],.0025*redline,'revs')}
  // A jump to a high speed finds its gear at once. Odd input is harmless.
  e.reset();run(.6,()=>({speed:20,throttle:1}));assert(e.gear>=Math.min(4,ratios.length-2));
  run(.5,()=>({speed:.1,throttle:0}));assert.equal(e.gear,1);
  e.update();e.update({},0);e.update({speed:-.6,throttle:0},9);assert(Number.isFinite(e.rpm)&&e.rpm>=.85*idle)
}

// ---- The loops
// The engine is a row of loops. The test looks at them, and then listens.
const audio=setup(),first=new MotorcycleSound(audio,new Stand(bike),bike);
first.prepare();clearTimeout(first.later);
let pieces=1;while(!first.push(0))pieces++;
const {made}=first,{steps,noises}=made,{idle,limiter:[limiter],quick}=bike.engine;
// Every piece is a bit of the work, so a picture never waits for it.
assert(pieces>15000,'the work comes in only '+pieces+' pieces');
assert(steps[0].rpm<idle&&steps.at(-1).rpm>limiter&&steps.every((s,i)=>!i||s.rpm/steps[i-1].rpm<1.2),'the loops leave a gap');
const bytes=[...steps.map(s=>s.buffer),...Object.values(noises)].reduce((n,b)=>n+4*b.length*b.numberOfChannels,0);
assert(bytes<16e6,`the loops take ${(bytes/1e6).toFixed(1)} MB`);
for(const {rpm,cycles,buffer} of steps){
  assert(Number.isInteger(cycles)&&cycles>8);near(cycles*120/rpm,buffer.duration,1e-6,'whole cycles');
  for(const q of buffer.data){
    assert(q.every(Number.isFinite)&&top(q)>1e-5&&top(q)<1,`loop at ${rpm}: ${top(q)}`);
    // Where a loop starts again it is as smooth as anywhere else.
    const ring=join([q.subarray(-8),q.subarray(0,8)]);
    assert(snap(ring)<=1.001*snap(q),`the loop at ${Math.round(rpm)} clicks`)
  }
}
for(const b of [noises.starter,noises.chain])assert(snap(join([b.data[0].subarray(-8),b.data[0].subarray(0,8)]))<=1.001*snap(b.data[0]),'a noise clicks');
for(let rpm=idle*.8;rpm<limiter*1.05;rpm*=1.013){
  const w=blend(steps,rpm),near_=blend(steps,rpm*1.0005);
  assert(w.filter(Boolean).length<3&&w.every((v,i)=>v>=0&&v<=1.0001&&Math.abs(v-near_[i])<.02),'the fade between two loops jumps')
}
const start=(engine=new Stand(bike))=>{const r=begin(bike,engine,false);r.sound.made=made;return r};
const steady=(values,seconds=1.6)=>hear(start(),seconds+.4,values).subarray(19200);

// ---- The tone
// What comes out of the loudspeaker is compared with what recordings show, see motorcycle-tones.mjs.
{
  const missed=[];
  for(const state of ['idle','town','full']){
    const {rpm,load}=TONES[bike.id][state],r=judge(bike.id,state,measure(steady({rpm,load,gear:state==='idle'?0:2,clutch:state==='idle'?0:1},2.02),rpm));
    assert.deepEqual(r.beat,[],'not the beat of its engine');missed.push(...r.tone.map(t=>state+' '+t))
  }
  // Metal clatters at idle. It does not whistle.
  const [over,hz]=whistle(steady({rpm:TONES[bike.id].idle.rpm,load:.05},4));
  assert(over<9,`a tone at ${hz.toFixed(0)} Hz, ${over.toFixed(1)} dB over its surroundings`);
  // One of 27. The pictures these numbers come from are no better.
  assert(missed.length<2,missed.join('; '));
  for(const at of TONES[bike.id].also??[])assert.deepEqual(judgeAlso(at,measure(steady({rpm:at.rpm,load:at.load,gear:2}),at.rpm)),[])
}
// ---- Loudness
// The real ones differ by 19 dB when standing. The game keeps their order, over all motorcycles below, and squeezes the rest.
{
  const still=steady({rpm:idle}),wide=steady({rpm:limiter*.96,load:1,gear:2}),half=steady({rpm:limiter/2,load:.1});
  const l=levels[bike.id]={idle:loudness(still),half:loudness(half),full:loudness(wide)};
  near(l.full-l.idle,TONES[bike.id].louder,6,'dB between idle and wide open');
  // Trees reach a peak of .354 and the lake .29, and the mixer turns all down to .87. That leaves
  // room for .5, also in a storm of wind at the highest speed.
  const storm=steady({rpm:limiter*.96,load:1,gear:2,speed:90});
  for(const q of [wide,storm])assert((top(q)+.354+.29)*.87<1,'peak '+top(q));
  // Up there the wind covers most of the engine.
  const only=(...off)=>{
    const r=start(),q=hear(r,2,()=>{if(r.sound.nodes?.crank)for(const n of off)r.sound.nodes[n].gain.value=0;return {rpm:limiter*.96,load:1,gear:2,speed:85}});
    return loudness(q.subarray(38400))
  };
  const air=only('body'),engine=only('wind','gust','gale','squall','tires');
  assert(air>engine+2,`wind of ${air} and an engine of ${engine} dB at 190 mph`);
  assert(l.idle>-48&&l.full<-19,JSON.stringify(l));
  // Up through the revs it grows evenly, without a hole or a boom where two loops meet or a pipe
  // rings. More throttle is louder everywhere, wide open by far.
  const places=13,sweep=load=>Array.from({length:places},(_,i)=>loudness(steady({rpm:idle*(limiter/idle)**(i/(places-1)),load,gear:2},.5)));
  const [shut,part,open]=[0,.4,1].map(sweep);
  for(let i=0;i<places;i++){
    assert(open[i]>shut[i]+2.5&&part[i]>shut[i]-.3&&open[i]>part[i]+1,`throttle at place ${i}: ${shut[i]}, ${part[i]}, ${open[i]} dB`);
    if(i&&i<places-1)near(open[i],(open[i-1]+open[i+1])/2,2.5,'loudness on the way up, place '+i)
  }
  assert(open.at(-1)>open[0]+9)
}
// ---- In step
// All loops run from one moment on, driven by one signal, so two neighbors never drift apart.
{
  const r=start(),{ctx}=r;
  hear(r,5,t=>({rpm:idle+(limiter-idle)*(.5-.5*Math.cos(t*2.1)),load:.5+.5*Math.sin(t*5),gear:2,speed:9}));
  const turns=[...ctx.sources].filter(s=>steps.some(t=>t.buffer===s.buffer)).map(s=>{const t=steps.find(t=>t.buffer===s.buffer);return s.at/s.buffer.length*t.cycles%1});
  assert.equal(turns.length,steps.length);
  for(const t of turns){const d=Math.abs(t-turns[0]);assert(Math.min(d,1-d)<1e-6,'the loops drift apart by '+d)}
}
// ---- No click
// Every change a rider can make, listened to sample by sample, twice. First with loops that
// hold one value and with all noises silent: then what comes out is how loud each moment is, and
// no jump can hide behind the noise of an engine. After that with the real loops. Chance is
// switched off so that a pop from the exhaust is not taken for a click.
{
  const chance=Math.random;Math.random=()=>.5;
  const flat=(b,v)=>{const c={...b,data:b.data.map((q,i)=>new Float32Array(q.length).fill(Array.isArray(v)?v[i]:v))};c.getChannelData=i=>c.data[i];return c};
  const {signals}=noises,still_=flat(signals,[1,0,0]);still_.data[2]=signals.data[2];
  const plain={steps:steps.map(s=>({...s,buffer:flat(s.buffer,[.05,.2,.05,.01,.01])})),
    noises:{...Object.fromEntries(Object.entries(noises).map(([k,b])=>[k,flat(b,k==='starter'?.05:0)])),signals:still_}};
  const wide=snap(steady({rpm:limiter*.96,load:1,gear:2})),part=snap(steady({rpm:limiter*.7,load:1,gear:2})),slow=snap(steady({rpm:idle}));
  for(const [loops,loud,quiet] of [[plain,.0045,.0045],[made,1.3*Math.max(wide,part),1.3*slow]]){
    const audio=setup(),{ctx}=audio,r={ctx},silent=ctx.createBuffer(2,480,24000);
    const next=()=>{r.sound=new MotorcycleSound(audio,new Stand(bike),bike);r.sound.made=loops;if(loops===plain)r.sound.hush=silent;return r.sound};
    let sound=next();
    // The end of the last part belongs to it, since a jump likes to sit between two of them.
    let last=new Float32Array(8);
    const calm=(what,most,seconds,values)=>{const q=hear(r,seconds,values),s=snap(join([last,q]));last=q.slice(-8);assert(s<most,`${what} clicks${loops===plain?' (one value)':''}: ${s} over ${most}`);return q};
    const still={rpm:idle,load:0,gear:0},ride=(rpm,load,more)=>({rpm,load,gear:2,speed:15,...more});
    const starting=calm('the starter',Math.max(loud,3*quiet),1,{...still,running:false});
    assert(top(starting)>.005,'the starter is silent');
    calm('waking up',2*quiet,.6,still);
    calm('a blip',loud,.8,t=>({rpm:idle+(limiter-idle)*.6*Math.sin(Math.min(1,t/.7)*Math.PI),load:t<.25?.9:0,gear:0}));
    calm('pulling away',1.2*loud,1.2,t=>ride(idle+(limiter*.95-idle)*t/1.2,1,{clutch:Math.min(1,t)}));
    const long=quick?.06:.3,cut=calm('a gear change',1.6*loud,1,t=>{
      const s=(t-.4)/long,inside=s>0&&s<1;
      return ride(limiter*(s<0?.95:s<1?.95-.2*s:.75),!inside||quick?1:0,{cut:inside?1:0,gear:s<.5?2:3,clutch:inside&&!quick?0:1})
    });
    // While it changes gear there is less to hear.
    const at=.4+long*.75;assert(rms(cut.subarray(48000*at-240,48000*at+240))<.6*rms(cut.subarray(9600,16800)),'no gap in a gear change');
    const limit=calm('the limiter',1.6*loud,1,ride(limiter,1,{limiting:true}));
    const parts=Array.from({length:40},(_,i)=>rms(limit.subarray(9600+i*960,10560+i*960)));
    assert(Math.min(...parts)<.75*Math.max(...parts),'the limiter does not stutter');
    calm('a shut throttle',1.2*loud,1,t=>ride(limiter*(.9-.3*t),0));
    calm('coming to a stop',2*quiet,.6,still);
    // Pause, the sound switch and another motorcycle, all in the middle of a pull.
    const q=calm('getting on again',loud,.5,ride(limiter*.7,1));assert(top(q)>.05);
    calm('the end of the updates',loud,.8,null);
    calm('going on',loud,.5,ride(limiter*.7,1));sound.stop();const end=calm('a pause',loud,.6,null);
    assert(top(end.subarray(-4800))<1e-6,'still sounding after a pause');
    calm('the end of the pause',loud,.5,ride(limiter*.7,1));sound.leave();
    assert(!sound.made&&!sound.work,'the loops of the last motorcycle are kept');
    sound=next();calm('another motorcycle',loud,.6,still);
    // The drone takes the ear far away at once, and back.
    calm('a pull',loud,.5,ride(limiter*.7,1));calm('the start of the drone',loud,.5,ride(limiter*.7,1,{ear:{far:40,behind:1}}));calm('its landing',loud,.5,ride(limiter*.7,1))
  }
  Math.random=chance
}
// ---- Until the loops are there
// They take a moment to make, and until then the plain sound plays. The change is smooth.
{
  const r=start(new Engine(bike)),{sound}=r,count=r=>r.ctx.sounding().length;sound.made=null;sound.prepare=()=>{};
  const before=hear(r,1,{speed:8,throttle:.6});assert(rms(before.subarray(24000))>.004,'nothing to hear without the loops');
  const loud=snap(before.subarray(24000));sound.made=made;
  const both=hear(r,.6,{speed:8,throttle:.6});
  assert(r.sound.nodes.hum);hear(r,.2,{speed:8,throttle:.6});assert.equal(count(r),steps.length+3,'the plain sound goes on unheard');
  assert(rms(both.subarray(-9600))>.002&&snap(both)<Math.max(3*loud,2*snap(both.subarray(-9600))),'the change from the plain sound clicks');
  // The starter turns for the first second, so it may not wait for the loops. It is made first.
  const early=start(),turn=early.sound;turn.made=null;turn.prepare();clearTimeout(turn.later);
  let n=0;while(!turn.noises.starter){turn.push(0);n++}
  assert(n<.02*pieces,`the starter comes after ${n} pieces`);
  assert(rms(hear(early,.5,{rpm:260,running:false}).subarray(9600))>.002,'the starter waits for the loops');
  turn.leave();
  // It is as loud as the loops from idle to wide open, and as quiet while a gear changes.
  const plain=values=>{const r=start();r.sound.made=null;r.sound.prepare=()=>{};return loudness(hear(r,1.2,values).subarray(19200))};
  for(const values of [{rpm:idle},{rpm:limiter*.35,load:.25,gear:2},{rpm:limiter*.7,gear:2},{rpm:limiter*.7,load:.5,gear:2},{rpm:limiter*.95,load:1,gear:2},{rpm:limiter*.8,gear:2,cut:1}])
    near(plain(values),loudness(steady(values)),3,'the plain sound with '+JSON.stringify(values));
  hear(r,2,t=>({speed:t*9,throttle:1}));assert(r.sound.engine.gear>1);
  // Nothing in the sound moves the engine. It would run twice as fast.
  const {engine}=r.sound,{time,rpm,gear}=engine;for(let i=0;i<30;i++)r.sound.update({},1/60);
  assert.deepEqual([engine.time,engine.rpm,engine.gear],[time,rpm,gear])
}
// ---- Where one listens
// The drone hears the motorcycle too.
{
  const p={state:{x:10,z:20,yaw:90},eye:1.4};
  const back=earOf({x:4,y:1.4,z:20},p),front=earOf({x:16,y:1.4,z:20},p);
  near(back.far,6,1e-9,'distance');near(back.behind,1,1e-9,'behind');near(front.behind,-1,1e-9,'before');
  const from=ear=>rms(steady({rpm:idle*2,load:.4,ear},.6)),behind=from({far:6,behind:1});
  assert(behind>1.2*from({far:6,behind:-1}),'the pipes point backward');
  assert(from({far:60,behind:1})<.15*behind&&from({far:1000,behind:1})<.01*behind,'it does not fade with distance')
}
// ---- The graph
{
  const r=start(),{sound,ctx,audio}=r,ride={rpm:idle*3,load:.5,gear:2,speed:11};
  hear(r,.2,ride);const count=ctx.made,sources=ctx.sounding().length;hear(r,1.5,ride);
  assert.equal(ctx.made,count,'the graph is built once');
  // One source for each step, and noise, chain and unrest.
  assert.equal(sources,steps.length+3);
  // Everything leads to the game's own mixer and nothing goes round it.
  const inner=[...ctx.nodes].filter(n=>n!==audio.mix&&n!==ctx.destination);
  assert.equal(inner.filter(n=>[...n.to].some(e=>e.to===audio.mix)).length,1);
  assert(!inner.some(n=>[...n.to].some(e=>e.to===ctx.destination)));
  // One slow picture must not interrupt it. If no other follows, it ends by itself.
  const {gain}=sound.nodes.out;hear(r,.15,null);assert(gain.value>.8);
  hear(r,.7,null);assert(gain.value<.01,'it should fall silent by itself');
  sound.stop();hear(r,.5,null);assert.equal(ctx.sounding().length,0);
  assert.equal([...ctx.nodes].filter(n=>n!==audio.mix&&n!==ctx.destination).length,0,'nodes are left connected')
}
// The sound switch, pause, the title, a suspended context and a hidden tab
// end it. It returns on the next picture, and leaves nothing behind.
{
  const r=start(),{sound,ctx,audio}=r,ride={rpm:idle*2,load:.5,gear:2,speed:9};
  const off=[()=>{audio.enabled=false;return ()=>audio.enabled=true},()=>{audio.zone='pause';return ()=>audio.zone='game'},
    ()=>{audio.zone='title';return ()=>audio.zone='game'},()=>{ctx.state='suspended';return ()=>ctx.state='running'},
    ()=>{globalThis.document={hidden:true};return ()=>delete globalThis.document}];
  for(const silence of off){
    hear(r,.1,ride);const n=ctx.sounding().length;assert(n>steps.length);
    const back=silence();hear(r,1/60,ride);
    assert(!sound.nodes);sound.horn();assert(ctx.sounding().length<=n,'a horn in silence');
    hear(r,.5,null);assert.equal(ctx.sounding().length,0,'still sounding');back()
  }
  for(let i=0;i<5;i++){hear(r,.05,ride);sound.stop();sound.stop();hear(r,.4,null)}
  assert.equal([...ctx.nodes].filter(n=>n!==audio.mix&&n!==ctx.destination).length,0,'nodes are left connected');
  // Without any audio, for a visitor who keeps it off, nothing happens and nothing is made.
  for(const none of [null,undefined,{},{enabled:true,zone:'game'}]){
    const s=new MotorcycleSound(none,new Engine(bike),bike);
    s.start();move(s,{speed:9,throttle:.5});s.horn();s.stop();assert(s.engine.rpm>0&&!s.work&&!s.made)
  }
}
// The horn: two steady tones, once per press.
{
  const r=begin(bike,new Stand(bike),false),{sound,ctx,audio}=r;
  sound.horn();sound.horn();
  const tones=ctx.sounding();
  assert.equal(tones.length,2);
  for(const t of tones)assert(t.frequency.value>=300&&t.frequency.value<=600);
  const q=hear(r,.8,null);
  assert(Math.abs(q[0])<1e-4&&top(q)>.02&&top(q)<.09,'horn '+top(q));assert(top(q.subarray(23000,24000))<.003);
  assert.equal(ctx.sounding().length,0);assert.equal([...ctx.nodes].filter(n=>n!==audio.mix&&n!==ctx.destination).length,0);
  sound.horn();assert.equal(ctx.sounding().length,2,'it can be used again');
  // With the throttle open it is still heard over the engine, and the mixer still has room.
  const wide={rpm:limiter*.96,load:1,gear:2},loud=start();hear(loud,.5,wide);loud.sound.horn();
  const both=hear(loud,.34,wide),more=loudness(both.subarray(2400,14400))-loudness(steady(wide));
  assert(more>2,`the horn adds ${more} dB to an open throttle`);
  assert((top(both)+.354+.29)*.87<1,'peak '+top(both))
}
console.log(`${bike.id}: sound and gears passed, ${steps.length} loops in ${pieces} pieces, ${(bytes/1e6).toFixed(1)} MB, idle ${levels[bike.id].idle.toFixed(1)} and full ${levels[bike.id].full.toFixed(1)} dB`)
});
// The order of the real ones, at idle, at half their highest revs and wide open. An ear needs almost
// 1 dB to hear a difference.
for(const state of ['idle','half','full'])order.filter(id=>levels[id]).forEach((id,i,all)=>assert(!i||levels[id][state]>levels[all[i-1]][state]+(chosen.length===5?.7:0),`${id} should be louder than ${all[i-1]}: ${JSON.stringify(levels)}`));
if(chosen.length>1)console.log('order of loudness passed')
