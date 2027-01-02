import {closest,clamp,dist} from './geo.js';
import {sounds} from '#madison/audio/sounds.js';
import {travelSpeed} from './travel-speeds.js';
import {isAfloat} from './sailing-rules.js';
import {CarSound} from './car-sound.js';
import {HotdogAudio} from './hotdog-audio.js';

const always=['steps','bell','bike','lake','grove'];
// Trim ambient loops by 2.5 dB without attenuating gameplay cues.
const ambience=.75;
export const VOICE_DUCK=0.55;

/** Coordinate-based environmental mix. No audio context is opened until a gesture. */
export class Outdoors {
  constructor(world,enabled,volume=1){
    this.world=world;this.enabled=enabled;
    this.volume=clamp(Number.isFinite(volume)?volume:1,0,1);
    this.duck=1;
    this.buffers={};this.tracks={};this.due={};this.prev=-1;this.bankDist=Infinity;
    this.px=Infinity;this.pz=Infinity;this.zone='title';
    this.layers=new Map();
    this.bed={lake:0,grove:0};
    this.hotdog=new HotdogAudio(this);
  }
  async init(){
    if(!this.enabled||!window.AudioContext)return;
    if(this.ctx){
      if(this.ctx.state==='suspended')await this.ctx.resume().catch(()=>{});
      // A trip and the sound button ask at once for files that got lost.
      for(const key in this.due)if(this.due[key]<Infinity)this.due[key]=0;
      this.fade();return this.load();
    }
    const a=this.ctx=new AudioContext();
    this.mix=a.createGain();this.mix.gain.value=.0001;this.mix.connect(a.destination);
    await a.resume().catch(()=>{});
    this.fade();
    await this.load()
  }
  async load(){
    const a=this.ctx;
    await Promise.allSettled(always.map(async key=>{
      const buf=await this.request(key);
      if(!buf)return;
      this.buffers[key]=buf;
      if(key!=='steps'&&key!=='bell'){
        const source=a.createBufferSource();source.buffer=buf;source.loop=true;
        // A late download can finish while the map or phone has stopped
        // simulation ticks. Start at the last environmental target.
        const gain=a.createGain();gain.gain.value=this.listening?(this.bed[key]??0):0;
        source.connect(gain);gain.connect(this.mix);source.start();
        this.tracks[key]={source,gain:gain.gain};
      }
      this.fade()
    }))
  }
  // Each file is asked for once. Only a failed download makes it due again,
  // eight seconds later, so a sound can never arrive or start twice.
  async request(name){
    if(performance.now()<this.due[name])return;
    this.due[name]=Infinity;
    const raw=await sounds[name].load().catch(()=>null);
    if(raw)return this.ctx.decodeAudioData(raw).catch(()=>null);
    this.due[name]=performance.now()+8000
  }
  setVolume(volume){
    this.volume=clamp(Number.isFinite(volume)?volume:1,0,1);
    this.fade();
    return this.volume
  }
  setVoiceDuck(active){
    const next=active?VOICE_DUCK:1;
    if(next===this.duck)return;
    this.duck=next;
    this.fade()
  }
  // Browsing pauses movement. The local mix keeps the last listening position.
  get listening(){return this.zone==='game'||this.zone==='browse'}
  fade(){
    if(!this.mix)return;
    const t=this.ctx.currentTime;
    const hidden=typeof document!=='undefined'&&document.hidden;
    const base=this.listening?.87:this.zone==='title'?.47:.22;
    this.mix.gain.setTargetAtTime(!this.enabled||hidden&&!this.listening?0:base*this.volume*this.duck,t,.11);
    // Never restore a title-screen lake loop in an inland pause menu.
    if(!this.listening){
      this.tracks.grove?.gain.setTargetAtTime(this.zone==='title' ? .18*ambience : 0,t,.2);
      this.tracks.lake?.gain.setTargetAtTime(this.zone==='title' ? .12*ambience : 0,t,.2)
    }
    if(this.zone!=='game'||!this.enabled||hidden){
      // Stop motion sounds when the simulation stops. The indoor room
      // tone is environmental, like the grove and lake loops above.
      for(const key of this.layers.keys()){
        if(key!=='hall'||!this.enabled||!this.listening)this.layer(key,0)
      }
      this.motor?.engine(false);
      this.hotdog.stop();
      this.tracks.bike?.gain.setTargetAtTime(0,t,.094);
    }
  }
  mode(zone){this.zone=zone;this.fade()}
  toggle(){
    this.enabled=!this.enabled;if(this.enabled)this.init();
    this.fade();return this.enabled
  }
  play(name,gain,rate,start=0,len=undefined){
    const a=this.ctx,buf=this.buffers[name];
    if(!buf||!a||!this.enabled)return;
    const s=a.createBufferSource();s.buffer=buf;s.playbackRate.value=rate;
    const amp=a.createGain();amp.gain.value=gain;
    s.connect(amp);amp.connect(this.mix);s.start(0,start,len);
    s.onended=()=>{s.disconnect();amp.disconnect()}
  }
  step(fast){
    let index=Math.floor(Math.random()*6);
    if(index===this.prev)index=(index+1)%6;
    this.prev=index;
    this.play('steps',fast?.258:.167,(.892+Math.random()*.18)*(fast?1.118:1),index*.48,.48)
  }
  ring(){this.play('bell',.248,1)}
  get car(){return this.motor??=this.ctx&&new CarSound(this.ctx,this.mix)}
  horn(sound){if(this.enabled)this.car?.horn(sound)}
  // Someone else's horn: quieter with distance, each car with its own note.
  hornNearby({bus,seed,distance,long}){
    this.horn({other:true,level:.07/(1+distance/14),pitch:bus?.62:.86+seed%7*.045,length:long?.75:.2})
  }
  quiet(){this.motor?.quiet()}
  honk(){return this.hotdog.honk()}
  // Fetch activity sounds on first use, and again while they are needed if
  // they got lost. Keep a decoded buffer for the next visit. Silent layers
  // do no audio processing after a short fade.
  layer(name,level,rate=1){
    const a=this.ctx;
    if(!a)return;
    let track=this.layers.get(name);
    if(!track){
      if(!level||!this.enabled)return;
      this.layers.set(name,track={})
    }
    track.level=level;track.rate=rate;
    if(!track.buffer){
      if(level&&this.enabled)this.request(name).then(buffer=>{
        if(!buffer)return;
        track.buffer=buffer;
        if(this.enabled&&this.listening&&(name==='hall'||this.zone==='game'&&!document.hidden))this.layer(name,track.level,track.rate)
      });
      return
    }
    const now=a.currentTime;
    if(!level){
      if(!track.source||track.timer)return;
      track.gain.gain.setTargetAtTime(0,now,.088);
      track.timer=setTimeout(()=>{
        track.timer=0;
        track.source.stop();track.source.disconnect();track.gain.disconnect();
        track.source=track.gain=null
      },1140);
      return
    }
    if(track.timer){clearTimeout(track.timer);track.timer=0}
    if(!track.source){
      const source=track.source=a.createBufferSource();
      const gain=track.gain=a.createGain();
      gain.gain.value=0;
      source.buffer=track.buffer;source.loop=true;
      source.connect(gain);gain.connect(this.mix);
      source.start(0,(now*.93)%track.buffer.duration)
    }
    track.gain.gain.setTargetAtTime(level,now,.127);
    track.source.playbackRate.setTargetAtTime(rate,now,.19)
  }
  update(s,rig,hotdogPos=null,inCab=false,hotdogRadioMuted=false){
    if(!this.ctx||this.zone!=='game'||!this.enabled)return;
    if(always.some(key=>performance.now()>=this.due[key]))this.load();
    const sailing=s.mode==='sail',power=clamp(s.speed/4.15);
    if(s.mode==='car')this.car.engine(true,s.speed);else this.motor?.engine(false);
    this.layer('hall',this.indoor==='hall' ? .63*ambience : 0);
    this.layer('dinghy',sailing?.054+.6*power:0,.83+.32*power);
    // A slack main snaps in a tack. Once filled, cloth noise falls
    // away while the bow wave grows with speed.
    this.layer('luff',sailing?.065+.71*(1-clamp(rig?.load||0))**2:0,.91+.19*power);
    if(hotdogPos)this.hotdog.setSource(hotdogPos,inCab);
    if((s.mode==='hotdog'&&this.radioPlaying)||hotdogRadioMuted)this.hotdog.stop();
    else this.hotdog.update(s,this.indoor);
    if(dist(this.px,this.pz,s.x,s.z)>(this.bankDist<32 ? .75 : 3)){
      this.bankDist=closest(this.world.water[0][0],s.x,s.z,true).dist;
      this.px=s.x;this.pz=s.z;
    }
    // The grove recording includes wind. Retain a quiet campus bed away
    // from the water, with no surf indoors. Preserve the mix aboard boats.
    const t=this.ctx.currentTime,afloat=isAfloat(s.mode);
    const near=(afloat||this.world.deck(s.x,s.z)) ? 1 : clamp(1-this.bankDist/24)**2;
    const level=sailing?.759+.197*clamp(s.speed/4):s.mode==='kayak'?.85:.40;
    this.bed.lake=this.indoor||this.world?.lakeFrozen?0:near*level*ambience;
    this.bed.grove=(this.indoor ? .012 : .055+.135*near)*ambience;
    this.tracks.lake?.gain.setTargetAtTime(this.bed.lake,t,.18);
    this.tracks.grove?.gain.setTargetAtTime(this.bed.grove,t,.28);
    if(this.tracks.bike){
      const wheeled=s.mode==='bike'||s.mode==='recumbent';
      const maxSpeed=travelSpeed(s.mode,true);
      this.tracks.bike.gain.setTargetAtTime(wheeled?.094*clamp(s.speed/4):0,t,.15);
      this.tracks.bike.source.playbackRate.setTargetAtTime(.66+(s.mode==='recumbent'?.78:.51)*clamp(s.speed/maxSpeed),t,.21)
    }
  }
}
