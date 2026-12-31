import {Street} from './street.js';
import {People} from './people.js';
import {Traffic} from './life-traffic.js';

export class CampusLife {
  constructor(scene,world,light){
    this.street=new Street(scene,world,light);
    this.people=new People(scene,world,light);
    this.traffic=new Traffic(scene,world,light,this.street.surface)
  }
  update(camera,timeSeconds,deltaSeconds,quality=1){
    const {x,z}=camera.position;
    const changed=this.street.update(x,z,quality,timeSeconds);
    this.people.update(camera,timeSeconds,deltaSeconds,quality);
    this.traffic.update(camera,timeSeconds,deltaSeconds,quality,this.people.active);
    return changed
  }
}

