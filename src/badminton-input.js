// Keys, stick, buttons and swipes for one or two players. Hold to draw the
// racket back and let go to swing. The direction held at contact aims the shot.
import {clamp} from './badminton-flight.js';

export const KINDS=['high','soft','hard'];
const wasd={left:['KeyA'],right:['KeyD'],up:['KeyW'],down:['KeyS']};
const arrows={left:['ArrowLeft'],right:['ArrowRight'],up:['ArrowUp'],down:['ArrowDown']};
const both=Object.fromEntries(Object.keys(wasd).map(k=>[k,[...wasd[k],...arrows[k]]]));
export const KEYS={
  one:[{...both,hit:{KeyJ:'high',KeyK:'soft',KeyL:'hard'},caps:['J','K','L']}],
  two:[{...wasd,hit:{KeyF:'high',KeyG:'soft',KeyH:'hard'},caps:['F','G','H']},
    {...arrows,hit:{Comma:'high',Period:'soft',Slash:'hard'},caps:[',','.','/']}]
};
const moves=k=>[...k.left,...k.right,...k.up,...k.down];

export class BadmintonInput{
  // play: {match,live,pair,human(i),touch(on),skip(),swing(i)}
  constructor(play){
    this.play=play;this.keys=new Set();
    this.held=[null,null];this.recent=[null,null];
    this.stick={x:0,y:0,id:null};this.swipe=null
  }
  get maps(){return KEYS[this.play.pair?'two':'one']}
  // Screen directions to the court. Two players watch from beside the net.
  world(x,y){return this.play.pair?{x:-y,z:-x}:{x,z:-y}}
  direction(i){
    const k=this.maps[i];
    if(!k)return {x:0,z:0};
    const on=list=>list.some(code=>this.keys.has(code))?1:0;
    let x=on(k.right)-on(k.left),y=on(k.up)-on(k.down);
    if(i===0&&Math.hypot(this.stick.x,this.stick.y)>.2)({x,y}=this.stick);
    return this.world(x,y)
  }
  // Toward the net shortens a shot, toward yourself makes it longer.
  aiming(i,{x,z}){return {x:clamp(x*1.15,-1,1),d:clamp(z*this.play.match.players[i].side,-1,1)}}
  aim(i){
    const held=this.held[i];
    if(held?.aim)return held.aim;
    const a=this.aiming(i,this.direction(i)),r=this.recent[i];
    return a.x||a.d||!r||this.play.match.time>r.until?a:r.aim
  }
  // Letting go of a direction just before contact still counts, and an early
  // swing keeps its aim until it lands.
  remember(i,aim){
    const {match:m}=this.play;
    if(aim.x||aim.d)this.recent[i]={aim,until:m.time+(m.players[i].hit||m.served?1:.17)}
  }
  // One key or finger per swing. Letting go of another changes nothing.
  press(i,kind,source=kind){
    const {play}=this,{match:m}=play;
    if(!play.live)return false;
    if(play.skip())return false;
    if(!play.human(i)||this.held[i]||m.players[i].hit||m.served||
      m.phase!=='serve'&&m.phase!=='rally')return false;
    this.held[i]={kind,source};m.down(i,kind);
    return true
  }
  lift(i,source){
    const {play}=this,{match:m}=play,held=this.held[i];
    if(!held||source!==held.source)return;
    const p=m.players[i],aim=this.aim(i);
    this.held[i]=null;
    if(!play.live)return;
    if(!p.load){
      // Players are still settling in the first moments of a serve. Keep a
      // quick tap and serve as soon as they are ready.
      if(m.phase==='serve'&&m.score.server===i&&!m.served){
        this.held[i]={...held,tap:true,aim};this.recent[i]={aim,until:m.time+.5}
      }
      return
    }
    m.up(i,null,held.fixed?aim:null);this.remember(i,aim);
    play.swing(i)
  }
  cancel(source){
    this.held.forEach((held,i)=>{
      if(held?.source!==source||held.tap)return;
      this.held[i]=null;this.play.match.players[i].load=null
    });
    if(this.swipe?.id===source)this.swipe=null
  }
  // Runs before each step: move the players and take a press that came early.
  poll(){
    const {match:m}=this.play;
    m.players.forEach((p,i)=>{
      if(p.cpu)return;
      Object.assign(p.input,this.direction(i));
      const held=this.held[i];
      if(!held||p.load||p.hit)return;
      m.down(i,held.kind);
      if(held.tap&&p.load){held.tap=false;this.lift(i,held.source)}
    })
  }
  struck(i){
    this.held[i]=this.recent[i]=null;
    if(i===0)this.swipe=null
  }
  // A point is over. Directions stay down for the next one.
  lower(){
    this.held.fill(null);this.recent.fill(null);this.swipe=null;
    for(const p of this.play.match?.players||[])if(!p.cpu)p.load=null
  }
  release(){
    this.lower();this.keys.clear();this.center();
    for(const p of this.play.match?.players||[])if(!p.cpu)p.input.x=p.input.z=0
  }
  key(e,down){
    for(const [i,k] of this.maps.entries()){
      const kind=k.hit[e.code];
      if(!kind&&!moves(k).includes(e.code))continue;
      if(down){
        this.play.touch(false);
        if(kind)this.press(i,kind);
        else{this.keys.add(e.code);this.recent[i]=null}
      }else if(kind)this.lift(i,kind);
      else if(this.keys.has(e.code)){
        // Two keys of a diagonal rarely come up in the same frame.
        const r=this.recent[i];
        if(!(r?.aim.x&&r.aim.d&&r.until-this.play.match.time>.13))
          this.remember(i,this.aiming(i,this.direction(i)));
        this.keys.delete(e.code)
      }
      return true
    }
    return false
  }

  center(){
    Object.assign(this.stick,{x:0,y:0,id:null});
    this.knob?.style.removeProperty('translate')
  }
  unbind(){this.release();this.knob=null}
  bind({stick,buttons,field}){
    this.knob=stick.firstElementChild;
    const tilt=e=>{
      const r=stick.getBoundingClientRect(),half=r.width/2;
      let x=(e.clientX-r.left-half)/half,y=(e.clientY-r.top-half)/half;
      const n=Math.max(1,Math.hypot(x,y));
      x/=n;y/=n;
      if(Math.hypot(x,y)>.2)this.recent[0]=null;
      else if(Math.hypot(this.stick.x,this.stick.y)>.2)this.remember(0,this.aiming(0,this.direction(0)));
      this.stick.x=x;this.stick.y=-y;
      this.knob.style.translate=x*half*.6+'px '+y*half*.6+'px'
    };
    stick.onpointerdown=e=>{
      if(!this.play.live||this.stick.id!==null)return;
      this.stick.id=e.pointerId;stick.setPointerCapture(e.pointerId);tilt(e)
    };
    stick.onpointermove=e=>{if(e.pointerId===this.stick.id)tilt(e)};
    stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
      if(e.pointerId!==this.stick.id)return;
      if(e.type==='pointerup')this.remember(0,this.aiming(0,this.direction(0)));
      this.center()
    };
    // Slide off a button to aim. This is the only aim two players have when
    // they share a tablet.
    for(const b of buttons){
      const i=Number(b.dataset.player);
      let from=null;
      b.onpointerdown=e=>{
        e.preventDefault();
        if(!this.press(i,b.dataset.kind,e.pointerId))return;
        from=[e.clientX,e.clientY];b.setPointerCapture(e.pointerId)
      };
      b.onpointermove=e=>{
        const held=this.held[i];
        if(held?.source!==e.pointerId||!from)return;
        const x=(e.clientX-from[0])/62,y=(from[1]-e.clientY)/62,n=Math.hypot(x,y),k=1/Math.max(1,n);
        held.aim=n>.35?this.aiming(i,this.world(x*k,y*k)):null
      };
      b.onpointerup=e=>this.lift(i,e.pointerId);
      b.onpointercancel=b.onlostpointercapture=e=>this.cancel(e.pointerId)
    }
    // On open court, swipe up for a high shot, down for a hard one, or tap for
    // a soft one. The angle of the swipe aims it.
    const drag=e=>{
      const s=this.swipe,held=this.held[0];
      if(s?.id!==e.pointerId||!held)return;
      const dx=e.clientX-s.x,dy=e.clientY-s.y;
      held.kind=Math.hypot(dx,dy)<26?'soft':dy<0?'high':'hard';
      held.aim=held.kind!=='soft'?{x:clamp(dx/Math.max(40,Math.abs(dy))*1.15,-1,1),d:0}:
        this.stick.id===null?{x:clamp((e.clientX/innerWidth-.5)*2.6,-1,1),d:0}:null;
      const {load}=this.play.match.players[0];
      if(load)load.kind=held.kind
    };
    field.onpointerdown=e=>{
      if(!this.play.live||this.play.skip()||e.pointerType==='mouse')return;
      this.play.touch(true);
      if(this.play.pair)return;
      if(!this.press(0,'soft',e.pointerId))return;
      this.held[0].fixed=true;
      field.setPointerCapture(e.pointerId);
      this.swipe={id:e.pointerId,x:e.clientX,y:e.clientY};drag(e)
    };
    field.onpointermove=drag;
    field.onpointerup=e=>{
      if(this.swipe?.id!==e.pointerId)return;
      drag(e);this.lift(0,e.pointerId);this.swipe=null
    };
    field.onpointercancel=field.onlostpointercapture=e=>{
      if(this.swipe?.id===e.pointerId)this.cancel(e.pointerId)
    }
  }
}
