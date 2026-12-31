// One room number covers all connected spaces. It is sent over the
// wire, so keep existing numbers stable when another room becomes public.
// All exterior and interior coordinates use the campus metre grid.
import {ground,grounded,level,stepHeight,together} from './indoor-level.js';
import {occupiedChair,besideChair} from './indoor-chair.js';
import {inside as unionPoint} from './rathskeller-plan.js';
function unionArea(x,z){
  const [u,v]=unionPoint(x,z);
  if(u>14.18&&v< -1.28)return 'Lakeview Lounge';
  if(u< -8.79&&v> -1.37)return 'Der Stiftskeller';
  return 'Der Rathskeller'
}
const door=(label,x,z,yaw,pitch=4)=>({label,name:label,x,z,yaw,pitch,mode:'walk'});
export const INDOORS=[
  {id:1,slug:'union',name:'Memorial Union',floor:4.26,sound:'hall',areaAt:unionArea,
    entries:[
      door('Der Rathskeller',25.48,60.01,183.15),
      door('Der Stiftskeller',1.15,62.56,91.5),
      door('Lakeview Lounge',40.31,39.62,180.98),
      door('Lakeview Lounge',25.55,46.26,90.55)
    ],
    // Two opposing seats, then their two wardrobe indices. Keep the
    // tables closest to the entrances and the accessible aisles clear.
    tables:[
      [5,6,6,10],[32,34,14,17],[37,39,12,3],[51,53,17,12],
      [69,71,3,10],[83,84,14,6],[89,90,12,17],[108,109,3,10]
    ],
    attendants:[7,13,21],
    bounds:[-15,39,72,93]},
  {id:2,slug:'college',name:'College Library',floor:9.47,sound:'hall',
    entries:[door('College Library',-104.4344,41.03968,1.071431,2)],
    tables:[
      [22,23,6,10],[32,33,14,17],[44,45,12,3],[97,98,17,12],
      [106,107,14,6],[136,137,3,10],[173,174,12,17]
    ],
    attendants:[0,13],
    bounds:[-155,3,-60,72]},
  {id:3,slug:'redgym',name:'Red Gym',floor:2.86,sound:'hall',useSpawn:true,
    entries:[door('Red Gym',121.18633,106.76843,.91673,4)],
    tables:[[0,2,6,10],[5,7,12,17],[12,14,3,14]],
    bounds:[111,47,143,106]}
];
export const findSite=key=>INDOORS.find(site=>site.id===key||site.slug===key);
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function nearestDoor(places,p,range=Infinity){
  let result=-1;
  for(let i=0;i<places.length;i++){
    const distance=gap(places[i],p);
    if(distance<range){range=distance;result=i}
  }
  return result
}
export function entrance(p,sites=INDOORS){
  if(p.mode==='kayak'||p.mode==='sail')return;
  let closest=3.63,match;
  for(const site of sites){
    const i=nearestDoor(site.entries,p,closest);
    if(i===-1)continue;
    const door=site.entries[i];
    const a=door.yaw*Math.PI/180;
    // The jamb is ~1.7m from the approach. Do not offer a way through
    // the back of a wall, including when the player is on a terrace above.
    const beyond=(p.x-door.x)*Math.sin(a)-(p.z-door.z)*Math.cos(a);
    if(beyond>1.58||Math.abs(p.foot-site.floor)>1.75)continue;
    match={site,i,door};
    closest=gap(p,door)
  }
  return match
}
export function stepOut(site,i){
  const pos=site.entries[i]||site.entries[0];
  return {...pos,yaw:(pos.yaw+180)%360,pitch:-5}
}
export function approach(room,i){
  const spot=room.exits[i];
  if(!spot||room.useSpawn)return room.spawn;
  const src=room.entries[i],a=src.yaw*Math.PI/180;
  // Look into the hall, with a little room to turn around at the door.
  let player={...spot,yaw:src.yaw,pitch:0};
  for(let d=.15;d<1.45;d+=.15){
    const x=spot.x+d*Math.sin(a),z=spot.z-d*Math.cos(a);
    if(room.blocked(x,z,.36,ground(room,spot)))break;
    player={x,z,yaw:src.yaw,pitch:-1}
  }
  return room.blocked(player.x,player.z,.23,ground(room,spot))?room.spawn:player
}
export function clearWalk(room,a,b,r=.224){
  const n=Math.max(1,Math.ceil(gap(a,b)/.12));
  let y=ground(room,a);
  for(let i=0;i<=n;i++){
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
    y=stepHeight(room,x,z,r,y);
    if(y===null)return false
  }
  return Math.abs(y-ground(room,b))<.04
}
export function indoorMeeting(room,p,others=[]){
  if(!p||p.interior!==room.id||p.mode!=='walk'||!Number.isFinite(p.x+p.z+p.yaw))return;
  if(room.upper&&!grounded(room,p))return;
  const seat=occupiedChair(room,p),y=ground(room,p);
  if(!seat&&room.blocked(p.x,p.z,.19,y))return;
  const gaps=[0,16,-16,40,-40,66,-66,90,-90,124,-124,145,-145,180];
  for(const r of (seat?[1.39,1.17,.96,.76,.58]:[2.78,2.12,3.44,1.65,1.21]))for(const delta of gaps){
    const yaw=(p.yaw+delta+360)%360,angle=yaw*Math.PI/180;
    const spot={x:p.x+r*Math.sin(angle),z:p.z-r*Math.cos(angle),yaw:(yaw+180)%360,pitch:-6};
    spot.y=level(room,spot.x,spot.z,y);
    if(room.blocked(spot.x,spot.z,.32,y)||others.some(v=>v?.interior===p.interior&&gap(v,spot)<1.18&&together(room,v,spot)))continue;
    if(seat?besideChair(room,spot,seat,.049):clearWalk(room,p,spot,.085))return spot
  }
}
export function validateInterior(visit){
  if(visit.entries.length!==visit.exits?.length||!Number.isInteger(visit.id)||visit.id<1||visit.id>31)
    throw Error('A matching public entrance is missing.');
  for(const p of [visit.spawn,...visit.exits,...visit.counters||[]]){
    if(!p||!Number.isFinite(p.x+p.z+p.yaw)||visit.blocked(p.x,p.z,.224,ground(visit,p)))
      throw Error('One of the public areas is currently unavailable.')
  }
  return visit
}
