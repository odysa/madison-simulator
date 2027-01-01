import {medicalPavilion,medicalAttic,medicalTower} from './district-medical-center.js';
import {medicalId} from './medical-center-site.js';
import {shade} from './mesh.js';
import {chemistryUpper,chemistryRoof} from './district-chemistry.js';
import {CUT_STONE,ENAMEL,IRON_SASH,LOUVRES} from './landmark-surfaces.js';
import {elevations,blade,plantRoom} from './district-kit.js';
import {dejopeUpper,dejopeRoof} from './district-lakeshore.js';

// Research towers have narrow vertical strips of light, in contrast to
// the broader ribbon windows on the low laboratories. Break their brick
// piers out in relief, and keep the bands behind the fins continuous.
function ribs(m,a,h,levels,lod,id,red){
  const animal=id===37550805,russell=id===37516020;
  const narrow=animal||russell;
  const co=red?0xe9dcd0:0xf7e6da,tile=red?7:8;
  const count=Math.max(1,Math.round(a/(narrow?5.07:3.34)));
  const spacing=a/count,slot=Math.min(1.15,spacing*(narrow?.185:.231));
  if(lod===2)return m.panel(a/2,h/2,0,a,h,co,100+tile*4,count,levels);
  const top=h-.686,pier=spacing-slot;
  if(a<6.4){
    m.panel(a/2,h/2,0,a,h,co,tile)
  }else{
    // One continuous recess per stack of labs. The dark transom
    // carries the same module count in the long view.
    for(let i=0;i<count;i++){
      const x=spacing*i+pier/2,p=x+spacing*.5;
      m.panel(x,top/2,0,pier,top,co,tile);
      m.panel(p,top/2,lod?0:-.168,slot,top,0x8694a3,IRON_SASH,1,levels);
      if(!lod){
        const trim=narrow?0xada49a:0xc2ae96;
        blade(m,p-slot*.5-.13,0,top,.26,narrow?.38:.21,trim,CUT_STONE);
        const L=p-slot/2,R=p+slot/2;
        m.quad([L,0,0],[L,0,-.168],[L,top,-.168],[L,top,0],co,tile);
        m.quad([R,0,-.168],[R,0,0],[R,top,0],[R,top,-.168],co,tile);
        if(narrow)blade(m,x-pier*.5+.196,0,top,.391,.421,trim,CUT_STONE)
      }
    }
    m.panel(a/2,h-.343,lod?0:.041,a,.686,0xcfc5b5,CUT_STONE);
    if(!lod){
      m.panel(a/2,top+.012,.44,a,.111,0x524f49,ENAMEL);
      m.panel(a/2,.17,.039,a,.34,0x918674,ENAMEL)
    }
  }
  if(lod!==2)m.panel(a/2,h-.047,.172,a,.094,0xf1e6cf,ENAMEL)
}

// The east research wing above the single-storey Psychology labs.
function brogden(m,a,h,n,lod){
  const co=0xf0d3bc;
  if(a<8.2){
    m.panel(a/2,h/2,0,a,h,co,8);
    return
  }
  const count=Math.max(2,Math.round(a/3.093)-3),bay=a/(count+3.63);
  const width=bay*.407,step=h/n;
  let prev=0;
  for(let i=0;i<count;i++){
    const x=(i+2.316)*bay,L=x-width/2,R=x+width/2;
    m.panel((prev+L)/2,h*.5,0,L-prev,h,co,8);
    m.panel(x,h*.5,lod?0:-.135,width,h,0x98a8b8,IRON_SASH,1,n);
    for(let j=0;j<n;j++)m.panel(x,(j+.246)*step,.016,width,step*.484,0xd5dbe2,ENAMEL);
    if(!lod){
      m.quad([L,0,0],[L,0,-.135],[L,h,-.135],[L,h,0],co,8);
      m.quad([R,0,-.135],[R,0,0],[R,h,0],[R,h,-.135],co,8)
    }
    prev=R
  }
  m.panel((a+prev)/2,h*.5,0,a-prev,h,co,8);
  m.panel(a/2,h-.337,.034,a,.673,co,8);
  if(!lod)m.box(a/2,h+.081,.246,a+.47,.179,.59,0xc1b8a9,ENAMEL)
}

const wallStyle={
  ochre:[8,1,0xffdec7,3.346],sand:[8,0,0xf3e3cf,3.739],
  cream:[9,1,0xffefd6,3.911],warm:[10,2,0xffe9d7,4.07],
  chalk:[9,0,0xfff9ee,3.323],brick:[7,0,0xf0d7c6,3.476],
  redstrip:[7,2,0xf6e4dc,4.17],strip:[10,2,0xede5d7,4.445],dorm:[8,0,0xffe1ba,3.371]
};

function bay(m,a,h,n,kind,lod){
  const [tile,sash,tint,unit]=wallStyle[kind];
  const count=Math.max(1,Math.round(a/unit));
  m.panel(a*.5,h*.5,0,a,h,tint,100+tile*4+sash,count,n);
  if(lod===2)return;
  if(kind==='dorm'){
    // Dejope. Full-height vertical piers separate groups of dorm rooms.
    m.panel(a/2,.17,.042,a,.34,0xe6d5bb,CUT_STONE);
    m.panel(a/2,h-.173,.172,a+.13,.345,0xe9e7db,ENAMEL);
    for(let j=0;j<=count;j+=4){
      const x=.25+(a-.5)*j/count,w=j===0||j===count?.54:.314;
      if(!lod)blade(m,x,0,h-.264,w,.123,0xe4d5ba,CUT_STONE);
      else m.panel(x,h/2,.136,w,h,0xe4d5ba,CUT_STONE)
    }
  }else if(!lod){
    m.panel(a/2,h-.088,.056,a,.176,0xd2cabc,CUT_STONE);
    m.panel(a/2,h-.212,.044,a,.058,0x686752,ENAMEL);
    if(sash===2)for(let j=1;j<n;j++){
      m.panel(a/2,h*j/n,.083,a,.283,0xb3aba0,CUT_STONE)
    }
  }
}


function frame(m,a,h,n,finish,lod){
  const wide=finish==='steel',grid=finish==='grid',discover=finish==='discover';
  const pitch=grid?5.67:wide?2.24:4.917;
  const cols=Math.max(1,Math.round(a/pitch));
  const tint=wide?0x829fbb:grid?0x8b8a89:0xb9d0cf;
  const trim=grid?0xbcaca0:discover?0xe5dac6:0xd7d8d9;
  if(lod===2)return m.panel(a/2,h/2,0,a,h,wide?0xacb7c4:trim,142,wide?cols:cols*2,n);
  m.panel(a/2,h/2,0,a,h,tint,IRON_SASH,wide?cols:cols*3,n*2);
  for(let j=1;j<=n;j++){
    const w=h/n*(wide?.349:discover?.231:.123);
    m.panel(a/2,h*j/n-w*.5,.037,a,w,trim,ENAMEL)
  }
  if(wide&&a>7.8){
    for(const x of [1.236,a-1.236])m.panel(x,h/2,.094,2.461,h,0xa4a9ae,ENAMEL)
  }else{
    for(let j=0;j<=cols;j++){
      const x=(a-.361)*j/cols+.18;
      if(lod)m.panel(x,h/2,.105,.364,h,trim,ENAMEL);
      else blade(m,x,0,h,.36,.293,trim,discover?CUT_STONE:ENAMEL,.091)
    }
  }
}

export function upperFloors(m,b,rise,lod){
  const [id,,,y]=b;
  let chemistryRows=0;
  for(let i=2;i<rise.length;i++){
    const [low,top,n,kind,...rings]=rise[i];
    const h=top-low;
    if(!n&&rings.length===1){
      // The two outdoor towers are separate from the small plant
      // room behind the front parapet. Reduce its hidden detailing.
      if(id===medicalId&&i>=6)medicalTower(m,rings[0],y+low,h,lod);
      else plantRoom(m,rings[0],y+low,y+top,id===medicalId?Math.min(lod+1,2):lod);
      continue
    }
    for(const p of rings)elevations(m,p,y+low,(a,edge)=>{
      // The north curtainwall at Engineering Hall spans both roof plates.
      if(id===56997838&&i===5&&edge===2)return;
      if(id===medicalId&&i===2&&(edge===57||edge===59||edge===61))
        medicalPavilion(m,a,h,lod,edge!==59);
      else if(id===medicalId&&i===3&&(edge===7||edge===9||edge===11))
        medicalAttic(m,a,h,lod,edge===9);
      else if(kind==='chem')chemistryUpper(m,a,h,n,lod,chemistryRows);
      else if(a<2.06||!n)m.panel(a/2,h/2,0,a,h,0xc9c1b3,10);
      else if(id===107463295&&top===29.86)m.panel(a/2,h/2,0,a,h,0xb8d1df,IRON_SASH,Math.max(1,Math.round(a/1.7)),n*3);
      else if(kind==='rib'||kind==='redrib')ribs(m,a,h,n,lod,id,kind==='redrib');
      else if(id===153063309&&lod<2)brogden(m,a,h,n,lod);
      else if(kind==='plant'){
        m.panel(a/2,h/2,0,a,h,0xd4b291,8);
        if(!lod&&a>7.3)m.panel(a/2,h*.743,.023,a*.787,h*.202,0x665e5b,LOUVRES)
      }else if(kind==='dorm')dejopeUpper(m,a,h,n,edge,lod);
      else if(wallStyle[kind])bay(m,a,h,n,kind,lod);
      else frame(m,a,h,n,kind,lod)
    });
    if(kind==='chem'){
      chemistryRoof(m,rings,y+top,lod,chemistryRows);
      chemistryRows+=n
    }else if(kind==='dorm')dejopeRoof(m,rings,y+top,lod);
    else m.flat(rings,y+top,0xc4c1b9,10,4.13)
  }
  m.at()
}
