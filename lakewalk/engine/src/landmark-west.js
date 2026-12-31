// The West Johnson Street facade and the curving two-storey terrace are
// separate wings of Union South. Roof extents are based on the 3DEP survey.
// https://union.wisc.edu/visit/union-south
// https://www.workshoparchitects.com/project/university-of-wisconsin-madison
import {capitals,ENAMEL,IRON_SASH,PAVING,MILK_GLASS} from './landmark-surfaces.js';
import {facade,southSkyline} from './union-south-roof.js';
import {entranceCorner,field,panes,southDoors,railing,underside} from './union-south-entrance.js';
export {boathouse} from './porter-boathouse.js';

const floor=4.842,top=9.391,metal=0x4b4140,stone=0xe7d6ba;
const glazing=0xe8e2d3,brick=0xdeb49a;
const upperReturn=[
  -614.3,576.6,-614.21,608.113,-614.794,630.944,-638.584,630.937,
  -638.953,619.16,-641.411,604.18,-645.564,595.364,-649.145,588.394,
  -659.616,579.415,-666.793,575.724,-674.529,574.159,-686.18,575.654,
  -695.83,574.831,-706.264,574.514,-706.287,562.753,-714.204,562.017,
  -714.63,535.329,-706.5,534.8,-706.7,514.7
];

function colonnade(m,length,lod){
  // At the west end the street and the building meet at an acute angle.
  const span=length-.953,n=11,unit=span/n,z=lod===2?0:-1.462;
  m.quad([span,-.91,z],[length,-.91,0],[length,top,0],[span,top,z],stone,9,.687,3.05);
  if(lod===2){
    m.panel(span/2,4.337,0,span,10.09,stone,18,n,2);
    m.panel(span/2,floor,0.106,span,.822,metal);
    return;
  }
  underside(m,-.06,span+.053,z-.254,.857,8.891,.5);
  underside(m,-.03,span+.043,z-.117,.367,4.271,.512);
  m.box(0,4.12,z/2,.161,9.89,-z,stone,9,3.23);
  // The face is recessed into the footprint. Each landing ends at the
  // line of piers and steps down with the surveyed sidewalk to the west.
  const levels=[[0,4,.218],[4,5,.139],[5,9,.027],[9,n,-.036]];
  for(const [start,end,h] of levels)
    m.box((start+end)*unit/2,h-.187,z/2,(end-start)*unit,.374,-z,0xcec2af,10,2.119,true);
  let previousGlass=false;
  for(let i=0;i<n;i++){
    const l=i*unit,r=l+unit,x=l+unit*.5;
    const entrance=i===4||i===9,landing=levels.find(level=>i<level[1])[2];
    field(m,l,r,-.829,entrance?landing:.51,z,stone,9,2.46);
    if(entrance){
      southDoors(m,l+.551,r-.552,z,6,landing);
      panes(m,l,r,landing+2.455,4.29,z,3,3.589);
      for(const k of [l+.254,r-.254])m.panel(k,landing+1.2275,z,.561,2.455,0x59463b,ENAMEL)
    }else{
      panes(m,l,r,.513,4.296,z,4,3.256,glazing,undefined,previousGlass)
    }
    previousGlass=!entrance;
    m.panel(x,6.791,z,unit,4.193,0xf0ebe5,IRON_SASH,4,2);
    m.box(x,5.177,.038,unit,.823,.208,metal,ENAMEL);
    railing(m,l+.504,r-.504,.082,5.571,4,true);
    if(!lod){
      for(const h of [4.841,5.188,5.518])m.panel(x,h,.155,unit,.024,0x85684f,ENAMEL);
      m.box(x,4.231,-.648,.161,.057,.164,0xe9c994,MILK_GLASS)
    }
  }
  for(let j=0;j<=n;j++){
    const x=Math.max(.517,Math.min(span-.516,j*unit)),w=j%3?1.013:1.157;
    // The cut-stone piers finish under the copper-colored fascia.
    m.box(x,3.942,-.394,w,9.951,.953,0xf2dbc2,9,2.874);
    if(lod===0){
      m.box(x,8.482,-.413,w+.061,.797,.987,0xaa8261,ENAMEL);
      m.box(x,.234,-.364,w+.038,.883,.963,stone,PAVING,1.39);
      m.box(x,6.918,.102,.182,.479,.069,0x9e8260,ENAMEL);
      m.panel(x,6.918,.147,.103,.356,0xf6daaa,MILK_GLASS);
    }
  }
}

// The brick garden walls in the notch between the corner and the loggia
// carry the low window of the shop, set beneath unbroken stone.
function shop(m,p,y,lod){
  for(let i=1;i<4;i++){
    const span=facade(m,p,i,y);
    field(m,0,span,-.913,.593,0,stone,9,2.794);
    field(m,0,span,.593,top,0,0xdecfb2,PAVING,1.519);
    if(i===2&&lod<2){
      panes(m,.204,span-.197,.661,4.271,.051,3,3.532,0xf8d8a6);
      m.box(span*.5,.611,.052,span-.231,.128,.168,stone);
      if(lod===0)m.box(span*.5,4.434,.169,span-.201,.187,.362,metal,ENAMEL)
    }
  }
}

function hotelDoor(m,x,w,y){
  const left=x-w*.5,right=x+w*.5,b=y+.06,t=4.189,z=-.159;
  field(m,left,right,-1.61,b,0,stone,9,2.74);
  field(m,left,right,t,floor,0,brick,7,1.125);
  m.quad([left,b,0],[left,b,z],[left,t,z],[left,t,0],stone,PAVING,1,4);
  m.quad([right,b,z],[right,b,0],[right,t,0],[right,t,z],stone,PAVING,1,4);
  m.quad([left,t,z],[right,t,z],[right,t,0],[left,t,0],metal,ENAMEL);
  m.quad([left,b,0],[right,b,0],[right,b,z],[left,b,z],metal,ENAMEL);
  southDoors(m,left,right,z,3,b);
  const low=b+2.411;
  m.panel(x,(t+low)*.5,z,w,t-low,glazing,IRON_SASH,3,1);
}

function frontage(m,span,edge,lod){
  const n=Math.max(1,Math.round(span/5.376)),unit=span/n;
  const pavement=edge===7?-.074:edge===8?.206:-.417;
  if(lod===2){
    field(m,0,span,-1.61,pavement+.437,0,stone,9,2.877);
    m.panel(span/2,(floor+pavement+.437)*.5,0,span,floor-pavement-.437,0xf3e0c6,18,n,1);
    return;
  }
  const wall=(l,r)=>{
    field(m,l,r,-1.61,pavement+.437,0,stone,9,2.877);
    field(m,l,r,pavement+.437,floor,0,brick,7,1.125)
  };
  let start=0;
  for(let j=0;j<n;j++){
    const l=j*unit,r=l+unit,x=(l+r)*.5;
    const door=(edge===7&&(j===n-1||j===Math.floor(n*.5)))||
      (edge===8&&(j===1||j===n-2))||(edge===22&&j===4);
    const w=door?3.416:unit*.813;
    if(door){
      wall(start,x-w*.5);
      const y=edge===7?.018:edge===8?(j===1?.109:.294):-.538;
      hotelDoor(m,x,w,y);
      start=x+w*.5;
      if(lod===0)underside(m,l+.244,r-.244,-.268,1.944,4.107,.249);
    }else if(unit>2.56&&!(edge===22&&j%4===0)){
      if(!lod&&edge===7&&j>n-4)
        panes(m,x-w/2,x+w/2,pavement+.511,floor-.461,.047,3,3.29,0xefe5d7);
      else m.panel(x,2.512,.077,w,3.543,0xe0dad0,IRON_SASH,3,2);
      if(!lod){
        m.box(x,pavement+.498,.055,w+.16,.129,.187,stone,ENAMEL);
        m.box(x,4.337,.061,w+.093,.113,.158,metal,ENAMEL)
      }
    }
    if(!lod)m.box(l+.116,2.134,.027,.226,5.336,.192,0xd5be9c,9,2.627)
  }
  wall(start,span);
  m.box(span/2,floor-.117,.265,span+.021,.233,.622,metal,ENAMEL)
}

function stepside(m,span,i,lod){
  if(i===6){
    // The narrow second entrance to Orchard has its own low canopy.
    const a=.584,b=span-.182;
    for(const [l,r] of [[0,a],[b,span]])field(m,l,r,-.866,floor,0,stone,9,2.518);
    hotelDoor(m,(a+b)*.5,b-a,.021);
    underside(m,-.771,span+.427,-1.73,1.824,4.415,.422);
    if(!lod){
      m.box(.232,1.823,-.089,.612,5.181,.492,0xf6dabc,9,2.398);
      m.box(.197,4.248,.439,.06,.071,1.092,metal,ENAMEL);
      m.panel(.124,3.359,.982,.812,1.771,0xa82021);
      m.tri([-.282,2.473,.982],[.124,2.271,.982],[.53,2.473,.982],0xa82021);
      capitals(m,'HOTEL',.123,3.947,1.01,.653,.115,0xfff6df);
      capitals(m,'W',.123,3.372,1.01,.418,.437,0xfff6df);
      m.box(2.132,4.384,.952,.19,.062,.194,0xffe2a3,MILK_GLASS)
    }
    return
  }
  const plaza=i>=11&&i<=17;
  const n=Math.max(1,Math.round(span/1.911));
  if(plaza){
    if(lod===2){
      m.panel(span*.5,1.883,0,span,floor+1.076,0xefe6d7,IRON_SASH,n,2);
      return
    }
    field(m,0,span,-1.326,floor,0,0xc6b094,9,3.439);
    m.panel(span/2,2.575,.047,span-.139,3.861,0xdedccf,IRON_SASH,n,2);
    // Above the high side of the courtyard the overhang follows the steps.
    const ledge=i===16||i===17?floor+.453:floor;
    if(ledge>floor)m.panel(span/2,(ledge+floor)/2,0,span,ledge-floor,metal,ENAMEL);
    m.box(span/2,ledge-.184,.39,span+.237,.369,.903,metal,ENAMEL);
    railing(m,0,span,.747,ledge,n,true);
    if(lod===0){
      m.box(span/2,ledge-.038,.836,span+.175,.081,.133,stone,ENAMEL);
      m.box(.11,1.899,.041,.206,5.228,.168,0x615955,ENAMEL);
      m.box(span/2,ledge-.399,.469,.178,.052,.198,0xffe9c9,MILK_GLASS);
    }
  }else{
    field(m,0,span,-1.254,floor,0,0xe3bf9c,9,3.03);
    if(span>3.232)m.panel(span/2,2.966,.057,span-.743,2.413,0xe2d8c4,IRON_SASH,n,2)
  }
}

function second(m,p,y,lod){
  for(let i=0;i<upperReturn.length/2-1;i++){
    const span=facade(m,upperReturn,i,y);
    const orchard=i<3;
    const gallery=i>=5&&i<11;
    const count=Math.max(1,Math.round(span/3.218));
    field(m,0,span,floor-.051,top,0,orchard?stone:0xf0dab9,9,2.469);
    if(gallery){
      m.panel(span/2,6.996,.076,span-.036,3.751,0xe4e3dd,IRON_SASH,count*2,2);
      if(!lod)m.box(.022,7.18,.101,.163,4.161,.217,metal,ENAMEL);
    }else if(span>2.451){
      m.panel(span/2,7.287,.044,span-.541,2.623,0xd9dbde,IRON_SASH,count*2,2);
      if(!lod)for(let j=1;j<count;j++)m.box(j*span/count,7.331,.076,.219,2.849,.161,stone,9,2.217)
    }
    if(lod<2)m.box(span/2,top-.138,.303,span+.29,.274,.879,metal,ENAMEL)
  }
  // Broad roofs step down behind the plaza, following the surveyed curve.
  m.at();
  const secondRing=p.slice(0,12).concat(upperReturn.slice(0,-2));
  m.flat([secondRing],y+top-.004,0x958f86,10,4.69);
  m.flat([p.slice(12)],y+floor-.014,0xafa89b,10,4.46);
  m.at()
}

export function southUnion(m,b,w,lod){
  const p=b[6][0],y=b[3];
  colonnade(m,facade(m,p,0,y),lod);
  shop(m,p,y,lod);
  entranceCorner(m,p,y,lod);
  for(let i=6;i<p.length/2;i++){
    const span=facade(m,p,i,y);
    if(i===7||i===8||i===22)frontage(m,span,i,lod);
    else stepside(m,span,i,lod);
  }
  second(m,p,y,lod);
  southSkyline(m,y,lod)
}
