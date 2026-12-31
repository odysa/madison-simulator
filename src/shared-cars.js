import {CAR} from './car-shape.js';

const cm=x=>Math.round(x*100);
const same=(a,b)=>a&&b&&a.slice(0,4).every((v,i)=>v===b[i]);
const origin=(kind,item)=>[kind==='traffic'?2:1,cm(item.x),cm(item.z),item.seed,0];

// Reserve the original space before the local driver or NPC gives up the car.
// The room is authoritative even when two clients press Enter on the same tick.
export class SharedCars{
  constructor(cars){
    this.cars=cars;
    this.remote=new Map();
    this.vacant=new Map()
  }
  request(room,found){
    if(this.claim||found.kind==='left')return false;
    const tuple=origin(found.kind,found.item);
    if(!room.setCar(tuple))return false;
    if(found.kind==='traffic')found.item.held=true;
    this.claim={room,found,tuple,deadline:performance.now()+4500};
    return true
  }
  release(){
    const c=this.claim;
    if(!c)return;
    this.claim=null;
    if(c.found.kind==='traffic')c.found.item.held=false;
    if(!c.room.closed)c.room.setCar([]);
    if(c.car&&this.cars.list.includes(c.car))this.cars.discard(c.car);
    if(c.removed)this.cars.game.life.street.restoreCar(c.found.item)
  }
  sync(room,canBoard){
    const c=this.claim,cars=this.cars;
    if(!c)return;
    const own=room?.cars?.[room.id];
    const live=room===c.room&&room.status==='live'&&!room.closed;
    if(!live||!same(c.tuple,own)){
      if(live&&!c.approved&&performance.now()<c.deadline)return;
      if(cars.current)cars.leave(true);
      if(cars.boarding)cars.callOff();
      this.release();
      return 'lost'
    }
    if(!c.approved){
      const here=canBoard&&cars.find();
      if(!here||here.item!==c.found.item){this.release();return 'lost'}
      c.approved=true;
      if(!cars.take()){this.release();return 'lost'}
      c.removed=c.found.kind==='parked'
    }
    c.car=cars.current??cars.boarding?.car??c.car;
    if(!cars.current&&!cars.boarding){this.release();return}
    if(cars.current&&!c.sent){
      c.sent=room.setCar([...c.tuple.slice(0,4),1])
    }
  }
  // Use the existing traffic meshes and the interpolated pose stream.
  update(room){
    const cars=this.cars,street=cars.game.life.street;
    const active=room?.status==='live'&&!room.closed?room.cars:null;
    if(!active&&!this.remote.size&&!this.vacant.size)return;
    for(const [id,car] of this.remote){
      const v=active?.[id];
      if(!v?.[4]||!same(car.origin,v)||!room.peers.has(id)){
        cars.discard(car);this.remote.delete(id)
      }
    }
    for(const [id,item] of this.vacant){
      const v=active?.[id];
      if(!v?.[4]||!same(origin('parked',item),v)){
        street.restoreCar(item);this.vacant.delete(id)
      }
    }
    if(!active)return;
    const now=performance.now();
    for(const id in active){
      const v=active[id];
      if(id===room.id||!v[4])continue;
      const p=room.peers.get(id)?.motion.read(now);
      if(!p||p.interior)continue;
      let car=this.remote.get(id);
      if(!car){
        if(v[0]===1){
          const item=street.parkedCars(v[1]/100,v[2]/100,.1).find(o=>same(origin('parked',o),v));
          if(item){street.remove(item);this.vacant.set(id,item)}
        }
        car={...CAR,origin:v,remote:true,seed:v[3],distance:0,x:p.x,z:p.z};
        this.remote.set(id,car);cars.list.push(car)
      }
      const a=p.yaw*Math.PI/180;
      car.distance+=Math.hypot(car.x-p.x,car.z-p.z);
      car.braking=Number(Math.abs(p.forward)<.1);
      car.x=p.x;car.z=p.z;car.foot=p.y;car.dx=Math.sin(a);car.dz=-Math.cos(a);car.speed=p.forward
    }
  }
}
