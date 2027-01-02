import {swim} from './waterfront.js';
import {PLACES} from './places.js';

// The three lines of summer swim buoys form a U in front of the Terrace.
// The marked water is off limits. Leave the channel between the ends
// of the ropes and the shore open to paddles.
export const swimWater=[[-16,23],[-16,66],[29,66],[29,23]].flatMap(([u,v])=>swim.point(u,v));

// The drawn bow extends 2.28 m forward from the seat. On a planned route
// leave enough space to turn the whole boat, even at the landing. Manual
// paddling keeps the original narrow footprint for edging up to a dock.
export const berthRadius=2.72;
export const paddleRadius=.62;
const cos=Math.cos,sin=Math.sin,TAU=Math.PI*2;
// Half of a 12 m open-water step plus the full turning allowance.
const step=16,margin=9;
const spokes=Array.from({length:8},(_,i)=>[cos(TAU*i/8),sin(TAU*i/8)]);
const clamp=t=>t<0?0:t>1?1:t;
const gap2=(x,z,{a,b,u,v,k})=>{
  const t=clamp(((x-a)*u+(z-b)*v)*k);
  const dx=x-a-u*t,dz=z-b-v*t;
  return dx*dx+dz*dz
};
const segment=(a,b,x,z)=>({a,b,endZ:z,u:x-a,v:z-b,k:1/((x-a)**2+(z-b)**2||1)});

// Index the small fraction of the lake close to a bank or obstacle. A
// launch, a live paddling step and a route query use the same clearance.
// Unlike sampling the rim of a circle, segment distances catch even a
// thin pier tip passing between the probes.
export class WaterAccess{
  constructor(world,Grid,inPolygon){
    this.w=world;this.polygon=inPolygon;
    this.moorings=world.moorings;
    this.shore=new Grid(step);
    this.obstacles=new Grid(step);
    this.rows=new Map();this.inside=new Map();this.offshore=new Map();this.seeds=[];
    // Some mapped dock fingers are separate floating pieces. Use the
    // walkable public piers and continuous bank for disembarkation.
    this.landings=world.piers.filter(p=>p===world.swimPier||p===world.goodspeed||
      PLACES.some(pin=>inPolygon(p,pin.x,pin.z)));
    const add=(p,bank=false,landing=false)=>{
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const edge=segment(p[j],p[j+1],p[i],p[i+1]),{a,b,u,v}=edge;
        if(!u&&!v)continue;
        if(bank){
          const lo=Math.floor(Math.min(b,p[i+1])/step);
          const hi=Math.floor(Math.max(b,p[i+1])/step);
          for(let z=lo;z<=hi;z++){
            if(!this.rows.has(z))this.rows.set(z,[]);
            this.rows.get(z).push(edge)
          }
          // Split long diagonal edges only for insertion into the grid.
          const count=Math.ceil(Math.max(Math.abs(u),Math.abs(v))/step);
          for(let k=0;k<count;k++){
            const x=a+(k+.5)*u/count,z=b+(k+.5)*v/count;
            const r=Math.abs(u)*.5/count+margin+3,s=Math.abs(v)*.5/count+margin+3;
            this.shore.insert(edge,x-r,z-s,x+r,z+s)
          }
        }
        // The straight sides of the clipped world are not banks.
        if(Math.min(a,a+u)>world.maxX||Math.max(a,a+u)<world.minX||
           Math.max(b,b+v)<world.minZ||Math.min(b,b+v)>world.maxZ)continue;
        this.seeds.push({edge,bank,landing})
      }
    };
    for(const ring of world.water[0])add(ring,true);
    for(const [id,edges] of this.shore.cells)this.shore.cells.set(id,[...new Set(edges)]);
    // The northern map edge cuts across the ends of two western
    // headlands. Each resulting inlet is a separate navigable body. Stop
    // on its own shoreline instead of routing outside the playable map.
    const north=world.minZ;
    const ends=[];
    for(const {a,b,endZ,u,v} of this.rows.get(Math.floor(north/step))||[]){
      if((b>north)!==(endZ>north))ends.push(a+u*(north-b)/v)
    }
    ends.sort((a,b)=>a-b);
    this.cuts=[];
    for(let i=1;i<ends.length-1;i+=2)this.cuts.push((ends[i]+ends[i+1])/2);
    const block=(rings,type)=>{
      const edges=[];
      let left=Infinity,right=-Infinity,north=Infinity,south=-Infinity;
      for(const p of rings){
        add(p,false,this.landings.includes(rings));
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
          const x=p[i],z=p[i+1];
          left=Math.min(left,x);right=Math.max(right,x);
          north=Math.min(north,z);south=Math.max(south,z);
          edges.push(segment(p[j],p[j+1],x,z))
        }
      }
      this.obstacles.insert({rings,edges,type,left,right,north,south},
        left-margin,north-margin,right+margin,south+margin)
    };
    for(const pier of world.piers)block(pier,'pier');
    if(world.summerPiers)block([swimWater],'swim');
    // Keelboats in the slips are stationary. Use the actual centerline
    // and beam of the generated fleet, including the seasonal layout.
    for(const {x,z,L,a} of this.moorings||[]){
      const dx=L*.36*cos(a),dz=-L*.36*sin(a),radius=L*.176;
      const extent=L*.55+margin;
      this.obstacles.insert({spine:segment(x-dx,z-dz,x+dx,z+dz),radius},
        x-extent,z-extent,x+extent,z+extent)
    }
  }
  basin(x){
    let i=0;
    for(const cut of this.cuts)if(x>cut)i++;
    return i
  }
  contains(x,z){
    const row=this.rows.get(Math.floor(z/step));
    if(!row)return false;
    let wet=false;
    for(const {a,b,endZ,u,v} of row)if((b>z)!==(endZ>z)&&x<a+u*(z-b)/v)wet=!wet;
    return wet
  }
  // Certify a full 12 m run by its midpoint. The inflated cell index
  // includes the entire swept hull and shares its verdict across bearings.
  open(x,z){
    const key=this.shore.key(x,z);
    let safe=this.offshore.get(key);
    if(safe===undefined){
      const a=Math.floor(x/step)*step+step/2,b=Math.floor(z/step)*step+step/2;
      safe=!this.shore.cells.has(key)&&!this.obstacles.cells.has(key)&&
           this.contains(a,b)&&!this.w.solid.near(a,b,step/2+margin).size;
      this.offshore.set(key,safe)
    }
    return safe
  }
  blocked(x,z,r){
    const w=this.w;
    if(x<w.minX||z<w.minZ||x>w.maxX||z>w.maxZ||!Number.isFinite(x+z))return 'boundary';
    const edge=this.shore.get(x,z);
    if(edge.length){
      if(!this.contains(x,z))return 'shore';
      let survey=false;
      for(const e of edge){
        const d=gap2(x,z,e);
        if(d<r*r)return 'shore';
        if(d<(r+3)**2)survey=true
      }
      // The elevation survey and the shoreline can differ at the edge
      // of a two-meter terrain cell. Honor both, including the stair cut.
      if(survey){
        if(w.altitude(x,z)>=.08)return 'shore';
        for(const [u,v] of spokes)if(w.altitude(x+r*u,z+r*v)>=.08)return 'shore'
      }
    }else{
      const key=this.shore.key(x,z);
      let wet=this.inside.get(key);
      if(wet===undefined)this.inside.set(key,wet=this.contains(x,z));
      if(!wet)return 'shore'
    }
    const near=r<=margin?this.obstacles.get(x,z):this.obstacles.near(x,z,r);
    for(const object of near){
      if(object.spine){
        if(gap2(x,z,object.spine)<(r+object.radius)**2)return 'mooring'
      }else{
        if(x<object.left-r||x>object.right+r||z<object.north-r||z>object.south+r)continue;
        if(this.polygon(object.rings,x,z))return object.type;
        for(const e of object.edges)if(gap2(x,z,e)<r*r)return object.type
      }
    }
    for(const o of w.solid.get(x,z)){
      if(o.type==='swimObject'&&!w.summerPiers)continue;
      if(o.type==='winterObject')continue;
      if(o.type==='building'){
        if(this.polygon(o.rings,x,z))return 'shore'
      }else if((x-o.x)**2+(z-o.z)**2<(r+o.r)**2)return o.type
    }
    return null
  }
  // Require room to stand, then step away. This excludes slivers between
  // a retaining wall and the water and the very edges of narrow decks.
  dry(x,z,r){
    const w=this.w;
    if(w.collide(x,z,r))return false;
    if(w.deck(x,z)&&!this.landings.some(p=>this.polygon(p,x,z)))return false;
    const y=w.floor(x,z);
    let exit=false;
    for(const [u,v] of spokes){
      const level=w.floor(x+r*u,z+r*v);
      if(level<.14||Math.abs(level-y)>.52)return false;
      if(!exit&&!w.collide(x+.57*u,z+.57*v,.34)&&!w.collide(x+1.15*u,z+1.15*v,.34))exit=true
    }
    return exit
  }
  // Project onto banks and dock faces instead of clamping Z. In particular
  // a pin on Goodspeed or Porter should put the boat beside that platform.
  transfer(x,z,water,r,basin=null){
    const inReach=X=>basin===null||this.basin(X)===basin;
    if(inReach(x)&&(water?!this.blocked(x,z,r):this.dry(x,z,r)))return {x,z,yaw:null};
    const near=[];
    for(const {edge:{a,b,u,v,k},bank,landing,out=1} of this.seeds){
      if(!water&&!bank&&!landing)continue;
      const t=clamp(((x-a)*u+(z-b)*v)*k);
      const X=a+u*t,Z=b+v*t,d=Math.hypot(X-x,Z-z);
      if(!inReach(X))continue;
      // Only transfer to a pier that's actually alongside the boat. An
      // open-water landing should not strand a walker on a floating dock.
      if(!bank&&!water&&d>7.5)continue;
      near.push({x:X,z:Z,d,yaw:Math.atan2(out*(X-x),out*(z-Z))})
    }
    near.sort((a,b)=>a.d-b.d);
    let best=Infinity,spot=null;
    for(const seed of near){
      if(seed.d>best+3)break;
      if(spot&&seed.d>near[0].d+7)break;
      const offsets=water?[r+.13,r+.57,r+1.23,r+2.1,r+3.5,r+6.1,r+10]:
        [r+.31,r+.86,r+1.48,r+2.31,r+3.63,r+6.1,r+10];
      for(const reach of offsets){
        for(let i=0;i<24;i++){
          const a=seed.yaw+TAU/24*(i%2?-(i+1)/2:i/2);
          const X=seed.x+reach*sin(a),Z=seed.z-reach*cos(a);
          const d=Math.hypot(X-x,Z-z);
          if(d>=best-.0001||!inReach(X))continue;
          if(water?this.blocked(X,Z,r):!this.dry(X,Z,r))continue;
          best=d;spot={x:X,z:Z,yaw:(a*360/TAU+360)%360};
          if(best<=near[0].d+r+(water?.14:.32))return spot
        }
        if(spot&&best<seed.d+reach-.7)break
      }
    }
    return spot
  }
}

// The docked fleet is in the shared chart. The sloops at anchor are solid
// too, but only for a boat under way: the shared chart also tells anglers
// where they can cast. `room` is the least turning allowance, for a hull
// that needs its full circle even in a tight slip. The result expires with
// the pier layout it wraps.
const charts=new WeakMap();
export function boatWater(world,room=0){
  const base=world.waterways,fleet=world.sailFleet;
  if(!base?.blocked||base.room>=room)return world;
  let record=charts.get(world);
  if(record?.base!==base||record.fleet!==fleet)
    charts.set(world,record={base,fleet,views:new Map()});
  if(record.views.has(room))return record.views.get(room);
  const anchored=[],hulls=[];
  for(const {open,x,z,L,a} of fleet||[]){
    if(open)continue;
    const c=cos(a),s=sin(a),half=.37*L;
    anchored.push({x,z,c,s,half,r:.172*L});
    // No dock is near. A boat changing there backs away from the hull
    // instead of returning to the shore.
    hulls.push({edge:segment(x-half*c,z+half*s,x+half*c,z-half*s),out:-1})
  }
  const channel=Object.create(base);
  channel.room=room;
  channel.seeds=[...base.seeds||[],...hulls];
  channel.open=(x,z)=>{
    for(const vessel of anchored)if(Math.abs(x-vessel.x)<15&&Math.abs(z-vessel.z)<15)return false;
    return base.open(x,z)
  };
  channel.blocked=(x,z,r)=>{
    r=Math.max(room,r);
    for(const v of anchored){
      const dx=x-v.x,dz=z-v.z;
      if(Math.abs(dx)>v.half+v.r+r||Math.abs(dz)>v.half+v.r+r)continue;
      const u=Math.max(-v.half,Math.min(v.half,v.c*dx-v.s*dz));
      if((dx-u*v.c)**2+(dz+u*v.s)**2<(v.r+r)**2)return 'mooring'
    }
    return base.blocked(x,z,r)
  };
  const w=Object.create(world,{waterways:{value:channel}});
  record.views.set(room,w);
  return w
}
