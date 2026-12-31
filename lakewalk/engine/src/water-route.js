import {dist,RAD} from './geo.js';
import {paddleRadius,berthRadius} from './water-access.js';

const gap=(a,b)=>dist(a.x,a.z,b.x,b.z);
const directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const cruise=2.58;

// Test the whole swept segment, including the water between grid columns.
// A manual start may be in a berth too narrow for a full turn. Build up
// the turning allowance as the paddler leaves the edge of that berth.
function clear(w,a,b,r=cruise,from=r){
  const length=gap(a,b),dx=b.x-a.x,dz=b.z-a.z;
  const area=w.waterways;
  const chunks=Math.max(1,Math.ceil(length/12));
  // At cruising clearance, even a point obstacle centered between two
  // samples leaves sqrt(2.58² - 0.54²) > 2.52 m to the course center.
  const spacing=r===cruise&&from===cruise?1.08:.16;
  const n=Math.max(1,Math.ceil(length/(chunks*spacing)));
  for(let j=0;j<chunks;j++){
    const mid=(j+.5)/chunks;
    if(area.open(a.x+dx*mid,a.z+dz*mid))continue;
    for(let i=j?0:1;i<n;i++){
      const t=(j+i/n)/chunks;
      if(area.blocked(a.x+dx*t,a.z+dz*t,Math.min(r,from+.32*length*t)))return false
    }
  }
  return true
}
function departure(w,a,r){
  if(!w.collideWater(a.x,a.z,r))return r;
  for(const size of [1.7,1.04,.77,paddleRadius])
    if(size<=r&&!w.collideWater(a.x,a.z,size))return size;
  return 0
}

// Straighten the lattice into real bearings. Keep each course clear at
// its full beam and take no shortcuts across the intervening headlands.
function simplify(w,path,r,from){
  const points=[path[0]];
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1];
    if((b.x-a.x)*(c.z-b.z)!==(b.z-a.z)*(c.x-b.x))points.push(b)
  }
  points.push(path.at(-1));
  const result=[points[0]];
  for(let i=0;i<points.length-1;){
    let j=points.length-1;
    while(j>i+1&&!clear(w,points[i],points[j],r,i?r:from))j--;
    result.push(points[j]);i=j
  }
  return result
}

class Channel{
  constructor(w,step,radius){
    this.w=w;this.step=step;this.radius=radius;
    this.tiles=new Map()
  }
  // Nodes and the eight edge tests are shared by successive map previews.
  // Each water chart belongs to just one seasonal pier and mooring layout.
  node(i,j){
    const id=i+65536*j;
    let point=this.tiles.get(id);
    if(point===undefined){
      const s=this.step,x=i*s,z=j*s;
      point=this.w.collideWater(x,z,this.radius)?null:{i,j,x,z,checked:0,open:0};
      this.tiles.set(id,point)
    }
    return point
  }
  anchors(p,from,first=false){
    const s=this.step,x=Math.round(p.x/s),z=Math.round(p.z/s),list=[];
    for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
      const q=this.node(i,j);
      if(!q||gap(p,q)>2.34*s)continue;
      if(clear(this.w,p,q,this.radius,from)){
        list.push(q);
        if(first)return list
      }
    }
    return list
  }
  connected(p,q,k){
    const bit=1<<k;
    if(p.checked&bit)return p.open&bit;
    const back=1<<((k+4)%8);
    p.checked|=bit;q.checked|=back;
    if(!clear(this.w,p,q,this.radius))return false;
    p.open|=bit;q.open|=back;
    return true
  }
  search(start,end,from,queue,escape=null){
    const starts=this.anchors(start,from);
    if(!starts.length)return [];
    const targets=escape?null:new Set(this.anchors(end,this.radius));
    if(targets&&!targets.size)return [];
    const via=new Map(),costs=new Map(),closed=new Set();
    const push=(p,cost,previous)=>{
      costs.set(p,cost);via.set(p,previous);
      // Octile distance is the exact remaining cost on an unobstructed
      // eight-neighbor lattice. Prefer progress over ties along a diagonal.
      const x=Math.abs(p.x-end.x),z=Math.abs(p.z-end.z);
      queue.push(p,cost,cost+1.04*(Math.max(x,z)+(Math.SQRT2-1)*Math.min(x,z)))
    };
    for(const p of starts)push(p,gap(start,p),start);
    // Bound a failed search when the map edge cuts off an isolated inlet.
    const budget=escape?1200:14000;
    while(queue.heap.length&&via.size<budget){
      const {node:p,cost}=queue.pop();
      if(cost>costs.get(p)||closed.has(p))continue;
      closed.add(p);
      if(escape?escape(p):targets.has(p)){
        const path=escape?[]:[end];
        for(let q=p;q!==start;q=via.get(q))path.push(q);
        path.push(start);
        return simplify(this.w,path.reverse(),this.radius,from)
      }
      for(let i=0;i<8;i++){
        const [u,v]=directions[i],q=this.node(p.i+u,p.j+v);
        if(!q||closed.has(q))continue;
        const next=cost+(i%2?Math.SQRT2:1)*this.step;
        if(next<(costs.get(q)??Infinity)-1e-7&&this.connected(p,q,i))push(q,next,p)
      }
    }
    return []
  }
}

export class WaterRoutes{
  constructor(world,Queue){
    this.world=world;this.Queue=Queue;
    this.chart=world.waterways;
    this.stops=[];
    this.crossing=new Channel(world,48,cruise);
    this.channels=[new Channel(world,8,cruise),new Channel(world,2,cruise),
      new Channel(world,.75,.87),new Channel(world,.25,.65)]
  }
  stop(place,start){
    if(!this.chart)return null;
    const basin=this.chart.basin(start.x);
    const stops=this.stops[basin]??=new WeakMap();
    if(stops.has(place))return stops.get(place);
    const spot=this.chart.transfer(place.x,place.z,true,berthRadius,basin);
    if(!spot)return null;
    const {x,z}=spot;
    // Look inland at the chosen place, not out along the launch heading.
    const yaw=gap(place,spot)>.03?(360+Math.atan2(place.x-x,z-place.z)/RAD)%360:place.yaw??0;
    const stop={x,z,yaw,pitch:-3};
    stops.set(place,stop);
    return stop
  }
  crossingPath(start,end,from){
    // A 48 m lattice keeps long crossings inexpensive without sacrificing
    // the approach through the narrow summer channel at the Terrace.
    const big=this.crossing,small=this.channels[0];
    const approach=(a,b,r)=>{
      if(big.anchors(a,r,true).length)return [a];
      return small.search(a,b,r,new this.Queue(),p=>big.anchors(p,cruise,true).length)
    };
    const left=approach(start,end,from),right=approach(end,start,cruise);
    if(!left.length||!right.length)return [];
    const a=left.pop(),b=right.pop();
    const crossing=big.search(a,b,left.length?cruise:from,new this.Queue());
    if(!crossing.length)return [];
    return simplify(this.world,left.concat(crossing,right.reverse()),cruise,from)
  }
  main(start,end,from){
    if(clear(this.world,start,end,cruise,from))return [start,end];
    if(gap(start,end)>600){
      const path=this.crossingPath(start,end,from);
      if(path.length)return path
    }
    return this.channels[0].search(start,end,from,new this.Queue())
  }
  find(start,end){
    const from=departure(this.world,start,cruise);
    if(!from||!end)return [];
    const path=this.main(start,end,from);
    if(path.length)return path;

    // Someone steering by hand can enter a berth too tight for a normal
    // turn. Use a finer mesh only to leave that slip, then immediately
    // switch back to open-water clearance for the journey across the lake.
    const launch=p=>!this.world.collideWater(p.x,p.z,cruise)&&this.channels[0].anchors(p,cruise,true).length;
    for(let i=1;i<this.channels.length;i++){
      const channel=this.channels[i],r=channel.radius;
      const exit=channel.search(start,end,departure(this.world,start,r),new this.Queue(),launch);
      if(exit.length){
        const rest=this.main(exit.at(-1),end,cruise);
        if(rest.length)return exit.slice(0,-1).concat(rest)
      }
    }
    return []
  }
  clear(a,b){
    const from=departure(this.world,a,cruise),to=departure(this.world,b,cruise);
    return !!(from&&to)&&clear(this.world,a,b,to,from)
  }
}
