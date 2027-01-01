// Chair feet are part of the collision mesh. Only a deliberate sit
// positions a player at a chair centre. A stationary walk sample within
// a centimetre identifies the seat even on an older room server.
import {ground,together} from './indoor-level.js';
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const freeLists=new WeakMap();
export function freeChairs(room){
  if(!room?.seats)return [];
  if(room.grid)return room.seats;
  let list=freeLists.get(room);
  if(!list){
    const used=new Set();
    for(const [i,j] of room.tables||[]){used.add(i);used.add(j)}
    for(const [i] of room.readers||[])used.add(i);
    list=room.seats.filter((p,i)=>{
      const y=ground(room,p);
      return !used.has(i)&&Number.isFinite(p.x+p.z+p.y+p.yaw+p.tableY)
        &&p.y-y>.32&&p.y-y<.62&&room.blocked(p.x,p.z,.19,y)
    });
    freeLists.set(room,list)
  }
  return list
}
function nearby(room,s){
  return room.grid?.get(s.x,s.z)??freeChairs(room)
}
export function occupiedChair(room,s){
  if(!room||s?.interior!==room.id||s.mode!=='walk'||s.fishing||
     Math.abs(s.forward||0)+Math.abs(s.side||0)>.012)return;
  return nearby(room,s).find(p=>(room.id||Math.abs(s.y-p.foot)<.012)&&Math.abs(p.x-s.x)<=.008&&Math.abs(p.z-s.z)<=.008&&together(room,s,p))
}
export function besideChair(room,p,chair,r=.097){
  // Approach only from behind or alongside. Do not reach across a table
  // or pass through a wall to get to a chair in the next room.
  const dx=p.x-chair.x,dz=p.z-chair.z,d=Math.hypot(dx,dz),a=chair.yaw*Math.PI/180;
  if(room.beside)return room.beside(p,chair,dx,dz,d);
  const ahead=dx*Math.sin(a)-dz*Math.cos(a);
  // Armchairs are the other way about: they are open only at the front.
  if(d<.405||d>1.41||!together(room,p,chair)||(chair.front?ahead<.5*d:ahead>.239*d))return false;
  for(let h=(chair.front?.43:.346)+r;h<=d+.074;h+=.075){
    const t=Math.min(1,h/d);
    if(room.blocked(chair.x+t*dx,chair.z+t*dz,r,ground(room,chair)))return false
  }
  return true
}
export function selectChair(room,s,others=[]){
  let score=1.468,pick;
  const a=s.yaw*Math.PI/180;
  for(const p of nearby(room,s)){
    const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz);
    if(d>score)continue;
    const dot=(dx*Math.sin(a)-dz*Math.cos(a))/d;
    const priority=d+.334*(1-dot);
    if(dot<.1||priority>=score||!besideChair(room,s,p))continue;
    if(others.some(q=>distance(p,q)<.45&&together(room,p,q)))continue;
    pick=p;score=priority
  }
  return pick
}
export function sitDown(player,chair,r=player.inside){
  const s=player.state;
  if(!r||player.chair||s.mode!=='walk'||!freeChairs(r).includes(chair)||!besideChair(r,s,chair))return false;
  player.stop();
  player.chair={at:chair,returnTo:{x:s.x,z:s.z,foot:ground(r,s)}};
  Object.assign(s,{x:chair.x,z:chair.z,foot:ground(r,chair),yaw:chair.yaw,pitch:r.id?-11:-7,speed:0});
  player.eye=chair.y+.766;
  return true
}
export function standUp(player){
  // Nobody leaves a moving bus by standing up.
  if(!player.chair||player.chair.moving)return false;
  const {returnTo}=player.chair;
  player.chair=null;
  Object.assign(player.state,returnTo);
  player.eye=player.state.foot+(player.inside?1.65:1.71);
  player.goal=null;
  return true
}
