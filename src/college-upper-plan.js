import {floor,pose,local,PublicFloor} from './college-plan.js';

// The second floor: Room 2191, the elevator lobby, the corridor with the
// seats by the lake and the Media Lab. Walls follow the
// library's March 2026 floor plan on the grid of the first floor. The
// library publishes no heights. Both numbers below are estimates: the
// storey drawn outside, and the ceiling as five photographs measure it.
export const storey=4.16,upper=floor+storey,ceiling=2.82;
export const gate=-21.7;
export const west=[
  [-42.42,.39,-24.25,51.66],     // 2191
  [-24.25,.39,-19.65,16.43],     // north-east corner
  [-46.2,4.51,-42.42,12.2],      // north-west bay with the alcove
  [-46.2,23.35,-42.42,40.52],    // middle bay
  [-24.25,16.43,gate,20.56]      // copier, between the two openings
];
export const lobby=[gate,18.06,-14.04,20.56];
// Prayer and Reflection Space, inside the partitions. Photographs give
// 2.46 m from the window heater to the east partition (+/- .2) and 3.53 m
// from the block wall to the south one (+/- .5). The library's plan draws
// a symbol of about 4.3 by 5.1 m there. That is the whole corner of the
// room, and the partitions visibly end before it does.
export const alcove=[-45.72,4.6,-43.26,8.13];
// Corridor 2209. Between its glass study rooms the floor opens to the lake.
export const center=[
  [-14.04,16.7,14.97,22.94],     // corridor
  [-6.03,10.88,5.99,16.7],       // between the study rooms
  [-14.04,10.88,-12.43,16.7],
  [12.81,10.88,14.97,16.7],
  [-14.04,.39,14.97,10.88],      // seats by the lake windows
  [14.97,18.06,19.62,20.56]      // passage to the Media Lab
];
// Media Lab 2250, from the library's drawing of 2022.
export const lab=[
  [19.62,13.7,22.86,23],         // books by the entrance
  [19.62,23,22.86,28.9],         // printers and equipment
  [22.86,4.51,32.05,41.04],
  [32.05,23.1,41.58,41.04]
];
const open=(x,z)=>[...west,lobby,...center,...lab].some(([l,n,r,s])=>x>=l&&x<=r&&z>=n&&z<=s);
export const upperFloor=()=>new PublicFloor(open);

// Stand before the doors, facing south. The ride ends a step to the side,
// looking toward Room 2191 upstairs and toward the main hall downstairs.
const doors=pose(-20.669,19.62,180);
const ride=(y,to,label,goal,name,x,z,yaw)=>({...doors,y,to,label,
  arrive:{...pose(x,z,yaw,-1),y:goal,name}});
export const elevators=[
  ride(floor,2,'Elevator to floor 2',upper,'Second floor',-19.3,19.45,273),
  ride(upper,1,'Elevator to floor 1',floor,'First floor',-20.669,19.3,62)
];
// Named, and free of dancing, from the step before its opening.
export function reflection(x,z){
  const [u,v]=local(x,z);
  return u<alcove[2]&&v<alcove[3]+1.2
}
export function areaAt(x,z){
  const [u,v]=local(x,z);
  if(reflection(x,z))return 'Prayer and Reflection Space';
  if(u<gate||u<-19.65&&v<16.43)return 'Quiet study · 2191';
  if(u<-14.04)return 'Second floor lobby';
  if(u>19.62)return 'Media Lab · 2250';
  return v<10.88?'Lake seats · 2209':'Second floor'
}
