// Movable furniture and visitors are illustrative. The clusters follow the
// LMN plan and photos of the cafe, study lounges and roof terrace.
import {gearSeats,gearSolids,drawGear} from './venue-gear.js';
import {onPlan} from './venue-people.js';

const furniture=[],tables=[],readers=[];
let first=0;
function add(level,type,u,v,yaw,options){
  const item={level,zone:'floor'+level,type,u,v,yaw,...options};
  furniture.push(item);
  const index=first;
  first+=gearSeats([item]).length;
  return index
}
function table(level,u,v,yaw,paint,guests=[]){
  const i=add(level,'cafe',u,v,yaw,{paint,chairs:4});
  if(guests.length===2)tables.push([i,i+2,...guests]);
  else if(guests.length)readers.push([i,guests[0]])
}
const rose=0xcb8a79,slate=0x485963,oak=0xb68050;
table(1,29,34,15,rose,[7,13]);
table(1,33,34,0,slate);
table(1,37,34,25,rose,[10]);
table(1,29,40,40,slate,[3,6]);
table(1,33,40,5,rose,[14]);
table(1,37,40,10,slate);
table(1,7,61,20,rose,[12,17]);
table(1,7,67,0,slate);
add(1,'sofa',13,64,270,{w:3,paint:0xa95539});
add(1,'plant',13,61,0,{look:'tall'});
add(0,'seat',23,22,180,{w:3,paint:oak});
add(0,'seat',34,22,180,{w:3,paint:oak});
table(0,24,27,30,slate,[3]);
table(0,33,27,15,rose);
for(let level=2;level<=7;level++){
  table(level,11,30,level*11,level%2?slate:rose,level%2?[10]:[6,12]);
  add(level,'sofa',10,37,90,{w:2.6,paint:slate});
  add(level,'plant',10,39.4,0,{look:'tall'})
}
for(const v of [56,63,70,76]){
  table(7,8,v,0,slate,v===63?[7,10]:[]);
  add(7,'seat',13,v,270,{w:2.4,paint:oak})
}
const groups=[[1,34,37],[1,10,65],[0,29,25],[7,11,59]];
const talk=groups.map(([level,u,v],i)=>({act:'talk',at:[u,v],level,count:2,seed:i*7+1}));
export const solids=[...gearSolids(furniture),...groups.flatMap(([level,u,v])=>
  [-.55,.55].map(d=>({level,u:u+d,v,r:.24,h:1.75})))];
export const furnishPeople=b=>drawGear(b,furniture);
export function extra({walk}){
  const seats=gearSeats(furniture).map(({u,v,y,foot,yaw,level,type})=>{
    const p=walk.pose(u,v,yaw,0,level,y);
    return {...p,foot:walk.levels[level].y+foot,tableY:type==='cafe'?walk.levels[level].y+.75:p.y+.27,back:type==='sofa'}
  });
  return {seats,tables,readers,movers:onPlan(walk,talk)}
}
