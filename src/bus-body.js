import {filmModels} from './film-models.js';
// The buses as one sees them: a mesh for each bus, near or far shape, one
// shared sheet of signs and one shared mesh of shadows.
import * as T from 'three';
import {clamp} from './geo.js';
import {upperLevel} from './overpasses.js';
import {roadEnvironment} from './life-traffic-surface.js';
import {stand,vehicles} from './bus-chassis.js';
import {coachGeometry,coaches,HUB} from './bus-coach.js';
import {coachFinish,CoachShadows} from './bus-paint.js';
import {SignSheet} from './bus-signs.js';

// By quality: metres and number of the buses with the near shape. All buses
// together stay below 60,000 triangles.
const NEAR=[32,52,52],MOST=[3,6,6],FACES=60000;
const angle=(x,z,dx,dz)=>Math.atan2(x*dz-z*dx,x*dx+z*dz);
const ease=u=>{u=clamp(+u||0);return u*u*(3-2*u)};

export class Coaches{
  constructor(group,light,world,environment=roadEnvironment(light,world)){
    Object.assign(this,{group,light,world,environment});
    this.signs=new SignSheet();this.shadows=new CoachShadows(group,light);
    this.shapes=new Map();this.bodies=new Set();this.made=0;this.shown=[]
  }
  shape(kind,near){
    const key=kind+near;
    if(!this.shapes.has(key))this.shapes.set(key,coachGeometry(kind,near));
    return this.shapes.get(key)
  }
  /** kind: vehicles.long or vehicles.short, or their names. */
  createBody(kind){return new Coach(this,kind===vehicles.long||kind==='long'?'long':'short')}
  /** Once a frame, after pose() of every bus in sight. A bus without a new
   *  pose is hidden. */
  update(camera,q){
    const {x,z}=camera.position,list=this.shown;list.length=0;
    for(const b of this.bodies){
      b.mesh.visible=b.posed&&b.fade>0;b.posed=false;
      if(!b.mesh.visible)continue;
      b.away=Math.min(...b.boxes.map(o=>{
        const u=x-o.x,v=z-o.z;
        return Math.hypot(Math.max(0,Math.abs(u*o.dx+v*o.dz)-o.half),
          Math.max(0,Math.abs(u*o.dz-v*o.dx)-o.width))
      }))-(b.near?3:0);
      list.push(b)
    }
    list.sort((a,b)=>a.away-b.away);
    const faces=(b,near)=>this.shape(b.kind,near).index.count/3;
    let total=0;for(const b of list)total+=faces(b,false);
    for(const [i,b] of list.entries()){
      const near=i<MOST[q]&&b.away<(this.light?.film?filmModels.bus:NEAR[q])&&
        total+faces(b,true)-faces(b,false)<=FACES;
      if(near)total+=faces(b,true)-faces(b,false);
      b.detail(near);
      this.shadows.bus(this.world,upperLevel,b.boxes,b.planes,b.fade)
    }
    this.shadows.flush();this.signs.tick()
  }
  dispose(){
    for(const b of [...this.bodies])b.dispose();
    for(const g of this.shapes.values())g.dispose();
    const {mesh,geometry}=this.shadows;
    mesh.removeFromParent();geometry.dispose();mesh.material.dispose();this.signs.dispose()
  }
}

/** Lays `slot` along body i of a bus, as if the whole unbent bus stood like
 *  that body: places in its shape are places in the slot then. */
export function lay(slot,boxes,planes,i=0){
  const o=boxes[i],p=planes[i],d=i?coaches.long.nose+o.half:0;
  slot.position.set(o.x+o.dx*d,p.y+p.pitch*d+.009,o.z+o.dz*d);
  slot.rotation.set(-Math.atan(p.pitch),Math.atan2(o.dx,o.dz),Math.atan(p.roll),'YXZ');
  slot.updateMatrix();return slot
}
class Coach{
  constructor(all,kind){
    const four=()=>({value:new T.Vector4()});
    this.all=all;this.kind=kind;this.at={axles:[],bodies:[]};
    // Invented numbers, outside of those that real buses carry.
    this.number=(kind==='long'?7010:7110)+all.made++%80;
    const own=this.own={signs:all.signs.uniform,bodyColor:{value:[1,1,1]},
      wisconsin:{value:null},ride:four(),shape:four(),coach:four(),bend:four()};
    const finish=()=>coachFinish({...all.light.u,...all.environment,...own});
    const [body,glass]=finish(),[people]=finish();
    this.glass=glass;this.people=people;
    this.mesh=new T.Mesh(all.shape(kind,false),[body,glass,people]);
    this.mesh.name='Bus';this.mesh.renderOrder=12;this.mesh.visible=false;
    this.mesh.rotation.order='YXZ';this.near=false;this.posed=false;
    all.group.add(this.mesh);all.bodies.add(this)
  }
  detail(near){
    if(near!==this.near)this.mesh.geometry=this.all.shape(this.kind,near);
    this.near=near;this.own.shape.value.set(HUB,Number(near),
      Number(!!this.all.environment.wallGrid.value),this.inside?2:1)
  }
  /** Puts the bus where its chassis stands. bus: a body of bus-chassis.js and
   *    stand     what stand() said, worked out here if missing
   *    sign      {label,text}, such as a Run; null for a dark sign
   *    doors     {right,left}, 0 shut to 1 open
   *    turn      angle of the wheels; missing: metres of the line / radius
   *    steer,bend angles of front wheels and joint, from the chassis if missing
   *    braking   0 to 1
   *    fade      0 to 1, 1 if missing
   *    inside    somebody looks out through the windows from a seat */
  pose(bus){
    const {mesh,own,all}=this,{doors}=bus,{x,z,dx,dz}=bus;
    const {bodies}=bus.stand??stand(bus,all.world,upperLevel,this.at),[a,b]=bodies;
    this.boxes=bus.boxes;this.planes=bodies;this.fade=clamp(bus.fade??1);
    // The glass is tinted for the street. From a seat it would be night.
    this.inside=!!bus.inside;this.glass.visible=!this.inside;
    mesh.position.set(x,a.y+.009,z);
    mesh.rotation.set(-Math.atan(a.pitch),Math.atan2(dx,dz),Math.atan(a.roll));
    own.ride.value.set(bus.turn??bus.s/HUB%(2*Math.PI),clamp(+bus.braking||0),
      this.fade,ease(doors?.right));
    own.coach.value.set(all.signs.strip(bus.sign),this.number,ease(doors?.left),Number(!!b));
    const steer=bus.steer??clamp(angle(bus.p.dx,bus.p.dz,dx,dz),-.8,.8);
    const bend=own.bend.value.set(0,0,steer,0);
    if(b){
      // The mesh already leans the rear body with the front one. In a bend
      // that lean points elsewhere, so take away what is there of it.
      const yaw=bend.x=bus.bend??angle(bus.ex,bus.ez,dx,dz);
      const c=Math.cos(yaw),s=Math.sin(yaw);
      bend.y=Math.atan(b.pitch-a.pitch*c-a.roll*s);
      bend.w=Math.atan(b.roll-a.roll*c+a.pitch*s)
    }
    this.posed=true
  }
  /** For the rays of ray-vehicles.js and the seats: neither can bend. */
  along(i,slot){return lay(slot,this.boxes,this.planes,i)}
  dispose(){
    this.mesh.removeFromParent();this.all.bodies.delete(this);
    for(const m of this.mesh.material)m.dispose()
  }
}
