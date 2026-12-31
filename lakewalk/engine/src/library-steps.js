// Memorial Library's original entrance, facing the fountain. The stair
// meets the upper promenade, which already follows the surveyed slope.
export const westEntry={x:122.8,z:181.544,y:4.94,landing:.74,run:2.04,rise:.846,half:5.39,rail:2.51};

export function libraryFloor(x,z,ground){
  const e=westEntry,d=e.x-x;
  // The caps in steps() project 42 mm past each riser, with the first
  // cap 8 mm above the landing. Run through the centres of the six treads.
  const start=e.landing+e.run/12+.042;
  if(d<0||d>start+e.run||Math.abs(z-e.z)>e.half)return ground;
  return Math.max(ground,e.y-Math.max(0,(d-start)*e.rise/e.run-.008))
}

export function libraryWall(x,z,r){
  const e=westEntry,d=e.x-x,u=Math.abs(z-e.z);
  // The south jamb continues to the edge of the last window bay.
  if(x>123.2-r&&x<124+r&&z>187.4-r&&z<189+r)return true;
  if(d<-.4||d>e.landing+e.run+r)return false;
  if(u<=5.666+r&&d<.105+r)return true;
  if(Math.abs(u-e.half)<.14+r)return true;
  return d>e.landing-.25-r&&Math.abs(u-e.rail)<.055+r
}
