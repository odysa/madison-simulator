import {Object3D,Vector3} from 'three';
import {CHARACTERS} from './characters.js';
import {RAD} from './geo.js';
import {coaches,seatsOf} from './bus-coach.js';
import {Company} from './room-avatars.js';

const BUSES=2,SOLID=.6,FORGET=60;
// The driver and the passengers of one kind of bus.
const crews=new Map();
function crewOf(kind){
  if(!crews.has(kind)){
    const c=coaches[kind],taken=seatsOf(c).filter(seat=>seat.taken);
    crews.set(kind,[c.driver,...taken].map(seat=>({...seat,z:c.nose-seat.d})))
  }
  return crews.get(kind)
}

/** The driver and passengers of the buses close enough to look into. They sit
 * where the simple figures of the bus are, and take their place. */
export class BusRiders{
  chairs=new Map();aboard=new Map();frame=new Object3D();point=new Vector3();
  constructor(game){this.game=game}
  // Everyone aboard is someone else, and never the player's own double.
  who(bus,i){
    const cast=CHARACTERS.filter(c=>c.id!==this.game.character);
    return cast[(bus*7+i)%cast.length].id
  }
  update(camera,time,dt,q){
    const near=this.game.life.traffic.buses?.near??[],{aboard,frame,point}=this,eye=camera.position;
    const shown=near.filter(b=>b.skin?.near&&b.skin.mesh.visible&&b.fade>SOLID)
      .sort((a,b)=>a.skin.away-b.skin.away).slice(0,BUSES);
    for(const {skin} of near)if(skin)skin.people.visible=true;
    if(!shown.length&&!aboard.size)return;
    this.company??=new Company(this.game,BUSES*Math.max(...Object.keys(coaches).map(kind=>crewOf(kind).length)));
    const {company}=this;
    company.begin();
    for(const bus of shown){
      const {skin}=bus,crew=crewOf(skin.kind);
      skin.people.visible=false;aboard.set(bus,crew.length);
      crew.forEach((seat,i)=>{
        const id='bus-'+bus.id+'-'+i,{dx,dz}=bus.boxes[seat.rear];
        const {x,y,z}=point.set(seat.x,seat.foot,seat.z).applyMatrix4(skin.along(seat.rear,frame).matrix);
        let chair=this.chairs.get(id);
        if(!chair)this.chairs.set(id,chair={wheel:seat.wheel});
        const yaw=(Math.atan2(dx,-dz)/RAD+360)%360;
        Object.assign(chair,{x,z,foot:y,y:y+seat.cushion-seat.foot,yaw});
        company.draw({id,name:i?'Passenger':'Bus driver',seat:0},{x,y,z,yaw,mode:'walk',character:this.who(bus.id,i),
          forward:0,side:0,paused:false,interior:0,perched:true,chair},Infinity,time,dt,
          Math.hypot(x-eye.x,y+1-eye.y,z-eye.z),q)
      })
    }
    for(const [bus,count] of aboard)if(!shown.includes(bus)){
      const keep=near.includes(bus)&&bus.skin?.away<FORGET;
      for(let i=0;i<count;i++){
        const id='bus-'+bus.id+'-'+i;
        if(keep)company.hide(id);else{company.remove(id);this.chairs.delete(id)}
      }
      if(!keep)aboard.delete(bus)
    }
    company.end()
  }
}
