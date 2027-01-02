// Pure-JS layout, light coordinates, and winter-only collision bounds for the
// frozen Lake Mendota Lady Liberty sculpture and Winter Carnival plaza.
// Kept free of Three.js imports so Node-only tests and geo.js stay dependency-free.
const PI=Math.PI;

export const WINTER_LIBERTY={
  x:46,z:-34,yaw:.08,
  // Sculpted torch flame center in world space (local GLB (-5.029, 7.156, -0.798) rotated by yaw).
  torchX:40.92,torchZ:-34.39,torchY:7.16
};

export const WINTER_CARNIVAL_CENTER={x:48,z:-26,radius:58};

// Shared night light emitters used by NightLights (glows + lamp map) and both
// lake ice shaders so Lady Liberty's torch and carnival fire pits cast warm
// flickering pools across the frozen surface at dusk and night.
export const WINTER_LAKE_LIGHTS=[
  {x:WINTER_LIBERTY.torchX,y:0,z:WINTER_LIBERTY.torchZ,height:WINTER_LIBERTY.torchY,power:1.55,glow:4.0,color:[1,.72,.28],flicker:1},
  {x:33,y:0,z:-17,height:1.35,power:.85,glow:1.8,color:[1,.54,.18],flicker:.85},
  {x:60,y:0,z:-17,height:1.35,power:.85,glow:1.8,color:[1,.54,.18],flicker:.85},
  {x:37,y:0,z:-6,height:3.55,power:.5,glow:.95,color:[1,.82,.52],flicker:0},
  {x:55,y:0,z:-6,height:3.55,power:.5,glow:.95,color:[1,.82,.52],flicker:0},
  {x:27,y:0,z:-6,height:3.55,power:.45,glow:.9,color:[1,.82,.52],flicker:0},
  {x:65,y:0,z:-6,height:3.55,power:.45,glow:.9,color:[1,.82,.52],flicker:0}
];

export const TENTS=[
  {x:19.5,z:-14.5,rot:.16,canopy:0xb81722,trim:0xf3eee4},
  {x:24.8,z:-22.5,rot:.42,canopy:0xf3eee4,trim:0xb81722},
  {x:13.2,z:-22.2,rot:-.18,canopy:0xb81722,trim:0xf3eee4}
];
export const FIRE_PITS=[
  {x:33,z:-17,yaw:.35},
  {x:60,z:-17,yaw:-.45}
];
// Flanking bunting posts frame the entrance plaza while keeping the center
// sightline from Memorial Union Terrace & Lakeside Steps to Lady Liberty clear.
export const POSTS=[
  [27,-6],[37,-6],[36,-15],[26,-15],
  [55,-6],[65,-6],[64,-15],[56,-15]
];
export const RINK={x:76,z:-25,rx:10.4,rz:6.2};
export const KITE_SPECS=[
  {ax:74,az:-44,h:14.5,dx:4.2,dz:-5.5,color:0xc51924,accent:0xf4efe4,shape:'diamond',phase:.4},
  {ax:89,az:-36,h:18.2,dx:5.1,dz:-6.4,color:0xe5a823,accent:0x1f4e8c,shape:'delta',phase:1.7},
  {ax:16,az:-34,h:13.0,dx:3.8,dz:-4.8,color:0x2b6cb0,accent:0xf6f2e8,shape:'diamond',phase:2.8},
  {ax:24,az:-46,h:19.5,dx:5.6,dz:-7.0,color:0xd94e28,accent:0xf2c94c,shape:'delta',phase:4.1},
  {ax:63,az:-49,h:16.4,dx:4.8,dz:-6.0,color:0x1f8a70,accent:0xf7f3e8,shape:'diamond',phase:5.2},
  {ax:84,az:-14,h:11.6,dx:3.2,dz:-4.2,color:0xc51924,accent:0xf2c94c,shape:'delta',phase:.9},
  {ax:56,az:-54,h:21.0,dx:6.0,dz:-7.5,color:0x7b3fa0,accent:0xf4efe4,shape:'diamond',phase:3.5}
];

// Winter-only visitors hanging out on frozen Lake Mendota around Lady Liberty
// and the Winter Carnival plaza. Flanking clusters keep the central approach
// sightline from Memorial Union Terrace (x in [42.5, 49.5]) clear while placing
// visitors cleanly outside Lady Liberty's snow aprons, fire pits, benches, tents,
// and pond-hockey snow berm.
export const WINTER_NIGHT_FLOOR=.65;
export const WINTER_LIBERTY_VISITORS=[
  // Torch-side admiring & photo pair (bathed in warm torchlight at night).
  {id:'liberty-west-1',character:'f05',style:13,scale:.96,x:41.2,z:-28.4,lookAt:[44.2,-34.0],coffee:true,winterPose:'admire',pairPhase:1.4,speaker:1,nightRank:.14},
  {id:'liberty-west-2',character:'m20',style:21,scale:1.02,x:39.7,z:-28.1,lookAt:[45.0,-34.2],coffee:false,winterPose:'photo',pairPhase:1.4,speaker:-1,nightRank:.14},
  // Crown-side waving & admiring pair.
  {id:'liberty-east-1',character:'f09',style:3,scale:.96,x:51.3,z:-28.5,lookAt:[48.0,-34.3],coffee:false,winterPose:'wave',pairPhase:2.9,speaker:1,nightRank:.30},
  {id:'liberty-east-2',character:'m04',style:21,scale:1.03,x:52.6,z:-29.2,lookAt:[49.0,-33.2],coffee:false,winterPose:'admire',pairPhase:2.9,speaker:-1,nightRank:.30},
  // East-flank daytime admirer snapping photos of Lady Liberty's crown.
  {id:'liberty-flank',character:'f14',style:13,scale:.98,x:55.5,z:-31.8,lookAt:[48.3,-34.4],coffee:false,winterPose:'photo',solo:true,nightRank:.78},
  // West warming fire pit pair.
  {id:'west-fire-1',character:'f04',style:3,scale:.96,x:31.6,z:-15.1,lookAt:[33.0,-17.0],coffee:false,winterPose:'warm',pairPhase:4.3,speaker:1,nightRank:.22},
  {id:'west-fire-2',character:'m09',style:21,scale:1.01,x:33.6,z:-14.8,lookAt:[33.0,-17.0],coffee:true,winterPose:'warm',pairPhase:4.3,speaker:-1,nightRank:.22},
  // Daytime hot-cocoa canopy booth visitor.
  {id:'cocoa-booth',character:'m17',style:7,scale:1.00,x:24.0,z:-20.6,lookAt:[24.8,-22.5],coffee:true,winterPose:'admire',solo:true,nightRank:.74},
  // East warming fire pit pair.
  {id:'east-fire-1',character:'m07',style:16,scale:1.01,x:58.5,z:-15.1,lookAt:[60.0,-17.0],coffee:false,winterPose:'warm',pairPhase:5.7,speaker:1,nightRank:.44},
  {id:'east-fire-2',character:'f07',style:3,scale:.97,x:60.9,z:-14.9,lookAt:[60.0,-17.0],coffee:true,winterPose:'warm',pairPhase:5.7,speaker:-1,nightRank:.44}
];
// Gentle strolling promenade along the frozen ice from Lady Liberty's east flank
// past the cleared pond-hockey rink and Winter Carnival kites.
export const WINTER_STROLL_PATH=[
  56.8,-33.8, 62.6,-32.8, 62.0,-25.0, 66.8,-15.8, 73.5,-14.6, 81.2,-14.8
];
export const WINTER_STROLL_VISITORS=[
  {id:'rink-stroll-1',character:'m11',style:7,scale:1.01,speed:1.12,lane:.48,start:4,seed:9101,nightRank:.56},
  {id:'rink-stroll-2',character:'m06',style:7,scale:.98,speed:1.08,lane:.48,start:46,seed:9102,nightRank:.84}
];

export function registerWinterCollisions(world){
  if(!world?.circle||world._winterCollisions)return;
  world._winterCollisions=true;
  const add=(x,z,r,height=Infinity)=>world.circle(x,z,r,'winterObject',{height});
  // Lady Liberty head/crown footprint & emerging torch forearm footprint (matching public/art/lady-liberty.glb).
  const lc=Math.cos(WINTER_LIBERTY.yaw),ls=Math.sin(WINTER_LIBERTY.yaw);
  const libPt=(lx,lz)=>[WINTER_LIBERTY.x+lx*lc+lz*ls,WINTER_LIBERTY.z-lx*ls+lz*lc];
  add(...libPt(2.35,-.35),2.45);
  add(...libPt(.45,-.15),1.35);
  add(...libPt(4.35,-.35),1.55);
  add(...libPt(-2.65,-.55),1.35);
  add(...libPt(-4.05,-.55),1.15);
  // Warming fire pits & benches around them.
  for(const pit of FIRE_PITS){
    add(pit.x,pit.z,.95,1.1);
    for(const a of [-1.25,0,1.25]){
      const ang=pit.yaw+PI+a;
      add(pit.x+Math.sin(ang)*2.55,pit.z+Math.cos(ang)*2.55,.55,.55)
    }
  }
  // Festival canopy tents (counter & four corner posts).
  for(const t of TENTS){
    const c=Math.cos(t.rot),s=Math.sin(t.rot);
    const pt=(u,v)=>[t.x+u*c-v*s,t.z+u*s+v*c];
    for(const sx of [-1.65,1.65])for(const sz of [-1.65,1.65])add(...pt(sx,sz),.24);
    for(const u of [-.9,0,.9])add(...pt(u,.75),.52,.95)
  }
  // Entrance archway posts & welcome sign.
  for(const [x,z] of POSTS)add(x,z,.24);
  add(35.8,-7.4,.68,2.1);
  // Pond-hockey goals at both ends of the cleared rink.
  for(const side of [-1,1]){
    const gx=RINK.x+side*8.6;
    add(gx,RINK.z-.7,.38,1.2);
    add(gx,RINK.z,.42,1.2);
    add(gx,RINK.z+.7,.38,1.2)
  }
}
