// Original geometry guided by the October 2023 UW aerial of Langdon Street
// and the April 2026 Memorial Library aerial. These are observations, not
// textures. The separate returns follow the measured footprint vertices.
// https://news.wisc.edu/content/uploads/2024/04/Aerial-Memorial-Union-2023-10-22JM-4182.jpg
// https://news.wisc.edu/content/uploads/2026/08/Memorial-Library-Special-Collections-Drone-2026-04-16AD-30.jpg
import {facade,face,belt,blade,recess,glazing} from './landmark-corridor-kit.js';
import {IRON_SASH,PAINTED_SASH,CUT_STONE,ENAMEL,GRANITE,BUFF_BRICK} from './landmark-surfaces.js';
import {CIVIC_STONE} from './building-masonry.js';
import {LIBRARY_EAVE} from './library-roof.js';
import {PI} from './geo.js';
import {pyleEntry,pyleEast,WEST_WING} from './building-pyle.js';

const cream=0xd8cdb8,pale=0xd4cab7,ledge=0xb4a898;
const alloy=0xbab3a9,spandrel=0x95827d,bronze=0x5a5350;
const silver=0xc2c3bb;
const glass=0xd4dcde;


function windows(m,len,b,t,openings,co,material,glaze){
  let start=0;
  for(const [x,width] of openings){
    const l=x-width/2,r=x+width/2;
    face(m,start,l,b,t,co,material);
    glaze(l,r,x,width);
    start=r;
  }
  face(m,start,len,b,t,co,material)
}

// Continuous vertical strips with light steel dividers. Between each pair of
// dark reading room lights a recessed solid panel conceals the floor slab.
function stack(m,l,r,b,t,thin){
  const d=m.buildingLod?0:.267,x=(l+r)/2;
  recess(m,l,r,b,t,d,pale,CIVIC_STONE);
  if(m.buildingLod){
    glazing(m,l,r,b,t,0,thin?1:2,8,0xbec2c1);
    return
  }
  const unit=(t-b)/3;
  for(let i=0;i<3;i++){
    const y=b+i*unit,z=i===2?t:y+unit-1.235;
    glazing(m,l,r,y,z,-d,thin?1:2,3,0xe4e6e7,thin?IRON_SASH:PAINTED_SASH);
    if(i<2)face(m,l,r,z,y+unit,spandrel,ENAMEL,-d+.037);
    face(m,l,r,z-.093,z,bronze,ENAMEL,-d+.081);
    face(m,l,r,y+.098,y+.174,alloy,ENAMEL,-d+.037)
  }
  if(!thin)blade(m,x,.16,b,t,-d+.145,silver,ENAMEL,-d);
  for(const u of [l+.045,r-.045])face(m,u-.045,u+.045,b,t,alloy,ENAMEL,-d+.092);
  belt(m,l-.127,r+.127,b-.122,b,.068,ledge,CUT_STONE)
}

const slits=(x,y)=>[[x,.764],[y,.764]];
const reading=(...us)=>us.map(x=>[x,3.23]);
// Northern returns along Langdon. The two entrances are modeled separately.
const northBays={
  10:slits(5.147,7.42),16:slits(2.31,4.08),17:slits(5.428,7.59),
  14:reading(...Array.from({length:9},(_,i)=>3.027+6.128*i))
};
export function memorialWall(m,b,w,index){
  if(index<10||index>17)return false;
  const {len,foot}=facade(m,b,w,index),top=LIBRARY_EAVE;
  const slots=northBays[index]||[];
  const sill=5.587,head=18.38;
  face(m,0,len,foot,.789,ledge,GRANITE);
  face(m,0,len,.789,1.051,pale,CIVIC_STONE);
  const lights=[];
  for(const [x,d] of slots){
    if(d<1.)lights.push([x,.785]);
    else lights.push([x-.921,1.36],[x+.921,1.36])
  }
  windows(m,len,1.051,4.488,lights,cream,CIVIC_STONE,(l,r)=>{
    const d=m.buildingLod?0:.214;
    recess(m,l,r,1.051,4.488,d,pale,CIVIC_STONE);
    glazing(m,l,r,1.051,4.488,-d,2,3,0xcdd1d1);
    if(!m.buildingLod)face(m,l-.092,r+.092,1.009,1.129,ledge,CUT_STONE,.078)
  });
  face(m,0,len,4.488,sill,cream,CIVIC_STONE);
  windows(m,len,sill,head,slots,cream,CIVIC_STONE,(l,r,x,width)=>stack(m,l,r,sill,head,width<1.));
  face(m,0,len,head,top,cream,CIVIC_STONE);
  if(m.buildingLod!==2){
    belt(m,0,len,sill-.203,sill,.134,ledge);
    face(m,0,len,top-.137,top+.092,silver,ENAMEL,.091)
  }
  m.at();return true
}

const buff=0xd8c5a2;
function conferenceWing(m,index,len,foot,top){
  // Taller window groups span both the lecture level and the clerestory.
  const count=index===18?3:index===16?1:Math.max(1,Math.round(len/7.453));
  const span=index===18?7.081:index===16?8.769:len/count;
  const slots=[];
  for(let j=0;j<count;j++){
    const center=(len-span*count)*.5+(j+.5)*span;
    for(const k of [-1,0,1])slots.push([center+span*k*.281,span*.224]);
  }
  face(m,0,len,foot,1.071,buff,BUFF_BRICK);
  for(const [bottom,head] of [[1.071,5.431],[6.301,13.675]]){
    windows(m,len,bottom,head,slots,buff,BUFF_BRICK,(l,r)=>{
      const d=m.buildingLod?0:.206;
      recess(m,l,r,bottom,head,d,cream,CIVIC_STONE);
      glazing(m,l,r,bottom,head,-d,2,3,glass,IRON_SASH);
      // Only the high band has a clerestory. The mullions and the
      // lower sash are already in the registered glass and recess.
      if(!m.buildingLod&&bottom>5)face(m,l,r,head-1.322,head-1.243,silver,ENAMEL,-.111)
    })
  }
  face(m,0,len,5.431,6.301,cream,CIVIC_STONE);
  face(m,0,len,13.675,top,cream,CIVIC_STONE);
  if(m.buildingLod!==2)belt(m,0,len,5.94,6.108,.086,ledge)
}

export function pyleWall(m,b,w,index){
  const {len,foot}=facade(m,b,w,index);
  const top=index===3||index===4?WEST_WING:b[4];
  if(index===2){pyleEntry(m,w,len,foot,top);m.at();return true}
  if(index===0||index===1||index===21){pyleEast(m,index,len,foot,top);m.at();return true}
  if(index===3){
    face(m,0,len,foot,.857,buff,BUFF_BRICK);
    glazing(m,0,len,.857,4.859,0,11,3,glass,PAINTED_SASH);
    face(m,0,len,4.859,top,buff,BUFF_BRICK)
  }else if(len>7.33&&index!==4)conferenceWing(m,index,len,foot,top);
  else face(m,0,len,foot,top,buff,BUFF_BRICK);
  if(m.buildingLod<2&&len>3.1){
    belt(m,0,len,top-.182,top+.047,.096,alloy,ENAMEL);
    belt(m,0,len,.531,.701,.054,ledge)
  }
  m.at();return true
}


// Eaves estimated from median local 3DEP returns, in metres above the lake.
// The city data's single height averages the stepped roofs together.
export function pyleRoof(m,b){
  const ring=b[6][0].slice(),Y=b[3];
  const x=158.319,z=108.768;
  ring.splice(4,4,x,z);
  m.flat([ring],Y+b[4],0xb4aea4,10,4.31);
  m.flat([[145.8,108.5,144.1,93.4,158.7,91.5,x,z]],Y+WEST_WING,0xb1aba0,10,3.931);
  const stack=(u,v,w,d,h)=>{
    const low=Y+b[4];
    m.box(u,(h+low)*.5-.048,v,w,h-low+.096,d,buff,BUFF_BRICK);
    m.box(u,h+.064,v,w+.233,.136,d+.233,alloy,ENAMEL)
  };
  stack(174.427,70.38,8.295,46.557,20.88);
  stack(174.363,96.686,23.537,7.998,20.92);
  stack(194.912,84.741,14.011,32.147,22.121);
  if(!m.buildingLod){
    m.box(199.413,22.693,73.978,4.581,1.104,7.569,0x928c82,ENAMEL);
    for(let i=-1;i<=1;i++)m.box(176.528,21.416,61.511+i*3.966,2.916,1.008,2.818,0xa39d8b,ENAMEL)
  }
}

// The lakeside glazed hall projects well above the low connector. Keep
// columns on the north footprint, behind the camera's collision radius.
// https://pyle.wisc.edu/wp-content/uploads/2016/11/PYLE-LK-usm-e1480439985788.png
export function waterfrontHall(m,b,w,lod){
  const low=b[3],deck=4.941,top=11.994;
  const ring=b[6][0];
  for(let i=0;i<ring.length/2;i++){
    const {len,foot}=facade(m,b,w,i);
    const h=deck-low;
    if(len<2.67||i===16||i===18){
      face(m,0,len,foot,h,pale,CIVIC_STONE);
      continue
    }
    face(m,0,len,foot,.174,ledge,GRANITE);
    glazing(m,0,len,.174,h-.194,0,Math.max(2,Math.round(len/1.394)),2,glass);
    face(m,0,len,h-.194,h,pale,CIVIC_STONE);
    if(lod===2)continue;
    const n=Math.max(1,Math.round(len/3.796));
    for(let j=0;j<=n;j++)blade(m,j*len/n,.164,.176,h,.085,bronze,ENAMEL);
    belt(m,0,len,h-.192,h+.096,.146,silver,ENAMEL)
  }
  m.at();
  m.flat([ring],deck,0xb4ada1,10,3.43);
  const X=175.165,Z=23.634,A=.011;
  const H=top-deck,W=30.646,D=22.737;
  m.at(X,deck,Z,A);
  m.box(0,H,0,W+.073,.324,D+.053,alloy,ENAMEL);
  m.box(0,H+.959,.67,W-4.746,1.996,D-4.638,0x948e87,CIVIC_STONE);
  for(let k=0;k<4;k++){
    const len=k%2?D:W,z=(k%2?W:D)*.5;
    const n=k%2?5:7;
    m.at(X,deck,Z,A+PI*k*.5);
    if(k===0){
      face(m,-len/2,len/2,0,H,buff,BUFF_BRICK,z);
      continue
    }
    const l=-len*.5,r=len*.5,f=z-2.032;
    const a=k===1?l:l+2.032,b=k===3?r:r-2.032;
    glazing(m,a,b,0,H,f,n*3,3,glass,IRON_SASH);
    face(m,a,b,2.637,3.379,bronze,ENAMEL,f+.045);
    if(lod===2)continue;
    for(let j=0;j<=n;j++){
      const u=l+len*j/n;
      m.box(u,H*.5,z-.226,.234,H,.283,silver,ENAMEL);
      if(j&&j<n)face(m,u-.061,u+.061,0,H,pale,ENAMEL,f+.095);
    }
    belt(m,l,r,H-.349,H,z-.053,alloy,ENAMEL,z-.417);
    if(!lod){
      for(const y of [.165,1.078])m.box(0,y,z-.212,len,.063,.086,silver,ENAMEL);
      for(let j=1;j<n*9;j++){
        const u=l+len*j/(n*9);
        face(m,u-.015,u+.015,.161,1.109,silver,ENAMEL,z-.211)
      }
    }
  }
  m.at()
}
