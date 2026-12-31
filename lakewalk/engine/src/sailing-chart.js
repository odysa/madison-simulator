import {RAD,clamp,wrap} from './geo.js';
import {berthRadius} from './water-access.js';
import {WaterRoutes} from './water-route.js';
import {boatClearance,breezeFrom,bearing,deg} from './sailing-rules.js';

const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const heading=(a,b)=>bearing(b.x-a.x,b.z-a.z);
const point=(a,h,d)=>({x:a.x+Math.sin(h)*d,z:a.z-Math.cos(h)*d});
const charts=new WeakMap();

// The docked fleet is already in WaterAccess. Also reserve the four
// permanently anchored sloops out on the lake. Keep this chart local to
// the sailboat and let it expire with the pier layout it wraps.
export function sailingWater(world){
  const base=world.waterways,fleet=world.sailFleet;
  if(!base?.blocked)return world;
  const record=charts.get(world);
  if(record?.base===base&&record.fleet===fleet)return record.w;
  const anchored=[];
  for(const {open,x,z,L,a} of fleet||[]){
    if(open)continue;
    anchored.push({x,z,c:Math.cos(a),s:Math.sin(a),half:.37*L,r:.172*L})
  }
  const channel=Object.create(base);
  channel.open=(x,z)=>{
    for(const vessel of anchored)if(Math.abs(x-vessel.x)<15&&Math.abs(z-vessel.z)<15)return false;
    return base.open(x,z)
  };
  channel.blocked=(x,z,r)=>{
    // WaterRoutes can narrow to a paddle's beam to leave a tight slip.
    // Keep the dinghy's full turning circle even in that final search.
    r=Math.max(boatClearance,r);
    for(const v of anchored){
      const dx=x-v.x,dz=z-v.z;
      if(Math.abs(dx)>v.half+v.r+r||Math.abs(dz)>v.half+v.r+r)continue;
      const u=clamp(v.c*dx-v.s*dz,-v.half,v.half);
      if((dx-u*v.c)**2+(dz+u*v.s)**2<(v.r+r)**2)return 'mooring'
    }
    return base.blocked(x,z,r)
  };
  const w=Object.create(world,{waterways:{value:channel}});
  charts.set(world,{base,fleet,w});
  return w
}

// Reject open water before searching the detailed shoreline for a
// landing. Reuse the same ground checks as the actual transfer.
export function canDock(world,x,z){
  const land=world.collideWater(x,z,8.17)&&world.findLand(x,z);
  return !!land&&Math.hypot(x-land.x,z-land.z)<=7.45
}

// Reserve the first useful reach, allowing for slip and gusts as speed
// builds. A new sailor should never start directly in irons.
function departure(w,spot,yaw){
  const from=(spot.yaw??yaw)*RAD;
  let best=-Infinity,direction=from,clear=0;
  for(let i=0;i<36;i++){
    const d=RAD*10*(i%2?-(i+1)/2:i/2),h=from+d;
    const angle=Math.abs(wrap(h-breezeFrom));
    if(angle<39*RAD)continue;
    const u=Math.sin(h),v=-Math.cos(h),slip=-.059*Math.sin(breezeFrom-h);
    let reach=0;
    for(let j=1;j<=84;j++){
      const r=j*.72,X=spot.x+r*(u-v*slip),Z=spot.z+r*(v+u*slip);
      if(w.collideWater(X,Z,boatClearance+.081+.012*r))break;
      reach=r
    }
    const score=reach-4.42*Math.abs(d)-29*clamp((51*RAD-angle)/.221);
    if(score>best){best=score;direction=h;clear=reach}
    if(reach>60.47&&angle>=51*RAD)break
  }
  return {spot,direction,clear,best}
}

export function sailingLaunch(world,{x,z,yaw=0},transfer=false){
  const w=sailingWater(world);
  if(!transfer&&!w.collideWater(x,z,boatClearance))return {x,z,yaw};
  const spot=w.findWater(x,z,berthRadius);
  if(!spot)return null;
  let route=departure(w,spot,yaw);
  // The nearest berth can be inside the crook of the summer swim pier.
  // Prefer a few steps along that bank when it opens a clear exit. Leave
  // an existing offshore position unchanged during a mode transition.
  if(route.clear<27&&spot.yaw!=null&&length({x,z},spot)<46&&w.findLand){
    const a=spot.yaw*RAD;
    for(const offset of [4.8,-4.8,10.7,-10.7]){
      const berth=w.findWater(x+offset*Math.cos(a),z+offset*Math.sin(a),berthRadius);
      if(!berth)continue;
      const shift=length(berth,spot);
      if(shift<.8||shift>14.5)continue;
      const dry=w.findLand(berth.x,berth.z);
      if(!dry||length(berth,dry)>7.31)continue;
      const option=departure(w,berth,yaw);
      if(option.best-.73*shift>route.best)route=option;
      if(route.clear>46)break
    }
  }
  return {x:route.spot.x,z:route.spot.z,yaw:deg(route.direction)}
}

// Test each proposed layline at the same continuous clearance as the
// hull. The spatial index already certifies the middle of a 12 m run.
export function sailClear(world,a,b){
  const chart=world.waterways,d=length(a,b),dx=b.x-a.x,dz=b.z-a.z;
  const chunks=Math.max(1,Math.ceil(d/12));
  const n=Math.max(1,Math.ceil(d/chunks/.54));
  for(let j=0;j<chunks;j++){
    const mid=(j+.5)/chunks;
    if(chart?.open?.(a.x+dx*mid,a.z+dz*mid))continue;
    for(let i=j?0:1;i<=n;i++){
      const t=(j+i/n)/chunks;
      if(world.collideWater(a.x+dx*t,a.z+dz*t,boatClearance+.056))return false
    }
  }
  return true
}

// Replace an impossible upwind leg with two close-hauled courses. The
// lengths are solved in the wind frame. Try either tack first, then a
// narrower zigzag if a headland or an anchored boat cuts off both.
function laylines(w,a,b,out,depth){
  const d=length(a,b),angle=wrap(heading(a,b)-breezeFrom);
  if(d<18||Math.abs(angle)>46*RAD){out.push(b);return}
  const beat=52*RAD,x=d*Math.sin(angle)/(2*Math.sin(beat)),z=d*Math.cos(angle)/(2*Math.cos(beat));
  for(const first of [1,-1]){
    const h=breezeFrom+first*beat;
    const p=point(a,h,z+first*x);
    if(sailClear(w,a,p)&&sailClear(w,p,b)){
      out.push(p,b);return
    }
    const lead=point(a,h,.5*(z+first*x)),tail=point(b,h,-.5*(z+first*x));
    if(sailClear(w,a,lead)&&sailClear(w,lead,tail)&&sailClear(w,tail,b)){
      out.push(lead,tail,b);return
    }
  }
  if(depth<7&&d>27){
    const p={x:(a.x+b.x)*.5,z:(a.z+b.z)*.5};
    laylines(w,a,p,out,depth+1);
    laylines(w,p,b,out,depth+1)
  }else{
    // Too confined even for a short tack. Scull at walking pace along
    // the certified original bearing until there is room for the sail.
    out.push(b)
  }
}

export class SailingRoutes{
  constructor(world,Queue){
    this.world=sailingWater(world);
    this.chart=world.waterways;
    this.route=new WaterRoutes(this.world,Queue);
    this.sailing=true
  }
  stop(place,start){
    return this.route.stop(place,start)
  }
  find(start,end){
    if(!end)return [];
    const path=this.route.find(start,end);
    if(path.length<2)return [];
    const result=[start];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      // A kayak can enter a narrow slip. The dinghy cannot.
      if(!sailClear(this.world,a,b)){
        // A manual start can be right at the turning allowance. Permit
        // departure out of that margin but never cut across the bank.
        if(i!==1)return [];
        const d=length(a,b),h=heading(a,b);
        for(let step=.075;step<=d+.075;step+=.075){
          const p=point(a,h,Math.min(step,d));
          if(this.world.collideWater(p.x,p.z,boatClearance))return []
        }
      }
      laylines(this.world,a,b,result,0)
    }
    return result
  }
  clear(a,b){
    return (length(a,b)<18||Math.abs(wrap(heading(a,b)-breezeFrom))>=46*RAD)&&sailClear(this.world,a,b)
  }
}
