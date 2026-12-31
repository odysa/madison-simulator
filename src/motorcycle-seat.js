// Everything the game needs for the rider: the view from the seat and the sound.
//   const moto=new MotorcycleSeat(light,audio);             // builds nothing yet
//   moto.game=runtime;                                      // whose street the mirrors show
//   moto.wear(id);                                          // sleeves of the chosen character
//   moto.render(renderer,camera,player,dt,hidden,reduced,photo); // every frame, in every mode.
//                                                           // hidden: no view from the seat, photo: no sound
//   moto.raising=1;                                         // after a jump, no fade
//   moto.horn();  moto.dispose();
// The view is made when the rider first gets on, and again after choosing another
// motorcycle. It is drawn as soon as the browser has its shaders, and riding never
// waits for it. There is one view at a time.
import {MotorcycleCockpit} from './motorcycle-cockpit.js';
import {MotorcycleSound} from './motorcycle-sound.js';
import {Engine} from './motorcycle-engine.js';
import {MotorcycleMirrors} from './motorcycle-mirrors.js';
import {bikeOf} from './motorcycle-garage.js';
import {RAD} from './geo.js';

// Where someone in the air is: how far, and from 1 behind the motorcycle to -1 before it.
export function earOf({x,y,z},{state,eye=1.4}){
  const dx=x-state.x,dy=y-eye,dz=z-state.z,far=Math.max(1,Math.hypot(dx,dy,dz)),a=state.yaw*RAD;
  return {far,behind:(dz*Math.cos(a)-dx*Math.sin(a))/far}
}
const frame=()=>new Promise(next=>(globalThis.requestAnimationFrame??setTimeout)(next));

export class MotorcycleSeat{
  constructor(light,audio,mode='moto'){
    Object.assign(this,{light,audio,mode,raising:0,again:0,view:null,job:null});
    this.fit(bikeOf())
  }
  // The engine belongs to the ride, which moves it. Here it is only heard and seen.
  fit(bike,engine=new Engine(bike)){
    this.sound?.leave();
    this.bike=bike;this.engine=engine;this.sound=new MotorcycleSound(this.audio,this.engine,bike)
  }
  // What is still being built belongs to nobody now. build() clears it away.
  release(){this.view?.dispose();this.view=this.job=null;this.again=0}
  async build(renderer){
    const {bike}=this,job=this.job={},wanted=()=>this.job===job;
    try{
      const model=await bike.load();
      // Making the shapes takes a moment, so it gets a frame of its own. A view that is no longer
      // wanted goes first. The browser may not lose one while it still makes the shaders for it.
      await frame();await this.compiling;
      if(!wanted())return;
      const view=new MotorcycleCockpit(this.light,this.engine,bike,model,new MotorcycleMirrors(this.game,bike.mirrorsOnBars),this.mode);
      view.wear(this.character);
      this.compiling=(async()=>renderer.compileAsync?.(view.scene,view.cam))().catch(()=>{});
      await this.compiling;
      if(!wanted())return view.dispose();
      this.view=view
    }catch(e){
      if(!wanted())return;
      console.warn('No view from the '+bike.name+' yet',e);
      this.again=performance.now()+5000
    }
    this.job=null
  }
  wear(id){this.character=id;this.view?.wear(id)}
  render(renderer,cam,p,dt,hidden,reduced,photo=hidden){
    const riding=p.state.mode===this.mode,bike=bikeOf(p.state.bike),engine=riding&&p.ride?.engine||this.engine;
    if(bike!==this.bike){
      // The next one rises into view like after getting on.
      if(this.view)this.raising=0;
      this.release();this.fit(bike,engine.bike===bike?engine:undefined)
    }else if(engine!==this.engine){this.release();this.fit(bike,engine)}
    if(riding&&!photo){
      // The drone hears the motorcycle that waits below, from where it hovers.
      const drone=this.game?.drone;
      this.sound.update({ear:drone?.flying?earOf(drone,p):null},dt)
    }else this.sound.stop();
    if(!this.view){
      if(riding&&!this.job&&performance.now()>=this.again)this.build(renderer);
      return
    }
    this.view.raising=this.raising;
    this.view.render(renderer,cam,p,dt,hidden,reduced);
    this.raising=this.view.raising
  }
  horn(){this.sound.horn()}
  dispose(){this.sound.leave();this.release()}
}
