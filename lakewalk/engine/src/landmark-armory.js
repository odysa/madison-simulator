import {PI,random} from './geo.js';
import {bough} from './botany.js';
import {shade,unit} from './mesh.js';
import {steps} from './landmark-kit.js';
import {ARMORY} from './building-masonry.js';
import {shrubs} from './landmark-planting.js';
import {stairIvy,langdonIvy} from './armory-vines.js';
import {IRON_SASH,ENAMEL,OAK,CUT_STONE,TERRACOTTA,PAVING,CORBEL} from './landmark-surfaces.js';
import {towers} from './armory-towers.js';
import {hall} from './armory-hall.js';
import {signs,brick,stone,ledge,wall,course,plinth,pipe} from './armory-openings.js';
import {portal,tablet} from './armory-portal.js';
import {angle,origin,floor,roomPoint,stair,entry} from './redgym-plan.js';

// Conover & Porter's Armory and Gymnasium. Langdon Street meets the
// asymmetric headhouse and Alumni Park meets the smaller west stair hall.
// Keep the two stair windows and their three high neighbours in the same
// section as the public interior. Dimensions are from the entry datum.
const front=-.189,edge=12.662;
const height=12.61;
const sandstone=0x86624f;
const flat=0x938b83;
const roofLights=[[-6.261,-4.546,1.414,1.902],[-.564,-3.585,2.113,2.169]];

function coping(m,a,b,t,z){
  if(m.buildingLod===2)return;
  if(m.buildingLod)m.panel((a+b)*.5,t,z+.08,b-a,.134,sandstone,CUT_STONE);
  else ledge(m,(a+b)*.5,t,z-.22,b-a,.126,.322,sandstone,CUT_STONE,true)
}

function headRoof(m){
  const z=front;
  const skin=(a,b,y,t)=>{
    m.quad([-edge,y,b],[edge,y,b],[edge,t,a],[-edge,t,a],flat,37,7.011,1.263)
  };
  skin(-6.63,-2.99,12.372,12.757);
  skin(-2.99,z,height,12.372);
  for(const s of signs){
    const x=s*edge,a=s<0?z-.464:z,b=s<0?z:z-.464;
    wall(m,s<0?-edge:9.249,s<0?-9.249:edge,height,12.925,z);
    wall(m,s<0?-edge:10.276,s<0?-10.276:edge,12.925,13.282,z);
    // Return the stepped parapet into the outer face of the tower.
    m.quad([x,-1.394,a],[x,-1.394,b],[x,13.282,b],[x,13.282,a],brick,ARMORY);
    coping(m,s<0?-10.338:9.19,s<0?-9.19:10.338,12.926,z);
    coping(m,s<0?-edge:10.218,s<0?-10.218:edge,13.282,z)
  }
  if(m.buildingLod)return;
  // Low skylight curbs on the shallow, built-up roof.
  for(const [x,v,w,d]of roofLights){
    const t=12.881;
    m.box(x,t-.279,v,w,.551,d,0x756a60,ENAMEL,0,true);
    const a=x-.5*w+.071,b=x+.5*w-.071,l=v-.5*d+.071,r=v+.5*d-.071;
    m.quad([a,t,r],[b,t,r],[b,t,l],[a,t,l],0xdbd5c6,IRON_SASH,3,4)
  }
}

function cornice(m){
  if(m.buildingLod===2)return;
  const z=front;
  // Form the three stepped courses and cap as one moulded section.
  // Deep, separate underfaces alias into black dashes from Langdon.
  const band=(end,b,l,t,r,c,f=TERRACOTTA)=>{
    m.quad([-end,b,z+l],[end,b,z+l],[end,t,z+r],[-end,t,z+r],c,f)
  };
  for(const h of [11.277,12.61]){
    const a=h<12?edge:9.2775;
    // The upper cap projects over the pilaster capitals. Wrap the
    // returns into the stepped parapet so side views see a solid end.
    const nose=h<12?.183:.218,low=h-.072,high=h+.072,back=h<12?.101:0;
    if(m.buildingLod)band(a,low,nose,high,nose,sandstone,CUT_STONE);
    else{
      band(a,low,back,low+.038,nose,0x69483a,CUT_STONE);
      band(a,low+.038,nose,high-.014,nose,0xb0876e,CUT_STONE);
      band(a,high-.014,nose,high+.042,0,0xba9279,CUT_STONE);
      for(const s of signs){
        const x=s*a,L=[x,low,z+back],R=[x,low+.038,z+nose];
        const A=[x,high-.014,z+nose],B=[x,high+.042,z];
        if(s>0)m.quad(R,L,B,A,sandstone,CUT_STONE);
        else m.quad(L,R,A,B,sandstone,CUT_STONE)
      }
    }
  }
  if(m.buildingLod)return;
  let b=10.881,d=0;
  for(const [t,r] of [[10.995,.056],[11.1,.083],[11.205,.101]]){
    band(edge,b,d,t-.067,r,0x9f5843);
    band(edge,t-.067,r,t,r,0xaf6149);
    b=t;d=r
  }
  // A row of slim projecting ribs with dark sandstone capitals.
  for(let j=0;j<10;j++){
    const x=(j-4.5)*1.746;
    m.panel(x,11.934,z+.008,.141,1.197,0x673c2d,TERRACOTTA);
    ledge(m,x,11.937,z,.096,1.188,.067,0x924c35,TERRACOTTA,true);
    ledge(m,x,12.426,z,.224,.203,.131,stone,CUT_STONE,true)
  }
}

function sillBand(m){
  if(m.buildingLod===2)return;
  const a=.656,z=front;
  const band=(l,r,y)=>{
    ledge(m,(l+r)*.5,y,z,r-l,.147,.162,0xad8169);
    if(!m.buildingLod){
      const p=z+.162;
      m.quad([l,y-.174,z],[r,y-.174,z],[r,y-.0735,p],[l,y-.0735,p],0x734634,TERRACOTTA);
    }
  };
  band(-edge,-9.63,6.423);
  ledge(m,-9.63,7.239,z,.154,1.777,.142,sandstone);
  band(-9.63,a,8.056);
  ledge(m,a,7.239,z,.154,1.777,.142,sandstone);
  // The right-hand transom interrupts the string course. Leave its two
  // sashes clear all the way to the meeting rail.
  band(a,5.991,6.423);
  band(8.229,edge,6.423)
}

function headhouse(m,w){
  m.at(origin.x,floor,origin.z,angle);
  // The visible mouth of the arch is wider than the inner fanlight.
  // Raise only the middle part of this course to clear the vault.
  const z=front,r=2.917,base=m.buildingLod?-1.394:1.441,cut=4.678,crown=5.347;
  const tabletX=2.844;
  // The two leaders jog west below the string course, then stand
  // just clear of the projecting, rock-faced foundation stones.
  for(const s of signs)pipe(m,9.426*s,z+.03,12.39,.025,s<0?-.842:-.717,z+(s<0?.019:.149));
  sillBand(m);
  cornice(m);
  portal(m,entry,0,z,crown,r,true);
  if(m.buildingLod!==2){
    plinth(m,-edge,entry-r,z-.05,1.441,true);
    plinth(m,entry+r,edge,z,1.441,true);
    tablet(m,tabletX,z)
  }
  // At either end the round wall of the corner drum returns within
  // the depth of a brick. The outermost two sashes sit farther forward.
  const low=(x,width=.816)=>({x,y:1.682,w:width,h:1.928,kind:'lower',depth:Math.abs(x)>11.5?.063:.166});
  const west=[low(-11.949,.719),low(-10.767,.719)];
  const east=[
    {x:tabletX,y:3.404,w:2.114,h:0,depth:.168,round:true,cols:4,courses:3},
    low(6.499),low(7.825),low(10.25,.719),low(11.61,.719)
  ];
  course(m,-edge,entry-r,base,cut,z,west);
  course(m,entry+r,edge,base,cut,z,east);
  wall(m,-edge,entry-r,cut,crown,z);
  wall(m,entry+r,4.9,cut,crown,z);

  const hole=(x,y,w,h,depth)=>({
    x,y,w,h,depth:z-stair.south-depth,kind:'stair',round:true,cols:2,rows:1,courses:3
  });
  const left=[{x:-10.456,y:6.512,w:.845,h:2.092,kind:'lower'}];
  for(let i=0;i<6;i++){
    left.push({x:-8.757+1.735*i,y:8.134,w:.464,h:.966,depth:z-stair.south-.638,
      round:true,kind:'slit',cols:1,rows:1,courses:3})
  }
  left.push(hole(2.824,6.504,2.132,1.576,.63));
  course(m,-edge,4.9,crown,height,z,left);
  course(m,4.9,edge,cut,8.471,z,[hole(7.112,5.057,2.138,1.564,.689)]);
  course(m,4.9,edge,8.471,height,z,signs.map(s=>({
    x:7.148+s*.662,y:8.86,w:.912,h:1.159,kind:'lower'
  })));
  headRoof(m);
  if(m.buildingLod)return;
  langdonIvy(m,z,edge);
  forecourt(m,w)
}

// Follow the bent path in front of the portal. Its centre is on the
// old lawn line, so a straight bed here would block the Langdon walk.
function forecourt(m,w){
  const left=[[-11.93,.335],[-12.52,.61],[-13.21,.847],[-13.831,1.058],
    [-14.372,1.708],[-15.141,2.073],[-15.695,2.435]];
  for(const [i,[u,v]] of left.entries())shrubs(m,w,u,v,0,1,i<2?.481:.638,7401+i);
  shrubs(m,w,7.949,2.581,7.533,9,.63,5831);
  shrubs(m,w,9.257,1.48,5.247,8,.785,2371);
  // Tawny seed heads at the edge of the smaller foundation shrubs.
  const line=[[-.29,.447],[.437,.719],[1.127,1.097],[1.841,1.536],[2.539,1.974],
    [3.282,2.467],[3.957,2.894],[4.711,3.469],[5.312,4.005],[5.949,4.687],
    [6.461,5.362],[6.95,5.966],[7.422,6.618]];
  const r=random(6241);
  for(const [x,v] of line){
    const [X,Y,Z]=m.point(x,0,v);
    const b=w.altitude(X,Z)-Y-.065,h=.392+r()*.171;
    for(let j=0;j<5;j++){
      const a=j*2.4+r()*.415,s=Math.sin(a),c=Math.cos(a);
      const p=[x+s*.059,b,v+c*.052],k=j?h:h*.671;
      bough(m,p,[s*.067,k,c*.069],h*1.543,a,shade(j?0xd5cdbd:0xc8be92,.902+.209*r()),
        j?43:40,unit([c,1.19,-s]),.07)
    }
  }
}

// The projecting stair has a parapet on all three exposed faces. Its
// northwest and southwest towers sit over the ends of this narrow wing.
const length=6.886,width=3.681;
function stepGable(m,z,half){
  const base=9.965,rise=.469,extent=[1,.415,.287,.171,0];
  for(let j=0;j<4;j++){
    const x=half*extent[j];
    const t=base+j*rise;
    if(j)wall(m,-x,x,t-rise,t,z);
    if(m.buildingLod===2)continue;
    const next=half*extent[j+1];
    if(j===3)coping(m,-x,x,t,z);
    else for(const s of signs)coping(m,s<0?-x:next-.024,s<0?-next+.024:x,t,z);
    if(!j)continue;
    for(const s of signs){
      const a=s*x,b=s<0?z-.241:z,f=s<0?z:z-.241;
      m.quad([a,t-rise,b],[a,t-rise,f],[a,t,f],[a,t,b],brick,ARMORY)
    }
  }
  if(m.buildingLod)return;
  ledge(m,0,9.381,z,half*2,.147,.132,stone);
  m.panel(0,9.058,z+.034,half*2,.531,0xad644e,CORBEL,Math.round(half*4.689));
  ledge(m,0,8.792,z,half*2,.085,.089,0x945038,TERRACOTTA)
}

function stairEnds(m,x,z){
  const d=length,r=1.784,g=.842;
  const top=4.267,base=-1.394;
  m.at(x,floor,z,angle);
  portal(m,g,.187,d,top,r,false);
  if(m.buildingLod!==2){
    plinth(m,-width,g-r,d,.517);
    plinth(m,g+r,width,d,.517);
    if(!m.buildingLod)stairIvy(m,d)
  }
  wall(m,-width,g-r,base,top,d);
  wall(m,g+r,width,base,top,d);
  const lights=signs.map(s=>({x:.673+s*.99,y:5.219,w:.436,h:1.277,kind:'slit'}));
  course(m,-width,width,top,9.965,d,lights);
  stepGable(m,d,width);
  m.quad([-width,9.884,d],[width,9.884,d],[width,9.884,-d],[-width,9.884,-d],flat,37,2.212,4.191);
  m.at(x,floor,z,angle+PI);
  // Mirror the pair about the hall. Both pairs lie east of their tower.
  course(m,-width,width,base,9.965,d,lights.map(a=>({...a,x:-a.x})).reverse());
  stepGable(m,d,width);
  if(m.buildingLod!==2)plinth(m,-width,width,d,.517);
}

function westExit(m,z){
  const x=2.143,w=1.622,h=2.743,y=.418,d=m.buildingLod?z:z-.136;
  const l=x-w*.5,r=x+w*.5,t=y+h;
  if(m.buildingLod!==2){
    plinth(m,-length,l,z,.514);
    plinth(m,r,length,z,.514);
    ledge(m,x,t+.071,d-.022,w+.165,.178,.196,sandstone,CUT_STONE,true);
    ledge(m,x,y,d-.022,w,.055,.229,stone);
  }
  if(!m.buildingLod)for(const s of signs){
    const u=x+s*w*.5,a=s<0?z:d,b=s<0?d:z;
    m.quad([u,y,a],[u,y,b],[u,t,b],[u,t,a],brick,ARMORY);
    westLeaf(m,x+s*.399,y+.01,d+.017,.762,h-.065,s>0)
  }
  course(m,-length,l,-1.394,4.231,z,signs.map(s=>({
    x:-2.137+s*.477,y:1.238,w:.904,h:1.413,kind:'hopper'
  })));
  wall(m,r,length,-1.394,4.231,z);
  wall(m,l,r,t,4.231,z);
  wall(m,l,r,-1.394,t,d,0x583924,OAK);
}

function westLeaf(m,x,y,z,w,h,right){
  m.panel(x,y+h*.5,z,w,h,0x704d35,ENAMEL);
  for(const s of signs){
    m.panel(x+s*(w*.5-.015),y+h*.5,z+.008,.031,h,0x60432d,ENAMEL)
  }
  m.panel(x,y+.087,z+.007,w,.169,0x897f71,ENAMEL);
  if(right)m.box(x-.263,y+1.029,z+.028,.063,.265,.056,0x4b4038,ENAMEL)
}

// The bent returns stay within the two landings. Place the upper rail
// approximately 0.9 m above the sloping walkway, clear of the low bike
// camera, with the same nine steps underneath.
function rails(m,x,z){
  m.at(x,floor,z,angle);
  const metal=0x444345,rad=.022,turn=.101;
  const a=-8.397,b=-5.391,high=2.611,low=1.398;
  for(const s of signs){
    const v=s*3.381;
    for(const t of [0,.5,1]){
      const u=a+t*(b-a),h=high+t*(low-high);
      m.cyl(u,h-.43,v,.026,.861,metal,6,.026,ENAMEL,false);
      m.cyl(u,h-.84,v,.069,.055,0x616262,7,.059,ENAMEL)
    }
    for(const p of [0,turn*2]){
      m.tube([a,high-p,v],[b,low-p,v],rad,rad,metal,7,ENAMEL);
      m.tube([a-.065,high-p,v],[a,high-p,v],rad,rad,metal,6,ENAMEL);
      m.tube([b,low-p,v],[b+.034,low-p,v],rad,rad,metal,6,ENAMEL)
    }
    m.ring(a-.065,high-turn,v,turn,rad,metal,8,4,'xy',PI*.5,PI*1.5);
    m.ring(b+.034,low-turn,v,turn,rad,metal,8,4,'xy',-PI*.5,PI*.5)
  }
}

// The short paved walk in the 2026 aerial jogs into the arc of the
// Alumni Park path. The two ends of each cross section follow different
// grades here. Let the final slab disappear into the existing paving.
function westLink(m){
  let a,b;
  const lower=([x,y,z])=>[x,y-.253,z];
  // Distance from the stair hall, offset north, south and north levels.
  for(const [d,u,l,h] of [[8.579,0,4.706,4.706],[9.051,.073,4.762,4.638],
    [10.081,.317,4.699,4.552],[11.15,.56,4.625,4.481],[11.998,.738,4.447,4.352]]){
    const c=[u-.927,l-floor,-d],e=[u+.927,h-floor,-d];
    if(a){
      m.quad(a,b,e,c,0xb7ad9f,PAVING);
      m.quad(lower(c),lower(a),a,c,0x958875,CUT_STONE);
      m.quad(lower(b),lower(e),e,b,0x958875,CUT_STONE)
    }
    a=c;b=e
  }
}

function westStair(m,w,x,z,face){
  if(!m.buildingLod)rails(m,x,z);
  // Inside the existing westStair landing in landmark-floor.js, six
  // short treads meet three deeper ones on the gentler upper grade.
  // All nine risers are equal. Set the tops above the high edge of the
  // ground triangles and allow for the projecting tread caps up close.
  m.at(x,floor,z,angle-PI*.5);
  const cap=m.buildingLod?0:.054;
  steps(m,0,1.372-cap,-6.899,7.116,6,1.722,.948,false,0xc5b8a7);
  steps(m,0,1.846-cap,-8.573,7.116,3,1.674,.474,false,0xc5b8a7);
  if(!m.buildingLod)westLink(m);
  m.at(x,floor,z,angle+PI*.5);
  for(const s of signs){
    pipe(m,s*4.101,face+.023,9.404,.411);
    if(!m.buildingLod)shrubs(m,w,s*4.847,face+.94,1.361,3,.623,912+s)
  }
  m.box(0,.197,face+.786,7.27,.431,1.552,0xc1ae97,PAVING,1.112);
}

function stairHall(m,w){
  const {x,z}=roomPoint(-18.514,-34.568);
  const face=width;
  if(m.buildingLod!==2)westStair(m,w,x,z,face);
  m.at(x,floor,z,angle+PI*.5);
  if(!m.buildingLod){
    ledge(m,-2.137,1.173,face,2.061,.134,.149,stone,CUT_STONE,true);
    ledge(m,-2.137,2.711,face,2.041,.157,.105,stone,CUT_STONE,true)
  }
  // At the present landing a pair of low sashes faces Alumni Park to
  // the north of flush bronze doors. The four 1991 pairs are gone.
  westExit(m,face);
  course(m,-length,length,4.231,9.965,face,signs.map(s=>({
    x:s*2.137,y:5.243,w:1.436,h:2.261,round:true,kind:'tower',rows:2,cols:1
  })));
  stepGable(m,face,length);
  stairEnds(m,x,z)
}

export function redGym(m,b,w,lod=m.buildingLod??0){
  m.buildingLod=lod;
  // Emit the projecting wings before the concealed drum and long hall.
  headhouse(m,w);
  stairHall(m,w);
  towers(m);
  hall(m,w);
  m.at()
}
