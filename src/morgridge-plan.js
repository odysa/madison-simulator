import {rect,spans,covers} from './venue-plan.js';
import {origin,angle,floor,LEVELS as Y,thresholds,arrivals} from './morgridge-place.js';
import {ground,lower,tower,seminar,terrace} from './morgridge-shell.js';
import {solids as furniture} from './morgridge-people.js';

const white=0xedeae5,oak=0xd9b77c;
const garden=[[0,11.5],[16.5,0],[61,0],[75,22],[46,42],[34,60],[0,60]];
export const well=[[16,25],[19,23],[34,23],[35,26],[35,40],[34,42],[19,42],[16,39]];
const shaft=rect(39,6,54,14);
const titles=['Garden Atrium','Café Atrium','Learning Center','Floor 3 gallery','Floor 4 gallery',
  'Floor 5 gallery','Floor 6 gallery','WARF Centennial Seminar Hub'];
const levels=Y.map((y,i)=>({y,h:(Y[i+1]??35.35)-y,name:i?i+'F':'G',mark:i||'G',title:titles[i]}));
const floors=[],ceilings=[],walls=[],columns=[],stairs=[],rails=[],lamps=[],solids=[...furniture];
const exterior=[garden,ground,lower,tower,tower,tower,tower,seminar];
export const entrances=[13,3,5];
export const elevator={u:21.5,v:47.8,yaw:180};
const wall=(level,path,more)=>walls.push({level,zone:'floor'+level,path,paint:white,...more});
const glass=(at,w,y1,more)=>({at,w,y1,kind:'glass',...more});
const door=(at,w=2.4)=>({at,w,y1:2.6});
const rail=(level,path)=>rails.push({level,zone:'floor'+level,path,top:oak,paint:0xb38b5c});

for(const [level,poly] of exterior.entries()){
  const zone='floor'+level,h=levels[level].h-.4;
  const holes=level>1?[well]:level===1?[shaft]:[];
  floors.push({level,zone,poly,holes,area:titles[level],finish:'terrazzo',step:1.9,edge:oak});
  ceilings.push({level,zone,poly,y:h,holes:level===0?[shaft]:[well],step:2.1,paint:white});
  const open=[];
  if(level)for(const [span,{length,a}] of spans({path:poly,closed:true}).entries()){
    if(level===1&&entrances.includes(span+1)){
      const [u,v]=thresholds[entrances.indexOf(span+1)];
      const at=Math.hypot(u-a[0],v-a[1]);
      open.push({...glass(at,5.96,h-.08,{kind:'door',bars:[2.49,4.4]}),span});
    }else if(level===7&&span===9){
      open.push({...door(4,3.4),span})
    }else{
      const bays=Math.max(1,Math.round(length/3.13));
      const width=length/bays;
      if(level===1||level===7&&span>6)
        open.push({...glass(length/2,length-.32,h-.15,{bars:[2.6,4],y0:.17}),span});
      else for(let i=0;i<bays;i++)open.push({...glass(width*(i+.5),width*.6,h-.23,{y0:.62,mull:2.8}),span})
    }
  }
  wall(level,poly,{closed:true,h,open,front:false,step:2});
  // Four elevators beside the café. The shared stop faces the middle pair.
  wall(level,[[17,50],[26,50],[26,54],[17,54],[17,50]],{finish:'metal',h});
  for(const [u,v] of [[14,22.8],[14,44],[36.7,22],[38.1,35]]){
    columns.push({u,v,level,zone,r:.42,h})
  }
  const shape={poly,holes:level===7?[well]:level?[well]:[shaft]};
  for(let u=5;u<88;u+=9)for(let v=7;v<93;v+=9){
    if(!covers(shape,u,v)||!covers(shape,u+.6,v+.6)||!covers(shape,u-.6,v-.6))continue;
    lamps.push({level,zone,u,v,y:h-.14,w:.54,d:.54,kind:'disc',power:h>5?15:10.2})
  }
}
// The central stair wraps the light well, changing direction at each gallery.
// Endpoints touch the balcony, so movement and the visible treads agree.
const edges=[[[16,31],[35,31]],[[32,23],[32,42]],[[35,36],[16,36]],[[21,42],[21,23]]];
const flights=[[[39,9],[54,9]],...Array.from({length:6},(_,i)=>edges[i%4])];
for(const [index,[a,b]] of flights.entries()){
  const w=2.5,dx=Math.sign(b[0]-a[0]),dz=Math.sign(b[1]-a[1]);
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,mid=(Y[index]+Y[index+1])/2;
  const run=(a,b,y0,y1)=>({a,b,y0,y1});
  stairs.push({w,zone:'stair'+index,area:'Main stairs',paint:0xeceae3,top:oak,nose:0x8b887e,
    runs:[run(a,[x-dx*1.25,z-dz*1.25],Y[index],mid),run([x+dx*1.25,z+dz*1.25],b,mid,Y[index+1])],
    landings:[{poly:rect(x-1.25,z-1.25,x+1.25,z+1.25),y:mid}]})
}
// The run from the first floor starts over solid floor. Only the garden
// stair and upper balconies need breaks in their edge guards.
for(let level=1;level<=7;level++){
  const gaps=[flights[level-1][1]];
  if(level>1&&level<7)gaps.push(flights[level][0]);
  for(const {a,length,d} of spans({path:level===1?shaft:well,closed:true})){
    const point=t=>[a[0]+t*d[0],a[1]+t*d[1]];
    const cuts=gaps.map(([u,v])=>[u-a[0],v-a[1]])
      .filter(([u,v])=>Math.abs(u*d[1]-v*d[0])<.01)
      .map(([u,v])=>u*d[0]+v*d[1]).filter(t=>t>=0&&t<=length).sort((a,b)=>a-b);
    let from=0;
    for(const t of [...cuts,length+1.25]){
      if(t-from>1.27)rail(level,[point(from),point(t-1.25)]);
      from=t+1.25
    }
  }
}
floors.push({level:7,zone:'terrace',poly:terrace,finish:'deck',area:'WARF Centennial Terrace'});
rail(7,terrace.slice(5).concat([terrace[0]]));

// Classroom fronts, fan-shaped auditorium and seminar room.
export const auditorium=[[0,12],[6,32],[12,31],[20,28],[27,23],[33,16],[37,8],[26,2],[26,0]];
wall(1,auditorium,{
  finish:'wood',open:[{...door(2),span:1},{...door(4),span:4},{...door(4),span:6}]});
wall(1,[[0,73],[25,73]],{finish:'battens',open:[door(3),door(22)]});
wall(1,[[19.7,44.96],[24.3,38.4]],{finish:'slats'});
solids.push({level:1,u:23,v:42,w:8,d:1.1,turn:-55,h:1.1});
wall(0,[[0,19],[36,19],[36,0]],{open:[door(8),door(29),glass(18,9,3.2,{y0:.7})]});
wall(0,[[21,19],[21,0]]);
wall(0,[[0,34],[45,34],[45,42]],{open:[door(12),door(36),glass(25,10,3.2,{y0:.7})]});
wall(0,[[0,46],[15,46],[15,60]],{finish:'slats'});
wall(0,[[52,0],[52,5],[57,5],[57,16],[51,16],[51,32]],{finish:'metal'});
wall(7,[[3.9,22],[33,22],[33,5.5]],{finish:'wood',open:[door(3),door(24)]});
wall(2,[[0,74],[43.4,74]],{open:[door(4),door(20),door(38)],finish:'battens'});
for(const u of [14,29])wall(2,[[u,74],[u,93]]);
wall(2,[[0,22],[12,22],[12,11],[58,11],[58,0]],{open:[door(8),{...door(7),span:2},{...door(30),span:2}]});
wall(2,[[0,45],[9,45],[9,68],[0,68]],{open:[{...door(11),span:1}]});
for(let level=3;level<=6;level++){
  wall(level,[[4,15],[32,15],[32,5]],{open:[glass(14,27.6,3.5,{bars:[2.5]})]})
}
for(let level=2;level<=7;level++){
  const end=level===2?60:72;
  wall(level,[[40,5],[40,18],[end,18],[end,level===2?0:5]],{
    open:[{...glass((end-40)/2,end-40-.6,3.4,{bars:[2.5]}),span:1}]});
  wall(level,[[32,49],[47,28],[55,20]],{finish:'metal',open:[glass(12.9,24.7,3.45,{bars:[2.5]})]})
}
const exits=thresholds.map(([u,v,yaw])=>({u:u+Math.sin(yaw*Math.PI/180)*.82,v:v-Math.cos(yaw*Math.PI/180)*.82,yaw,level:1}));
export const plan={name:'Morgridge Hall',origin,angle,floor,levels,
  spawn:{u:arrivals[0].x-origin.x,v:arrivals[0].z-origin.z,yaw:57,pitch:4,level:1},exits,
  floors,ceilings,stairs,rails,solids,walls,columns,lamps,elevators:[elevator],
  light:{lamp:.92,day:1.4},outlook:{ground:0x859856,
    areas:[{from:260,to:110,near:0,far:15,color:0x838286}],
    trees:Array.from({length:12},(_,i)=>[i<6?-6:5+(i-6)*10,i<6?8+12*i:-7,9+i%3]),
    skyline:[{from:0,to:359,near:112,low:13,high:32,color:0xb0a293}]}};

// Furnishing rows have one collision envelope per continuous desk,
// keeping each aisle traversable without indexing every chair.
export const rows=[];
for(const u of [5.2,14.8])for(let v=54;v<80;v+=6.25)solids.push({u,v,level:7,w:.16,d:.16,h:3.64});
function desk(level,u,v,n,turn=0){
  rows.push({level,u,v,n,turn});
  solids.push({level,u,v,w:n*.69,d:1.18,h:.94,turn})
}
for(let i=0;i<7;i++){
  for(const u of [7,18])desk(1,u,78+i*1.85,12);
  for(const u of [7,21,36])desk(2,u,78+i*1.85,13);
  for(const u of [9,22])desk(7,u,10+i*1.6,11);
  for(const u of [8,25])desk(0,u,36+i*1.4,10);
  for(const u of [12,29])desk(0,u,8.6+i*1.27,9)
}
for(let j=0;j<10;j++)for(const a of [19,42,65]){
  const r=10.5+j*1.55,t=a*Math.PI/180;
  desk(1,3+r*Math.cos(t),5+r*Math.sin(t),Math.floor(r*.44),a-90)
}
for(let level=2;level<=7;level++){
  for(let u=44;u<= (level===2?55:68);u+=6)desk(level,u,13,6);
  if(level>=3&&level<7)for(let u=9;u<=27;u+=6)desk(level,u,10,5)
}
export const plants=Array.from({length:9},(_,i)=>({type:'plant',u:19+i*1.23,v:30.8,level:0,zone:'floor0',yaw:i*47,look:i%3?'low':'tall'}));
solids.push({level:0,u:24,v:30.8,w:12,d:1.5,h:1.5});
