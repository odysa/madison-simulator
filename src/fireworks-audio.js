import {clamp} from './geo.js';

const MAX_VOICES=10;
const SOUND_SPEED=343; // m/s speed of sound across Lake Mendota

/** Procedural WebAudio synthesizer for cinematic fireworks over Lake Mendota. */
export class FireworksAudio{
  constructor(outdoors){
    this.outdoors=outdoors;
    this.noise=null;
    this.active=0;
    this.timers=new Set();
  }
  ready(){
    const o=this.outdoors;
    if(!o?.enabled||!o.ctx||!o.mix||o.ctx.state!=='running')return false;
    if(typeof document!=='undefined'&&document.hidden)return false;
    return true
  }
  noiseBuffer(ctx){
    if(this.noise&&this.noise.sampleRate===ctx.sampleRate)return this.noise;
    const len=Math.floor(ctx.sampleRate*2.0);
    const buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const data=buf.getChannelData(0);
    let last=0;
    for(let i=0;i<len;i++){
      const white=Math.random()*2-1;
      last=last*.68+white*.32;
      data[i]=clamp(last*2.25,-1,1)
    }
    this.noise=buf;
    return buf
  }
  attenuation(dist){
    const d=Math.max(45,dist);
    return 1/(1+(d/310)*(d/310))
  }
  travelDelay(dist){
    return clamp(dist/SOUND_SPEED,.28,1.15)
  }
  launch(dist,nightFade){
    if(!this.ready()||this.active>=MAX_VOICES)return;
    const gainLevel=.095*this.attenuation(dist)*nightFade;
    if(gainLevel<.004)return;
    const ctx=this.outdoors.ctx;
    const start=ctx.currentTime+clamp(dist/SOUND_SPEED*.45,.05,.45);
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    osc.type='triangle';
    osc.frequency.setValueAtTime(126+Math.random()*26,start);
    osc.frequency.exponentialRampToValueAtTime(40,start+.16);
    filter.type='lowpass';
    filter.frequency.setValueAtTime(260,start);
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(gainLevel,start+.014);
    amp.gain.exponentialRampToValueAtTime(.0001,start+.18);
    osc.connect(filter);filter.connect(amp);amp.connect(this.outdoors.mix);
    this.active++;
    osc.onended=()=>{
      this.active=Math.max(0,this.active-1);
      osc.disconnect();filter.disconnect();amp.disconnect()
    };
    osc.start(start);osc.stop(start+.19)
  }
  burst(dist,nightFade,power=1,crackle=false){
    if(!this.ready()||this.active>=MAX_VOICES)return;
    const atten=this.attenuation(dist)*nightFade;
    const level=.34*power*atten;
    if(level<.008)return;
    const ctx=this.outdoors.ctx;
    const start=ctx.currentTime+this.travelDelay(dist);
    const dur=1.0+.48*power;

    // 1. Primary airburst concussion (low-passed filtered noise roar)
    const src=ctx.createBufferSource();
    src.buffer=this.noiseBuffer(ctx);
    const lp=ctx.createBiquadFilter();
    lp.type='lowpass';
    lp.frequency.setValueAtTime(480+power*190,start);
    lp.frequency.exponentialRampToValueAtTime(88,start+dur);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(level,start+.016);
    amp.gain.exponentialRampToValueAtTime(.0001,start+dur);
    src.connect(lp);lp.connect(amp);amp.connect(this.outdoors.mix);

    // 2. Deep chest sub-bass thump
    const sub=ctx.createOscillator(),subAmp=ctx.createGain();
    sub.type='sine';
    sub.frequency.setValueAtTime(82+Math.random()*14,start);
    sub.frequency.exponentialRampToValueAtTime(28,start+.34);
    subAmp.gain.setValueAtTime(.0001,start);
    subAmp.gain.linearRampToValueAtTime(level*.78,start+.012);
    subAmp.gain.exponentialRampToValueAtTime(.0001,start+.38);
    sub.connect(subAmp);subAmp.connect(this.outdoors.mix);

    // 3. Distant rolling lake echo tail across Mendota bay
    const echoAt=start+.26+Math.random()*.09;
    const echoDur=1.15+.35*power;
    const echoSrc=ctx.createBufferSource();
    echoSrc.buffer=this.noiseBuffer(ctx);
    const echoLp=ctx.createBiquadFilter();
    echoLp.type='lowpass';
    echoLp.frequency.setValueAtTime(215,echoAt);
    echoLp.frequency.exponentialRampToValueAtTime(64,echoAt+echoDur);
    const echoAmp=ctx.createGain();
    echoAmp.gain.setValueAtTime(.0001,echoAt);
    echoAmp.gain.linearRampToValueAtTime(level*.36,echoAt+.09);
    echoAmp.gain.exponentialRampToValueAtTime(.0001,echoAt+echoDur);
    echoSrc.connect(echoLp);echoLp.connect(echoAmp);echoAmp.connect(this.outdoors.mix);

    this.active++;
    echoSrc.onended=()=>{
      this.active=Math.max(0,this.active-1);
      src.disconnect();lp.disconnect();amp.disconnect();
      sub.disconnect();subAmp.disconnect();
      echoSrc.disconnect();echoLp.disconnect();echoAmp.disconnect()
    };
    src.start(start,Math.random()*.25,dur+.04);
    sub.start(start);sub.stop(start+.39);
    echoSrc.start(echoAt,Math.random()*.4,echoDur+.04);

    if(crackle&&atten>.15&&this.active<MAX_VOICES-1){
      const pops=6+Math.floor(Math.random()*5);
      for(let i=0;i<pops;i++){
        const at=start+.38+i*.078+Math.random()*.08;
        this.cracklePop(ctx,at,atten*.088*power,2300+Math.random()*2800)
      }
    }
  }
  split(dist,nightFade){
    if(!this.ready()||this.active>=MAX_VOICES-1)return;
    const atten=this.attenuation(dist)*nightFade;
    if(atten<.12)return;
    const ctx=this.outdoors.ctx;
    const start=ctx.currentTime+this.travelDelay(dist);
    for(let i=0;i<4;i++){
      this.cracklePop(ctx,start+i*.045+Math.random()*.04,atten*.14,1200+Math.random()*1400,.065)
    }
  }
  cracklePop(ctx,start,level,freq=2800,dur=.04){
    if(level<.004||this.active>=MAX_VOICES)return;
    const src=ctx.createBufferSource();
    src.buffer=this.noiseBuffer(ctx);
    const bp=ctx.createBiquadFilter();
    bp.type='bandpass';
    bp.frequency.setValueAtTime(freq,start);
    bp.Q.setValueAtTime(2.4,start);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(level,start+.004);
    amp.gain.exponentialRampToValueAtTime(.0001,start+dur);
    src.connect(bp);bp.connect(amp);amp.connect(this.outdoors.mix);
    this.active++;
    src.onended=()=>{
      this.active=Math.max(0,this.active-1);
      src.disconnect();bp.disconnect();amp.disconnect()
    };
    src.start(start,Math.random()*.8,dur+.01)
  }
  stop(){
    for(const id of this.timers)clearTimeout(id);
    this.timers.clear()
  }
}
