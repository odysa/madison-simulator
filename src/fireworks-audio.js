import {clamp} from './geo.js';

const MAX_VOICES=8;
const SOUND_SPEED=440; // slightly brisker than 343 m/s so booms feel tightly synced

/** Procedural WebAudio synthesizer for distant fireworks over Lake Mendota. */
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
    const len=Math.floor(ctx.sampleRate*1.6);
    const buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const data=buf.getChannelData(0);
    let last=0;
    for(let i=0;i<len;i++){
      const white=Math.random()*2-1;
      last=last*.68+white*.32;
      data[i]=clamp(last*2.2,-1,1)
    }
    this.noise=buf;
    return buf
  }
  attenuation(dist){
    const d=Math.max(40,dist);
    return 1/(1+(d/290)*(d/290))
  }
  launch(dist,nightFade){
    if(!this.ready()||this.active>=MAX_VOICES)return;
    const gainLevel=.09*this.attenuation(dist)*nightFade;
    if(gainLevel<.004)return;
    const ctx=this.outdoors.ctx,now=ctx.currentTime;
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    osc.type='triangle';
    osc.frequency.setValueAtTime(118+Math.random()*24,now);
    osc.frequency.exponentialRampToValueAtTime(42,now+.15);
    filter.type='lowpass';
    filter.frequency.setValueAtTime(240,now);
    amp.gain.setValueAtTime(.0001,now);
    amp.gain.linearRampToValueAtTime(gainLevel,now+.014);
    amp.gain.exponentialRampToValueAtTime(.0001,now+.17);
    osc.connect(filter);filter.connect(amp);amp.connect(this.outdoors.mix);
    this.active++;
    osc.onended=()=>{
      this.active=Math.max(0,this.active-1);
      osc.disconnect();filter.disconnect();amp.disconnect()
    };
    osc.start(now);osc.stop(now+.18)
  }
  burst(dist,nightFade,power=1,crackle=false){
    if(!this.ready()||this.active>=MAX_VOICES)return;
    const atten=this.attenuation(dist)*nightFade;
    const level=.32*power*atten;
    if(level<.008)return;
    const ctx=this.outdoors.ctx;
    const delay=clamp((dist-120)/SOUND_SPEED,0,.55);
    const start=ctx.currentTime+delay;
    const dur=.85+.45*power;
    // Filtered airburst roar
    const src=ctx.createBufferSource();
    src.buffer=this.noiseBuffer(ctx);
    const lp=ctx.createBiquadFilter();
    lp.type='lowpass';
    lp.frequency.setValueAtTime(420+power*180,start);
    lp.frequency.exponentialRampToValueAtTime(85,start+dur);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(level,start+.018);
    amp.gain.exponentialRampToValueAtTime(.0001,start+dur);
    src.connect(lp);lp.connect(amp);amp.connect(this.outdoors.mix);
    // Sub-bass air thump
    const sub=ctx.createOscillator(),subAmp=ctx.createGain();
    sub.type='sine';
    sub.frequency.setValueAtTime(76+Math.random()*14,start);
    sub.frequency.exponentialRampToValueAtTime(32,start+.28);
    subAmp.gain.setValueAtTime(.0001,start);
    subAmp.gain.linearRampToValueAtTime(level*.72,start+.012);
    subAmp.gain.exponentialRampToValueAtTime(.0001,start+.31);
    sub.connect(subAmp);subAmp.connect(this.outdoors.mix);
    this.active++;
    src.onended=()=>{
      this.active=Math.max(0,this.active-1);
      src.disconnect();lp.disconnect();amp.disconnect();
      sub.disconnect();subAmp.disconnect()
    };
    src.start(start,Math.random()*.25,dur+.04);
    sub.start(start);sub.stop(start+.32);
    if(crackle&&atten>.18&&this.active<MAX_VOICES-1){
      const pops=4+Math.floor(Math.random()*4);
      for(let i=0;i<pops;i++){
        const at=start+.42+i*.09+Math.random()*.07;
        this.cracklePop(ctx,at,atten*.085*power)
      }
    }
  }
  cracklePop(ctx,start,level){
    if(level<.004||this.active>=MAX_VOICES)return;
    const src=ctx.createBufferSource();
    src.buffer=this.noiseBuffer(ctx);
    const bp=ctx.createBiquadFilter();
    bp.type='bandpass';
    bp.frequency.setValueAtTime(2400+Math.random()*2200,start);
    bp.Q.setValueAtTime(2.6,start);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(level,start+.004);
    amp.gain.exponentialRampToValueAtTime(.0001,start+.035);
    src.connect(bp);bp.connect(amp);amp.connect(this.outdoors.mix);
    this.active++;
    src.onended=()=>{
      this.active=Math.max(0,this.active-1);
      src.disconnect();bp.disconnect();amp.disconnect()
    };
    src.start(start,Math.random()*.8,.04)
  }
  stop(){
    for(const id of this.timers)clearTimeout(id);
    this.timers.clear()
  }
}
