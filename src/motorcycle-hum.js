// The plain sound of a motorcycle from three oscillators and filters. It plays for the moment in
// which the loops of motorcycle-sound.js are not made yet, and takes no time to start.
//   const hum=new Hum(node,ctx,out,bike,noise); // node(kind,numbers,...to) makes one part of the graph,
//                                             // noise is a looping source that hisses
//   hum.follow({rpm,load},shares,go);        // go(param,value,ease) moves one of its numbers,
//                                             // shares are how much of each layer is heard
//   hum.end();
import {TAU,clamp} from './geo.js';
import {heard} from './motorcycle-loops.js';

// One pulse for each cylinder in two turns of the crank. When they come and how
// strong they are makes the voice of the engine.
function pulses(ctx,parts,width,fire){
  const re=new Float32Array(parts+1),im=new Float32Array(parts+1);
  for(let k=1;k<=parts;k++){
    const a=Math.exp(-((k/width)**1.15));
    re[k]=a*fire.reduce((sum,[when,strength])=>sum+strength*Math.cos(TAU*k*when),0);
    im[k]=a*fire.reduce((sum,[when,strength])=>sum+strength*Math.sin(TAU*k*when),0)
  }
  return ctx.createPeriodicWave(re,im)
}
function soften(bite,n=513){
  return Float32Array.from({length:n},(_,i)=>Math.tanh(bite*(2*i/(n-1)-1))/Math.tanh(bite))
}
export class Hum{
  constructor(node,ctx,out,bike,noise){
    const {sound:{fire,width,peaks,clip,floor:deep}}=bike;Object.assign(this,{bike,noise});
    // Exhaust: the pulses, a soft clip that bites with load, then the pipe.
    this.tone=node('Gain',{gain:0},out);
    const floor=node('BiquadFilter',{type:'highpass',frequency:deep,Q:.6},this.tone);
    const pipe=peaks.reduce((to,[frequency,Q,gain])=>node('BiquadFilter',{type:'peaking',frequency,Q,gain},to),floor);
    this.low=node('BiquadFilter',{type:'lowpass',frequency:500,Q:.5},pipe);
    const shape=node('WaveShaper',{curve:soften(clip)},this.low);this.drive=node('Gain',{gain:.5},shape);
    this.beat=node('Oscillator',{frequency:11},this.drive);this.beat.setPeriodicWave(pulses(ctx,128,width,fire));
    // Intake hiss that breathes with the same beat.
    this.hiss=node('Gain',{gain:0},out);const gate=node('Gain',{gain:.35},this.hiss);
    this.band=node('BiquadFilter',{type:'bandpass',frequency:900,Q:.7},gate);noise.connect(this.band);
    const depth=node('Gain',{gain:.5},gate.gain);
    this.breath=node('Oscillator',{frequency:11},depth);this.breath.setPeriodicWave(pulses(ctx,24,8,fire));
    this.sources=[this.beat,this.breath]
  }
  // As loud as the loops will be. level is how loud its tone is by itself, in dB: at idle, and how
  // much more at the highest revs.
  follow({rpm,load},shares,go){
    const {bike}=this,{sound:{open,drive,level,hiss},engine:{idle,limiter:[top]}}=bike,up=clamp(Math.log(rpm/idle)/Math.log(top/idle));
    const gain=(own,...shares)=>10**((heard(bike,rpm,shares)-own)/20);
    go(this.beat.frequency,rpm/120);go(this.breath.frequency,rpm/120);
    go(this.drive.gain,drive[0]+drive[1]*load);
    go(this.low.frequency,open[0]+rpm*open[1]+open[2]*load,.05);
    go(this.tone.gain,gain(level[0]+level[1]*up*(2-up)+load*2.5*(1+up),...shares),.012);
    go(this.band.frequency,hiss[0]+rpm*hiss[1]);go(this.hiss.gain,gain(-20,0,0,shares[2]))
  }
  end(){
    for(const s of this.sources)s.stop();
    this.noise.disconnect(this.band);this.tone.disconnect();this.hiss.disconnect()
  }
}
