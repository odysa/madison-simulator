import {labEdge,underLab} from './district-arcade.js';

// New construction postdating the 2017 terrain. Retain compact public
// outlines at grade and use separate outlines for the cantilevers.
// Local x east along West Johnson, z south along North Park.
const c=Math.cos(.0184),s=Math.sin(.0184);
export function alongJohnson(x,z){
  return [-188.16+c*x-s*z,555.2+s*x+c*z]
}
export function johnsonRing(...points){
  const p=[];
  for(let i=0;i<points.length;i+=2)p.push(...alongJohnson(points[i],points[i+1]));
  return p
}

// An outdoor corner of the lobby contains the name wall. The piers
// under the lower span at the opposite end leave the walk open.
export const levyBase=johnsonRing(
  24.8,0,94.42,0,94.42,2.51,103.33,2.51,103.33,3.01,96.03,3.01,
  96.03,13.12,101.83,13.12,101.83,46.1,65.92,46.1,65.92,41.08,
  36.8,41.08,36.8,46.1,24.8,46.1);
export const levyPiers=[.72,11.49,22.25].flatMap(x=>[1.24,8.77].map(z=>alongJohnson(x,z)));

// Glazed entry at the diagonal east corner of Morgridge Hall, under
// the classroom bridge. Use the OSM west door at (-585.66,474.56).
export const morgridgeBase=[
  -585.4,423,-522.3,423.1,-517.8,427.4,-510.6,432.37,-510.64,439.23,
  -506.89,447.9,-520.1,459.1,-542.2,475.5,-542.2,516.3,-585.9,516.1
];
export const morgridgePiers=[[-505.18,431.2],[-502.25,435.52],[-499.29,439.84]];


// Project the lobby wall below the elevated Chazen galleries, using
// the ground floor plan. The original polygon includes the bridge
// across East Campus Mall. Keep it for drawing the galleries and roof.
export function galleryGrade(p){
  return [...p.slice(0,34),97.238,370.979,97.333,365.661,91.437,365.55,
    91.544,359.842,88.64,359.788]
}

// Two groups of six poles along the north rim of the Kohl Center
// plaza. Keep the arc clear of the cross-campus path and both walks.
export const banners=[-1,1].flatMap(side=>Array.from({length:6},(_,k)=>{
  const x=264.65+side*(7.27+k*2.55);
  return [x,750.39+(x-265.9)**2*.00468]
}));

// Each dorm shares the same pair of entry pavilions. Follow the
// mapped paths in its own court. Lengths include a 0.5 m overlap.
export const kronEntries={
  37550631:[2,7.5,5],37862319:[3,4.9,4.6],37862320:[1,3.9,3.8],
  37902549:[2,9.2,8.7],37970664:[2,5.7,5.9],37970665:[2,9.1,9.4],
  37970666:[0,6.1,5],38060693:[0,6.6,6.8],38060694:[0,4.7,4.7],
  38060695:[7,1.2,8.2]
};
export const kronPositions=(id,a)=>id===38060695?[a*.565,a*.906]:[a*.179,a*.829];
function houseWalks(w,apron){
  for(const b of w.buildings){
    const entry=kronEntries[b[0]];
    if(!entry)continue;
    const p=b[6][0],i=2*entry[0],j=(i||p.length)-2;
    const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z,a=Math.hypot(dx,dz);
    const at=(d,l)=>[x+(d*dx-l*dz)/a,z+(d*dz+l*dx)/a];
    kronPositions(b[0],a).forEach((u,k)=>{
      const l=entry[k+1];
      apron([...at(u-1.18,-.14),...at(u+1.18,-.14),...at(u+1.18,l),...at(u-1.18,l)])
    })
  }
}

// Called with the elevation raster decoded, before buildings and trees
// become obstacles. No walking or cycling centreline needs to move.
export function gradeDistrict(w){
  const [ox,oz,ex,ez]=w.bounds;
  if(ox> -602||ex< -68||oz>411||ez<614)return;
  const east=w.buildings.find(b=>b[0]===1531310168);
  const west=w.buildings.find(b=>b[0]===1391651477);
  const apron=p=>{
    const patch=[1,[p]];
    w.paved.extent(patch,p);w.areasGrid.extent(patch,p,2)
  };
  // Flatten small mounds from obsolete entrances. Preserve the
  // surrounding sidewalk grades at least one grid cell out.
  const grade=(x,z,h,t=1)=>{
    const i=(z-oz)*w.cols*.5+(x-ox)*.5;
    w.elevation[i]=Math.round(w.elevation[i]*(1-t)+100*h*t)
  };
  if(ox< -1281&&oz< -164)houseWalks(w,apron);
  if(w.buildings.some(b=>b[0]===39015616)){
    apron([-755.63,274.73,-749.74,274.77,-749.83,278.55,-755.76,278.49]);
    apron([-705.36,282.29,-692.61,282.29,-692.67,289.86,-705.41,289.87])
  }
  if(ox< -935&&ez>889&&w.buildings.some(b=>b[0]===1543013592)){
    apron([-930.23,840.81,-856.68,846.11,-854.21,852.76,-906.177,895.448,
      -930.19,896.853])
  }
  if(ex>135&&oz<310&&w.buildings.some(b=>b[0]===295708135)){
    // Low court in front of the Chazen. Keep the double row of trees
    // on its raised planted strip along the west edge of the mall.
    apron([66.72,355.63,99.411,356.18,98.295,373.881,65.655,373.381]);
    apron([75.419,311.403,94.491,311.615,92.974,371.471,74.654,371.327]);
    apron([69.071,310.44,77.673,310.602,77.375,322.053,68.936,322.04])
  }
  if(ex>320&&ez>790&&w.buildings.some(b=>b[0]===49982700)){
    apron([215.6,767,228.7,760.6,240.4,756.1,250.9,753.9,265.9,753,
      281.1,754.6,291.9,757.2,304.1,761.6,311.7,766,307.2,789.89,
      277.2,775.97,252.19,775.94,212.87,796.1]);
    for(const [x,z] of banners)w.circle(x,z,.119,'wall')
  }
  if(w.buildings.some(b=>b[0]===37749299)){
    // The south service entrance to Water Science fronts the upper
    // edge of the drive, where the old lawn strip crossed the doors.
    apron([-159.853,-3.481,-155.173,-3.271,-155.399,.406,-159.818,.299])
  }
  const lab=w.buildings.find(b=>b[0]===37749302);
  if(lab){
    // Keep the outer concrete slab edge solid for both lake and land
    // users. On foot the inner wall now recedes under the laboratory.
    w.solid.extent({type:'building',rings:[labEdge],b:lab},labEdge,.57);
    apron([...underLab(-4.44,.61),...underLab(35.84,.61),
      ...underLab(35.84,5.171),...underLab(-4.44,5.171)]);
    // Follow the turn towards the two paths at the foot of the hill.
    // The overhanging shrub canopy in the aerial survey is above the
    // bank on the lake side, outside the paved west landing.
    apron([-265.649,-36.796,-262.911,-37.856,-259.342,-38.816,
      -255.965,-38.048,-256.231,-33.795,-261.163,-32.521,-265.943,-31.004]);
    apron([...underLab(30.8,4.66),...underLab(36.24,4.66),
      ...underLab(35.785,20),...underLab(30.8,20)]);
  }
  if(ox<=-666&&oz<=-48){
    // Waters Hall. The gridded survey cuts off the two sides of the
    // central Observatory Drive landing, dropping the outside doors
    // almost a metre below the stair hall. Retain the lower side paths.
    apron([-574.7,30,-561.1,30.88,-560.9,37.86,-574.81,37.16]);
    for(let x=-572;x<=-564;x+=2)for(let z=30;z<=36;z+=2)grade(x,z,26.735);
  }
  if(ox<=-1740&&oz<=-154){
    // Observatory Drive. Restore continuous paths to both sides of the
    // Bakke entrance court, where the old Natatorium lawn had remained.
    apron([-1710.4,37,-1667,35,-1665,21,-1654,17,-1644.5,20,-1639,33,
      -1564,34,-1563.1,43.1,-1631.3,42.3,-1642.7,46.6,-1672.2,46.1,
      -1681.1,42.48,-1711.2,41.69]);
    // Dejope terrace. Preserve the established paths and planted beds
    // in front of Four Lakes Market.
    apron([-1460.3,-124.6,-1456.4,-130.1,-1419.8,-108.4,
      -1396.5,-94.81,-1398.52,-89.33])
  }
  if(east){
    // Both replacement outlines remain within the original 128 m
    // grid cells. The western bay is elevated above the driveway.
    east[6]=[levyBase];east[4]=21.8;east[5]=5;
    for(const [x,z] of levyPiers)w.circle(x,z,.419,'wall');
    apron(johnsonRing(-2,-2.76,31,-2.76,31,11.59,-2,11.59));
    apron(johnsonRing(84,-2.42,107.68,-2.42,105.48,21,86,21));
    apron(johnsonRing(33.8,39,68,39,68,48,33.8,48));
    for(let x=-142;x<=-132;x+=2)for(let z=596;z<=600;z+=2){
      const edge=Math.min((x+144)*.25,(-130-x)*.25,1);
      grade(x,z,4.49-.131*Math.max(0,z-598),edge)
    }
    for(let x=-98;x<=-84;x+=2)for(let z=556;z<=572;z+=2){
      const edge=Math.min((x+100)*.25,(-82-x)*.25,(z-554)*.25,(574-z)*.25,1);
      grade(x,z,7.47+.015*(-x-90)-.028*(z-565),edge)
    }
    for(const t of w.trees){
      // Two peaks inside the new cladding. Keep a young street tree
      // in each of the narrow beds along the north face.
      if(t[0]===-118&&t[1]===557){t[1]=555.45;t[2]=4.6}
      if(t[0]===-181&&t[1]===566){t[1]=554.17;t[2]=4.55}
    }
  }

  if(west){
    west[6]=[morgridgeBase];west[4]=31.97;west[5]=7;
    for(const [x,z] of morgridgePiers)w.circle(x,z,.429,'wall');
    apron([-591.3,464.1,-582,464.1,-582,483.62,-591.3,483.62]);
    apron([-533,417.9,-495.5,417.9,-490.89,445,-510,456.9,-529,442]);
    for(let x=-520;x<=-508;x+=2)for(let z=426;z<=436;z+=2){
      const edge=Math.min((x+522)*.25,(-506-x)*.25,(z-424)*.25,(438-z)*.25,1);
      grade(x,z,8.41+.026*(x+514)+.009*(z-430),edge)
    }
    for(const t of w.trees){
      if(t[0]===-587&&(t[1]===450||t[1]===457)&&t[2]>20){
        t[0]=-587.8;t[2]=t[1]===450?5.67:6.1
      }
    }
  }
}
