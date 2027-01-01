// UW-Madison Alumni Park & Langdon Street Welcome Plaza site geometry.
// Coordinates follow OSM survey outlines (area 805 circular fountain basin,
// area 48 Welcome Plaza apron, steps [78.3,103.6]->[79.3,100.0] and Alumni Way)
// on the campus local metre grid (east, up, south).
import {clamp} from './geo.js';

// Tile IDs on Alumni Park meshes (k=13 board and k=0 transparent waterfall veil).
export const ALUMNI_SIGN_TILE=-59;
export const ALUMNI_GLOW_TILE=-60;
export const ALUMNI_WATERFALL_TILE=-61;

export const ALUMNI_CENTER={x:81.5,z:86.0,cullRadius:168};

// Welcome Plaza 3D elevated 30,000-lb inverted-cone infinity-edge granite fountain
// (OSM area 805): sculpted overhanging rim at waist height (0.86 m) tapering inward
// to a pedestal inside a flush recessed catch basin, with a 360-deg cascading water
// veil and a large glowing central UW Crest medallion (zero vertical spray jets).
export const welcomeFountain={
  x:77.70,z:112.05,y:2.87,
  apron:2.55,radius:2.25,
  rimRadius:2.02,rimHeight:.86,
  baseRadius:.68,
  crownTop:.945,crownRadius:.65,
  bezelOuter:.695,
  tile:-58,
  waterfallTile:ALUMNI_WATERFALL_TILE
};

// Broad limestone entrance steps climbing from the Welcome Plaza up onto
// Alumni Way along the surveyed stairway axis [78.3,103.6] -> [79.3,100.0].
const STAIR_DX=1.0,STAIR_DZ=-3.6;
const STAIR_LEN=Math.hypot(STAIR_DX,STAIR_DZ);
export const welcomeStairs={
  x:78.00,z:104.60,
  ux:STAIR_DX/STAIR_LEN,uz:STAIR_DZ/STAIR_LEN,
  rx:-STAIR_DZ/STAIR_LEN,rz:STAIR_DX/STAIR_LEN,
  angle:Math.atan2(STAIR_DZ,STAIR_DX),
  halfWidth:1.72,
  low:3.16,high:4.24,
  first:.52,run:.44,rise:.135,count:8,
  start:-.45,end:4.65,
  rails:[-1.56,1.56],
  railStart:.22,railEnd:4.22
};

// Raised limestone retaining/planting walls flanking the entrance steps.
// Kept clear of Memorial Union (x <= 68.1), existing benches (x >= 85.7),
// the maple tree at (72.8, 101.5) and the west accessibility ramp (x ~ 68.5..70.5).
export const ALUMNI_PLANTERS=[
  {
    id:'east-sign',
    // Front face carries the UW Crest and "ALUMNI PARK" lettering toward Langdon St.
    corners:[[79.72,104.48],[84.72,105.05],[85.08,100.85],[80.62,100.25]],
    base:2.92,top:4.44,signWall:true
  },
  {
    id:'west-upper',
    // Encloses the upper west planting mound around the red maple at (72.8, 101.5).
    corners:[[71.38,104.72],[76.34,104.14],[77.42,100.00],[71.38,99.95]],
    base:3.32,top:4.62,signWall:false
  },
  {
    id:'west-lower',
    // Lower stepped limestone terrace planter flanking the west accessibility ramp.
    corners:[[70.72,107.05],[75.56,106.48],[75.94,104.44],[71.12,104.88]],
    base:2.90,top:3.80,signWall:false
  }
];

// West accessibility ramp handrail along the west limestone planter edge.
export const WEST_RAMP_RAIL={
  a:[70.52,107.20],b:[71.08,99.90]
};

// Slender brushed-steel Alumni Park wayfinding pylon beside the west planter.
export const ALUMNI_KIOSK={x:75.82,z:107.35,yaw:.12};

// Four illuminated etched-glass & limestone Wisconsin Idea story pylons along Alumni Way.
// Angled ~35-45 deg toward walkers approaching from Welcome Plaza so every exhibit reads clearly.
export const ALUMNI_PYLONS=[
  {id:'spirit',  x:78.55,z:91.20,yaw: .68,title:'BADGER SPIRIT',sub:'Tradition · Pride · Community',   accent:'#c5050c',motif:'crest'},
  {id:'discover',x:86.85,z:83.50,yaw:-.72,title:'DISCOVER',     sub:'Research · Curiosity · Inquiry',  accent:'#d49a2a',motif:'compass'},
  {id:'progress',x:83.20,z:71.80,yaw: .65,title:'PROGRESS',     sub:'The Wisconsin Idea · Forward',    accent:'#c5050c',motif:'horizon'},
  {id:'service', x:92.55,z:61.80,yaw:-.72,title:'SERVICE',      sub:'Leadership · Civic Purpose',      accent:'#d49a2a',motif:'torch'}
];

// Sculpted architectural steel & glowing frosted-glass spire ("The Lantern") in mid-park plaza.
export const ALUMNI_LANTERN={
  x:79.60,z:64.00,plinthRadius:1.35,spireHeight:4.65,benchRadius:2.68
};

// Subtle architectural monument plaque along One Alumni Place east terrace forecourt.
export const ALUMNI_ONE_PLACE={x:70.35,z:86.20,yaw:Math.PI*.5};

// Limestone & cedar park seating benches set back along Alumni Way.
export const ALUMNI_BENCHES=[
  {x:85.45,z:90.40,yaw:-1.84},
  {x:80.55,z:80.40,yaw: 1.30},
  {x:89.85,z:70.00,yaw:-1.84},
  {x:87.45,z:55.20,yaw: 1.30}
];

// Stepped warm cream-limestone terrace seating tiers & terracotta mum planters
// immediately east of the "ALUMNI PARK" sign wall, backed by the backlit weathered
// Corten-steel laser-cut campus silhouette wall (clear of benches & service drive).
export const ALUMNI_TERRACE={
  // Two broad limestone risers running east from the sign wall behind existing Bench 1.
  tiers:[
    {corners:[[84.82,103.62],[91.85,103.92],[91.92,102.60],[84.90,102.30]],base:2.95,top:3.56},
    {corners:[[84.90,102.35],[91.92,102.65],[91.98,101.20],[84.98,100.90]],base:3.45,top:3.98}
  ],
  planters:[
    {x:85.75,z:101.95,bloom:0x9c487c},
    {x:87.45,z:102.02,bloom:0x7c366b},
    {x:89.15,z:102.10,bloom:0xa93146},
    {x:90.85,z:102.17,bloom:0x942632}
  ]
};

export const ALUMNI_CORTEN_WALL={
  a:[85.00,101.02],b:[91.95,101.32],
  base:3.94,top:5.62
};

// Five slender vertical architectural light poles marching north along Alumni Way.
export const ALUMNI_POLES=[
  {x:81.80,z:95.60,height:4.55},
  {x:84.35,z:86.10,height:4.55},
  {x:86.90,z:76.60,height:4.55},
  {x:89.45,z:67.10,height:4.55},
  {x:92.00,z:57.60,height:4.55}
];

// Warm architectural night illumination points for lamp-field baking.
export const ALUMNI_NIGHT_LIGHTS=[
  {x:welcomeFountain.x,z:welcomeFountain.z,height:.95,power:.82,glow:0},
  {x:82.25,z:106.25,height:1.65,power:1.35,glow:0},
  {x:88.45,z:103.30,height:1.90,power:1.10,glow:0},
  {x:78.60,z:102.50,height:1.10,power:.78,glow:0},
  {x:ALUMNI_KIOSK.x,z:ALUMNI_KIOSK.z,height:2.80,power:.42,glow:0},
  {x:ALUMNI_PYLONS[0].x,z:ALUMNI_PYLONS[0].z,height:2.15,power:.46,glow:0},
  {x:ALUMNI_PYLONS[1].x,z:ALUMNI_PYLONS[1].z,height:2.15,power:.46,glow:0},
  {x:ALUMNI_PYLONS[2].x,z:ALUMNI_PYLONS[2].z,height:2.15,power:.46,glow:0},
  {x:ALUMNI_PYLONS[3].x,z:ALUMNI_PYLONS[3].z,height:2.15,power:.46,glow:0},
  {x:ALUMNI_LANTERN.x,z:ALUMNI_LANTERN.z,height:3.20,power:.75,glow:0}
];

export function alumniParkSpots(world){
  return ALUMNI_NIGHT_LIGHTS.map(o=>({
    x:o.x,y:world.altitude(o.x,o.z),z:o.z,height:o.height,power:o.power,glow:o.glow
  }))
}

// Physical top-mounted luminaires on the 5 slender Alumni Way light poles (used for NightGlow pinpoints).
export function alumniPoleLights(world){
  return ALUMNI_POLES.map(o=>({
    x:o.x,y:world.altitude(o.x,o.z),z:o.z,height:o.height,power:.72,glow:1.15
  }))
}

export function stairCoords(X,Z){
  const dx=X-welcomeStairs.x,dz=Z-welcomeStairs.z;
  return [dx*welcomeStairs.ux+dz*welcomeStairs.uz,dx*welcomeStairs.rx+dz*welcomeStairs.rz]
}

export function stairWorld(u,v){
  return [
    welcomeStairs.x+u*welcomeStairs.ux+v*welcomeStairs.rx,
    welcomeStairs.z+u*welcomeStairs.uz+v*welcomeStairs.rz
  ]
}

export function welcomeTread(u){
  const {low,high,first,run,rise,count,start,end}=welcomeStairs;
  if(u<first){
    const t=clamp((u-start)/(first-start));
    return low-.04*(1-t)
  }
  const n=Math.min(count,Math.max(0,Math.floor((u-first)/run)+1));
  if(u>first+count*run){
    const t=clamp((u-(first+count*run))/Math.max(.01,end-(first+count*run)));
    return high+.02*t
  }
  return low+rise*n
}

export function welcomeGrip(u){
  const {low,first,run,rise,count}=welcomeStairs;
  const t=clamp((u-first)/(count*run));
  return low+t*count*rise+.92
}

// Smooth walkable elevation across the Welcome Plaza entrance steps.
export function welcomeFloor(X,Z,ground){
  const [u,v]=stairCoords(X,Z);
  const {start,end,halfWidth}=welcomeStairs;
  if(u<start||u>end||Math.abs(v)>halfWidth)return ground;
  return Math.max(ground,welcomeTread(u))
}

function pointInQuad(corners,x,z){
  let inside=false;
  for(let i=0,j=corners.length-1;i<corners.length;j=i++){
    const [xi,zi]=corners[i],[xj,zj]=corners[j];
    if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside
  }
  return inside
}

function distToQuad(corners,x,z){
  if(pointInQuad(corners,x,z))return 0;
  let best=Infinity;
  for(let i=0,j=corners.length-1;i<corners.length;j=i++){
    const [ax,az]=corners[j],[bx,bz]=corners[i];
    const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz||1;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/len2);
    best=Math.min(best,Math.hypot(x-(ax+t*dx),z-(az+t*dz)))
  }
  return best
}

// Collision check for the raised limestone planters & entrance stair handrails.
// Leaves the 3.44 m wide central steps, the 2.2 m west ramp, and Alumni Way completely clear.
export function welcomeBlocked(X,Z,r=.26){
  for(const p of ALUMNI_PLANTERS){
    if(distToQuad(p.corners,X,Z)<r+.04)return true
  }
  for(const tier of ALUMNI_TERRACE.tiers){
    if(distToQuad(tier.corners,X,Z)<r+.04)return true
  }
  const [u,v]=stairCoords(X,Z);
  if(u>=welcomeStairs.railStart-r&&u<=welcomeStairs.railEnd+r){
    for(const rv of welcomeStairs.rails){
      if(Math.abs(v-rv)<r+.06)return true
    }
  }
  // West ramp handrail segments.
  const [ax,az]=WEST_RAMP_RAIL.a,[bx,bz]=WEST_RAMP_RAIL.b;
  const dx=bx-ax,dz=bz-az,t=clamp(((X-ax)*dx+(Z-az)*dz)/(dx*dx+dz*dz));
  if(Math.hypot(X-(ax+t*dx),Z-(az+t*dz))<r+.06)return true;
  return false
}

// Grade the 2 m elevation grid cleanly under the circular fountain & entrance steps,
// and register solid circle obstacles for monuments, fountain, kiosk, and benches.
export function gradeWelcomePlaza(w){
  const [a,b,c,d]=w.bounds,{x,z,y}=welcomeFountain;
  if(a<=x-8&&b<=z-8&&c>=x+8&&d>=z+8){
    // Level the plaza beneath the circular fountain and surrounding apron.
    for(let j=Math.floor((z-b-6)/2);j<=(z-b+6)/2;j++){
      for(let i=Math.floor((x-a-6)/2);i<=(x-a+6)/2;i++){
        const radius=Math.hypot(a+2*i-x,b+2*j-z);
        if(radius>=5.8)continue;
        const t=clamp((radius-3.1)/2.7),k=j*w.cols+i;
        w.elevation[k]=Math.round(y*100+(w.elevation[k]-y*100)*t*t*(3-2*t))
      }
    }
    // Level the Welcome Plaza apron in front of the East "ALUMNI PARK" sign wall
    // and the West lower planter so no terrain hump clips the limestone wall faces.
    for(let Z=104;Z<=110;Z+=2)for(let X=70;X<=88;X+=2){
      const idx=(Z-b)*w.cols*.5+(X-a)*.5;
      if(idx<0||idx>=w.elevation.length)continue;
      if(X>=78&&X<=86&&Z>=104&&Z<=108){
        // Smooth transition from 3.16 m at the stair base (z=104..106) down toward 2.98 m at z=108.
        const t=clamp((Z-104)/4);
        const target=Math.round((3.16*(1-t)+3.00*t)*100);
        if(w.elevation[idx]>target)w.elevation[idx]=target
      }else if(X>=70&&X<=76&&Z>=106&&Z<=108){
        const target=Math.round((3.22-(Z-106)*.08)*100);
        if(w.elevation[idx]>target)w.elevation[idx]=target
      }
    }
    // Recess soil slightly beneath the entrance steps so terrain never pokes through treads.
    for(let Z=98;Z<=108;Z+=2)for(let X=74;X<=84;X+=2){
      const [u,v]=stairCoords(X,Z);
      if(u<welcomeStairs.start-.6||u>welcomeStairs.end+.6||Math.abs(v)>welcomeStairs.halfWidth+.5)continue;
      const target=Math.round((welcomeTread(clamp(u,welcomeStairs.start,welcomeStairs.end))-.04)*100);
      const idx=(Z-b)*w.cols*.5+(X-a)*.5;
      if(idx>=0&&idx<w.elevation.length&&w.elevation[idx]>target)w.elevation[idx]=target
    }
  }
  w.circle(x,z,welcomeFountain.radius+.04,'fountain',{height:welcomeFountain.crownTop});
  w.circle(ALUMNI_KIOSK.x,ALUMNI_KIOSK.z,.28,'monument',{height:3.5});
  for(const pole of ALUMNI_POLES)w.circle(pole.x,pole.z,.12,'lamp',{height:pole.height});
  for(const p of ALUMNI_PYLONS)w.circle(p.x,p.z,.56,'monument',{height:2.35});
  w.circle(ALUMNI_LANTERN.x,ALUMNI_LANTERN.z,ALUMNI_LANTERN.plinthRadius+.04,'monument',{height:ALUMNI_LANTERN.spireHeight});
  // Curved stone seating bench arcs behind The Lantern (south-west side).
  for(let i=0;i<6;i++){
    const ang=Math.PI*.58+i*(Math.PI*.56)/5;
    w.circle(ALUMNI_LANTERN.x+Math.cos(ang)*ALUMNI_LANTERN.benchRadius,
      ALUMNI_LANTERN.z+Math.sin(ang)*ALUMNI_LANTERN.benchRadius,.36,'bench',{height:.52})
  }
  w.circle(ALUMNI_ONE_PLACE.x,ALUMNI_ONE_PLACE.z,.58,'monument',{height:.92});
  for(const bench of ALUMNI_BENCHES){
    const s=Math.sin(bench.yaw),co=Math.cos(bench.yaw);
    for(const o of [-.62,0,.62])w.circle(bench.x+o*co,bench.z+o*s,.32,'bench',{height:.52})
  }
}
