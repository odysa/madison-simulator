// Rackets, shoes and the hall itself, synthesized on the campus audio context.
// Nothing downloads. The graph appears with the first sound and leaves with
// the game.
import {clamp,mix} from './badminton-flight.js';

const noise=()=>Math.random()*2-1,TAU=Math.PI*2;
// One filtered-noise sample per call, for the breathy part of each sound.
const lowpass=()=>{
  let y=0;
  return k=>y+=(noise()-y)*k
};
const timbres={
  floor:[.16,()=>{
    const n=lowpass();
    return t=>n(.3)*.5*Math.exp(-t*70)+Math.sin(TAU*240*t*(1-t))*Math.exp(-t*46)*.7+
      (t>.045?Math.sin(TAU*310*(t-.045))*Math.exp(-(t-.045)*80)*.25:0)
  }],
  net:[.3,()=>{
    const n=lowpass();
    return t=>n(.12)*1.6*Math.sin(Math.min(1,t*60)*1.57)*Math.exp(-t*15)
  }],
  tape:[.12,()=>{
    const n=lowpass();
    return t=>(n(.4)*.6+Math.sin(TAU*340*t)*.6)*Math.exp(-t*60)
  }],
  whoosh:[.17,()=>{
    const n=lowpass();
    let q=0;
    return (t,u)=>{
      const v=n(.1+.5*Math.sin(Math.PI*u));
      q+=(v-q)*.05;
      return (v-q)*Math.sin(Math.PI*u)**2
    }
  }],
  clap:[.06,()=>{
    let a=0,b=0;
    return t=>{
      a+=(noise()-a)*.5;b+=(a-b)*.12;
      return (a-b)*Math.exp(-t*95)*1.6
    }
  }],
  won:[.12,()=>t=>Math.sin(TAU*1180*t)*Math.exp(-t*48)*.5],
  lost:[.12,()=>t=>Math.sin(TAU*760*t)*Math.exp(-t*48)*.5]
};
for(let v=0;v<3;v++){
  timbres['step'+v]=[.09,()=>{
    const n=lowpass();
    return t=>(n(.14)*1.2+Math.sin(TAU*(92+v*9)*t)*.6)*Math.exp(-t*64)
  }];
  // Strings ring higher and snap harder on a faster shot.
  for(let level=0;level<6;level++)timbres['hit'+level+v]=[.2,()=>{
    const k=level/5,f=mix(430,980,k)*(1+(v-1)*.03);
    let low=0,high=0;
    return t=>{
      low+=(noise()-low)*mix(.22,.85,k);high+=(low-high)*.08;
      const snap=(low-high)*Math.exp(-t*mix(120,62,k))*mix(.5,1.5,k);
      const bed=Math.sin(TAU*f*t*(1-.35*t))*Math.exp(-t*mix(70,46,k));
      const ring=Math.sin(TAU*f*2.41*t)*Math.exp(-t*95)*k;
      const body=Math.sin(TAU*mix(150,205,k)*t)*Math.exp(-t*38)*mix(.2,.75,k);
      return (snap+bed*.75+ring*.4+body)*Math.min(1,t*4000)*.55
    }
  }]
}
for(const [v,[from,to]] of [[1750,2300],[2100,1750],[2450,2900],[1900,2650],[2700,2100]].entries())
  timbres['squeak'+v]=[.1+v*.018,rate=>{
    let phase=0;
    return (t,u)=>{
      phase+=mix(from,to,u*u)*(1+.02*Math.sin(TAU*170*t))/rate;
      const tone=(phase%1<.5?.35:-.35)+Math.sin(TAU*phase)*.6+noise()*.125;
      return tone*Math.sin(Math.PI*Math.min(1,u*1.05))**.7*(1-u*.5)
    }
  }];

export class BadmintonSound{
  constructor(audio){this.audio=audio;this.bank=new Map();this.squeaked=0}
  get live(){
    const {ctx,enabled}=this.audio;
    if(!enabled||!ctx||ctx.state!=='running'||document.hidden||this.resting)return false;
    if(!this.out)this.connect(ctx);
    return true
  }
  connect(ctx){
    const {sampleRate:rate}=ctx,limit=ctx.createDynamicsCompressor(),wet=ctx.createGain();
    this.out=ctx.createGain();
    limit.threshold.value=-9;limit.ratio.value=8;limit.attack.value=.002;limit.release.value=.12;
    this.out.connect(limit);limit.connect(ctx.destination);
    // A large room: four early reflections, then a tail that loses its highs.
    const n=Math.ceil(rate*1.7),echo=ctx.createBuffer(2,n,rate);
    for(let side=0;side<2;side++){
      const d=echo.getChannelData(side);
      let y=0;
      for(let i=0;i<n;i++){
        const t=i/rate;
        y+=(noise()-y)*mix(.75,.16,clamp(t/1.2));
        d[i]=t<.012?0:y*Math.exp(-t*3.6)*.5
      }
      for(const [t,g] of [[.017,.6],[.029,.45],[.043,.34],[.061,.3]])d[Math.floor(rate*(t+side*.0031))]+=g
    }
    this.room=ctx.createConvolver();this.room.buffer=echo;
    wet.gain.value=.55;this.room.connect(wet);wet.connect(this.out);
    // Ventilation, low and even. The ends overlap so the loop has no seam.
    const loop=ctx.createBuffer(1,rate*4,rate),d=loop.getChannelData(0),seam=4000;
    let a=0,b=0;
    for(let i=0;i<d.length;i++){a+=(noise()-a)*.02;b+=(a-b)*.06;d[i]=b*3.2}
    for(let i=0;i<seam;i++)d[i]=mix(d[d.length-seam+i],d[i],i/seam);
    const air=this.air=ctx.createBufferSource(),level=ctx.createGain();
    air.buffer=loop;air.loop=true;air.loopEnd=(d.length-seam)/rate;
    level.gain.value=.12;air.connect(level);level.connect(this.out);air.start()
  }
  // Fade out for a pause or when sound is off.
  rest(on){
    this.resting=on;
    if(this.out)this.out.gain.setTargetAtTime(on||!this.audio.enabled?0:1,this.audio.ctx.currentTime,.08)
  }
  close(){
    this.air?.stop();this.out?.disconnect();this.room?.disconnect();
    this.air=this.out=this.room=null;this.bank.clear()
  }
  buffer(key){
    let b=this.bank.get(key);
    if(b)return b;
    const {ctx}=this.audio,[length,make]=timbres[key];
    b=ctx.createBuffer(1,Math.ceil(length*ctx.sampleRate),ctx.sampleRate);
    const d=b.getChannelData(0),sample=make(ctx.sampleRate);
    for(let i=0;i<d.length;i++)d[i]=sample(i/ctx.sampleRate,i/d.length);
    this.bank.set(key,b);
    return b
  }
  play(key,volume,{x=0,wet=.25,rate=1,delay=0,low=0}={}){
    if(!this.live)return;
    const {ctx}=this.audio,source=ctx.createBufferSource(),gain=ctx.createGain(),echo=ctx.createGain();
    source.buffer=this.buffer(key);source.playbackRate.value=rate;gain.gain.value=volume;
    let node=source;
    if(low){
      const f=ctx.createBiquadFilter();
      f.type='lowpass';f.frequency.value=low;node=node.connect(f)
    }
    node=node.connect(gain);
    if(ctx.createStereoPanner){
      const pan=ctx.createStereoPanner();
      pan.pan.value=clamp(x,-.8,.8);node=node.connect(pan)
    }
    echo.gain.value=wet;
    node.connect(this.out);node.connect(echo);echo.connect(this.room);
    source.start(ctx.currentTime+delay)
  }
  hit(speed,{x=0,far=false,soft=false,clean=false,volume=1}={}){
    const k=clamp((speed-8)/50),v=Math.floor(Math.random()*3);
    this.play('hit'+Math.round(k*5)+v,mix(.2,.95,k)*(far?.62:1)*(soft?.6:1)*volume,
      {x,wet:mix(.22,.6,k)+(far?.12:0),rate:clean?1.04:1,low:far?6500:0})
  }
  floor(x,speed){this.play('floor',mix(.25,.55,clamp(speed/18)),{x,wet:.4})}
  net(x){this.play('net',.5,{x,wet:.2})}
  tape(x){this.play('tape',.5,{x,wet:.35})}
  whoosh(x,power){this.play('whoosh',.1+.26*power,{x,wet:.08,rate:mix(.85,1.25,power)})}
  step(x,speed,far){
    this.play('step'+Math.floor(Math.random()*3),mix(.08,.22,clamp(speed/4.5))*(far?.5:1),{x,wet:.16})
  }
  squeak(x,far){
    const now=this.audio.ctx?.currentTime;
    if(!(now-this.squeaked>.16))return;
    this.squeaked=now;
    this.play('squeak'+Math.floor(Math.random()*5),(.035+Math.random()*.035)*(far?.6:1),{x,wet:.5,low:5200})
  }
  clap(k){
    for(let p=0;p<4;p++){
      const every=.19+Math.random()*.06;
      for(let i=0;i<6+k*3;i++)this.play('clap',(.06+.05*Math.random())*(1-i/(10+k*4)),
        {x:-.7+p*.45,wet:.7,rate:.85+Math.random()*.3,delay:.12+p*.05+i*every+Math.random()*.03})
    }
  }
  point(won){this.play(won?'won':'lost',.18,{wet:.1})}
}
