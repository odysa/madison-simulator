import {AudioReturn} from './audio-return.js';
import {file,clamp} from './geo.js';
import {activity,voices,lakeLevel,birds,canopyLevel,cycleLevels} from './soundscape.js';
import {isAfloat} from './sailing-rules.js';

// Resolve once per footfall. Piers override the underlying water mask.
export function footing(w,x,z,indoor){
  if(indoor||!w||!Number.isFinite(x)||!Number.isFinite(z))return 'stone';
  if(w.deck(x,z))return 'boards';
  return w.onLawn(x,z)?'grass':'stone'
}

// A short, filtered noise envelope for turf and a damped pair of wood
// resonances for a raised deck. The original heel transient remains.
export function contactBuffer(ctx,kind){
  const rate=ctx.sampleRate,b=ctx.createBuffer(1,Math.ceil(.24*rate),rate);
  const y=b.getChannelData(0);
  let prev=0;
  for(let i=0;i<y.length;i++){
    const t=i/rate,noise=Math.random()*2-1;
    prev+=.34*(noise-prev);
    y[i]=kind==='grass'?prev*Math.exp(-17*t)*(.62+.38*Math.cos(t*112)):
      (.48*Math.sin(1030*t)+.27*Math.sin(1660*t)+.14*noise)*Math.exp(-25*t)
  }
  return b
}

/** Coordinate-based environmental mix. No audio context is opened until a gesture. */
export class Outdoors {
  constructor(world,enabled){
    this.world=world;this.enabled=enabled;
    this.buffers={};this.tracks={};this.prev=-1;
    this.zone='title';
    this.layers=new Map();
    this.lifecycle=new AudioReturn(this);
  }
  recover(){this.lifecycle.wake(true)}
  listen(){this.lifecycle.listen()}
  restore(){
    this.fade();
    if(this.lastState)this.update(this.lastState,this.lastRig)
  }
  replaceClosed(){
    this.lifecycle.cancel();
    this.ctx.onstatechange=null;
    for(const track of this.layers.values())clearTimeout(track.timer);
    this.ctx=this.mix=this.bird=this.listener=null;
    this.nextBird=0;
    this.tracks={};this.layers=new Map();
    return this.init()
  }
  async init(){
    if(!this.enabled||!window.AudioContext)return;
    if(this.ctx)return this.recover();
    const a=this.ctx=new AudioContext();
    a.onstatechange=()=>this.lifecycle.changed(a);
    this.mix=a.createGain();this.mix.gain.value=.0001;this.mix.connect(a.destination);
    // Loading the mix must not depend on an autoplay promise settling.
    this.recover();
    await Promise.allSettled(['steps','bell','bike','lake','grove'].map(async key=>{
      const buf=this.buffers[key]??await this.decode(key);
      if(a!==this.ctx||a.state==='closed')return;
      this.buffers[key]=buf;
      if(key!=='steps'&&key!=='bell'){
        const source=a.createBufferSource();source.buffer=buf;source.loop=true;
        const gain=a.createGain();gain.gain.value=0;
        const filter=a.createBiquadFilter();
        filter.type=key==='grove'?'highpass':'lowpass';
        filter.frequency.value=key==='grove'?235:key==='bike'?2400:5300;
        filter.Q.value=-4;
        source.connect(filter).connect(gain).connect(this.mix);source.start();
        this.tracks[key]={source,gain:gain.gain,filter};
      }
    }));
    if(a===this.ctx)this.restore()
  }
  fade(){
    if(!this.mix)return;
    const t=this.ctx.currentTime;
    this.mix.gain.cancelScheduledValues(t);
    this.mix.gain.setTargetAtTime(!this.enabled||this.lifecycle.hidden?0:this.zone==='game'?.87:this.zone==='title'?.47:.22,t,.11);
    if(this.zone!=='game'||this.indoor)this.tracks.grove?.gain.setTargetAtTime(0,t,.14);
    if(this.zone!=='game'||!this.enabled||this.lifecycle.hidden){
      for(const key of this.layers.keys())this.layer(key,0);
      this.tracks.bike?.gain.setTargetAtTime(0,t,.094);
      this.tracks.tire?.gain.setTargetAtTime(0,t,.094);
      this.tracks.lake?.gain.setTargetAtTime(0,t,.21);
      this.bird?.gain.gain.setTargetAtTime(0,t,.05);
    }
  }
  mode(zone){this.zone=zone;this.fade()}
  toggle(){
    this.enabled=!this.enabled;
    if(this.enabled)this.init();else this.lifecycle.cancel();
    this.fade();return this.enabled
  }
  play(name,gain,rate,start=0,len=undefined){
    const a=this.ctx,buf=this.buffers[name];
    if(!buf||!a||!this.enabled||this.lifecycle.hidden||a.state&&a.state!=='running')return;
    const s=a.createBufferSource();s.buffer=buf;s.playbackRate.value=rate;
    const amp=a.createGain();amp.gain.value=gain;
    s.connect(amp);amp.connect(this.mix);s.start(0,start,len);
    s.onended=()=>{s.disconnect();amp.disconnect()}
  }
  step(fast,x,z){
    if(!this.ctx||!this.enabled)return;
    const surface=footing(this.world,x,z,this.indoor);
    if(surface!=='stone'){
      this.buffers[surface]??=contactBuffer(this.ctx,surface);
      this.play(surface,fast?.16:.106,.94+.12*Math.random())
    }
    let index=Math.floor(Math.random()*6);
    if(index===this.prev)index=(index+1)%6;
    this.prev=index;
    this.play('steps',(fast?.258:.167)*(surface==='grass'?.36:surface==='boards'?.68:1),(.892+Math.random()*.18)*(fast?1.118:1),index*.48,.48)
  }
  ring(){this.play('bell',.248,1)}
  // Fetch activity sounds on first use. Keep a decoded buffer for the
  // next visit. Silent layers do no audio processing after a short fade.
  async decode(name){
    const r=await fetch(await file('sound/'+name+'.mp3'));
    if(!r.ok)throw Error('No sound file');
    return this.ctx.decodeAudioData(await r.arrayBuffer())
  }
  layer(name,level,rate=1,pan=0,cutoff=0){
    const a=this.ctx;
    if(!a)return;
    let track=this.layers.get(name);
    if(!track){
      if(!level||!this.enabled)return;
      track={};
      this.layers.set(name,track);
      this.decode(name).then(buffer=>{
        if(a!==this.ctx||this.layers.get(name)!==track)return;
        track.buffer=buffer;
        if(this.enabled&&this.zone==='game'&&!this.lifecycle.hidden)this.layer(name,track.level,track.rate,track.pan,track.cutoff)
      }).catch(()=>{track.unavailable=true})
    }
    track.level=level;track.rate=rate;track.pan=pan;track.cutoff=cutoff;
    if(!track.buffer)return;
    const now=a.currentTime;
    if(!level){
      if(!track.source||track.timer)return;
      track.gain.gain.setTargetAtTime(0,now,.088);
      track.timer=setTimeout(()=>{
        track.timer=0;
        track.source.stop();track.source.disconnect();track.gain.disconnect();
        track.filter?.disconnect();track.panner?.disconnect();
        track.source=track.gain=track.panner=track.filter=null
      },1140);
      return
    }
    if(track.timer){clearTimeout(track.timer);track.timer=0}
    if(!track.source){
      const source=track.source=a.createBufferSource();
      const gain=track.gain=a.createGain();
      gain.gain.value=0;
      source.buffer=track.buffer;source.loop=true;
      source.connect(gain);
      let tail=gain;
      if(cutoff){
        track.filter=a.createBiquadFilter();
        tail=tail.connect(track.filter);
        if(a.createStereoPanner)tail=tail.connect(track.panner=a.createStereoPanner())
      }
      tail.connect(this.mix);
      source.start(0,(now*.93)%track.buffer.duration)
    }
    track.filter?.frequency.setTargetAtTime(cutoff,now,.16);
    track.panner?.pan.setTargetAtTime(pan,now,.11);
    track.gain.gain.setTargetAtTime(level,now,.127);
    track.source.playbackRate.setTargetAtTime(rate,now,.19)
  }
  tire(){
    // Separate unpitched road texture from the short drivetrain loop.
    // A short taper at the seam keeps the loop free of endpoint clicks.
    const a=this.ctx,source=a.createBufferSource(),gain=a.createGain();
    const n=Math.floor(a.sampleRate*2.9),b=a.createBuffer(1,n,a.sampleRate),data=b.getChannelData(0);
    let rumble=0;
    for(let i=0;i<n;i++){
      const grain=Math.random()-.5;
      rumble+=.063*(grain-rumble);
      data[i]=(rumble+.095*grain)*Math.min(1,i/96,(n-1-i)/96)
    }
    const filter=a.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=-4;
    source.buffer=b;source.loop=true;gain.gain.value=0;
    source.connect(filter).connect(gain).connect(this.mix);source.start();
    return this.tracks.tire={source,gain:gain.gain,filter}
  }
  update(s,rig){
    if(!this.ctx||this.zone!=='game'||!this.enabled||this.lifecycle.hidden)return;
    this.lastState=s;this.lastRig=rig;
    if(this.ctx.state&&this.ctx.state!=='running')return;
    const sailing=s.mode==='sail',power=clamp(s.speed/4.15);
    const hour=this.hour??12,rain=this.climate?.rain||0;
    const hub=!this.indoor&&this.world.treesGrid&&!isAfloat(s.mode)?voices(s,hour):null;
    this.layer('commons',(hub?.level||0)*(1-.56*rain),1,hub?.pan,hub?.cutoff);
    this.layer('hall',this.indoor==='hall'?.09+.54*activity(hour):0);
    this.layer('rain',rain>.012?rain*(this.indoor?.17:.92):0,.88+.16*rain);
    birds(this,s,sailing?rig?.look:0);
    this.layer('dinghy',sailing?.054+.6*power:0,.83+.32*power);
    // A slack main snaps in a tack. Once filled, cloth noise falls
    // away while the bow wave grows with speed.
    this.layer('luff',sailing?.065+.71*(1-clamp(rig?.load||0))**2:0,.91+.19*power);
    const t=this.ctx.currentTime;
    const moved=!this.listener||Math.hypot(s.x-this.listener.x,s.z-this.listener.z)>.8;
    if(moved||this.listener.mode!==s.mode||this.listener.indoor!==this.indoor||t>=this.nextShore){
      this.listener={x:s.x,z:s.z,mode:s.mode,indoor:this.indoor};
      this.nextShore=t+.20;
      this.shoreGain=this.indoor?0:lakeLevel(this.world.water?.[0],s,isAfloat(s.mode),
        this.windSpeed,this.windFrom);
      this.canopy=this.indoor?0:canopyLevel(this.world.treesGrid,s)
    }
    const water=this.shoreGain;
    const wind=clamp((this.windSpeed??4)/7);
    const leaves=this.canopy*(.045+.26*wind)*(1-.45*water)*(1-.55*(this.night??0));
    this.tracks.grove?.gain.setTargetAtTime(leaves,t,.18);
    this.tracks.lake?.gain.setTargetAtTime(water,t,water?.16:.065);
    const riding=!this.indoor&&(s.mode==='bike'||s.mode==='recumbent')&&s.speed>.12;
    if(riding&&!this.tracks.tire)this.tire();
    const surface=riding&&this.world.onLawn?footing(this.world,s.x,s.z,false):'stone';
    const levels=cycleLevels(riding?s.speed:0,s.pedalling??0,surface,rain);
    const {bike,tire}=this.tracks;
    if(tire){
      tire.gain.setTargetAtTime(levels.roll,t,.10);
      tire.filter.frequency.setTargetAtTime(levels.cutoff,t,.14);
      tire.source.playbackRate.setTargetAtTime(.8+.45*power,t,.16)
    }
    if(bike){
      bike.gain.setTargetAtTime(levels.drive,t,.095);
      bike.source.playbackRate.setTargetAtTime(levels.rate,t,.20)
    }
  }
}
