// UW Botany Garden guide, p. 19. Bed extents, plant mixes, gazebo
// finishes and bracing are estimates aligned to the mapped paths.
// https://greenhouse.botany.wisc.edu/Garden-Finalspreadsheet-20170523-print-copy.pdf#page=19
import {basin} from './botany-site.js';
import {botanyPool} from './botany-pool.js';
import {closest,contains,random} from './geo.js';
import {clump} from './english-garden.js';
import {gazebo} from './botany-gazebo.js';

// Each ellipse follows a bank between paths. Retain the open lawn east
// of the plaza. A separate seed for the sprays keeps roots stable at LOD.
const banks=[
  [-366,385,13,2.8,.62],[-342,384,12,2.5,.84],
  [-365,368,8,10,1.15],[-359,372,4.5,5.4,.82],
  [-357,355,7,4.7,1.19],[-347,358,9,4.5,.98],
  [-348,364,1.7,4,1.39],[-378,351,3.6,13,1.36],
  [-351,367,1.4,3,.86],[-339,370,2,1.5,.95],
  [-347,373.7,3.6,2.9,.77],[-344,375.4,2.4,2.2,.62],
  [-338,368,2,3.2,.91],[-341,357,6,3.1,1.2],[-316,377,7,2,.8],[-307,386,14,2.8,1]
];
const foliage=[[41,0xb6c995],[43,0xece7cf],[72,0xf2bc72],[75,0xd5b594],[42,0xf5ddd8]];
export function botanyGarden(m,b,w,lod){
  gazebo(m,b,lod);
  botanyPool(m,w,lod);
  if(lod>1)return;
  border(m,w,lod);
  const r=random(1952),spray=random(1090);
  for(const [cx,cz,rx,rz,scale] of banks){
    const roads=Array.from(w.street.near(cx,cz,Math.max(rx,rz)+2)).filter(a=>closest(a[4],cx,cz).dist<Math.max(rx,rz)+a[1]/2+2);
    for(let i=0;i<rx*rz*2.6;i++){
      const angle=i*2.39996,radius=Math.sqrt(r());
      const x=cx+rx*radius*Math.cos(angle),z=cz+rz*radius*Math.sin(angle);
      const h=scale*(.67+r()*.57)*(1.37-radius*.52);
      if(lod&&i%3||contains(basin,x,z)||Math.hypot(x-b.x,z-b.z)<3.25)continue;
      if(roads.some(a=>closest(a[4],x,z).dist<a[1]/2+.82*h))continue;
      const zone=Math.floor(x/3)+Math.floor(z/4)*2;
      const [tile,tint]=radius<.53?foliage[0]:foliage[Math.abs(zone)%foliage.length];
      clump(m,x,w.altitude(x,z)-.09,z,h*(lod?1.18:1),tint,tile,spray,lod?2:3)
    }
  }
}

// Follow the mapped west loop. Low plants and a stone lip run around
// the inside of its bends, with the taller shrubs behind them.
// https://onwisconsin.uwalumni.com/content/uploads/2024/05/Botany_Garden_autumn16_4953.jpg
function border(m,w,lod){
  const loop=w.street.get(-367,355).find(a=>a[4][0]===-372.8&&a[4][1]===356.7);
  if(!loop)return;
  const p=loop[4],r=random(123),mix=[0xe0b995,0x9e343a,0xffca66,0xe6dbc8];
  for(let i=2;i<p.length;i+=2){
    const a=p[i-2],b=p[i-1],dx=p[i]-a,dz=p[i+1]-b;
    const len=Math.hypot(dx,dz),c=dx/len,s=dz/len;
    const n=Math.ceil(len/(lod?.92:.38));
    for(let j=0;j<n;j++){
      const u=(j+.5)/n,x=a+dx*u-s*1.32,z=b+dz*u+c*1.32;
      const y=w.altitude(x,z);
      m.at(x,y,z,Math.atan2(s,c));
      m.box(0,-.064,0,len/n+.005,.32,.19,0xc7b293,46,.52,true);
      m.at();
      const h=.4+r()*.24;
      clump(m,x-s*.49,w.altitude(x-s*.49,z+c*.49)-.09,z+c*.49,h,0xcdcf8e,41,r,lod?2:3);
      clump(m,x-s*.91,w.altitude(x-s*.91,z+c*.91)-.09,z+c*.91,h*1.5,0xffd69b,75,r,lod?2:3);
      if(lod)continue;
      if(i%8===0&&!j){
        m.cyl(x,y+.21,z,.014,.42,0x64635c,4);
        m.box(x,y+.42,z,.21,.119,.035,0xf8eee2)
      }
      const X=x-s*.31,Z=z+c*.31;
      if(!w.roadway(X,Z))clump(m,X,w.altitude(X,Z)-.09,Z,.45+r()*.16,mix[Math.floor(i/7)%4],72,r,2)
    }
  }
}
