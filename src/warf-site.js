// UW 487, WARF Office Building at 610 Walnut Street.
// Local campus metres above Lake Mendota datum. See tests/warf.md.
export const warfId=37256547;
export const baseY=5.38,plazaY=5.32,crownY=50.6,roofY=58.88,parapetY=60.48,shaftY=61.38,pentY=63.08;

// Long northeast diagonal (v6 -> v7 of the packed OSM roof ring).
// Below the cantilevered 13th-14th floor crown, two ~9 m x 9 m 90-degree
// recessed corners open at walking height between three structural piers.
export const diagNW=[-2126.1,61.0],diagSE=[-2099.4,88.3];
const diagDx=diagSE[0]-diagNW[0],diagDz=diagSE[1]-diagNW[1];
export const diagLen=Math.hypot(diagDx,diagDz);
export const diagPoint=s=>[diagNW[0]+s*diagDx/diagLen,diagNW[1]+s*diagDz/diagLen];

export const sA=3.70,sB=16.50,sD=21.69,sE=34.49;
export const ptA=diagPoint(sA),ptB=diagPoint(sB),ptD=diagPoint(sD),ptE=diagPoint(sE);
export const nwCorner=[ptA[0],ptB[1]];
export const seCorner=[ptD[0],ptE[1]];

// Sheltered entrances inside the two recessed corners, plus preserved south directory door.
export const northDoor=[(nwCorner[0]+ptB[0])*.5,nwCorner[1]];
export const eastDoor=[seCorner[0],(ptD[1]+seCorner[1])*.5];
export const southDoor=[-2114.201,100.192];

export function warfFootprint(p){
  return [
    ...p.slice(0,14),
    ...ptA,...nwCorner,...ptB,
    ...ptD,...seCorner,...ptE,
    ...p.slice(14)
  ]
}

// North entrance stairs (8 risers up from Walnut/Observatory approach to upper NE plaza)
// and secondary east plaza steps (strictly north of the separate east service ramp at z>=91).
export const northStair={
  x0:-2111.5,x1:-2100.5,zToe:59.8,zTop:63.8,toeY:4.12,topY:plazaY,count:8,
  rails:[-2111.35,-2106.0,-2100.65]
};
export const eastStair={
  z0:74.5,z1:84.5,xTop:-2095.6,xToe:-2091.6,topY:plazaY,toeY:4.20,count:8,
  rails:[74.65,79.5,84.35]
};
export const flagpoles=[[-2098.2,66.2],[-2098.2,68.4],[-2098.2,70.6]];
export const centerPlanter=[-2107.8,76.2,1.1];

export function warfFloor(x,z,ground){
  // North approach stairs: local u runs south from toe (z=59.8) to crest (z=63.8).
  if(x>=northStair.x0-.35&&x<=northStair.x1+.35&&z>=northStair.zToe-.6&&z<=northStair.zTop+1.1){
    const run=northStair.zTop-northStair.zToe;
    const t=Math.min(1,Math.max(0,(z-northStair.zToe)/run));
    const h=northStair.toeY+t*(northStair.topY-northStair.toeY);
    const blend=Math.min(
      1,
      (z-(northStair.zToe-.6))/.6,
      (northStair.zTop+1.1-z)/.8,
      (x-(northStair.x0-.35))/.35,
      (northStair.x1+.35-x)/.35
    );
    return ground+Math.max(0,blend)*Math.max(0,h-ground)
  }
  // East plaza steps: local u runs west from toe (x=-2091.6) to crest (x=-2095.6).
  if(z>=eastStair.z0-.35&&z<=eastStair.z1+.35&&x>=eastStair.xTop-1.1&&x<=eastStair.xToe+.6){
    const run=eastStair.xToe-eastStair.xTop;
    const t=Math.min(1,Math.max(0,(eastStair.xToe-x)/run));
    const h=eastStair.toeY+t*(eastStair.topY-eastStair.toeY);
    const blend=Math.min(
      1,
      (eastStair.xToe+.6-x)/.6,
      (x-(eastStair.xTop-1.1))/.8,
      (z-(eastStair.z0-.35))/.35,
      (eastStair.z1+.35-z)/.35
    );
    return ground+Math.max(0,blend)*Math.max(0,h-ground)
  }
  return ground
}

export function warfWall(x,z,r){
  // North stair handrails.
  if(z>northStair.zToe-.25-r&&z<northStair.zTop+.25+r){
    for(const rx of northStair.rails)if(Math.abs(x-rx)<.08+r)return true
  }
  // East stair handrails.
  if(x>eastStair.xTop-.25-r&&x<eastStair.xToe+.25+r){
    for(const rz of eastStair.rails)if(Math.abs(z-rz)<.08+r)return true
  }
  // Retaining wall cheeks & planter curbs flanking the north stairs (prevent stepping off 1.2 m drop).
  if(z>62.9-r&&z<64.2+r&&(x>-2120.8-r&&x<northStair.x0+.18+r||x>northStair.x1-.18-r&&x<-2095.1+r))return true;
  if(x>-2121.0-r&&x<-2119.9+r&&z>60.5-r&&z<63.8+r)return true;
  // Retaining wall cheeks & planter curbs flanking the east stairs (stopping strictly north of east service ramp).
  if(x>-2096.2-r&&x<-2095.0+r&&(z>63.0-r&&z<eastStair.z0+.18+r||z>eastStair.z1-.18-r&&z<90.4+r))return true;
  // Center plaza square planter and three flagpole plinths.
  if(Math.abs(x-centerPlanter[0])<centerPlanter[2]+r&&Math.abs(z-centerPlanter[1])<centerPlanter[2]+r)return true;
  for(const [fx,fz] of flagpoles)if(Math.hypot(x-fx,z-fz)<.26+r)return true;
  return false
}

export function warfGround(w,b,apron,grade){
  b.groundRings=[warfFootprint(b[6][0])];
  // 1. North lower entrance paving connecting Walnut/Observatory sidewalk & bike path to north stairs
  //    and east parking apron, leaving the NW tree bed around tree 11174 (-2118,51) unpaved.
  apron([
    -2114.2,49.4,-2078.8,50.5,-2072.0,54.8,-2078.2,61.6,
    -2086.5,63.6,-2086.5,86.2,-2092.5,86.2,-2092.5,61.6,-2114.2,61.6
  ]);
  // 2. Upper NE plaza, north & east stairs footprints, and both ~9 m recessed corners.
  //    Stops cleanly at z=90.5 to keep the underground east service ramp (z>=91.5) separate.
  apron([
    -2126.4,60.4,-2114.2,60.4,-2114.2,59.4,-2095.0,59.4,
    -2095.0,73.8,-2091.0,73.8,-2091.0,85.2,-2095.0,85.2,
    -2095.0,90.5,-2099.6,90.5,-2112.0,86.5,-2124.5,73.5,-2126.4,60.4
  ]);
  // 3. South & west perimeter concrete walk (preserves the planted beds south of z=104.2
  //    and the existing south directory approach walk along x=-2114.2).
  apron([-2141.0,99.5,-2098.0,99.5,-2098.0,104.0,-2141.0,104.0]);
  apron([-2141.0,62.5,-2136.6,62.5,-2136.6,104.0,-2141.0,104.0]);

  // Grade interior upper plaza & both recessed corners smoothly to plazaY (5.32 m),
  // stopping north of z=89 so the east service ramp at z>=92 is untouched.
  for(let x=-2124;x<=-2098;x+=2){
    for(let z=66;z<=88;z+=2){
      // Keep points strictly northeast of the interior recess envelope.
      if(x<-2123.5&&z>73)continue;
      if(x<-2111.0&&z>86)continue;
      grade(x,z,plazaY)
    }
  }
  // Drop terrain slightly below north stair treads so grass/ground never pokes through.
  for(let x=-2112;x<=-2100;x+=2){
    grade(x,60,4.06);
    grade(x,62,4.46);
    grade(x,64,5.08);
  }
  // Drop terrain slightly below east stair treads so ground never pokes through.
  for(let z=74;z<=84;z+=2){
    grade(-2092,z,4.14);
    grade(-2094,z,4.60);
    grade(-2096,z,5.10);
  }
}

export function warfShadow(m,b,volume){
  const lower=b.groundRings||[warfFootprint(b[6][0])];
  volume(m,lower,3.8,crownY);
  volume(m,b[6],crownY,roofY,parapetY);
  // Central mechanical penthouse and twin shaft enclosures.
  const box=(x0,x1,z0,z1,lo,hi)=>
    m.box((x0+x1)*.5,(lo+hi)*.5,(z0+z1)*.5,x1-x0,hi-lo,z1-z0,0xffffff,0,0,true);
  box(-2123.2,-2117.2,76.9,88.7,roofY,pentY);
  box(-2125.9,-2122.5,70.5,73.9,roofY,shaftY);
  box(-2112.2,-2108.8,84.1,87.5,roofY,shaftY)
}
