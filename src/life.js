import {Street} from './street.js';
import {People} from './people.js';
import {Traffic} from './life-traffic.js';
import {dancePose} from './room-dance.js';

export class CampusLife {
  constructor(scene,world,light){
    this.street=new Street(scene,world,light);
    this.people=new People(scene,world,light);
    this.traffic=new Traffic(scene,world,light,this.street.surface)
  }
  update(camera,timeSeconds,deltaSeconds,quality=1,moto,walker=camera.position){
    const {x,z}=camera.position;
    const changed=this.street.update(x,z,quality,timeSeconds,moto?.lead);
    this.people.update(camera,timeSeconds,deltaSeconds,quality,moto,walker);
    this.traffic.update(camera,timeSeconds,deltaSeconds,quality,this.people.active,walker,moto);
    return changed
  }
  triggerHotdogDance(x,z,radius=50,duration=8.4){
    return this.people.triggerDance(x,z,radius,duration,'jntm',dancePose);
  }
  // What a motorcycle has to stop for. Cars fade in and out at the ends of their lanes.
  around(){
    const {group,flow,buses}=this.traffic,people=[];
    for(const [agent,{mesh}] of this.people.active){
      if(!mesh.visible)continue;
      const {x,y,z}=mesh.position,speed=agent.idle?0:agent.speed,a=mesh.rotation.y;
      people.push({x,z,y,vx:speed*Math.sin(a),vz:speed*Math.cos(a)})
    }
    const cars=group.visible&&flow?flow.units.filter(v=>v.s>5&&v.lane.length-v.s>5):[];
    return {people,cars:[...cars,...buses?.solid()??[]]}
  }
}

