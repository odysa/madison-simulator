// Quiet, one-shot physical sounds. Everything is generated into the
// already unlocked campus mixer, only after a taste is requested.
const lengths={crust:.174,paper:.147,pour:.219,spoon:.121};
const levels={crust:.087,paper:.061,pour:.074,spoon:.051};
const {exp,sin,PI}=Math;

function sound(ctx,name){
  const rate=24000,n=Math.ceil(rate*lengths[name]);
  const buffer=ctx.createBuffer(1,n,rate),data=buffer.getChannelData(0);
  let seed=19573;
  const next=()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296
  };
  // Each short contact combines band-limited friction and a damped
  // resonance. There are no queued oscillators or continuous audio nodes.
  function pulse(start,life,strength,freq,body,sweep=0){
    const first=Math.floor(start*rate),count=Math.min(n-first,Math.ceil(life*rate));
    const low=1.-exp(-2*PI*freq*.48/rate);
    const high=1.-exp(-2*PI*freq*2.36/rate);
    let a=0,b=0;
    for(let j=0;j<count;j++){
      const t=j/rate,v=t/life,h=next()*2-1;
      a+=(h-a)*low;b+=(h-b)*high;
      const resonance=sin(2*PI*t*freq*(1+sweep*v));
      const envelope=(1.-exp(-t*4936))*exp(-5.84*v)*(1.-v*v);
      data[first+j]+=strength*envelope*((b-a)+resonance*body)
    }
  }
  if(name==='crust'){
    // A crisp shell fractures in quick, unequal bursts.
    pulse(0,.081,.82,718,.117);
    for(let i=0;i<36;i++){
      const f=next()**1.52;
      pulse(f*.128,.009+next()*.032,(.314+.653*next())*(1.-.57*f),1344+next()*4463,.067)
    }
  }else if(name==='paper'){
    for(let i=0;i<58;i++){
      const f=next();
      pulse(f*.106,.007+next()*.027,.21+.75*sin(PI*f),2163+next()*3709,.033)
    }
  }else if(name==='pour'){
    // Water moving past the rim. A few small air pockets close at
    // unequal rates, raising the pitch of their tiny pressure clicks.
    pulse(.011,.204,.611,727,.014);
    for(let i=0;i<29;i++){
      const f=next();
      pulse(f*.151,.02+next()*.044,.224+.37*sin(PI*f),484+next()*1527,.264,.071+next()*.142)
    }
  }else{
    for(const offset of [0,.039]){
      const force=offset? .43:1.;
      pulse(offset,.028,.517*force,753,.17);
      pulse(offset,.079,.673*force,1821,.81);
      pulse(offset,.046,.518*force,3437,.76);
      pulse(offset,.033,.339*force,4711,.69)
    }
  }
  let peak=1e-8;
  for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(data[i]));
  for(let i=0;i<n;i++)data[i]*=.874/peak;
  return buffer
}

function audible(audio){
  const page=globalThis.document;
  return !!(audio?.enabled&&audio.mix&&audio.ctx?.state==='running'&&audio.zone==='game'&&
    page&&!page.hidden&&page.visibilityState!=='hidden'&&page.hasFocus?.()!==false)
}

export class SnackSound{
  constructor(audio){
    this.audio=audio;this.buffers=new Map();this.take=0;
    this.cancel=()=>this.quiet()
  }
  arm(rig){
    this.quiet();
    if(!audible(this.audio))return;
    const {kind,flavor,action}=rig.info;
    const drink=action==='Drink',crisp=kind==='tender'||kind==='basket'||kind==='cone';
    const refill=rig.spec.side&&!rig.final&&rig.duration>1.91;
    this.first=drink?'pour':crisp?'crust':rig.spec.side?null:'paper';
    this.next=refill?(rig.spec.pose==='spoon'?'spoon':'paper'):null;
    if(!this.first&&!this.next)this.first=flavor==='soup'?'pour':'spoon';
    this.touch=refill?.331:drink?.426:.469;
    this.armed=true;
    globalThis.document.addEventListener('visibilitychange',this.cancel);
    globalThis.addEventListener?.('blur',this.cancel);
    globalThis.addEventListener?.('pagehide',this.cancel)
  }
  play(name){
    this.stop();
    const {ctx,mix}=this.audio;
    if(!this.buffers.has(name))this.buffers.set(name,sound(ctx,name));
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=this.buffers.get(name);
    source.playbackRate.value=.949+.033*((this.take++)%4);
    gain.gain.value=levels[name];
    source.connect(gain);gain.connect(mix);
    this.source=source;this.gain=gain;
    source.onended=()=>{if(this.source===source)this.stop(false)};
    source.start()
  }
  update(rig){
    if(!this.armed)return;
    if(!rig.busy||!audible(this.audio)){this.quiet();return}
    const t=rig.age/rig.duration;
    if(this.first&&t>=this.touch){
      if(t<this.touch+.26)this.play(this.first);
      this.first=null
    }
    if(this.next&&t>=.735){
      if(t<.941)this.play(this.next);
      this.next=null
    }
  }
  stop(playing=true){
    if(!this.source)return;
    this.source.onended=null;
    if(playing)this.source.stop();
    this.source.disconnect();this.gain.disconnect();
    this.source=this.gain=null
  }
  quiet(){
    this.stop();
    if(!this.armed)return;
    this.armed=false;
    globalThis.document?.removeEventListener('visibilitychange',this.cancel);
    globalThis.removeEventListener?.('blur',this.cancel);
    globalThis.removeEventListener?.('pagehide',this.cancel)
  }
}
