// Visitors on their own motorcycle, as the camera behind it sees them, see third-person.js, or their
// drone: at a stop, the left foot on the road and both hands on the controller.
//   const pilot=new MotorcyclePilot(game);      // builds nothing yet
//   const top=pilot.update(camera,time,dt,quality); // every frame, in every mode
//   pilot.clear();                              // another motorcycle, or the end
// top is the point above the helmet, for a chat bubble, or null while nobody is
// drawn. Friends see a bicycle. The rooms do not know motorcycles yet.
import {Vector3} from 'three';
import {Controller} from './drone-controller.js';
import {animateStudent,reachTarget,shoulderPoint} from './people.js';
import {characterStyle} from './characters.js';
import {Motorcycles} from './motorcycle.js';
import {Helmet,seatRider} from './motorcycle-rider.js';
import {MotorcycleShadow} from './motorcycle-shadow.js';
import {bikeOf} from './motorcycle-garage.js';
import {joints} from './motorcycle-shape.js';
import {RAD,clamp,mix} from './geo.js';

// Not from inside the helmet, and not as a dot.
const nearest=.7,farthest=185;
const path={line:[{x:0,z:0,s:0},{x:0,z:0,s:10000}],length:10000};
const hand=(actor,side,at,swivel)=>{
  const m=actor.matrices,s=side<0?'l':'r';
  reachTarget(m[s+'arm'],m[s+'fore'],shoulderPoint(actor,side,actor.style,actor.u.motion.value.y),at,.31,.279,-1,swivel);
  m[side<0?'front':'rear'].copy(m[s+'fore'])
};

export class MotorcyclePilot{
  crown=new Vector3();
  // How they sit, from 0 to 1 or in radians, follows the ride a little later.
  resting=1;tuck=0;steer=0;dive=0;stop=0;look=0;travel=0;speed=0;
  // True until they are drawn. The first picture shows them as they ride by then.
  fresh=true;
  constructor(game){this.game=game;this.again=0}
  // Built for the first look from outside and kept for the next one. If the rider chooses another
  // motorcycle in this view, the one before stays in the picture until that is ready. The figure and
  // the controller stay.
  ready(bike){
    if(this.wanted!==bike){this.wanted=bike;this.again=0}
    if(this.bike!==bike&&this.fetching!==bike&&performance.now()>=this.again){
      this.fetching=bike;
      bike.load().then(model=>this.wanted===bike&&this.build(bike,model)).catch(e=>{
        if(this.wanted!==bike)return;
        console.warn('No picture of the '+bike.name+' yet',e);
        this.again=performance.now()+5000
      }).finally(()=>{if(this.fetching===bike)this.fetching=null})
    }
    return this.bike===bike||!!this.machine?.root.visible
  }
  async build(bike,model){
    const {light,scene,renderer,camera}=this.game,shop=new Motorcycles(light,bike,model),machine=shop.create(2);
    const shadow=new MotorcycleShadow(scene,light,bike);machine.root.visible=shadow.mesh.visible=false;
    // The ride goes on while the browser makes the shaders. They are made for the picture that the
    // world is drawn into. For the screen itself they would be different ones.
    if(renderer?.compileAsync){
      const target=renderer.getRenderTarget();let made;
      try{renderer.setRenderTarget(light.target);made=[machine.root,shadow.mesh].map(o=>renderer.compileAsync(o,camera,scene))}
      finally{renderer.setRenderTarget(target)}
      await Promise.all(made).catch(()=>{})
    }
    if(this.wanted!==bike||this.bike===bike){for(const part of [machine,shop,shadow])part.dispose();return}
    this.clear();this.bike=bike;
    this.helmet=new Helmet(machine,bike);
    this.controller??=new Controller(this.game);scene.add(machine.root);
    this.shop=shop;this.machine=machine;this.shadow=shadow
  }
  clear(){
    for(const part of [this.machine,this.shop,this.shadow])part?.dispose();
    this.bike=this.machine=this.shop=this.helmet=this.shadow=null;this.again=0
  }
  dress(character){
    const old=this.actor,style=characterStyle(character);
    if(old){old.mesh.removeFromParent();old.shader.dispose();old.visitor?.shader.dispose()}
    const agent=this.agent={style,character,seed:style*101,scale:1,idle:true,ride:false,recumbent:false,
      paddling:true,seated:false,coffee:false,speed:1.352,lane:0};
    this.actor=this.game.life.people.outfit(agent,2);this.actor.manner.paired=false;
    this.actor.mesh.name='You';this.character=character
  }
  show(on){
    if(!on)this.fresh=true;
    if(this.actor){this.actor.mesh.visible=on;this.controller.visible(on)}
    if(this.machine)this.machine.root.visible=this.shadow.mesh.visible=on;
    return on
  }
  update(camera,time,dt,quality){
    const {state:{x,z,foot:y,yaw,mode,bike:id},player,drone,character,world,life,thirdPerson}=this.game,{position:eye}=camera;
    const riding=mode==='moto'&&!drone.flying&&!!thirdPerson?.active;
    const d=Math.hypot(eye.x-x,eye.y-player.eye,eye.z-z);
    if(!(riding||drone.flying&&mode==='moto')||d<nearest||d>farthest||!this.ready(bikeOf(id))){this.show(false);return null}
    if(this.character!==character)this.dress(character);
    this.show(true);
    const {actor,agent,machine,bike}=this,{mesh}=actor,level=d<(quality?9:5)?2:d<(quality?23:12)?1:0;
    if(actor.detail!==level)life.people.dress(actor,level);
    const {lean,...pose}=this.settle(riding,dt);
    machine.detail(level);machine.pose(this.travel,pose);
    const dx=Math.sin(yaw*RAD),dz=-Math.cos(yaw*RAD);
    const long=bike.size.wheelbase,half=long/2,grade=clamp((world.floor(x+half*dx,z+half*dz)-world.floor(x-half*dx,z-half*dz))/long,-.265,.265);
    // It leans on the round shoulder of its tires, so it stands a little aside and none sinks in.
    const round=(bike.wheels.front.w+bike.wheels.rear.w)/2,aside=round*Math.sin(lean);
    for(const o of [mesh,machine.root]){
      o.position.set(x-aside*dz,y+round*(1-Math.cos(lean)),z+aside*dx);
      o.rotation.set(-Math.atan(grade),Math.atan2(dx,dz),lean,'YXZ')
    }
    const entry={x,z,y,d,dx,dz,travel:30,grade,fade:1,ride:false,agent,steer:0,path};
    animateStudent(actor,entry,world,time);
    const {resting,tuck,look}=this;
    seatRider(actor,bike,riding?{time,resting,tuck,lean,look,bars:machine.moves[joints.steer]}:{time,resting:1,upright:1});
    if(riding)this.controller.visible(false);
    else this.controller.update(actor,{piloting:drone,x,y,z},dt,true,hand);
    this.helmet.wear(actor);
    const grip=actor.visitor?.shader.uniforms.grasp.value;
    if(grip)grip.x=grip.y=.962;
    actor.visitor?.update(actor,grade);
    this.shadow.place(world,{...entry,x:mesh.position.x,z:mesh.position.z,resting:riding?resting:1,lean});
    mesh.updateMatrix();
    return this.crown.set(0,.262,0).applyMatrix4(actor.matrices.head).applyMatrix4(mesh.matrix)
  }
  // Where the ride is by now: lean, bars, brakes, the foot on the road and the head in the bend.
  settle(riding,dt){
    const {player:{ride,forward=0,turn=0},settings}=this.game;
    if(!riding){this.resting=1;this.tuck=this.steer=this.dive=this.stop=this.look=0;return {lean:0}}
    const {values:{brake=0},bars=0}=ride,v=Math.abs(forward),{fresh}=this,k=n=>fresh?1:1-Math.exp(-n*dt),lean=settings?.reduce?0:ride.lean*RAD;
    this.travel+=forward*dt;
    const push=dt&&!fresh?clamp((forward-this.speed)/dt/9,-1,1):0;this.speed=forward;this.fresh=false;
    this.resting=mix(this.resting,1-clamp((v-.5)/1.3),k(7));
    this.tuck=mix(this.tuck,(ride.tuck||0)*clamp((v-12)/22),k(4));
    this.steer=bars;this.stop=mix(this.stop,ride.stop?1:0,k(30));
    this.dive=settings?.reduce?0:mix(this.dive,-.016*push,k(6));
    this.look=mix(this.look,turn*(.5-.3*clamp(v/25)),k(5));
    return {lean,steer:this.steer,dive:this.dive,stop:Math.max(this.stop,brake>.03?1:0)}
  }
}
