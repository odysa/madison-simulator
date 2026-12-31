// Players carry their last ground height through each step. At a crossing,
// x/z alone cannot distinguish the landing from the corridor underneath.
// A peer transmits this value as y. A chair's y is its cushion height.
export const level=(room,x,z,foot)=>room.floorAt?.(x,z,foot)??room.floor;
export const ground=(room,p)=>level(room,p.x,p.z,p.foot??p.y);
export const grounded=(room,p)=>Math.abs(p.y-ground(room,p))<.04;
export const together=(room,a,b)=>!room.upper||Math.abs(ground(room,a)-ground(room,b))<room.upper-room.floor-.2;

// For movement and line-of-travel probes spaced at most 15 cm apart.
// Never accept an abrupt drop off a landing, even along an oblique wall.
export function stepHeight(room,x,z,r,foot){
  if(room.blocked(x,z,r,foot))return null;
  const y=level(room,x,z,foot);
  return Math.abs(y-foot)<=.15?y:null
}
