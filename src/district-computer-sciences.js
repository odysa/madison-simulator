// 1210 W. Dayton. See tests/computer-sciences.md for street views and
// survey sources. All elevations are relative to the campus building base.
import {address} from './street-kit.js';
import {csId,entryStart,entryDepth} from './computer-sciences-site.js';
import {rises} from './district-roofs.js';
import {elevations,plantRoom} from './district-kit.js';
import {face,glazing,doors,blade,belt,shelf,aperture} from './landmark-corridor-kit.js';
import {ENAMEL,CUT_STONE,GLASS,BUFF_BRICK,IRON_SASH,capitals,FAR_BRICK,FAR_WALL} from './landmark-surfaces.js';

const brick=0xc6a798,pier=0xd1c7b8,bronze=0x514338,glass=0xb7b1a0;
const [top,,tower,plant,west]=rises[csId];
const foot=-2.5;

function sign(m,c,y,width,z){
  if(m.buildingLod)return;
  m.box(c,y,z,width,1.01,.09,0x252126,ENAMEL);
  for(let i=0;i<8;i++){
    const p=k=>[c+(k/8-.5)*width,y+.505+.18*Math.sin(k*Math.PI/8),z+.045];
    const left=[p(i)[0],y+.505,z+.045],right=[p(i+1)[0],y+.505,z+.045];
    if(i===0)m.tri(left,right,p(i+1),0x252126,ENAMEL);
    else if(i===7)m.tri(left,right,p(i),0x252126,ENAMEL);
    else m.quad(left,right,p(i+1),p(i),0x252126,ENAMEL)
  }
  m.panel(c,y+.402,z+.051,.232,.253,0xfcf3e2,ENAMEL);
  capitals(m,'W',c,y+.402,z+.055,.177,.168,0xb01126);
  m.panel(c,y-.45,z+.052,width,.079,0xb31931);
  capitals(m,'COMPUTER SCIENCES',c,y+.078,z+.055,width*.88,.176,0xfff8eb);
  address(m,'1210',c-.953,y-.204,z+.055,.087,0xffffff);
  capitals(m,'WEST DAYTON STREET',c+.221,y-.204,z+.055,1.78,.091,0xffffff)
}

// A pair of double doors anchors both the Dayton atrium and the
// recessed entrance under the glass connector facing Union South.
function lobby(m,l,r,floor,d,c){
  face(m,l,r,foot,floor,pier,CUT_STONE,d);
  glazing(m,l,c-1.924,floor,floor+2.45,d,2,1,glass,GLASS);
  glazing(m,c+1.924,r,floor,floor+2.45,d,2,1,glass,GLASS);
  doors(m,c,floor,d,2,bronze,glass);
  belt(m,l,r,floor+2.45,floor+2.66,d+.106,bronze,ENAMEL,d)
}

function racks(m,start,y,d){
  if(m.buildingLod)return;
  const steel=0xa4aab0;
  for(let i=0;i<4;i++){
    const x=start+.62*i;
    const points=[[x,y-.22,d],[x,y+.65,d],[x,y+.77,d+.12],[x,y+.77,d+.58],[x,y+.65,d+.70],[x,y-.22,d+.70]];
    for(let j=1;j<points.length;j++)m.tube(points[j-1],points[j],.024,.024,steel,5,ENAMEL)
  }
}

function dayton(m,a){
  const y=.925;
  lobby(m,0,a,y,0,5.2);
  racks(m,.72,y,4.08);
  racks(m,a-2.66,y,4.08);
  glazing(m,0,a,y+2.66,top-.48,0,6,2,glass,GLASS);
  belt(m,0,a,top-.48,top,.16,pier);
  for(let i=1;i<6;i++){
    const column=i===1||i===5;
    blade(m,i*a/6,column?.32:.061,column?y:3.58,top-.48,column?.18:.067,
      column?pier:bronze,column?CUT_STONE:ENAMEL)
  }
  for(const h of [4.18,7.15,7.87])belt(m,0,a,h,h+.075,.052,bronze,ENAMEL);
  if(!m.buildingLod)capitals(m,'COMPUTER SCIENCES',9.23,2.71,.047,2.34,.115,0xc04133)
}

function orchard(m,a){
  // Loading door, buff brick and horizontal concrete bands at the north end.
  const l=entryStart,d=-entryDepth;
  face(m,0,5,foot,4.3,brick,BUFF_BRICK);
  face(m,5,10,-1.39,3.64,0xb9b8b0,ENAMEL);
  face(m,5,10,foot,-1.39,pier,CUT_STONE);
  face(m,5,10,3.64,4.3,brick,BUFF_BRICK);
  face(m,10,l,foot,4.3,brick,BUFF_BRICK);
  if(!m.buildingLod)for(let i=1;i<=9;i++)face(m,5,10,-1.39+i*.5,-1.36+i*.5,0x837b73,ENAMEL,.037);
  belt(m,0,l,4.3,5.04,.145,pier);
  face(m,0,l,5.04,top,pier,CUT_STONE);
  // Fully glazed bridge. A visitor can walk beneath it up to the doors.
  const cap=2.23;
  const returnWall=a-3.36;
  lobby(m,l,returnWall,-1.36,d,(l+a)*.5);
  glazing(m,l,returnWall,1.3,cap,d,5,1,glass);
  face(m,returnWall,a,foot,cap,pier,CUT_STONE,d);
  for(const x of [l,a]){
    const [front,back]=x===l?[0,d]:[d,0];
    m.quad([x,foot,front],[x,foot,back],[x,cap,back],[x,cap,front],brick,BUFF_BRICK,1,1.25)
  }
  shelf(m,l,a,cap,d,0,bronze,false,ENAMEL);
  belt(m,l,a,cap,cap+.28,.13,pier);
  glazing(m,l,a,cap+.28,8.03,0,5,2,glass,GLASS);
  for(let i=1;i<5;i++)blade(m,l+i*(a-l)/5,.081,cap+.28,8.03,.079,bronze,ENAMEL);
  for(const h of [3.66,5.55,7.19])belt(m,l,a,h,h+.09,.059,bronze,ENAMEL);
  face(m,l,a,8.03,top,pier,CUT_STONE);
  sign(m,a-1.68,.59,2.62,d+.09)
}

// Paired slots in brick above horizontal ribbon windows in the west wing.
function slots(m,a,lo,hi,n){
  if(m.buildingLod===2){
    m.panel(a/2,(lo+hi)/2,0,a,hi-lo,brick,FAR_BRICK,n,1);
    return
  }
  const step=a/n;
  let prev=0;
  for(let j=0;j<n;j++){
    const c=(j+.5)*step;
    face(m,prev,c-.81,lo,hi,brick,BUFF_BRICK);
    aperture(m,c-.81,c+.81,lo,hi,.13,2,1,glass,bronze);
    blade(m,c,.133,lo,hi,.09,pier);
    prev=c+.81
  }
  face(m,prev,a,lo,hi,brick,BUFF_BRICK)
}
function wings(m,a,i){
  const isWest=i>=8;
  if(a<5||i===6){
    face(m,0,a,foot,top,brick,BUFF_BRICK);
    return
  }
  const bays=Math.max(1,Math.round(a/4.75));
  face(m,0,a,foot,3.31,brick,BUFF_BRICK);
  belt(m,0,a,3.31,3.68,.22,pier);
  if(isWest){
    face(m,0,a,3.68,5.48,pier,CUT_STONE);
    aperture(m,.27,a-.27,5.48,6.84,.12,bays*4,1,glass,bronze);
    face(m,0,.27,5.48,6.84,pier,CUT_STONE);
    face(m,a-.27,a,5.48,6.84,pier,CUT_STONE);
    for(let j=0;j<=bays;j++)blade(m,.18+j*(a-.36)/bays,.336,foot,7.06,.271,pier);
  }else slots(m,a,3.68,6.84,bays);
  belt(m,0,a,6.84,7.14,.132,pier);
  slots(m,a,7.14,top-.48,bays);
  belt(m,0,a,top-.48,top,.114,pier);
  if(i===5)sign(m,4.1,2.37,3.62,.092)
}

function towerSide(m,a,i){
  const [lo,hi,levels]=tower;
  const n=i===0||i===2?1:Math.round(a/6.3),pitch=a/n;
  if(m.buildingLod===2){
    m.panel(a/2,(lo+hi)/2,0,a,hi-lo,pier,FAR_WALL,n,levels);
    return
  }
  const h=(hi-lo)/levels;
  for(let j=0;j<n;j++){
    const l=j*pitch,r=l+pitch,x=l+(i===0||i===2?pitch*.47:.42);
    const end=r-(i===0||i===2?.95:.42);
    face(m,l,x,lo,hi,pier,CUT_STONE);
    face(m,end,r,lo,hi,pier,CUT_STONE);
    for(let k=0;k<levels;k++){
      const bottom=lo+h*k;
      face(m,x,end,bottom,bottom+1.31,pier,CUT_STONE);
      aperture(m,x,end,bottom+1.31,bottom+2.58,.23,4,1,0x9da9ad,pier,IRON_SASH);
      face(m,x,end,bottom+2.58,bottom+h,pier,CUT_STONE)
    }
  }
}
export function computerSciences(m,b,w,lod){
  const y=b[3],outline=b[6][0];
  elevations(m,outline,y,(a,i)=>{
    if(i===0)orchard(m,a);
    else if(i===7)dayton(m,a);
    else if(i===12)face(m,0,a,2.23,top,pier,CUT_STONE);
    else wings(m,a,i)
  });
  m.flat([outline],y+top,0xb7b5ab,10,4);
  elevations(m,tower[4],y,(a,i)=>towerSide(m,a,i));
  m.flat([tower[4]],y+tower[1],0xb7b5ab,10,4);
  plantRoom(m,plant[4],y+plant[0],y+plant[1],lod);
  for(const p of west.slice(4))elevations(m,p,y,a=>{
    if(a>6)slots(m,a,west[0],west[1]-.44,Math.round(a/4.75));
    else face(m,0,a,west[0],west[1]-.44,brick,BUFF_BRICK);
    belt(m,0,a,west[1]-.44,west[1],.127,pier)
  });
  m.flat(west.slice(4),y+west[1],0xb7b5ab,10,4)
}
