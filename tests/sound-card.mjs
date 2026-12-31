// A sound card for Node: the parts of Web Audio that the motorcycle uses, worked out sample by
// sample. So a test can listen to the real code without a browser.
//   const ctx=new SoundCard(48000),mix=ctx.createGain();mix.connect(ctx.destination);
//   …build and move the graph…;  const [left,right]=ctx.play(.5);   // the next half second
// It also keeps count: ctx.sounding() lists sources that play, ctx.nodes those still connected.
import assert from 'node:assert/strict';

const B=128,TAU=2*Math.PI;
class Param{
  constructor(ctx,value,name){Object.assign(this,{ctx,name,events:[],inputs:new Set(),v:value,out:new Float64Array(B),flat:true,block:-1})}
  get value(){return this.v}
  set value(v){assert(Number.isFinite(v),this.name+' is '+v);this.v=v;this.events=[]}
  setTargetAtTime(value,time,ease){
    assert([value,time,ease].every(Number.isFinite)&&ease>0&&time>=0,`${this.name}: ${value}, ${time}, ${ease}`);
    this.events.push({value,time,ease});this.events.sort((a,b)=>a.time-b.time);return this
  }
  cancelScheduledValues(time){this.events=this.events.filter(e=>e.time<time);return this}
  // The 128 values of this block. flat: all of them are the first one.
  run(){
    const {ctx,out,events}=this;
    if(this.block===ctx.block)return out;
    this.block=ctx.block;
    const from=ctx.currentTime,fs=ctx.sampleRate;
    // An event is over when the next one begins.
    while(events.length>1&&events[1].time<=from)events.shift();
    if(!events.length||events[0].time>=from+B/fs){out.fill(this.v);this.flat=true}
    else{
      let i=0,k=0;this.flat=false;
      for(;i<B&&from+i/fs<events[0].time;i++)out[i]=this.v;
      while(i<B){
        const e=events[k],next=events[k+1]?.time??Infinity,f=Math.exp(-1/(e.ease*fs));
        for(;i<B&&from+i/fs<next;i++){out[i]=this.v;this.v=e.value+(this.v-e.value)*f}
        k++
      }
      if(Math.abs(this.v-events.at(-1).value)<1e-9&&events.at(-1).time<from){this.v=events.at(-1).value;events.length=0}
    }
    for(const s of this.inputs){this.flat=false;const q=s.node.run()[s.output]??s.node.run()[0];for(let i=0;i<B;i++)out[i]+=q[i]}
    return out
  }
}
const mute=[new Float64Array(B)];
class Node{
  constructor(ctx,kind,params){
    Object.assign(this,{ctx,kind,inputs:[],to:new Set(),block:-1,last:mute});ctx.nodes.add(this);ctx.made++;
    for(const [k,v] of Object.entries(params??{}))this[k]=new Param(ctx,v,kind+'.'+k)
  }
  connect(to,output=0,input=0){
    assert(to instanceof Node||to instanceof Param,'connected to nothing');
    const edge={node:this,output,input,to};this.to.add(edge);
    if(to instanceof Param)to.inputs.add(edge);else to.inputs.push(edge);
    return to
  }
  disconnect(from){
    for(const e of this.to)if(from&&e.to!==from)continue;else if(e.to instanceof Param)e.to.inputs.delete(e);else e.to.inputs=e.to.inputs.filter(i=>i!==e);
    if(from){for(const e of this.to)if(e.to===from)this.to.delete(e);return}
    this.to.clear();this.gone=true;this.ctx.nodes.delete(this)
  }
  // Everything that comes in, added up. One channel goes to both of two.
  gather(){
    const all=[];let channels=1;
    for(const e of this.inputs){
      const q=e.node.run(),part=e.node.kind==='splitter'?[q[e.output]??mute[0]]:q;
      if(part!==mute){all.push(part);channels=Math.max(channels,part.length)}
    }
    if(!all.length)return mute;
    if(all.length===1)return all[0];
    return Array.from({length:channels},(_,c)=>{
      const sum=new Float64Array(B);
      for(const part of all){const q=part[c]??(part.length===1&&channels===2?part[0]:null);if(q)for(let i=0;i<B;i++)sum[i]+=q[i]}
      return sum
    })
  }
  run(){
    if(this.block===this.ctx.block)return this.last;
    this.block=this.ctx.block;this.last=mute; // a loop in the graph would find silence
    return this.last=this.work(this.gather())
  }
  work(q){return q}
}
class Gain extends Node{
  work(q){
    const g=this.gain.run();
    if(q===mute||this.gain.flat&&!g[0])return mute;
    return q.map(x=>{const y=new Float64Array(B);for(let i=0;i<B;i++)y[i]=x[i]*g[i];return y})
  }
}
class Filter extends Node{
  type='lowpass';state=[];
  work(q){
    const f=this.frequency.run()[0],Q=this.Q.run()[0],G=this.gain.run()[0],w=TAU*Math.min(f/this.ctx.sampleRate,.5),c=Math.cos(w),s=Math.sin(w);
    const l=s/2/10**(Q/20),a=s/2/Q,A=10**(G/40);
    const [b0,b1,b2,a0,a1,a2]={lowpass:[(1-c)/2,1-c,(1-c)/2,1+l,-2*c,1-l],highpass:[(1+c)/2,-1-c,(1+c)/2,1+l,-2*c,1-l],
      bandpass:[a,0,-a,1+a,-2*c,1-a],peaking:[1+a*A,-2*c,1-a*A,1+a/A,-2*c,1-a/A]}[this.type];
    return q.map((x,n)=>{
      const t=this.state[n]??=[0,0,0,0],y=new Float64Array(B);let [x1,x2,y1,y2]=t;
      for(let i=0;i<B;i++){const v=(b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2)/a0;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
      t[0]=x1;t[1]=x2;t[2]=y1;t[3]=y2;return y
    })
  }
}
class Shaper extends Node{
  curve=null;
  work(q){
    const {curve}=this,n=curve?.length;
    if(!n||q===mute&&!curve[n>>1])return q;
    return q.map(x=>x.map(v=>{const p=(Math.max(-1,Math.min(1,v))+1)/2*(n-1),k=Math.min(n-2,Math.floor(p));return curve[k]+(curve[k+1]-curve[k])*(p-k)}))
  }
}
class Source extends Node{
  loop=false;position=0;
  start(t=0,offset=0,long=Infinity){assert(!this.started,'started twice');this.started=true;this.from=Math.max(t,this.ctx.currentTime);this.position=offset;this.long=long;this.ctx.sources.add(this)}
  stop(t=0){assert(this.started);this.end=Math.min(this.end??Infinity,Math.max(t,this.ctx.currentTime))}
  get over(){return this.end<=this.ctx.currentTime||this.spent}
  work(){
    const {ctx}=this,now=ctx.currentTime,fs=ctx.sampleRate;
    if(!this.started||this.over||now+B/fs<=this.from)return mute;
    const first=Math.max(0,Math.ceil((this.from-now)*fs-1e-6)),last=Math.min(B,Math.ceil(((this.end??Infinity)-now)*fs-1e-6));
    return this.sound(first,last,fs)
  }
}
class Player extends Source{
  sound(first,last,fs){
    const {buffer,loop}=this,n=buffer.length,rate=this.playbackRate.run()[0]*buffer.sampleRate/fs,all=buffer.data.map(()=>new Float64Array(B));
    assert(rate>=0,'plays backward');
    this.at??=this.position*buffer.sampleRate;this.done??=0;
    for(let i=first;i<last;i++){
      if(!loop&&(this.at>=n-1||this.done>=this.long*buffer.sampleRate)){this.spent=true;break}
      const k=Math.floor(this.at),f=this.at-k,next=k+1<n?k+1:0;
      for(let c=0;c<all.length;c++){const d=buffer.data[c];all[c][i]=d[k]+(d[next]-d[k])*f}
      this.at+=rate;this.done+=rate;if(loop&&this.at>=n)this.at-=n
    }
    return all
  }
}
class Oscillator extends Source{
  setPeriodicWave(w){this.wave=w}
  sound(first,last,fs){
    const f=this.frequency.run(),y=new Float64Array(B),t=this.wave.table,n=t.length-1;
    for(let i=first;i<last;i++){const p=this.position*n,k=Math.floor(p);y[i]=t[k]+(t[k+1]-t[k])*(p-k);this.position+=f[i]/fs;this.position-=Math.floor(this.position)}
    return [y]
  }
}
export class SoundCard{
  constructor(sampleRate=48000){
    Object.assign(this,{sampleRate,state:'running',block:0,made:0,nodes:new Set(),sources:new Set()});
    this.destination=new Node(this,'speakers')
  }
  get currentTime(){return this.block*B/this.sampleRate}
  createGain(){return new Gain(this,'gain',{gain:1})}
  createBiquadFilter(){return new Filter(this,'filter',{frequency:350,Q:1,gain:0})}
  createWaveShaper(){return new Shaper(this,'shaper')}
  createChannelSplitter(){return new Node(this,'splitter')}
  createBufferSource(){return new Player(this,'player',{playbackRate:1})}
  createOscillator(){return new Oscillator(this,'oscillator',{frequency:440})}
  createPeriodicWave(re,im){
    assert.equal(re.length,im.length);
    const table=Float64Array.from({length:4097},(_,i)=>{let s=0;for(let k=1;k<re.length;k++)s+=re[k]*Math.cos(TAU*k*i/4096)+im[k]*Math.sin(TAU*k*i/4096);return s});
    const top=table.reduce((m,v)=>Math.max(m,Math.abs(v)),0);return {re,im,table:table.map(v=>v/top)}
  }
  createBuffer(channels,length,sampleRate){
    assert(channels>0&&channels<33&&length>0&&sampleRate>=8000&&sampleRate<=96000);
    const data=Array.from({length:channels},()=>new Float32Array(length));
    return {length,sampleRate,numberOfChannels:channels,duration:length/sampleRate,data,getChannelData:i=>data[i]}
  }
  // Sources that have started and not ended yet.
  sounding(){return [...this.sources].filter(s=>!s.over)}
  play(seconds,out=this.destination){
    // Whole blocks. What is left over comes with the next call.
    const due=seconds*this.sampleRate/B+(this.owed??0),n=Math.round(due);this.owed=due-n;
    const left=new Float32Array(n*B),right=new Float32Array(n*B);
    for(let b=0;b<n;b++){
      const q=out.run();left.set(q[0],b*B);right.set(q[1]??q[0],b*B);
      // Whoever hangs on a parameter or on nothing still moves on.
      for(const s of this.sources)s.run();
      this.block++;
      for(const s of this.sources)if(s.over){this.sources.delete(s);s.onended?.()}
    }
    return [left,right]
  }
}
