import {PI} from './geo.js';
import {hipRoof,gable,arch,archedEntry,plaque,steps,brick} from './landmark-kit.js';
import {sash,sconce} from './landmark-openings.js';
import {CUT_STONE,PAVING} from './landmark-surfaces.js';

const slate=0x999ea6;
const red=0xdcada1;

export {bascom} from './landmark-bascom.js';

function chimney(m,x,y,z,co){
  m.box(x,y+1.2,z,.962,3.89,1.273,co,7,2.055);
  m.box(x,y+3.051,z,1.162,.21,1.47,0xa8806c);
  m.box(x,y+3.291,z,1.06,.12,1.4,0x614a40)
}
export function science(m,b,w,lod){
  const Y=b[3],a=-1.553;
  m.at(-74.7,Y,125,a);
  // Science Hall's steep, slate-clad cross wings and front tower.
  for(const s of [-1,1]){
    const x=s<0?-24.78:23.13;
    hipRoof(m,x,18.785,-19.1,16.01,40.64,7.43,slate,13,.739);
    m.box(x,19.08,.723,15.53,.87,.98,brick,7,2.17);
    gable(m,x,19.52,1.096,9.73,6.96,12.83,red,7,slate);
    sash(m,x,21.384,1.19,4.11,3.827,0xf3d9c3,19);
    for(const side of [-1,1]){
      m.box(x+side*5.15,12.23,1.036,.605,20.2,.584,red,7,2.36);
      m.box(x+side*5.15,22.376,1.036,.811,.202,.774,0x85513a);
      chimney(m,x+side*5.81,22.395,-14.172,red)
    }
    for(let j=0;j<3;j++){
      const y=4.308+j*4.85;
      m.box(x,y,.947,15.21,.191,.367,0xbf9173)
    }
    if(lod<2){
      for(let j=-2;j<=2;j++){
        m.box(x+3.02*j,17.844,1.008,2.183,.172,.408,0xa67153);
        m.box(x+3.02*j,1.108,1.018,2.11,.193,.431,0xb48665)
      }
    }
  }
  hipRoof(m,-1,18.67,-10.183,48.58,13.018,7.13,slate,13,.198);
  m.box(-.877,24.047,-10.832,15.29,12.03,21.69,red,7,2.16);
  hipRoof(m,-.877,29.953,-14.542,15.39,17.882,4.197,slate,13,.93);
  m.box(-.88,15.123,-6.227,14.871,30.47,12.85,red,7,2.17);
  m.box(-.88,29.727,-6.084,15.72,.917,13.43,0x985235);
  m.box(-.88,30.31,-6.084,16.184,.34,13.683,0x684739);
  hipRoof(m,-.88,30.43,-6.121,16.514,14.04,9.636,slate,13,.91);
  for(const s of [-1,1]){
    m.at(-74.7,Y,125,a+s*PI/2);
    const tx=s<0?6.31:-6.31;
    sash(m,tx,23.929,s<0?6.855:8.589,11.97,10.617,0xffefe5,19,3,2);
    m.at(-74.7,Y,125,a);
    const x=-.877+s*6.553;
    m.box(x,14.572,.39,1.38,30.92,1.49,0xd7a28d,7,2.25);
    for(const y of [3.817,9.927,16.698,22.522,29.87])m.box(x,y,.457,1.614,.296,1.673,0xa46042);
    m.box(x,30.479,.413,1.888,.735,1.946,0x87452d);
    m.cyl(x,32.715,.411,1.428,4.281,slate,8,.093,13);
    m.cyl(x,35.137,.411,.057,1.1,0x49463e,6,.012)
  }
  for(let i=-1;i<=1;i++){
    const x=-.877+i*3.645;
    sash(m,x,15.128,.247,3.21,17.652,0xffeedc,19,1,3);
    sash(m,x,26.517,.247,3.25,4.931,0xffeddb,19);
    m.box(x,24.176,.32,2.81,.248,.345,0xc99d7a);
    if(lod===0)arch(m,x,27.249,.241,.924,.213,0xb66c45,11)
  }
  for(const y of [6.39,12.05,17.89,23.81,29.2])m.box(-.877,y,.329,12.38,.187,.31,0xb16f4b);
  archedEntry(m,-.877,.399,.427,4.766,2.678,4,0xbd8664,0x492c20);
  // The slope steepens toward the foot of the tower. Separating the
  // flights keeps the lower steps clear of the grass on the north side.
  m.box(-.877,-.12,.941,6.36,1.059,1.038,0xc7b399,PAVING,1.593);
  steps(m,-.877,.361,1.316,6.35,13,7.286,1.975,true,0xcbb59d);
  m.box(-.877,-1.782,8.842,6.355,.447,.682,0xc3ac93,PAVING,1.593);
  steps(m,-.877,-1.702,9.134,4.94,11,4.698,1.854,true,0xcbb59d);
  if(lod===0)steps(m,-.877,-3.566,13.828,5.07,1,.571,.183,false,0xcbb59d);
  if(lod<2){
    plaque(m,'SCIENCE HALL',-.877,6.24,.442,5.3,.586);
    for(const s of [-1,1]){
      if(lod===0){
        sconce(m,-.877+s*2.962,2.674,.497,1.116);
        m.box(-.877+s*2.841,-1.749,9.113,.726,.823,.609,0xbe9470,CUT_STONE);
        m.box(-.877+s*2.841,-1.267,9.116,.812,.151,.726,0xc9ac8a,CUT_STONE)
      }
      sash(m,-.877+s*4.353,2.52,.26,2.72,4.212,0xf5e0c9,19);
      m.box(-.877+s*4.22,5.44,.445,1.62,.226,.489,0xbd8159)
    }
  }
  m.at()
}

export {redGym} from './landmark-armory.js';
