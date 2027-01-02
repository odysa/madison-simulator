import {onDistrict} from './capitol-square.js';
import {bridgeFloor,bridgeBlocked} from './park-bridge.js';
import {sailingWater} from './sailing-chart.js';
import {contains,inPolygon} from './geo.js';
import {berthRadius,swimWater,boatWater} from './water-access.js';
import {PLACES} from './places.js';
import {CODE,cleanCode,MODES} from './room-wire.js';

export function invitation(value){
  const s=String(value).trim();
  let code=cleanCode(s);
  if(s.includes('#')){
    const hash=s.slice(s.indexOf('#')+1);
    const rooms=new URLSearchParams(hash).getAll('room');
    if(rooms.length!==1)return null;
    code=cleanCode(rooms[0])
  }
  return CODE.test(code)?code:null
}
// Only an actual invitation can select a different layout for this visit.
// An old link or a manually entered room code keeps the visitor's choice.
export function invitedPiers({search,hash}){
  if(!invitation(hash))return;
  const piers=new URLSearchParams(search).getAll('piers');
  if(piers.length===1&&['summer','fall'].includes(piers[0]))return piers[0]==='summer'
}
export function closestPlace({x,z}){
  let d=Infinity,nearest;
  for(const p of PLACES){
    const distance=Math.hypot(p.x-x,p.z-z);
    if(distance<d){nearest=p;d=distance}
  }
  return nearest
}
export function inviteURL(code,state,base=location.href){
  if(!CODE.test(code))throw Error('Missing invitation');
  const url=new URL(base);
  url.username='';url.password='';url.search='';url.hash='';
  url.searchParams.set('start',closestPlace(state).id);
  url.searchParams.set('mode',state.mode==='moto'||MODES.includes(state.mode)?state.mode:'walk');
  url.searchParams.set('light',state.afternoon?'afternoon':'morning');
  url.searchParams.set('piers',state.summerPiers?'summer':'fall');
  url.hash='room='+code;
  return url.href
}
export const onWater=mode=>mode==='kayak'||mode==='sail';
// Even on the 23 m search ring, sample at intervals below the 4 m
// spacing between kayaks. Start aft of the other paddler.
const dockBearings=Array.from({length:48},(_,i)=>120+i*7.5);
// A code-only join or an in-game change can leave a peer on a dock
// that's water here, or paddling inside the summer swimming enclosure.
export function pierMismatch(world,{x,z,mode}){
  if(!world.swimPier||!Number.isFinite(x+z))return false;
  const seasonal=inPolygon(world.swimPier,x,z)||
    inPolygon(world.mooredPier,x,z)&&!inPolygon(world.octoberPier,x,z);
  if(onWater(mode))return world.summerPiers&&(seasonal||contains(swimWater,x,z));
  return !world.summerPiers&&seasonal&&world.collide(x,z)==='lake'
}
// Keep the lake bounds rectangular. A surveyed land extension can have
// an eastern boundary only within its own north–south range.
function insideMap(world,x,z,wet){
  const spur=wet?null:world.east;
  return x>=world.minX&&(x<=world.maxX||onDistrict(spur,x,z))&&z>=world.minZ&&z<=world.maxZ
}
// Choose a spot over the same surface, facing the person who was
// selected. Never trust a network position as a valid place to stand.
export function meetingPoint(world,state,friend,others=[]){
  if(!friend||friend.interior)return null;
  const {x,z,y,yaw,mode}=friend;
  const wet=onWater(mode);
  if(!Number.isFinite(x+z+y+yaw)||!insideMap(world,x,z,wet))return null;
  // The first sightline sample is 38 cm from the peer. Check their
  // actual surface too, even at the edge of a missing dock.
  if(wet?world.collideWater(x,z,.17):!world.lakeFrozen&&bridgeFloor(x,z,world.floor(x,z),y)<.14)return null;
  const next=wet===onWater(state.mode)?state.mode:wet?mode:'walk';
  const sail=next==='sail'||mode==='sail';
  const water=sail?sailingWater(world):world;
  // Reserve the same clearance as findWater so the actual launch
  // won't move a guest away from the spot checked alongside a dock.
  const r=wet?(sail?3.1:berthRadius):.52;
  const distances=wet?(sail?[9,13,17,23]:[5.8,8,11,14]):[3.3,4.6,6,2.4,8];
  // A guest joining a stationary walker should be visible to the host.
  // Keep moving, riding and casting players clear of the guest's path.
  const greeting=next==='walk'&&mode==='walk'&&!friend.fishing&&
    Math.hypot(friend.forward||0,friend.side||0)<.14;
  const bearings=greeting?[13,-13,0,26,-26,43,-43,65,-65,90,-90,119,-119,154,-154,180]:
    [119,-119,61,-61,154,-154,28,-28,0,180,90,-90];
  const searches=[{distances,bearings}];
  // A kayak can paddle deep into a slip with no space to launch a second
  // boat. Try the other side of a low dock only after all open approaches
  // fail. Keep the same checks for moorings, shore and the swimming area.
  if(wet&&!sail)
    searches.push({distances:[...distances,17,21,23],bearings:dockBearings,acrossDock:true});
  for(const search of searches)for(const range of search.distances)for(const step of search.bearings){
    const a=(yaw+step)*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a);
    const X=x+range*dx,Z=z+range*dz;
    if(!insideMap(world,X,Z,wet))continue;
    if(wet?boatWater(water).collideWater(X,Z,r):world.collide(X,Z,r)||bridgeBlocked(X,Z,r,y))continue;
    if(others.some(p=>p&&!p.interior&&Math.hypot(p.x-X,p.z-Z)<(wet?4:1.3)))continue;
    const ground=wet?0:bridgeFloor(X,Z,world.floor(X,Z),y);
    if(!Number.isFinite(ground)||Math.abs(ground-y)>1.46)continue;
    let blocked=false;
    // Leave space around the other person's feet, especially if they
    // are right at the edge of a stair or dock.
    for(let d=.38;d<range-.32;d+=.24){
      const u=x+d*dx,v=z+d*dz;
      const hit=wet?water.collideWater(u,v,.17):world.collide(u,v,.124)||bridgeBlocked(u,v,.125,y);
      if(hit&&!(search.acrossDock&&hit==='pier')){
        blocked=true;break
      }
    }
    if(!blocked)return {name:'Meeting point',x:X,z:Z,yaw:(yaw+step+540)%360,foot:ground,mode:next,
      pitch:wet?1:Math.atan2(y-ground-.59,range)*180/Math.PI}
  }
  return null
}
