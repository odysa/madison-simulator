import {Grid,RAD} from './geo.js';
import {picnicFireCircleSeats} from './picnic-point-site.js';

function createOutdoorArea(world,seats){
  const grid=new Grid(4);
  for(const chair of seats)grid.insert(chair,chair.x-1.5,chair.z-1.5,chair.x+1.5,chair.z+1.5);
  return {
    id:0,seats,grid,
    floorAt:(x,z)=>world.floor(x,z),
    blocked:(x,z,r)=>world.collide(x,z,r),
    beside(s,p,dx,dz,d){
      if(p.bench){
        if(d<.28||d>1.55||Math.abs(s.foot-p.foot)>.24)return false;
        const a=p.yaw*RAD;
        // Approach from inside the fire circle in front of the curved stone
        // wall (or alongside it), never backwards through the stone masonry.
        if(dx*Math.sin(a)-dz*Math.cos(a)<-.18*d)return false;
        for(let h=d;h>.44;h-=.085){
          const x=p.x+h/d*dx,z=p.z+h/d*dz;
          if(world.collide(x,z,.052)||Math.abs(world.floor(x,z)-p.foot)>.24)return false
        }
        return true
      }
      if(d<.022||d>1.41||Math.abs(s.foot-p.foot)>.105)return false;
      const a=p.yaw*RAD;
      if(dx*Math.sin(a)-dz*Math.cos(a)>.24*d)return false;
      // Within reach on this side of the table only. Sample the last
      // part of the approach where adjacent tables could intervene.
      for(let h=d;h>.32;h-=.085){
        const x=p.x+h/d*dx,z=p.z+h/d*dz;
        if(world.collide(x,z,.052)||Math.abs(world.floor(x,z)-p.foot)>.105)return false
      }
      return true
    }
  }
}

// The Terrace's enamel tables and chairs share one collision circle. All
// the seat centres (radius .782–.977) lie inside the pedestrian exclusion
// radius .783 + .219, even after rounding multiplayer samples to 1 cm.
// This lets seated visitors use the same wire format as standing walkers.
export function terraceChairs(world,guests=[]){
  if(!world?.terraceSeats)return;
  const seats=[];
  for(const table of world.terraceSeats){
    const {y}=table;
    for(const [x,z,angle] of table.seats){
      if(guests.some(p=>Math.hypot(x-p.x,z-p.z)<.49))continue;
      const foot=world.floor(x,z),depth=Math.hypot(x-table.x,z-table.z);
      if(Math.abs(foot-y)>.06||depth>=.988)continue;
      seats.push({x,z,y:y+.463,yaw:(540+angle/RAD)%360,foot,depth,tableX:table.x,tableZ:table.z,tableY:y+.763})
    }
  }
  return createOutdoorArea(world,seats)
}

// All outdoor seating areas: Memorial Union Terrace chairs first (keeping
// their exact indices) followed by Ebling Circle (Fire Circle #6) stone wall seats.
export function outdoorChairs(world,guests=[]){
  if(!world)return;
  const base=terraceChairs(world,guests);
  const seats=base?[...base.seats]:[];
  seats.push(...picnicFireCircleSeats(world));
  if(!seats.length)return;
  return createOutdoorArea(world,seats)
}
