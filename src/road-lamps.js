import {STREET_LAMPS} from './street-lamps.js';
import {closest,dist} from './geo.js';

const steel=0x7d8284,dark=0x3c4144,glass=0xf4eedd;
// Lamps the campus map already has, or a second record of the same pole.
const SAME_POST=9;
// A tall lamp here shares the pole of a traffic signal, as on most of these corners.
const SHARED_POLE=5;
// Kept clear between a post and signs, racks and benches.
const ELBOW_ROOM=2;
const SIDEWAYS=[0,1.4,-1.4,2.8,-2.8],SETBACK=[.75,1.3,1.9];
// Heights and reach are typical for these fixtures, not surveyed.
export const HEAD={height:8.72,reach:1.86};
const REACH_OF_ROAD=17;

function roadBeside(w,x,z){
  let best;
  for(const [code,width,,,p] of w.street.get(x,z)){
    if(code!==1&&code!==2&&code!==3)continue;
    const q=closest(p,x,z),gap=q.dist-width*.5;
    if(gap<REACH_OF_ROAD&&(!best||gap<best.gap))best={...q,width,gap}
  }
  return best
}
// The angle that turns a post at a, b to reach over the road.
const faceRoad=(road,a,b)=>Math.atan2(a-road.x,road.z-b);
// The records mark either the pole or the head above the lane. Stand it at the curb.
function postAtCurb(kind,x,z,road,add,free){
  const u=Math.cos(road.angle),v=Math.sin(road.angle);
  const side=u*(z-road.z)-v*(x-road.x)<0?-1:1;
  for(const back of SETBACK){
    const off=Math.max(road.dist,road.width*.5+back);
    for(const along of SIDEWAYS){
      const a=road.x-v*side*off+u*along,b=road.z+u*side*off+v*along;
      if(free(a,b)&&add(kind,a,b,faceRoad(road,a-u*along,b-v*along)))return
    }
  }
}
export function postRoadLamps(w,tiles,add,open){
  const free=(x,z)=>open(x,z)&&[...tiles.near(x,z,ELBOW_ROOM)].every(o=>dist(o.x,o.z,x,z)>ELBOW_ROOM);
  for(const [x,z,low] of STREET_LAMPS){
    const near=[...tiles.near(x,z,SAME_POST)].filter(o=>dist(o.x,o.z,x,z)<SAME_POST);
    if(near.some(o=>['street_lamp','mall-light','road-lamp'].includes(o.kind)||o.lamp!=null))continue;
    const road=roadBeside(w,x,z);
    if(!road){if(free(x,z))add('street_lamp',x,z,0);continue}
    const signal=!low&&near.find(o=>o.kind==='traffic_signals'&&dist(o.x,o.z,x,z)<SHARED_POLE);
    if(signal)signal.lamp=faceRoad(road,signal.x,signal.z);
    else postAtCurb(low?'street_lamp':'road-lamp',x,z,road,add,free)
  }
}
// Local +z reaches over the road.
export function roadLamp(m,lod,from=0){
  const {height,reach}=HEAD,n=lod||from?5:8;
  m.cyl(0,(from+height)*.5-.05,0,from?.07:.1,height-from+.1,steel,n,.055);
  if(!from&&lod<2)m.cyl(0,.2,0,.17,.5,dark,n,.125);
  m.tube([0,height-.35,0],[0,height+.16,reach-.3],.042,.034,steel,lod||from?3:6);
  m.box(0,height+.16,reach,.27,.1,.68,dark);
  if(lod<2&&!from)m.box(0,height+.1,reach+.04,.2,.03,.46,glass)
}
