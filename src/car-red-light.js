import {gapTo} from './car-shape.js';
import {approaches,signalPhase} from './road-controls.js';

// Metres around the stop line and seconds after it that still count as the same junction.
const JUNCTION=48,REMEMBER=12;
const SAME_WAY=.7,BESIDE_LINE=.6,NEAR_LINE=12;
// A driver honks at someone this many seconds ahead. Then again, while they stay in the way.
const TOO_CLOSE=3,REACTION=[.12,.06],AGAIN=[1.8,1.4],STILL=.7;

/** Notices when the player drives over a stop line at red. Cross traffic that
 * has to brake for the player then honks. */
export class RedLights{
  run=null;last=null;due=new Map();
  constructor(world,honk){Object.assign(this,{world,honk})}
  reset(){this.run=this.last=null;this.due.clear()}
  // The stop line that the front of the vehicle has just crossed, going its way.
  crossed(from,to,{dx,dz}){
    this.bars??=approaches(this.world);
    return [...this.bars.near(to.x,to.z,NEAR_LINE)].find(({x,z,u,v,right})=>{
      const along=p=>(p.x-x)*u+(p.z-z)*v;
      return dx*u+dz*v>SAME_WAY&&along(from)<0&&along(to)>=0&&
        Math.abs((to.z-z)*u-(to.x-x)*v)<=right+BESIDE_LINE
    })
  }
  update(time,mine,units){
    if(!mine)return this.reset();
    const {last,due}=this,front=this.last={x:mine.x+mine.dx*mine.half,z:mine.z+mine.dz*mine.half};
    // Farther than this in one frame is a jump on the map.
    const line=last&&Math.hypot(front.x-last.x,front.z-last.z)<NEAR_LINE&&this.crossed(last,front,mine);
    if(line){
      const axis=Math.abs(line.u)>Math.abs(line.v)?'EW':'NS';
      this.run=signalPhase(time,axis)==='red'?{axis,time,x:line.x,z:line.z,heard:false}:null;
      due.clear()
    }
    const {run}=this;
    if(!run)return;
    if(time<run.time||time>run.time+REMEMBER&&mine.speed>STILL||Math.hypot(front.x-run.x,front.z-run.z)>JUNCTION){
      this.run=null;due.clear();return
    }
    for(const v of units){
      if(v.lane.axis===run.axis)continue;
      const waiting=v.yields<Infinity,moving=v.speed>STILL;
      if(!due.has(v)&&waiting&&moving&&v.yields<TOO_CLOSE*v.speed)due.set(v,time+REACTION[0]+v.seed%5*REACTION[1]);
      if(!(time>=due.get(v)))continue;
      // The first honk comes even if the player is already past.
      const again=v.warned===run;
      if(again&&(!waiting||moving))continue;
      v.warned=run;due.set(v,time+AGAIN[0]+Math.random()*AGAIN[1]);
      this.honk({bus:v.bus,seed:v.seed,distance:gapTo(v,mine),long:!again,first:!run.heard,red:true});
      run.heard=true
    }
  }
}
