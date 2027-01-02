import {filmModels} from './film-models.js';
import * as T from 'three';
import {clamp,RAD} from './geo.js';
import {rgb} from './mesh.js';
import {roadUnder} from './park-bridge.js';
import {carPaint} from './life-motor.js';
import {TrafficFlow} from './life-traffic-flow.js';
import {motorGeometry} from './life-traffic-model.js';
import {trafficFinish,roadEnvironment} from './life-traffic-surface.js';
import {RoadShadows} from './life-traffic-shadow.js';
import {Buses} from './bus-fleet.js';

export function onGrade(w,v,mesh=v.mesh){
  const {x,z,dx,dz,bus}=v;
  const a=bus?3.12:1.35,b=bus?1.052:.81;
  const h=(s,t)=>roadUnder(w,v,x+s*dx+t*dz,z+s*dz-t*dx);
  const fl=h(a,b),fr=h(a,-b),rl=h(-a,b),rr=h(-a,-b);
  const pitch=(fl+fr-rl-rr)/(4*a),roll=(fl+rl-fr-rr)/(4*b);
  const y=(fl+fr+rl+rr)*.25+.009;
  if(mesh===v.mesh){v.pitch=pitch;v.roll=roll}
  mesh.position.set(x,y,z);
  mesh.rotation.set(-Math.atan(pitch),Math.atan2(dx,dz),Math.atan(roll),'YXZ')
}

export class Traffic{
  constructor(scene,w,light,surface){
    this.group=new T.Group();this.group.name='Campus traffic';
    this.group.visible=false;scene.add(this.group);
    this.world=w;this.light=light;this.surface=surface;
    this.geometry=new Map();this.look=new T.Vector3();
    this.last=new T.Vector3(Infinity,Infinity,Infinity);
    this.lastTime=-Infinity
  }
  begin(time){
    this.flow=new TrafficFlow(this.world,time);
    this.shadows=new RoadShadows(this.group,this.light);
    this.prepareFinish()
  }
  prepareFinish(){
    this.environment??=roadEnvironment(this.light,this.world)
  }
  geometryFor(v,detail){
    // Four silhouettes/wheel combinations share shape buffers. Paint
    // colour, headlights, brake lamps and animation are per-instance.
    const variant=v.seed%3===0?v.seed%2?3:0:v.seed%2?1:2;
    const key=variant*2+Number(detail);
    if(!this.geometry.has(key))this.geometry.set(key,motorGeometry(variant,detail));
    return this.geometry.get(key)
  }
  model(v,detail,group=this.group){
    const geometry=this.geometryFor(v,detail);
    if(!v.mesh){
      const bodyColor=rgb(carPaint(v.seed));
      v.ride=new T.Vector4();v.shape=new T.Vector4();
      const uniforms={...this.light.u,...this.environment,signs:{value:null},bodyColor:{value:bodyColor},
        wisconsin:this.surface.uniforms.wisconsin,ride:{value:v.ride},shape:{value:v.shape}};
      v.mesh=new T.Mesh(geometry,trafficFinish(uniforms));
      v.mesh.name='City car';v.mesh.renderOrder=12
    }
    if(v.mesh.parent!==group)group.add(v.mesh);
    v.mesh.geometry=geometry;v.detail=detail
  }
  pose(v,fade,opening=0){
    const hub=v.bus?.491:.331;
    v.shape.set(hub,Number(v.detail),Number(!!this.environment.wallGrid.value),Number(v.bus));
    v.ride.set(v.distance/hub,v.braking,fade,opening);
    v.mesh.visible=true;
    onGrade(this.world,v)
  }
  // Cars that the player has driven or left, and their former drivers.
  others=()=>[];
  // The body of the player's motorcycle, for drivers who mean to go around it.
  motorcycle=()=>undefined;
  // Someone in a vehicle is in nobody's way: the vehicle is the road user.
  riders=[];
  get aboard(){return this.riders.some(riding=>riding())}
  vulnerable(walker,dt,actors,moto){
    const users=[],{x,z,y=0}=moto??walker;
    if(!this.aboard&&y-this.world.altitude(x,z)<3.55){
      let vx=dt>0?(x-this.last.x)/dt:0,vz=dt>0?(z-this.last.z)/dt:0;
      // Faster than this is a jump on the map. Drivers see a motorcycle at every speed it has.
      if(Math.hypot(vx,vz)>(moto?Math.max(30,1.3*moto.speed||0):13))vx=vz=0;
      users.push({x,z,vx,vz,radius:moto?moto.radius??1.1:.589,mine:!!moto,car:moto&&this.motorcycle()})
    }
    this.last.set(x,y,z);
    for(const [agent,{mesh}] of actors){
      if(!mesh.visible||agent.seated)continue;
      const {x,z}=mesh.position,s=agent.idle?0:agent.speed,theta=mesh.rotation.y;
      users.push({x,z,vx:s*Math.sin(theta),vz:s*Math.cos(theta),radius:agent.ride?.815:.45})
    }
    users.push(...this.others());
    return users
  }
  step(time,dt,actors,walker,moto){
    const fresh=!this.flow||time<this.lastTime||time>this.lastTime+2;
    if(!this.flow)this.begin(time);
    else if(fresh)this.flow.reset(time);
    if(fresh&&moto)this.flow.makeRoom(moto.x,moto.z,time);
    this.lastTime=time;
    this.buses?.share(this.flow,time);
    this.users=this.vulnerable(walker,dt,actors,moto);
    this.flow.step(time,Math.min(.25,dt),this.users)
  }
  update(camera,time,dt,q,actors,walker=camera.position,moto){
    const {x,z}=camera.position,range=Math.max([92,136,158][q]||136,moto?.far||0);
    const avenue=x> -820-range&&x<435+range&&z>395-range&&z<562+range;
    const park=(x-clamp(x,-84,-40))**2+(z-clamp(z,148,783))**2<range*range;
    this.group.visible=avenue||park;
    // Buses drive on all streets, not only where there are cars.
    (this.buses??=new Buses(this)).update(...arguments);
    if(!this.group.visible)return;
    this.step(time,dt,actors,walker,moto);
    const {users}=this;
    const look=camera.getWorldDirection(this.look);
    const width=Math.atan(Math.tan(camera.fov*RAD*.5)*camera.aspect);
    const cosine=Math.cos(width+.092),horizontal=Math.hypot(look.x,look.z);
    const late=this.shadows.late;
    for(const v of this.flow.units){
      if(v.mesh)v.mesh.visible=false;
      const X=v.x-x,Z=v.z-z,d=Math.hypot(X,Z);
      const radius=v.bus?9+late*10:4+late*5;
      if(d>range||d>radius&&(X*look.x+Z*look.z)<(d*cosine-radius)*horizontal)continue;
      let fade=clamp(Math.min(range-d,v.s,v.lane.length-v.s)*.064);
      // In the exceptional case of walking into the flank of a stopped
      // vehicle or teleporting onto it, keep the camera unobstructed.
      for(const p of users){
        const a=p.x-v.x,b=p.z-v.z;
        if(Math.abs(a)>8||Math.abs(b)>8)continue;
        const end=Math.abs(a*v.dx+b*v.dz)-v.half;
        const side=Math.abs(b*v.dx-a*v.dz)-v.width;
        fade=Math.min(fade,clamp((Math.max(end,side)-.081)*2.76))
      }
      if(fade<=0)continue;
      const near=this.light?.film?(v.bus?filmModels.bus:filmModels.car):
        v.bus?q===0?27:45:q===0?13:22;
      const detail=d<near+(v.detail?3:0);
      if(v.detail!==detail)this.model(v,detail);
      const opening=clamp(Math.min(4.86-v.dwell,v.dwell)*1.63);
      this.pose(v,fade,opening*opening*(3-2*opening));
      this.shadows.place(this.world,v,fade)
    }
    this.shadows.flush()
  }
}
