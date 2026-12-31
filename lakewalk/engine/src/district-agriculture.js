import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,COLUMN,VOLUTE,DENTIL,ROSETTE,IRON_SASH,GLASS,capitals} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {hipRoof,leafDoor} from './landmark-kit.js';
import {streetWindows} from './building-reveals.js';
import {farm,henry,pillared} from './district-climbs.js';
import {agSteps} from './district-steps.js';

// The lettering really does use Roman V in place of both U's.
// See UW's 2016 autumn photographs of the entrance on Henry Mall.
const name='COLLEGE OF AGRICVLTVRE';
const ashlar=0xd5c2a5,cap=0xeee0c5,sill=0xb7a78f,bond=0xe9d8c5;
const metal=0x504738,clay=[1.157,.613,.439],cornice=14.57;

function column(m,x,z,low,lod){
  const top=9.713;
  m.cyl(x,(top+low)*.5,z,.495,top-low,cap,lod===0?16:8,.428,COLUMN,false);
  if(lod===2)return;
  m.box(x,low+.136,z,1.236,.286,1.236,ashlar,CUT_STONE);
  m.box(x,9.552,z,1.452,.269,1.357,cap,CUT_STONE);
  if(lod)return;
  for(const [h,a,b,w] of [[low+.338,.637,.581,.142],[low+.466,.543,.513,.152],
    [8.769,.482,.491,.108],[8.937,.487,.648,.254],[9.294,.651,.644,.191]]){
    m.cyl(x,h,z,a,w,cap,16,b,CUT_STONE,false)
  }
  for(const s of [-1,1]){
    const u=x+.485*s;
    m.tube([u,9.215,z-.442],[u,9.215,z+.504],.248,.262,0xd3b98d,10,COLUMN,1,true);
    m.panel(u,9.217,z+.526,.593,.583,cap,VOLUTE)
  }
  m.panel(x,9.384,z+.647,1.435,.192,ashlar,DENTIL,5)
}

function portico(m,y,lod){
  const g=henry.h-y;
  m.at(farm.x,y,farm.z,farm.a);
  // Recessed entrance, visible between the two middle columns.
  m.panel(0,(cornice+g)*.5,-3.929,13.563,cornice-g+.027,ashlar,CUT_STONE);
  m.panel(0,11.816,-3.822,13.421,3.311,bond,132,5,1);
  leafDoor(m,0,g,-3.818,2.086,2.755,2,metal);
  for(let u of pillared)column(m,u,-.707,g,lod);
  m.box(0,10.421,-1.824,13.553,1.684,4.342,ashlar,CUT_STONE,3.64);
  m.box(0,11.629,-1.784,14.174,.858,4.899,cap,CUT_STONE,4.147);
  m.panel(0,11.497,.685,14.192,.212,sill,DENTIL,27);
  if(lod===2)return;
  m.panel(0,9.873,.363,13.56,.119,sill,CUT_STONE);
  m.panel(0,10.961,.432,13.583,.149,cap,DENTIL,40);
  m.panel(0,11.086,.486,13.673,.139,sill,CUT_STONE);
  m.panel(0,11.727,.716,14.311,.093,metal,ENAMEL);
  m.panel(0,11.984,.823,14.412,.27,ashlar,CUT_STONE);
  capitals(m,name,0,10.427,.393,11.831,.541,0x736349);
  if(lod)return;
  capitals(m,name,-.012,10.451,.398,11.831,.541,0xbba47e);
  for(let j=-10;j<=10;j++)m.panel(.665*j,12.178,.653,.188,.261,cap,ROSETTE);
  m.panel(0,g+4.791,-3.774,2.136,3.611,0xb09b7e,IRON_SASH,3,4);
  m.panel(0,g+3.128,-3.517,2.647,.321,cap,CUT_STONE);
  for(const j of [-1,1]){
    m.box(1.188*j,g+3.426,-3.654,.264,6.883,.357,cap,CUT_STONE);
    m.panel(3.963*j,5.338,-3.831,2.851,7.489,0x7c6a50,CUT_STONE);
    m.panel(3.963*j,5.095,-3.791,2.558,2.626,cap,ROSETTE);
    m.panel(3.963*j,2.574,-3.787,2.418,1.784,0xdeccaf,CUT_STONE);
    m.box(6.46*j,5.242,-3.714,.469,8.984,.44,cap,CUT_STONE);
    m.box(1.693*j,g+2.086,-3.677,.231,.614,.392,metal,ENAMEL);
    m.panel(1.693*j,g+2.091,-3.461,.166,.464,0xffedc9,GLASS)
  }
}

function front(m,d,x,z,a,y,lod){
  const n=Math.max(3,Math.round(d/3.102)),h=11.672;
  m.panel(d/2,-.787,0,d,4.122,ashlar,CUT_STONE);
  if(!lod)for(let i=0;i<n;i++)m.panel((i+.5)*d/n,.032,.054,1.144,1.331,0xb3aaa2,IRON_SASH,2,2);
  if(!lod){
    streetWindows(m,x,z,a,d,y+1.267,y+h,bond,8,0,n,2,2,null);
    m.at(x,y,z,a)
  }else m.panel(d/2,(h+1.267)/2,0,d,h-1.267,bond,132,n,2);
  m.panel(d/2,(h+cornice)/2,0,d,cornice-h,bond,132,n,1);
  if(lod===2)return;
  m.panel(d/2,1.272,.181,d,.326,cap,CUT_STONE);
  m.panel(d/2,11.664,.157,d,.217,sill,CUT_STONE);
  if(!lod){
    for(let i=0;i<n;i++){
      const u=(i+.5)*d/n;
      for(const t of [5.703,10.867,14.123]){
        m.panel(u,t,.127,1.969,.26,cap,CUT_STONE);
        m.panel(u,t-.171,.092,1.854,.089,metal,ENAMEL)
      }
    }
    for(const u of [.232,d-.232]){
      for(let j=0;j<17;j++)m.panel(u,1.782+j*.59,.038,.58+.232*(j%2),.533,
        shade(cap,j%2?.986:.955),CUT_STONE)
    }
  }
}

// Roof levels follow the north cut into the hillside. A small octagonal
// auditorium sits against low wings at the Observatory Drive entrance.
function roof(m,b,lod){
  const y=b[3],p=b[6][0],point=i=>[p[i*2],p[i*2+1]];
  const volume=(ids,t,color)=>{
    const ring=ids.flatMap(i=>Array.isArray(i)?i:point(i));
    m.flat([ring],y+t,color,10,3.5)
  };
  const world=(x,z)=>{
    const a=-.00522,c=Math.cos(a),s=Math.sin(a);
    return [-869.217+x*c-z*s,116.839+x*s+z*c]
  };
  const outer=[world(26.675,1.901),world(35.821,1.901),7,8,9,30,31,32];
  volume([0,1,2,world(26.675,1.901),32,33],5.653,0xa89c81);
  volume([world(35.821,1.901),3,4,5,6,7],5.653,0xa89c81);
  volume([9,10,11,12,13,14,15,16,17,18,19,20,21,22,25,26,27,28,29],cornice-.078,0xad8063);
  const [x,z]=world(31.281,11.803),h=10.684,r=14.365;
  for(let i=0;i<outer.length;i++){
    const pointAt=k=>Array.isArray(k)?k:point(k),[a,c]=pointAt(outer[i]),[d,e]=pointAt(outer[(i+1)%8]);
    if(i===1||i===4||i===7)m.quad([d,5.54+y,e],[a,5.54+y,c],[a,h+y,c],[d,h+y,e],bond,8);
    m.tri([d,h+y,e],[a,h+y,c],[x,y+r,z],clay,TILE_ROOF,2.77,2.811)
  }
  m.cyl(x,y+r-.049,z,1.512,.345,0xb9bec1,8,1.319,CUT_STONE);
  m.at(-869.217,y,116.839,-.00522);
  // Close the high attic over the south end of the auditorium, and
  // tie the north entry pediment into its octagonal roof.
  m.panel(31.256,12.603,22.641,-10.738,4.042,bond,8);
  m.tri([38.214,10.621,1.81],[24.263,10.621,1.81],[31.252,13.284,1.81],cap,CUT_STONE);
  for(const side of [-1,1]){
    const U=31.252+side*7.156,t=side<0?8.891:1.624,q=side<0?1.624:8.891;
    m.quad([U,10.615,t],[31.252,13.356,t],[31.252,13.356,q],[U,10.615,q],clay,TILE_ROOF,2.8,2.454);
    if(!lod)m.tube([U,10.578,1.636],[31.252,13.268,1.636],.178,.178,cap,5)
  }
  hipRoof(m,31.305,cornice,33.178,63.833,22.43,4.671,clay,TILE_ROOF,.817);
  for(const u of [14.044,48.141]){
    m.box(u,18.016,32.692,1.691,6.241,1.509,bond,8,2.1,true);
    m.box(u,21.232,32.692,2.063,.357,1.93,cap,CUT_STONE);
    if(!lod)m.box(u,21.575,32.692,.873,.384,.715,0x8e6f54,8)
  }
  m.at()
}

export function agriculture(m,b,w,lod){
  const [,,,y,,,[p]]=b;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const k=i/2;
    if(k===23||k===24||k===25)continue;
    const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z,d=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
    const north=k<10||k>=31;
    const h=north?(k===3||k===8||k===9||k===31||k===32?10.684:5.651):cornice;
    m.at(x,y,z,a);
    if(!north&&d>12)front(m,d,x,z,a,y,lod);
    else{
      const n=Math.max(1,Math.round(d/2.893));
      m.panel(d/2,(h-2.316)/2,0,d,h+2.316,bond,d>4.272?132:8,n,north&&h<6?1:3);
      if(north&&k===3){
        const g=w.altitude(x+dx/2,z+dz/2)-y;
        leafDoor(m,d/2,g,.105,2.204,2.735,2,metal);
        m.box(d/2,h-.137,.256,d+.302,.258,1.11,cap,CUT_STONE)
      }
    }
    if(lod!==2&&d>1.5){
      m.panel(d/2,h-.186,.212,d,.299,cap,CUT_STONE);
      if(!north)m.panel(d/2,h-.518,.139,d,.268,ashlar,DENTIL,d*3.274)
    }
  }
  m.at();
  roof(m,b,lod);
  portico(m,y,lod);
  agSteps(m,lod)
}
