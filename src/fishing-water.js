import {RAD,clamp,closest,inPolygon} from './geo.js';

// A cast needs a continuous way to work the lure back. Check the same
// clearance map as kayaking, with a little room for a fish to turn. The
// first few metres may cross the lip of our own dock or a low bank.
const clearance=.73, step=.41, far=62;
const edge=6.9;

export function bankDistance(world,x,z){
  if(world.deck(x,z))return 0;
  return world.water[0].reduce((d,ring)=>Math.min(d,closest(ring,x,z,true).dist),Infinity)
}

// The pier chart already accounts for boats alongside the docks. Treat
// open-water sails and the other anchored boats as moving exclusions.
function limitByBoats(fleet,x,z,u,v){
  let end=far;
  for(const {boat,L} of fleet||[]){
    if(!boat)continue;
    const dx=boat.position.x-x,dz=boat.position.z-z;
    if(Math.abs(dx)>75||Math.abs(dz)>75)continue;
    const along=dx*u+dz*v,side=dx*v-dz*u,r=L*.56+2.1;
    if(along<0||along>end+r||Math.abs(side)>r)continue;
    end=Math.min(end,along-Math.sqrt(r*r-side*side))
  }
  return end
}

export function castLane(world,state,yaw=state.yaw,fleet=world.sailFleet){
  const {x,z,mode}=state;
  if(world.lakeFrozen||mode!=='kayak'&&mode!=='walk'||!world.waterways)return null;
  const boat=mode==='kayak',dock=!boat&&world.deck(x,z);
  if(dock&&world.summerPiers&&world.swimPier&&inPolygon(world.swimPier,x,z))return null;
  const u=Math.sin(yaw*RAD),v=-Math.cos(yaw*RAD);
  const ground=boat?0:world.floor(x,z);
  if(ground>5.65||!boat&&ground<.14)return null;
  let first=Infinity,last=0;
  const limit=limitByBoats(fleet,x,z,u,v);
  for(let d=0;d<=limit;d+=step){
    const X=x+d*u,Z=z+d*v;
    const reason=world.collideWater(X,Z,clearance);
    if(reason){
      if(last>0)break;
      if(d>edge||reason!=='shore'&&reason!=='pier'||reason==='pier'&&!dock&&!boat)return null;
      // A kayak stopped at the very edge is allowed to point away from
      // the bank. A shoreline cast cannot traverse a wall, a tree or a boat.
      if(boat){if(d>.85)return null}
      else if(d>.2){
        const hit=world.collide(X,Z,.23);
        if(hit&&hit!=='lake'||world.floor(X,Z)>ground+.75)return null
      }
    }else{
      first=Math.min(first,d);
      last=d
    }
  }
  // The clearance probe is entirely in water. Even on an oblique
  // approach, the lip can be no farther than its rear radius. Allow
  // room to bring the line up over this lip before lifting the net.
  const lip=boat?0:Math.max(0,first-clearance);
  const span=Math.max(0,lip-1.94);
  const start=Math.max(boat?3.02:2.16,first+.43,lip+span*(ground+.29)/1.26);
  if(start>10.4||last-start<6.75)return null;
  return {x,z,yaw,u,v,boat,dock:!!dock,ground,start,end:last-.2,edge:first,span}
}

// From a set-back stance the rod lifts a sinking lure as it nears the
// wood or the bank. Keep the line above the lip, leaving room for sag.
export function fishingDepth(lane,distance,limit){
  if(!lane.span)return limit;
  const raise=(distance-lane.start)*1.26/lane.span;
  return Math.min(limit,.067+Math.max(0,raise))
}

// Prefer a comfortable cast in the direction the visitor was looking.
// A west-facing viewpoint on the steps may initially face dry ground.
export function openLane(world,state,fleet=world.sailFleet){
  let best=null,score=-Infinity;
  for(let i=0;i<=40;i++){
    const turn=Math.ceil(i*.5)*(i%2?9:-9);
    const lane=castLane(world,state,(state.yaw+turn+360)%360,fleet);
    if(!lane)continue;
    const space=lane.end-lane.start;
    if(!i&&space>23)return lane;
    const rank=Math.min(29,space)-Math.abs(turn)*.119-lane.edge*.89;
    if(rank>score){score=rank;best=lane}
    if(best&&score>29-(Math.abs(turn)+9)*.119)break
  }
  return best
}

export function throwDistance(lane,lure,power){
  const d=Math.min(lane.end-.4,lure.reach*(lane.boat?.91:1));
  const min=Math.min(d,lane.start+10.8);
  return min+(d-min)*clamp(power)
}

export function linePoint(lane,distance,side=0,out={}){
  out.x=lane.x+lane.u*distance-lane.v*side;
  out.z=lane.z+lane.v*distance+lane.u*side;
  return out
}

// The fish can sweep to the side. Shrink the arc around another dock
// finger or a bank. Probe across the sweep to avoid hopping a thin edge.
export function runWidth(world,lane,distance,want){
  const extent=Math.min(.234*distance,.71*(distance-lane.start+.4),
    .67*(lane.end-distance+.4),Math.abs(want));
  if(extent<.1)return 0;
  const sign=Math.sign(want),n=Math.ceil(extent/.39),delta=extent*sign/n;
  let width=sign*extent;
  for(let i=1;i<=n;i++){
    const {x,z}=linePoint(lane,distance,i*delta);
    if(world.collideWater(x,z,.63)){width=(i-1)*delta;break}
  }
  // Keep the taut line inside a narrow gap between pier fingers, too.
  // The centre lane already has .73 m clearance at .41 m intervals.
  if(Math.abs(width)>.41){
    for(let d=distance-.51;d>lane.start-.21;d-=.51){
      if(Math.abs(width*d/distance)<.35)break;
      const p=linePoint(lane,d,width*d/distance);
      if(world.collideWater(p.x,p.z,.36))width*=.42
    }
  }
  return width
}

export function boatApproaching(lane,distance,fleet,side=0){
  const d=Math.hypot(distance,side)||1;
  const u=(lane.u*distance-lane.v*side)/d,v=(lane.v*distance+lane.u*side)/d;
  return limitByBoats(fleet,lane.x,lane.z,u,v)<d+.6
}

export function atRod(world,state){
  if(world.lakeFrozen)return false;
  return state.mode==='kayak'||state.mode==='walk'&&state.foot<7&&bankDistance(world,state.x,state.z)<42
}

// Offer a short move to the nearest walkable shore for viewpoints just
// inland, including Picnic Point and the Terrace. Travel is always opt-in.
export function bankStop(world,state,fleet=world.sailFleet){
  const {x,z}=state;
  if(bankDistance(world,x,z)>90)return;
  const water=world.findWater(x,z);
  if(!water)return;
  const land=world.findLand(water.x,water.z,.54);
  if(!land||Math.hypot(x-land.x,z-land.z)>110)return;
  const yaw=Math.atan2(water.x-land.x,land.z-water.z)/RAD;
  const lane=openLane(world,{...land,yaw,mode:'walk'},fleet);
  if(!lane)return;
  return {name:lane.dock?'Nearby pier':'Nearby shoreline',x:land.x,z:land.z,yaw:lane.yaw,pitch:-8}
}
