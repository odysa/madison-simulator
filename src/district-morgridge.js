import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,IRON_SASH,GLASS} from './landmark-surfaces.js';
import {elevations,curtain,blade,soffit,plantRoom,lobbyDoor} from './district-kit.js';
import {morgridgeBase,morgridgePiers} from './district-ground.js';

import {origin,floor as y,thresholds,LEVELS} from './morgridge-place.js';
import {ground,lower,tower,seminar,terrace} from './morgridge-shell.js';

const ring=points=>points.flatMap(([u,v])=>[origin.x+u,origin.z+v]);
const podium=ring(lower),labs=ring(tower),hub=ring(seminar);
const gold=0xe0c397,cap=0xcfc6b8,frame=0x3d4140,stone=0x9e9e9b;
function base(m,l,r,b,lod){
  if(r-l<.03)return;
  m.panel((l+r)*.5,b*.5-.701,0,r-l,b+1.402,stone,CUT_STONE);
  if(!lod){
    m.panel((l+r)*.5,b-.058,.045,r-l,.106,0xbbbcb8,CUT_STONE);
    for(let x=l+1.6;x<r;x+=1.63)m.panel(x,b-.188,.017,.019,.366,0x575650,ENAMEL)
  }
}

function glazing(m,l,r,b,t,lod){
  base(m,l,r,b,lod);
  curtain(m,l,r,b,t,Math.max(1,Math.round((r-l)/1.846)),3,lod,0,[1.084,1.199,1.206])
}
function lobby(m,l,r,x,b,lod){
  const w=5.958,u=x-w*.5,v=x+w*.5;
  glazing(m,l,u,b+.422,6.47,lod);
  glazing(m,v,r,b+.422,6.47,lod);
  base(m,u,v,b+.052,lod);
  lobbyDoor(m,x,b,.034,6,lod,'MORGRIDGE HALL',w/6);
  curtain(m,u,v,b+2.521,6.47,5,3,lod,0,[1.034,1.172,1.129]);
  if(lod)return;
  for(const a of [u-.066,v+.066])blade(m,a,b,6.47,.123,.166,frame,ENAMEL);
  m.box(x,b+3.646,.193,w+.39,.122,.55,frame,ENAMEL)
}

function plinth(m,a,i,lod){
  const index=[13,3,5].indexOf(i);
  if(index>=0){
    const [u,v]=thresholds[index],p=ground[i];
    lobby(m,0,a,Math.hypot(u-p[0],v-p[1]),[0,.84,.74][index],lod)
  }else if(i===7||i===8||i===9){
    m.panel(a/2,2.59,0,a,7.756,0xbcb6aa,CUT_STONE);
    curtain(m,.55,a-.55,1.56,5.87,Math.round(a/2),2,lod,.025)
  }else glazing(m,0,a,(i>=10||!i) ? .55 : 1.27,6.47,lod)
}

function bays(m,a,b,t,n,lod,pier=.47,court=false){
  const w=a/n;
  if(a<1.28){
    m.panel(a*.5,(b+t)*.5,0,a,t-b,gold,CUT_STONE);
    return
  }
  const depth=lod?.007:.274;
  const levels=t-b>6?2:1;
  if(lod===2){
    // Retain the vertical rhythm across the avenue. The northern bays
    // remain fairly large even beyond the full glass shader's range.
    m.panel(a*.5,(b+t)*.5,0,a,t-b,0xf7e5cc,132,n,levels);
    return
  }
  for(let i=0;i<n;i++){
    const l=i*w,pane=court&&i>=Math.round(n*.48)&&i<Math.round(n*.48)+2;
    const fin=pane?.148:Math.min(w*.73,w*pier);
    const dark=court&&i>=n-4;
    const co=shade(gold,.957+.011*((i*11)%8));
    if(lod)m.panel(l+fin/2,(b+t)/2,depth,fin,t-b,co,CUT_STONE);
    else blade(m,l+fin/2,b,t,fin,depth,co,CUT_STONE);
    const x=l+(w+fin)*.5,d=w-fin;
    const color=dark?0xb6c9d1:shade([1.104,1.172,1.242],1-.017*((i*7)%5));
    m.panel(x,(b+t)/2,0,d,t-b,color,IRON_SASH,1,levels);
    if(!lod&&!pane){
      // Closed spandrels alternate with clear panes, in vertical
      // stacks that continue behind the slab-edge trim.
      const high=(t-b)/levels;
      for(let k=0;k<levels;k++){
        m.panel(x,b+k*high+high*.221,.015,d,high*.426,dark?0x747472:0x88898e,ENAMEL);
        m.panel(x,b+k*high+high*.431,.037,d,.087,frame,ENAMEL)
      }
    }
  }
  m.panel(a*.5,t-.084,depth+.039,a+.02,.171,cap,ENAMEL);
  if(!lod){
    m.panel(a*.5,t-.194,depth+.023,a,.043,frame,ENAMEL);
    m.panel(a-.074,(b+t)/2,depth,.151,t-b,gold,CUT_STONE)
  }
}


// The edges of the second and seventh storeys are planted roof decks,
// not lab space. The east end of the tower clears the diagonal doors.
function deck(m,poly,at,lod){
  if(lod===2)return;
  elevations(m,poly,at,(a,i)=>{
    if(i>0&&i<poly.length/2-2)return;
    m.panel(a/2,.58,0,a,1.04,0xcbd2cf,GLASS);
    m.panel(a/2,1.13,.06,a,.055,frame,ENAMEL);
    if(!lod)for(let j=0;j<a;j+=1.8)m.panel(j,.56,.053,.055,1.12,frame,ENAMEL)
  })
}
export function morgridge(m,b,w,lod){
  elevations(m,morgridgeBase,y,(a,i)=>plinth(m,a,i,lod));
  const band=(p,lo,hi,corner)=>{
    soffit(m,p,y+lo,0xab9171);
    elevations(m,p,y,(a,i)=>{
      const prow=corner&&(i===4||i===5);
      if(p===hub&&i>=7)curtain(m,0,a,lo,hi,Math.round(a/1.8),2,lod);
      else bays(m,a,lo,hi,Math.max(1,Math.round(a/(prow?2.84:3.12))),lod,prow?.26:.47,i===2)
    });
    m.flat([p],y+hi,0xb7b7b1,10,4.1)
  };
  band(podium,LEVELS[2],LEVELS[3],false);
  band(labs,LEVELS[3],LEVELS[5],true);
  band(labs,LEVELS[5],LEVELS[7],true);
  band(hub,LEVELS[7],35.35,true);
  for(const [x,z] of morgridgePiers){
    m.at(x,y,z,.922);
    m.box(0,5.6,0,.713,13.3,.729,0xb39b78,CUT_STONE)
  }
  m.at();
  // Triangular glazing above the seven-storey stair, behind the
  // parapet and independent of both mechanical enclosures.
  const top=y+35.35;
  if(lod!==2){
    m.at(origin.x,top,origin.z);
    for(let i=0;i<6;i++){
      const x=16+i*19/6,h=k=>.45+1.4*Math.sin(k*Math.PI/6);
      const a=[x,h(i),23],b=[x,h(i),42],c=[x+19/6,h(i+1),42],d=[x+19/6,h(i+1),23];
      m.quad(a,b,c,d,0xa8c8d8,GLASS,1,5);
      m.quad([x,0,23],a,d,[d[0],0,23],cap,ENAMEL);
      m.quad([c[0],0,42],c,b,[x,0,42],cap,ENAMEL);
      if(!lod){
        m.tube(a,b,.078,.078,cap,5,ENAMEL);
        m.tube(a,c,.061,.061,cap,5,ENAMEL)
      }
    }
    for(const x of [16,35])m.box(x,.22,32.5,.16,.46,19,cap,ENAMEL);
    m.at()
  }
  plantRoom(m,ring([[8,8],[31,8],[31,20],[8,20]]),top,top+2.27,lod,0xaca8a3);
  plantRoom(m,ring([[40,9],[72,9],[72,18],[40,18]]),top,top+2.27,lod);
  deck(m,ring([[0,77.8],[25.3,77.8],[43.4,58.6],[43.4,93],[0,93]]),y+LEVELS[3],lod);
  const garden=ring(terrace);
  m.flat([garden],y+LEVELS[7]+.02,0xc4bda9,10,3);
  soffit(m,garden,y+LEVELS[7]-.23,0xbab8ab);
  elevations(m,garden,y+LEVELS[7],a=>m.panel(a/2,-.105,0,a,.25,cap,ENAMEL));
  deck(m,garden,y+LEVELS[7],lod);
  if(lod===2)return;
  m.at(origin.x,y+LEVELS[7],origin.z);
  for(const u of [5.2,14.8])for(let v=54;v<80;v+=6.25){
    m.box(u,1.82,v,.16,3.64,.16,frame,ENAMEL);
    m.box(u,3.65,v-2,.16,.22,6.3,frame,ENAMEL)
  }
  for(let i=0;i<20;i++)m.box(10,3.84,50+i*1.5,11.6,.14,1.39,0x39495b,ENAMEL);
  m.at(origin.x,y+LEVELS[3],origin.z);
  for(const u of [6,42])for(let i=0;i<3;i++){
    const z=u===6?84:66;
    m.box(u,.32,z+i*3,2,.65,2.98,stone,CUT_STONE);
    m.box(u,.8,z+i*3,1.84,.46,2.9,0x75804a)
  }
  m.at()
}
