// The motorcycle's sound, made in code and played through the game's mixer.
//   const sound=new MotorcycleSound(audio,engine,bike); // audio is the game's Outdoors, ride.js moves
//                                                       // the engine
//   sound.update({ear},dt);                             // every frame while riding
//   sound.stop();  sound.horn();  sound.leave();        // leave: for good, another one was chosen
// ear is empty on the seat. For someone who listens from outside it is {far,behind}: meters, and
// from 1 behind the motorcycle to -1 before it.
// update() starts the engine when needed. It follows the sound switch, and it falls silent by
// itself soon after the updates end: on pause, indoors, in photo mode or in a hidden tab. No sound
// is fetched. The engine is a row of loops, one for each speed of the crank, from
// motorcycle-loops.js. All of them run together from the same moment, driven by one signal, so
// they never fall out of step, and only the two next to the present speed are heard. They are made
// in small pieces after the first update. Until then motorcycle-hum.js plays.
// Read from the engine: rpm, gear, load, clutch, cut, limiting, running, speed, flap.
import {clamp,mix} from './geo.js';
import {makeLoops,ease,heard,rate} from './motorcycle-loops.js';
import {makeNoises,popLong,chainAt} from './motorcycle-noises.js';
import {Hum} from './motorcycle-hum.js';

const loud=db=>10**(db/20);
// Steady noise for air and road, one for each ear, the same on every start.
function hush(ctx){
  const n=42000,buffer=ctx.createBuffer(2,n,24000);
  let seed=77031;
  for(const ear of [0,1]){
    const q=buffer.getChannelData(ear);
    for(let i=0;i<n;i++){seed=Math.imul(seed^seed>>>15,2246822519)+i|0;q[i]=(seed>>>0)/3037000500-.7071}
  }
  return buffer
}
// Leaves everything alone up to a peak of .36 and never lets more than .5 through. That is the
// room which the loudest trees and the lake leave.
const guard=Float32Array.from({length:1025},(_,i)=>{const x=i/512-1,a=Math.abs(x);return a<.36?x:Math.sign(x)*(.36+.14*Math.tanh((a-.36)/.14))});
// How much of each loop, with neighbors that are half alike.
export function blend(steps,rpm){
  const last=steps.length-1;let k=0;
  while(k<last-1&&steps[k+1].rpm<rpm)k++;
  const u=clamp(Math.log(rpm/steps[k].rpm)/Math.log(steps[k+1].rpm/steps[k].rpm)),even=1/Math.sqrt((1-u)**2+u*u+u*(1-u));
  return steps.map((_,i)=>i===k?(1-u)*even:i===k+1?u*even:0)
}
// The layers by load, and where one listens.
const layers=(load,ear)=>({
  shut:1-load**.9,open:load**.85,intake:load**.9*(ear?.3:1),metal:(1+.2*load)*(ear?.4:1),plates:ear?.6:1,
  near:ear?12000:7000,back:ear?.8+.2*ear.behind:1,far:ear?Math.min(1.2,3/Math.max(1,ear.far)):1
});

// Without spark or fuel only air is left. Exhaust shut and open, intake, metal.
const shares=(at,cut)=>[mix(at.shut,.4,cut),at.open*(1-cut),at.intake*mix(1,.5,cut),at.metal];

export class MotorcycleSound{
  constructor(audio,engine,bike){Object.assign(this,{audio,engine,bike,nodes:null,made:null,work:null,noises:null,beep:0})}
  // The same conditions under which the rest of the game may be heard.
  get audible(){
    const a=this.audio;
    return !!(a?.enabled&&a.zone==='game'&&a.ctx&&a.mix&&a.ctx.state==='running'&&!globalThis.document?.hidden)
  }
  // ---- Making the loops
  prepare(){
    if(this.made||this.work||this.left)return;
    const {bike,audio:{ctx}}=this,room=(channels,n,fs=rate)=>ctx.createBuffer(channels,n,fs);
    const noises=this.noises={};
    this.work=(function*(){
      yield* makeNoises(bike,room,noises);
      return {noises,steps:yield* makeLoops(bike,room)}
    })();
    this.pump()
  }
  // A slow computer comes back here only after each picture. There it works longer at a time.
  pump(){
    const then=performance.now();
    this.later=setTimeout(()=>{if(!this.push(clamp((performance.now()-then)/2,4,12)))this.pump()});
    this.later.unref?.()
  }
  // Works for this many ms. True when all is done.
  push(ms){
    const end=performance.now()+ms;let part;
    do part=this.work.next();while(!part.done&&performance.now()<end);
    if(part.done){this.made=part.value;this.work=null}
    return part.done
  }
  // ---- The graph
  start(){
    if(this.nodes||!this.audible)return;
    const {ctx,mix:to}=this.audio,made=[],sources=[];
    const node=(kind,set={},...to)=>{
      const n=ctx['create'+kind]();made.push(n);
      for(const [k,v] of Object.entries(set))if(n[k]?.setTargetAtTime)n[k].value=v;else n[k]=v;
      for(const t of to)n.connect(t);
      return n
    };
    const out=node('Gain',{gain:0},to),all=node('WaveShaper',{curve:guard},out);
    const noise=node('BufferSource',{buffer:this.hush??=hush(ctx),loop:true});sources.push(noise);
    // The whole motorcycle, as far away as it is.
    const away=node('Gain',{gain:1},all);
    // Air over the helmet, low and high, and tires on the road.
    const wind=node('Gain',{gain:0},all),air=node('BiquadFilter',{type:'lowpass',frequency:420,Q:.4},wind);noise.connect(air);
    const gale=node('Gain',{gain:0},all),edge=node('BiquadFilter',{type:'bandpass',frequency:1500,Q:.5},gale);noise.connect(edge);
    const tires=node('Gain',{gain:0},all),road=node('BiquadFilter',{type:'bandpass',frequency:860,Q:.5},tires);noise.connect(road);
    noise.start();
    this.nodes={ctx,node,made,sources,out,all,away,wind,air,gale,tires,set:new Map()};
    this.watch()
  }
  // The plain sound, until the loops are there.
  hum(){
    const {nodes:n,bike}=this;
    if(n.hum||n.crank)return;
    n.quiet=n.node('Gain',{gain:0},n.away);n.set.set(n.quiet.gain,0);
    n.hum=new Hum(n.node,n.ctx,n.quiet,bike,n.sources[0]);
    for(const s of n.hum.sources){s.start();n.sources.push(s)}
  }
  loops(){
    const {nodes:n,made:{steps,noises}}=this,{node,ctx,all}=n;
    if(n.crank)return;
    const loop=(buffer,...to)=>{const s=node('BufferSource',{buffer,loop:true},...to);n.sources.push(s);return s};
    const body=n.body=node('Gain',{gain:0},n.away);n.set.set(body.gain,0);
    // Exhaust: cut and limiter, the flap, and the way to the ear. It is loudest from behind.
    n.place=node('Gain',{gain:1},body);
    n.ear=node('BiquadFilter',{type:'lowpass',frequency:7000,Q:-3},n.place);
    n.flap=node('BiquadFilter',{type:'lowpass',frequency:9000,Q:-3},n.ear);
    n.exhaust=node('Gain',{gain:1},n.flap);
    const parts=n.parts=[n.exhaust,n.exhaust,body,body,body].map(to=>node('Gain',{gain:0},to));
    const split=node('ChannelSplitter');parts.slice(0,steps[0].buffer.numberOfChannels).forEach((p,i)=>split.connect(p,i));
    // One signal turns all loops. Slow unrest makes it wander, and the limiter bites into the exhaust.
    n.crank=node('Gain',{gain:1});
    n.revs=node('Gain',{gain:this.engine.rpm},n.crank);n.wander=node('Gain',{gain:0},n.crank);
    n.unrest=node('Gain',{gain:0},n.exhaust.gain);n.bite=node('Gain',{gain:0},n.exhaust.gain);
    n.gust=node('Gain',{gain:0},n.wind.gain);n.squall=node('Gain',{gain:0},n.gale.gain);
    const signals=node('ChannelSplitter');
    signals.connect(n.revs,0);signals.connect(n.wander,1);signals.connect(n.unrest,1);signals.connect(n.bite,2);
    signals.connect(n.gust,1);signals.connect(n.squall,1);
    const turning=[loop(noises.signals,signals)];
    n.steps=steps.map(({buffer,rpm})=>{
      const share=node('Gain',{gain:0},split),s=loop(buffer,share),turn=node('Gain',{gain:1/rpm},s.playbackRate);
      s.playbackRate.value=0;n.crank.connect(turn);turning.push(s);
      return share
    });
    n.chain=node('Gain',{gain:0},body);n.links=loop(noises.chain,n.chain);n.links.playbackRate.value=0;turning.push(n.links);
    // From one moment on, so that all are at the same point of the cycle for ever.
    n.begin=ctx.currentTime+.01;
    for(const s of turning)s.start(n.begin)
  }
  // One short noise.
  once(buffer,to,level,{rate=1,from=0,long=buffer.duration,at=0}={}){
    const {ctx}=this.nodes,s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+at;
    s.buffer=buffer;s.playbackRate.value=rate;g.gain.value=level;s.connect(g);g.connect(to);
    s.start(t,from,long);s.onended=()=>{s.disconnect();g.disconnect()}
  }
  pop(level,at=0){
    const {pops}=this.made.noises,k=Math.floor(Math.random()*3);
    this.once(pops,this.nodes.ear,level*(.7+.6*Math.random()),{rate:.85+.35*Math.random(),from:k*popLong,long:popLong,at})
  }
  starter(on){
    const {nodes:n}=this,now=n.ctx.currentTime;
    if(on===!!n.starter||!(this.made??this).noises?.starter)return;
    if(on){
      const g=n.ctx.createGain(),s=n.ctx.createBufferSource();
      s.buffer=(this.made??this).noises.starter;s.loop=true;g.gain.value=0;g.gain.setTargetAtTime(1,now,.012);
      // It comes up to speed.
      s.playbackRate.value=.45;s.playbackRate.setTargetAtTime(1,now,.05);
      s.connect(g);g.connect(n.away);s.start(now);n.starter=[s,g];n.sources.push(s);n.made.push(s,g)
    }else{
      const [s,g]=n.starter;n.starter=null;n.woke=now;
      g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.03);s.stop(now+.25)
    }
  }
  update({ear}={},dt=0){
    const e=this.engine;
    if(!this.audible)return this.stop();
    this.prepare();this.start();
    const {nodes:n,bike,made}=this,{voice:v,engine:{limiter:[limiter],quick}}=bike,now=n.ctx.currentTime;
    const {rpm,load,gear,clutch,cut,limiting,running,speed,flap}=e;
    // Only what changes is sent on. The first number counts at once, while nothing is heard yet.
    const go=(p,v,time=.02,from=now)=>{
      const was=n.set.get(p);if(was===v)return;
      n.set.set(p,v);if(was===undefined)p.value=v;else p.setTargetAtTime(v,from,time)
    };
    const at=layers(load,ear),parts=shares(at,cut);
    go(n.away.gain,ear?at.far:mix(1,.5,ease(36,80,speed)),.1);
    this.starter(!running);
    if(made){
      const first=!n.crank;this.loops();
      if(n.hum){
        go(n.quiet.gain,0,.05);
        if(now>n.begin+.6){n.hum.end();n.hum=null}
      }
      // Not before the loops begin.
      go(n.body.gain,running?1:0,first?.05:running?.03:.02,first?n.begin:now);
      go(n.revs.gain,rpm);go(n.wander.gain,rpm*mix(.007,.0015,clamp(rpm/limiter*2-.2)));
      blend(made.steps,rpm).forEach((w,i)=>go(n.steps[i].gain,w));
      // A quickshifter takes the power away at once, a hand on the clutch does not.
      const soon=quick?.005:.03,[shut,open,intake,metal,plates]=n.parts;
      [shut,open,intake,metal].forEach((p,i)=>go(p.gain,parts[i],[soon,soon,.02,.02][i]));
      go(plates.gain,at.plates*Math.max(1-clutch,gear?0:.5)*clamp(1.4-speed/4)*clamp(2-rpm/5000));
      const since=now-(n.woke??-9);
      go(n.unrest.gain,mix(.10,.03,clamp(rpm/limiter*3-.3))+.3*Math.exp(-since/.35),.05);
      go(n.bite.gain,limiting?-v.limit.deep:0,.012);
      go(n.flap.frequency,v.flap?v.flap.shut*(v.flap.open/v.flap.shut)**clamp(flap):12000,.05);
      go(n.ear.frequency,at.near,.1);go(n.place.gain,at.back,.1);
      go(n.links.playbackRate,speed/chainAt);go(n.chain.gain,v.final.level*(speed/chainAt)**1.2*(.6+.4*load)*(ear?.5:1),.05);
      if(running)this.events(e,dt)
    }else{
      this.hum();n.hum.follow(e,parts,go);go(n.quiet.gain,running?1:0,.05)
    }
    // Wind grows by about 10 dB from one speed to its double. Real wind grows faster still, and at
    // the end it covers most of the engine.
    const pace=speed/27,open=ear?0:v.screen,wind=.15*open*pace**1.45,gale=.062*open*pace**1.6;
    go(n.wind.gain,wind,.2);go(n.air.frequency,Math.min(1200,330+260*pace),.2);go(n.gale.gain,gale,.2);
    if(n.gust){go(n.gust.gain,.3*wind,.2);go(n.squall.gain,.35*gale,.2)}
    go(n.tires.gain,.02*Math.min(pace,2.4)**1.2*(ear?at.far*1.6:1),.12);
    // Fade out by itself if the next update never comes.
    const {gain}=n.out;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(1,now,.07);gain.setTargetAtTime(0,now+.3,.07);
    this.heard=now
  }
  // What happens at once: gears, the bark when the power is back, pops with a shut throttle.
  events({rpm,load,gear,cut},dt){
    const {nodes:n,bike:{voice:v,engine:{limiter:[limiter],quick}}}=this,{noises}=this.made,was=n.was??={gear,cut,hot:0};
    if(gear!==was.gear){
      const first=!was.gear||!gear;
      this.once(noises.clunk,n.parts[3],loud(v.loud.idle)*v.clunk.level*(first?1.5:1)*(.85+.3*Math.random()),{rate:.94+.12*Math.random()})
    }
    const full=loud(v.loud.full);
    if(quick&&was.cut>.5&&cut<=.5&&load>.4)this.pop(full*2.2*clamp(rpm/limiter+.2));
    // Fuel left in hot pipes goes off for a moment after the throttle shuts.
    was.hot=load>.5?Math.min(1,was.hot+dt*3):Math.max(0,was.hot-dt/1.6);
    const r=rpm/limiter;
    if(load<.08&&was.hot>.05&&r>.28&&r<.85&&Math.random()<v.crackle*was.hot*dt*1.6)this.pop(full*mix(.5,1.6,Math.random()));
    was.gear=gear;was.cut=cut
  }
  // Let go of the silent graph once the updates have ended for good.
  watch(){
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{
      if(!this.nodes)return;
      if(this.nodes.ctx.currentTime-(this.heard??0)>1)this.stop();else this.watch()
    },1500);
    this.timer.unref?.()
  }
  stop(){
    const n=this.nodes;
    if(!n)return;
    this.nodes=null;clearTimeout(this.timer);
    const now=n.ctx.currentTime,{gain}=n.out;
    gain.cancelScheduledValues(now);gain.setTargetAtTime(0,now,.04);
    n.sources[0].onended=()=>{for(const m of n.made)m.disconnect()};
    for(const s of n.sources)s.stop(now+.3)
  }
  // Another motorcycle was chosen. Its loops take the place of these.
  leave(){
    this.stop();clearTimeout(this.later);
    this.made=this.work=this.noises=null;this.left=true
  }
  // Two steady tones, one short friendly beep. Louder over a loud engine, and through the same guard.
  horn(){
    if(!this.audible)return;
    const {audio:{ctx,mix:to},engine:{rpm,load,cut},bike,nodes}=this,now=ctx.currentTime;
    if(now<this.beep)return;
    this.beep=now+.3;
    const amp=ctx.createGain(),soft=ctx.createBiquadFilter();
    soft.type='lowpass';soft.frequency.value=1900;
    const over=clamp(.6*(heard(bike,rpm,shares(layers(load),cut))+38.5),0,12);
    amp.gain.value=0;amp.gain.setTargetAtTime(.034*10**(over/20),now,.012);amp.gain.setTargetAtTime(0,now+.32,.03);
    soft.connect(amp);amp.connect(nodes?.all??to);
    const tones=this.bike.sound.horn.map(f=>{
      const o=ctx.createOscillator();
      o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(8),Float32Array.from([0,1,.55,.42,.24,.16,.1,.06])));
      o.frequency.value=f;o.connect(soft);o.start(now);o.stop(now+.6);return o
    });
    tones.at(-1).onended=()=>{for(const n of [...tones,soft,amp])n.disconnect()}
  }
}
