import {beside,gapTo,runsInto} from './car-shape.js';

const PERSON=.24,NUDGE=5,WALKER=.219;
const ON_LAND=new Set(['walk','bike','recumbent']);

/** Buses, traffic and cars the player has used have a body: nobody walks or
 * rides through. */
export class SolidTraffic{
  constructor(game){
    this.game=game;
    game.player.traffic=(x,z,r)=>this.vehicles.some(v=>runsInto(v,{x,z},game.state,r))?'traffic':null
  }
  get vehicles(){
    const {cars,state,life:{traffic}}=this.game;
    return cars?cars.moving():[...traffic.group.visible&&traffic.flow?.units||[],...traffic.buses?.solid(state.foot)??[]]
  }
  /** A vehicle that still reaches someone nudges them aside. */
  makeWay(dt){
    const {state:s,player,world}=this.game;
    if(!ON_LAND.has(s.mode)||player.inside||player.chair)return;
    for(const v of this.vehicles){
      if(gapTo(v,s)>=PERSON)continue;
      const u=s.x-v.x,w=s.z-v.z,along=u*v.dx+w*v.dz,left=u*v.dz-w*v.dx;
      const side=(Math.sign(left)||1)*Math.min(v.width+PERSON,Math.abs(left)+NUDGE*dt);
      const ahead=Math.sign(along)*Math.min(v.half+PERSON,Math.abs(along)+NUDGE*dt);
      const spot=[beside(v,side,along),beside(v,left,ahead)].find(p=>!world.collide(p.x,p.z,WALKER,s.foot));
      if(spot){s.x=spot.x;s.z=spot.z}
    }
  }
}
