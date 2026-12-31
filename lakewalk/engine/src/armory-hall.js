import {PI} from './geo.js';
import {shrubs} from './landmark-planting.js';
import {hallIvy} from './armory-vines.js';
import {ARMORY,TOWER_BOND} from './building-masonry.js';
import {IRON_SASH,OAK,BRONZE,CUT_STONE,ENAMEL,TERRACOTTA,CORBEL} from './landmark-surfaces.js';
import {brick,stone,copper,signs,ledge,wall,course,plinth,pipe} from './armory-openings.js';
import {angle,origin,floor,rise,east,bays,back} from './redgym-plan.js';

// The drill hall's old outside lights still illuminate the lounge and
// galleries. Set the sash at the outer end of the interior masonry jamb.
const front=-6.63,rear=-58.316;
const sill=rise+2.915,glass=east+.563;
const glassColor=[1.169,1.128,1.067];
const shingles=0x7e858c;
const roofEdge=10.046,shedEdge=15.259;
const clerestory=9.822,eave=15.424,peak=27.9;
const ridgeAt=z=>peak-.6616*z;
const shedAt=z=>eave+.6591*(shedEdge-z);

function skylight(m,x,l,r,w,slope,cols){
  const a=x-w*.5,b=x+w*.5;
  const p=(u,z,h)=>[u,slope(z)+h,z];
  m.quad(p(a,r,.128),p(b,r,.128),p(b,l,.128),p(a,l,.128),0xe3deda,IRON_SASH,cols,2);
  if(m.buildingLod)return;
  for(const z of [l,r]){
    m.quad(p(a,z+.035,.144),p(b,z+.035,.144),p(b,z-.035,.144),p(a,z-.035,.144),copper,ENAMEL)
  }
  for(const u of [a,b]){
    m.quad(p(u-.041,r,.152),p(u+.041,r,.152),p(u+.041,l,.152),p(u-.041,l,.152),0x71634e,BRONZE);
    const i=u===a?r:l,j=u===a?l:r;
    m.quad(p(u,i,0),p(u,i,.141),p(u,j,.141),p(u,j,0),0x594d42,ENAMEL)
  }
  m.quad(p(a,r,0),p(b,r,0),p(b,r,.149),p(a,r,.149),copper,ENAMEL)
}

// The two flights have almost the same slope. A vertical band of paired
// lights separates them. Each of the three ridge skylights has a smaller
// companion on the lower roof, visible from Alumni Park.
function roof(m,s,l,r){
  const loft=shedAt(clerestory),top=ridgeAt(clerestory);
  for(const [a,b,f] of [[0,roofEdge,ridgeAt],[clerestory,shedEdge,shedAt]]){
    m.quad([l,f(b),b],[r,f(b),b],[r,f(a),a],[l,f(a),a],shingles,13,(r-l)/2.814,(b-a)/1.812)
  }
  if(m.buildingLod===2){
    wall(m,l,r,loft,top,clerestory,shingles,13);
    return
  }
  for(const z of [-13.231,-30.365,-51.703]){
    skylight(m,z*s,0,2.249,4.676,ridgeAt,7);
    skylight(m,z*s,9.956,12.078,2.133,shedAt,3)
  }
  const pitch=(r-l)/12,lights=[];
  for(let i=0;i<12;i++){
    const x=l+(i+.5)*pitch;
    for(const d of (i===0||i===11?[0]:[-.805,.805])){
      lights.push({x:x+d,y:loft+.185,w:1.222,h:1.269,round:true,depth:.151,cols:2,kind:'roof'})
    }
    if(i&&!m.buildingLod){
      // Standing seams between the shingled piers.
      m.panel(x-pitch*.5,(loft+top)*.5,clerestory+.058,.089,top-loft,0x443b32,ENAMEL)
    }
  }
  course(m,l,r,loft-.027,top+.01,clerestory,lights,0x8b8275,13);
  if(m.buildingLod)return;
  for(const [z,y,width] of [[clerestory,loft+.094,.209],[clerestory,top-.195,.272],[shedEdge-.19,eave+.056,.278]]){
    ledge(m,(l+r)*.5,y,z-.007,r-l,.112,width,0x786757,ENAMEL,true)
  }
}

function buttress(m,x,z,top){
  // Keep the lower courses inside the mapped pedestrian clearance.
  const a=x-.417,b=x+.417,d=z+.065;
  wall(m,a,b,-.64,top,d,brick);
  m.quad([a,-.64,z],[a,-.64,d],[a,top,d],[a,top,z],brick,ARMORY);
  m.quad([b,-.64,d],[b,-.64,z],[b,top,z],[b,top,d],brick,ARMORY);
  m.quad([a,top,d],[b,top,d],[b,top+.234,z],[a,top+.234,z],stone,CUT_STONE);
  ledge(m,x,top-.033,z,.887,.104,.102,stone,CUT_STONE,true)
}

function service(m,x,z){
  const l=x-1.117,r=x+1.117,d=m.buildingLod?z:z-.118;
  // The stone sill bridges a slight crossfall toward the park.
  ledge(m,x,.075,d,2.298,.2,.468,0xb5a08d,CUT_STONE,true);
  ledge(m,x,3.33,d,2.326,.19,.226,stone,CUT_STONE,true);
  m.panel(x,2.899,d+.019,2.103,.677,glassColor,IRON_SASH,6,1);
  if(!m.buildingLod)for(const s of signs){
    const u=x+s*.523;
    for(let j=0;j<7;j++)m.panel(u+(j-3)*.112,1.844,d+.032,.005,1.134,0x513827,OAK);
    // The surviving side pair combines vertical and diagonal planking.
    for(let j=-6;j<=6;j++){
      const t=.117*j,a=Math.max(-.39,-.39-t),b=Math.min(.39,.39-t);
      const p=(v,y)=>[u+v,.743+s*(v+t)+y,d+.037];
      m.quad(p(a,0),p(b,0),p(b,.007),p(a,.007),0x493325,OAK)
    }
    for(const y of [.233,2.421,1.224]){
      ledge(m,u,y,d+.037,.964,.139,.026,0x553623,OAK);
      m.panel(u,y+.054,d+.065,.957,.019,0x855736,OAK)
    }
    m.panel(u-s*.457,1.293,d+.054,.103,2.472,0x593822,OAK);
    m.panel(u+s*.459,1.293,d+.054,.095,2.481,0x65442f,OAK);
    m.box(x+s*.121,1.05,d+.079,.038,.348,.089,0x907d5b,BRONZE);
    m.panel(u,1.304,d+.026,1.028,2.468,0x70482e,OAK);
    const outer=x+s*1.117;
    const a=s>0?d:z,b=s>0?z:d;
    m.quad([outer,0,a],[outer,0,b],[outer,3.65,b],[outer,3.65,a],0xcbab94,ARMORY)
  }
  wall(m,l,r,-1.394,3.596,d,0x4b3126,OAK);
}

function lower(m,s,l,r,z,arches,plane){
  const west=s===1;
  const height=west?1.47:1.771,top=4.388;
  const door=-24.951;
  const panes=[];
  for(const a of arches){
    if(west&&(a.x> -41.5&&a.x< -27.68||Math.abs(a.x-door)<.01))continue;
    for(const side of signs)panes.push({x:a.x+side*.727,w:.932,y:height,h:top-height,kind:'lower'})
  }
  // The two small lower lights follow the return next to each tower.
  for(const q of [-10.011,-8.846])panes.push({x:s*q,w:.764,y:height,h:4.194-height,kind:'lower'});
  panes.sort((a,b)=>a.x-b.x);
  for(const [a,b]of (west?[[l,door-1.117],[door+1.117,r]]:[[l,r]])){
    const group=panes.filter(p=>p.x>a&&p.x<b);
    const plinthTop=west?1.191:1.375;
    course(m,a,b,m.buildingLod?-1.394:plinthTop,4.98,z,group);
    plinth(m,a,b,z,plinthTop)
  }
  if(west){
    service(m,door,z);
    wall(m,door-1.117,door+1.117,3.596,4.98,z)
  }
  // A single brick of batter at the head of the first-floor piers keeps
  // the exposed stone sills within the walkable street footprint below.
  m.quad([l,4.98,z],[r,4.98,z],[r,5.576,plane],[l,5.576,plane],brick,TOWER_BOND,r-l,.596,l,4.98+floor)
}

function elevation(m,w,west){
  const s=west?1:-1;
  m.at(origin.x,floor,origin.z,angle+s*PI*.5);
  const l=west?rear:-front,r=west?front:-rear,z=west?15.009:14.897;
  const base=5.576,band=13.462;
  const upper=[],slots=[];
  for(let i=0;i<5;i++){
    const axis=(bays[i]+bays[i+1])*.5,terminal=i===0||i===4;
    for(const offset of terminal?[0]:[-2.102,2.102]){
      const x=s*(axis+offset);
      if(!west||i!==2){
        upper.push({x,y:sill,w:2.633,h:3.225,depth:z-glass,round:true,kind:'drill',cols:4,rows:4,courses:2})
      }
      const count=terminal?5:4;
      for(let j=0;j<count;j++)slots.push({x:x+(j-(count-1)*.5)*.836,y:13.64,w:.476,h:1.115,depth:.186,kind:'hopper'})
    }
  }
  upper.sort((a,b)=>a.x-b.x);
  if(m.buildingLod===2){
    wall(m,l,r,-1.354,base,z);
    course(m,l,r,base,shedAt(z),z,upper);
    roof(m,s,l,r);
    return
  }
  const plinthZ=west?14.916:14.721;
  // The first pier sits between the returning lower sashes and the
  // first bay. Keep the entire reveal clear beside the rain leader.
  for(const u of [-10.918,-17.923,-27.534,-37.306,-46.927,-54.108]){
    const x=u*s;
    const wing=west&&u< -27.4&&u> -41.626;
    if(!m.buildingLod&&(!west||u===-17.923||u===-46.927))buttress(m,x,plinthZ,4.698);
    pipe(m,x,z,15.07,wing?10.247:.168,0,plinthZ);
    // A short feed links the rainwater head to the shed roof.
    if(!m.buildingLod)m.panel(x,15.275,z+.205,.143,.433,copper,BRONZE)
  }
  const center=(l+r)*.5;
  ledge(m,center,13.554,z,r-l,.172,.092,0x78543e);
  ledge(m,center,15.369,z,r-l,.162,.188,0x93705a);
  if(!m.buildingLod){
    for(const y of [13.226,13.319,14.881,14.975])ledge(m,center,y,z,r-l,.057,.041,0xa25e46,TERRACOTTA)
  }
  lower(m,s,l,r,plinthZ,upper,z);
  // Staggered sills beneath a pair of square transoms in the stair
  // returns. These are separate from the original drill hall lights.
  upper.push({x:-10.011*s,w:.764,y:9.989,h:2.337,kind:'lower'});
  upper.push({x:-8.846*s,w:.764,y:10.912,h:1.414,kind:'lower'});
  course(m,l,r,base,band,z,upper.sort((a,b)=>a.x-b.x));
  for(const x of [-10.011,-8.846])m.panel(x*s,12.847,z+.017,.79,.722,glassColor,IRON_SASH);
  course(m,l,r,band,shedAt(z)+.013,z,slots.sort((a,b)=>a.x-b.x));
  roof(m,s,l,r);
  if(!m.buildingLod){
    hallIvy(m,west,plinthZ,z);
    if(west)shrubs(m,w,-13.772,z+1.026,7.054,7,.796,5468)
  }
}

export function hall(m,w){
  endWall(m,true);
  for(const west of [false,true])elevation(m,w,west);
  endWall(m,false)
}

// Lake elevation. The four columns of windows survived the changes at
// the pool level. The steeply battered piers rise to the sill of the hall.
function lakeWall(m,z){
  const low=[],high=[];
  const y=rise+3.131,w=2.217;
  for(let i=0;i<4;i++){
    const x=(i-1.5)*4.269;
    low.push({x,y:.869,w:2.107,h:3.443,depth:.241,kind:'lower',cols:2,rows:4});
    // UW's 2025 northwest view and the pre-renovation shore elevation
    // both show three panes across, with a stone transom at the spring.
    high.push({x,y,w,h:3.235,depth:z+back-.617,round:true,kind:'lake',cols:3,rows:4,courses:3})
  }
  const base=m.buildingLod===2?z:z-.261;
  if(m.buildingLod!==2)lakePiers(m,y,z,base);
  course(m,-10.036,10.036,m.buildingLod?-1.37:.528,y-.203,base,low);
  course(m,-10.036,10.036,y-.203,13.118,z,high);
}

function lakePiers(m,y,z,base){
  // Close the return into each recessed end of the old pool wall.
  // A view along the base from the shore looks straight into this joint.
  for(const s of signs){
    const x=10.036*s,a=s>0?base:z,b=s>0?z:base;
    m.quad([x,-1.37,a],[x,-1.37,b],[x,y-.203,b],[x,y-.203,a],brick,TOWER_BOND,
      z-base,y+1.167,0,floor-1.37)
  }
  plinth(m,-10.137,10.137,base,.528);
  ledge(m,0,y-.109,base-.012,20.356,.22,.328,stone,CUT_STONE,true);
  ledge(m,0,y+3.212,z,20.117,.184,.086,stone,CUT_STONE,true);
  for(const band of [4.353,5.254])ledge(m,0,band,base,20.096,.091,.076);
  for(const side of [-1,0,1]){
    const x=side*4.269,half=side?.712:.536,a=x-half,b=x+half;
    // At walking height keep the projecting stone inside the collision
    // line of the old wall. The upper bay projects over its own plinth.
    const depth=side?.322:1.066;
    const p=y=>base+(1-y/7.812)*depth;
    for(const [bottom,top]of [[-.96,4.361],[4.361,y-.174]]){
      const l=p(bottom),r=p(top);
      m.quad([a,bottom,l],[b,bottom,l],[b,top,r],[a,top,r],brick,TOWER_BOND,b-a,top-bottom,a,bottom+floor);
      m.quad([a,bottom,base],[a,bottom,l],[a,top,r],[a,top,base],brick,ARMORY);
      m.quad([b,bottom,l],[b,bottom,base],[b,top,base],[b,top,r],brick,ARMORY)
    }
    ledge(m,x,4.356,base,2*half+.06,.212,p(4.356)-base+.041,stone,CUT_STONE,true);
    if(m.buildingLod)continue;
    for(const s of signs){
      // Circular tie plates on the retained wall and below the sills.
      for(const h of [7.916,8.184,9.373]){
        const X=x+s*(h>9?.413:.842);
        m.tube([X,h,z],[X,h,z+.025],.059,.064,0x9f7866,7,TERRACOTTA,0,true);
        m.panel(X,h,z+.026,.036,.038,0x653a29,ENAMEL)
      }
    }
  }
}

function gable(m,north,z,half){
  // 3DEP records a long, level shoulder before the six coping steps.
  // Keep the step noses outside the shingle surface at every station.
  const base=24.439,h=.628,span=i=>6.082-.964*i;
  const cheek=9.627,depth=north?.817:.927;
  const upper=[];
  for(const side of signs)for(let j=0;j<(north?3:2);j++){
    upper.push({x:side*(2.757+j*(north?1.59:1.147)),y:20.012,w:north?.704:.576,
      h:north?3.691:1.828,round:north,rows:north?5:1,cols:1,kind:'slit'})
  }
  course(m,-cheek,cheek,19.843,base,z,upper.sort((a,b)=>a.x-b.x));
  // Bring the sloping eaves into the outer turret, then turn the
  // shoulder back above the shingles. The coping is also visible from
  // across the roof so the rear faces rise from the same pitched plane.
  function parapet(s,l,r,y){
    if(m.buildingLod)return;
    const p=z-depth,a=s>0?r:-l,b=s>0?l:-r;
    m.quad([a,ridgeAt(Math.abs(a))-.066,p],[b,ridgeAt(Math.abs(b))-.066,p],
      [b,y,p],[a,y,p],brick,ARMORY)
  }
  for(const s of signs){
    const a=s<0?-half:cheek,b=s<0?-cheek:half;
    m.quad([a,19.843,z],[b,19.843,z],[b,ridgeAt(Math.abs(b)),z],
      [a,ridgeAt(Math.abs(a)),z],brick,ARMORY);
    if(m.buildingLod===2)continue;
    const x=s*cheek,l=s>0?z:z-depth,r=s>0?z-depth:z;
    m.quad([x,ridgeAt(cheek),l],[x,ridgeAt(cheek),r],[x,base,r],[x,base,l],brick,ARMORY);
    ledge(m,s*7.611,base,z-depth-.038,3.212,.119,depth+.132,stone,CUT_STONE,true);
    parapet(s,span(0),cheek,base)
  }
  for(let i=0;i<6;i++){
    const y=base+i*h,r=span(i);
    wall(m,-r,r,y,y+h,z);
    if(m.buildingLod===2)continue;
    for(const s of signs){
      const a=s*r,b=s<0?z-depth:z,c=s<0?z:z-depth;
      m.quad([a,y,b],[a,y,c],[a,y+h,c],[a,y+h,b],brick,ARMORY);
      ledge(m,a-s*.463,y+h,z-depth-.038,1.091,.108,depth+.129,stone,CUT_STONE,true);
      parapet(s,span(i+1),r,y+h)
    }
  }
  if(m.buildingLod===2)return;
  ledge(m,0,19.768,z,18.346,.189,.136,stone);
  m.panel(0,19.289,z+.029,17.396,.769,0xb36149,CORBEL,43);
  if(!m.buildingLod){
    ledge(m,0,19.644,z+.018,17.539,.079,.095,0x8f4c37,TERRACOTTA);
    ledge(m,0,18.917,z,17.46,.061,.064,0x995b44,TERRACOTTA)
  }
}

function endWall(m,north){
  m.at(origin.x,floor,origin.z,angle+(north?PI:0));
  const z=north?-rear:front;
  const half=10.036,edge=15.034;
  // Curved towers close most of these corners. Exposed brick returns
  // under both sloping roofs stop slivers of sky at oblique angles.
  for(const s of signs){
    const a=s<0?-edge:half,b=s<0?-half:edge;
    wall(m,a,b,-1.394,15.639,z);
    const p=[a,15.639,z],q=[b,15.639,z];
    m.tri(p,q,[s*half,shedAt(half),z],brick,ARMORY);
    const u=half*s,d=north?.408:.329;
    const D=s>0?z:z-d,E=s>0?z-d:z;
    m.quad([u,18.764,D],[u,18.764,E],[u,ridgeAt(half),E],[u,ridgeAt(half),D],brick,ARMORY);
    if(!m.buildingLod)ledge(m,(a+b)*.5,15.372,z,b-a,.134,.089)
  }
  const lights=[];
  if(north){
    lakeWall(m,z);
    for(let i=-3;i<=3;i++)lights.push({x:i*2.012,y:13.817,w:.838,h:1.21,kind:'slit'});
    course(m,-half,half,13.118,19.843,z,lights)
  }else{
    // Below the flat headhouse roof this plane is wholly internal.
    const lower=[];
    for(let i=-2;i<=2;i++){
      lights.push({x:i*2.159,y:15.226,w:.514,h:1.963,kind:'slit',round:true});
      for(const side of signs)lower.push({x:i*2.21+side*.459,y:12.823,w:.704,h:.696,kind:'hopper',rows:1})
    }
    if(m.buildingLod===2)wall(m,-half,half,12.395,14.227,z);
    else course(m,-half,half,12.395,14.227,z,lower);
    course(m,-half,half,14.227,19.843,z,lights)
  }
  gable(m,north,z,half)
}
