// UW ground views show standing seams, a vented cap, diamond rails,
// curved braces and a timber soffit. Dimensions estimated from the roof.
// https://lsmagazine.wisc.edu/app/uploads/2024/04/botany-gardens.jpg
// https://news.wisc.edu/content/uploads/2021/03/17Botany_Garden_winter21_0514-1600x0-c-default.jpg
import {gazeboPosts,opening} from './botany-site.js';
import {OAK,ENAMEL,PAVING,LOUVRES} from './landmark-surfaces.js';

const iron=0x322629,roof=0x89415a;
function trim(m,a,lod,open){
  const bar=(x,y,u,v,r=.015)=>m.tube([x,y,0],[u,v,0],r,r,iron,4,0,1,false);
  if(!open){
    bar(0,.12,a,.12,.026);
    bar(0,1,a,1,.035);
    bar(0,.78,a,.78);
    const step=a/12;
    for(let i=0;i<12;i++){
      const x=step*i;
      if(i)bar(x,.12,x,.78);
      if(!lod){
        bar(x,.78,x+step,1);
        bar(x,1,x+step,.78)
      }
    }
  }
  if(lod)return;
  bar(0,2.38,a,2.38);
  for(let i=0;i<16;i++)bar(i*a/16,2.38+(i%2)*.16,(i+1)*a/16,2.54-(i%2)*.16);
  for(const sign of [-1,1]){
    const edge=sign===1?0:a;
    for(let j=0;j<8;j++){
      const t=j*Math.PI/16,T=t+Math.PI/16;
      bar(edge+sign*.74*(1-Math.cos(t)),1.64+.74*Math.sin(t),
        edge+sign*.74*(1-Math.cos(T)),1.64+.74*Math.sin(T),.025)
    }
  }
}

export function gazebo(m,b,lod){
  const posts=gazeboPosts(b),y=b[3]+.16;
  const eave=(p,f,h)=>[b.x+f*(p[0]-b.x),y+h,b.z+f*(p[1]-b.z)];
  m.flat(b[6],y,0xbfac91,PAVING,1.28);
  for(let i=0;i<posts.length;i++){
    const p=posts[i],q=posts[(i+1)%posts.length],[x,z]=p;
    const band=(f,h,g,H,color,tile=ENAMEL)=>
      m.quad(eave(p,f,h),eave(q,f,h),eave(q,g,H),eave(p,g,H),color,tile);
    band(1,0,1,-.52,0x968a79,PAVING);
    band(1.17,2.78,1.17,2.62,iron);
    band(.66,3.08,1.17,2.78,roof);
    band(.135,3.88,.66,3.08,roof);
    band(.135,4.19,.135,3.88,iron,LOUVRES);
    m.tri(eave(q,.17,4.19),eave(p,.17,4.19),[b.x,y+4.78,b.z],roof,ENAMEL);
    m.tri(eave(p,1.17,2.62),eave(q,1.17,2.62),[b.x,y+3.64,b.z],0x9e7150,OAK);
    m.box(x,y+1.35,z,.157,2.7,.157,iron,ENAMEL);
    if(lod>1)continue;
    for(let j=0;j<(lod?1:3);j++){
      const t=[x+(q[0]-x)*j/3,z+(q[1]-z)*j/3];
      m.tube(eave(t,1.17,2.78),eave(t,.66,3.08),.019,.019,iron,4,0,1,false);
      m.tube(eave(t,.66,3.08),eave(t,.135,3.88),.019,.019,iron,4)
    }
    const a=Math.hypot(q[0]-x,q[1]-z);
    m.at(x,y,z,Math.atan2(q[1]-z,q[0]-x));
    m.box(a/2,2.59,0,a,.11,.153,iron,ENAMEL);
    trim(m,a,lod,opening(i));
    if(i===0||i===3){
      for(let j=0;j<4;j++)m.box(a/2,.454,.16+j*.109,1.82,.066,.099,0x775440,OAK);
      for(const u of [-.68,.68])m.box(a/2+u,.21,.32,.073,.42,.36,iron,ENAMEL)
    }
    m.at()
  }
}
