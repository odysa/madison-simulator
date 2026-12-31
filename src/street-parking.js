import {closest,random} from './geo.js';
import {oneWay} from './oneway.js';
import {beside,blockBody} from './car-shape.js';

// Cars left along the curb of side streets. The map has no parking survey:
// which spaces are taken is a guess. Arterials keep their traffic lanes and
// campus drives their no-parking curbs.
const SIDE_STREET=2,RAIL=7,NARROWEST=7,CAMPUS_DRIVES=/^(Linden|Observatory|Lake Mendota) Drive$/;
// Route 80 needs the whole width of this one.
const BUS_ROAD=/^Eagle Heights Drive$/;
const SPACE=6.6,TAKEN=.34,FROM_CURB=1.1;
const JUNCTION_GAP=8,PATH_GAP=3;
const STEEPEST=.09,UNEVEN=.07;

function clearOfJunctions(w,road,x,z){
  for(const other of w.street.near(x,z,12)){
    const [code,width,,name,path]=other;
    // Around a bend the same street can pass closer than its own curb.
    if(other===road||name&&name===road[3]){
      if(closest(path,x,z).dist<width*.5-FROM_CURB-.2)return false;
      continue
    }
    const gap=code<=3||code===RAIL?JUNCTION_GAP:PATH_GAP;
    if(closest(path,x,z).dist<width*.5+gap)return false
  }
  return true
}
// The four wheels have to stand on one plane.
function level(w,car){
  const {x,z}=car,y=w.altitude(x,z);
  const sx=w.altitude(x+.5,z)-w.altitude(x-.5,z),sz=w.altitude(x,z+.5)-w.altitude(x,z-.5);
  if(Math.hypot(sx,sz)>STEEPEST)return null;
  for(const a of [-.85,.85])for(const b of [-1.9,1.9]){
    const p=beside(car,a,b);
    if(Math.abs(w.altitude(p.x,p.z)-y-sx*(p.x-x)-sz*(p.z-z))>UNEVEN)return null
  }
  return {y,sx,sz}
}
export function parkAlongStreets(w,tiles){
  const rng=random(4177);
  for(const road of w.roads){
    const [code,width,,name,path]=road;
    if(code!==SIDE_STREET||width<NARROWEST||!name||CAMPUS_DRIVES.test(name)||w.overhead?.has(path))continue;
    const single=oneWay(road);
    let next=SPACE;
    for(let i=2,start=0;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],length=Math.hypot(path[i]-x,path[i+1]-z);
      const u=(path[i]-x)/length,v=(path[i+1]-z)/length;
      for(;next<start+length;next+=SPACE)for(const side of [1,-1]){
        const taken=rng()<TAKEN,seed=Math.floor(rng()*3072);
        if(!taken||BUS_ROAD.test(name))continue;
        const along=next-start,out=side*(width*.5-FROM_CURB),way=single||side;
        const car={x:x+u*along-v*out,z:z+v*along+u*out,dx:u*way,dz:v*way};
        if(!clearOfJunctions(w,road,car.x,car.z)||[-1.6,0,1.6].some(d=>{
          const p=beside(car,0,d);return w.collide(p.x,p.z,1.02)
        }))continue;
        const ground=level(w,car);
        if(!ground)continue;
        tiles.insert({...ground,x:car.x,z:car.z,a:Math.atan2(-car.dx,car.dz),kind:'car',seed,solid:blockBody(w,car)},car.x,car.z)
      }
      start+=length
    }
  }
}
