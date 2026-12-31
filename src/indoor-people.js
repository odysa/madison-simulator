import {Vector3,Matrix4,Frustum,Sphere} from 'three';
import {animateStudent,reachTarget,shoulderPoint} from './people.js';
import {IndoorShadows,indoorVisitor} from './indoor-visitors.js';
import {ground} from './indoor-level.js';
import {clamp} from './geo.js';

// Use the same measured shoulder, wrist and sole contacts as outdoors.
// Chair and counter heights are measured from this room's finished floor.
const size={3:.952,6:.976,10:1.012,12:1.024,14:1.028,17:.993};
const idlePath={};
function station(p,style,seed,room,partner,speaker){
  const a=p.yaw*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a),{x,z}=p;
  const seated=!!partner,y=ground(room,p);
  const agent={x,z,dx,dz,seed,style,seated,coffee:false,idle:true,ride:false,
    scale:size[style]??1,counter:!seated,counterReach:p.reach,speed:1,speaker,start:style,tableHeight:p.tableY-y};
  if(seated){
    const u=partner.x-x,v=partner.z-z;
    const look=clamp(Math.atan2(u*dz-v*dx,u*dx+v*dz),-.49,.49);
    Object.assign(agent,{look:look||.001,seatHeight:p.y-y,
      tableX:x+.5*u,tableZ:z+.5*v,depth:clamp(.41+.31*Math.hypot(u,v),.768,.837)})
  }
  return {x,z,dx,dz,y,grade:0,travel:0,agent,path:idlePath,
    body:new Sphere(new Vector3(x,y+(seated?.73:.947),z),seated?1.01:1.17)}
}

const head=new Matrix4(),wrist=new Vector3();
function waitOn(actor,entry,customer,dt,t){
  const {matrices:m,dx,dz,x,z,scale,style}=actor;
  const u=customer.x-x,v=customer.z-z;
  const near=clamp(4.74-entry.body.center.distanceTo(customer))*clamp((u*dx+v*dz-.73)*1.43);
  const turn=near*clamp(Math.atan2(u*dz-v*dx,u*dx+v*dz),-.75,.75);
  const ease=1-Math.exp(-7.1*dt);
  actor.gaze+=(turn-actor.gaze)*ease;
  // Raise and lower the head as gradually when a customer comes and goes.
  const heed=actor.heed+=(near-actor.heed)*ease;
  // Lead with the eyes. Keep the eyes on the register between customers.
  actor.u.focus.value.x+=.33*(turn-actor.gaze)+.157*actor.gaze;
  actor.u.focus.value.y-=.114*(1-heed);
  m.head.multiply(head.makeRotationY(actor.gaze*.81));
  m.head.multiply(head.makeRotationX(.159-.237*heed));
  const {gesture}=actor.manner;
  actor.offer=gesture*heed;
  // Wrist height comes from the lowest skinned finger at rest. The
  // front edge is farther from the server at the other two counters.
  const reach=actor.counterReach??(style===7?.355:style===13?.459:.437);
  const rest=style===13?.043:.049;
  for(const side of [-1,1]){
    const arm=side<0?'l':'r',key=side<0?'front':'rear';
    const shoulder=shoulderPoint(actor,side,style,actor.u.motion.value.y);
    const wave=side>0?actor.offer:0;
    const relaxed=side>0?.021:-.007;
    wrist.set(side*(.152+relaxed+.02*Math.sin(.914*t+side)),
      actor.tableHeight+rest+.118*wave,reach+.011*side+.006*Math.cos(t*1.05)-.059*wave).divideScalar(scale);
    reachTarget(m[arm+'arm'],m[arm+'fore'],shoulder,wrist,.31,.279,-1,.43*side);
    m[key].makeRotationY(side*(1.24-.99*wave)).premultiply(m[arm+'fore'])
  }
}

export class IndoorPeople{
  constructor(room,people){
    this.room=room;
    this.people=people;
    this.floor={floor:room.floorAt??(()=>room.floor)};
    this.cast=[];
    for(const [i,j,s,t] of room.tables||[]){
      const a=room.seats[i],b=room.seats[j];
      this.cast.push(station(a,s,i+170,room,b,1),station(b,t,j+170,room,a,-1))
    }
    room.attendants?.forEach((style,i)=>{
      this.cast.push(station(room.staff[i],style,i+380,room))
    });
    this.clip=new Matrix4();this.view=new Frustum();
    this.shadows=new IndoorShadows(room.scene,Math.max(1,this.cast.length))
  }
  tick(time,dt,camera,quality,customer=camera.position){
    camera.updateWorldMatrix(true,false);
    this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(this.clip,camera.coordinateSystem,camera.reversedDepth);
    const {room,people,shadows}=this,range=quality===0?23:36;
    shadows.count=0;
    for(const entry of this.cast){
      const {agent,x,y,z,dx,dz,body}=entry;
      let actor=entry.actor;
      const d=entry.d=body.center.distanceTo(camera.position);
      if(d>range||!this.view.intersectsSphere(body)||room.visibleAt?.(x,z,y)===false){
        if(actor)actor.mesh.visible=false;
        continue
      }
      const detail=d<(quality===0?6.2:10)+(actor?.detail?.95:0)?1:0;
      if(!actor){
        actor=entry.actor=people.outfit(agent,detail);
        actor.gaze=actor.heed=0;
        indoorVisitor(actor);
        room.scene.add(actor.mesh);
        actor.mesh.name=agent.seated?'Guest':'Counter attendant';
        actor.mesh.position.set(x,y,z);actor.mesh.rotation.y=Math.atan2(dx,dz);
        actor.mesh.updateMatrix();actor.mesh.matrixAutoUpdate=false
      }else if(actor.detail!==detail)people.dress(actor,detail);
      actor.mesh.visible=true;
      actor.u.alpha.value=clamp((range-d)*.244);
      // Throttle small, distant figures without changing conversation timing.
      // In photo mode dt is 0. Nobody may follow the camera then.
      if(entry.last==null||dt&&d<6||time-entry.last>(dt&&d<13?.05:.112)||time<entry.last){
        entry.travel=agent.start+time;
        animateStudent(actor,entry,this.floor,time);
        if(!agent.seated)waitOn(actor,entry,customer,time-(entry.last??(time-dt)),time);
        actor.visitor?.update(actor);
        entry.last=time
      }
      shadows.place(this.floor,entry,actor)
    }
    shadows.flush()
  }
  dispose(){
    for(const {actor} of this.cast){
      if(!actor)continue;
      actor.mesh.removeFromParent();
      actor.visitor?.shader.dispose();
      actor.shader.dispose()
    }
    this.cast.length=0;
    this.shadows.dispose()
  }
}
