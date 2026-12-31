import {random,TAU} from './geo.js';

// Short, non-musical mechanical and water transients. Reuse the game's
// gesture-created audio context and master gain, including pause and mute.
function sound(ctx,name){
  const seconds={bail:.083,reel:.228,cast:.41,drag:.255,water:.57,pop:.22}[name];
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
  const data=buffer.getChannelData(0),rand=random(85312+data.length);
  let low=0,body=0,grit=0,phase=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,q=t/seconds,white=rand()*2-1;
    low+=.029*(white-low);body+=.136*(white-body);grit+=.429*(white-grit);
    let v=0;
    if(name==='cast'){
      const arc=Math.sin(Math.PI*q)**2;
      v=(body-low+.194*grit)*arc*(.37+arc*.94)
    }else if(name==='water'||name==='pop'){
      const arc=(1-Math.exp(-q*97))*Math.exp(-q*4.8);
      const flick=.56+.28*Math.sin(117*t)+.16*Math.sin(163*t);
      phase+=TAU*(322+283*q+138*Math.sin(44*t))/rate;
      const drops=Math.sin(phase)*(.123+.211*Math.sin(91*t))*Math.exp(-q*5);
      v=(.55*grit+body+.57*low)*arc*flick+drops*(name==='pop'?1:.42)
    }else if(name==='reel'){
      // A short grain spans two rotor sweeps. The pinion running on
      // the main gear gives the swish a quiet, asymmetric chatter.
      const turn=q*2.069,angle=TAU*turn;
      const tooth=(turn*6.74+.073*Math.sin(angle*1.82))%1;
      const load=.57+.31*Math.sin(angle)+.11*Math.cos(2*angle+.74);
      const mesh=Math.exp(-7.6*tooth);
      const contact=Math.exp(-q*28)+.37*Math.exp(-q*9);
      const brush=body-low+.176*grit;
      const click=grit+.076*Math.sin(16271*t)+.034*Math.sin(9749*t);
      v=(brush*(.19+.36*load)+click*(.45*mesh+.81*contact))*(1-Math.exp(-q*526))
    }else if(name==='drag'){
      const pulse=(t*38+11*t*t)%1;
      v=(grit+.36*Math.sin(t*13462))*Math.exp(-pulse*5.1)*Math.sin(Math.PI*q)**.48
    }else{
      const impulse=Math.exp(-q*15)+(q>.236?.53*Math.exp(-13*(q-.236)):0);
      const ring=Math.sin(t*8432)+.37*Math.sin(t*18693);
      v=impulse*(grit+.319*ring)
    }
    data[i]=v*(name==='reel'?Math.sqrt(1-q):1-q)
  }
  return buffer
}
export class TackleSound{
  constructor(audio){
    this.audio=audio;this.cache={};this.spool=0;this.next=0;this.drag=0
  }
  play(name,gain,rate=1,delay=0){
    const a=this.audio;
    if(!a?.enabled||a.zone!=='game'||!a.ctx||!a.mix||a.ctx.state!=='running')return;
    const ctx=a.ctx,s=ctx.createBufferSource(),amp=ctx.createGain();
    s.buffer=this.cache[name]??=sound(ctx,name);
    s.playbackRate.value=rate;amp.gain.value=gain;
    s.connect(amp);amp.connect(a.mix);
    s.onended=()=>{s.disconnect();amp.disconnect()};
    s.start(ctx.currentTime+delay)
  }
  event(event,f){
    const gain=.195/(1+.027*f.distance);
    if(event==='flight'){this.play('bail',.109,1.07);this.play('cast',.199,1+.19*f.force,.047)}
    if(event==='splash'){this.play('water',gain,1.17);this.play('bail',.056,.96,.07)}
    if(event==='strike'){this.play('pop',.251,.86);this.play('bail',.145,.668,.04)}
    if(event==='hook'){this.play('cast',.109,1.49);this.play('drag',.118,1.46)}
    if(event==='pop')this.play('pop',gain*.712,1.065);
    if(event==='escape'||event==='recall')this.play('bail',.124,1.37);
    if(event==='lifting'||event==='returned')this.play('water',.231,.904)
  }
  update(f){
    if(f.hooked&&f.tension>.792&&f.clock>this.drag){
      this.drag=f.clock+.232;
      this.play('drag',.143,.738+.369*f.tension)
    }
    // Trigger by actual handle rotation, including a short pull on
    // touch screens. No queued repeats when the simulation is paused.
    if(f.reeling<=.38){this.winding=false;return}
    if(!this.winding||Math.abs(this.spool-f.spool)>.387&&f.clock>this.next){
      this.winding=true;this.spool=f.spool;this.next=f.clock+.121;
      const stroke=Math.sin(f.spool*TAU);
      const speed=Math.min(3,f.reeling);
      this.play('reel',.097+.032*f.tension+.009*stroke,.674+.19*speed+.027*stroke)
    }
  }
}
