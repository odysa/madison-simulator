import {basin,surface,bridgeX,bridgeZ,turn,plank,halfSpan} from './botany-site.js';
import {GARDEN_POND,OAK,CUT_STONE} from './landmark-surfaces.js';
import {random,contains} from './geo.js';
import {clump} from './english-garden.js';

export function botanyPool(m,w,lod){
  m.flat([basin],surface,0x294641,GARDEN_POND);
  const r=random(432707852),plants=random(1952);
  // The OSM line crosses the inlet. Leave a gap in the rocks for
  // the planks on both sides of the narrow channel.
  for(let i=0,j=basin.length-2;i<basin.length;j=i,i+=2){
    const x=basin[j],z=basin[j+1],dx=basin[i]-x,dz=basin[i+1]-z;
    const n=Math.ceil(Math.hypot(dx,dz)/(lod?.81:.45));
    for(let k=0;k<n;k++){
      const u=x+dx*k/n,v=z+dz*k/n;
      if(Math.abs((v-bridgeZ)*Math.cos(turn)-(u-bridgeX)*Math.sin(turn))<1.33)continue;
      const size=(lod?.51:.29)+r()*.28;
      const ground=w.altitude(u,v),height=Math.max(.29,ground-surface+.19);
      m.oval(u,surface-.14,v,size,height+.27*r(),size*(.59+.55*r()),
        [0xb2a18c,0x897b70,0x928579,0xb7ae9f][Math.floor(r()*4)],lod?5:7,lod?2:4,CUT_STONE);
      if(lod>1)continue;
      const len=Math.hypot(dx,dz);
      for(let j=0;j<2;j++){
        const d=.38+plants()*1.19;
        const X=u+d*dz/len,Z=v-d*dx/len;
        if(contains(basin,X,Z)||w.roadway(X,Z)||Math.hypot(X+343.1,Z-365.85)<3.13)continue;
        const h=.47+plants()*.83;
        clump(m,X,w.altitude(X,Z)-.09,Z,h,0xd4dbab,j?41:75,plants,lod?2:3)
      }
    }
  }
  // Clusters of floating leaves stay close to the sheltered banks.
  if(!lod)for(const [x,z] of [[-337,365],[-332.8,368.5],[-334.9,377.1],[-332.4,379]]){
    for(let i=0;i<18;i++){
      const a=i*2.39996,d=Math.sqrt(i)*.228;
      const X=x+d*Math.cos(a),Z=z+d*Math.sin(a);
      const size=.115+plants()*.108;
      m.cyl(X,surface+.014+i*.0008,Z,size,.012,i%2?0x799449:0x5f833a,8)
    }
  }
  m.at(bridgeX,0,bridgeZ,turn);
  const count=lod?10:28,step=2*halfSpan/count;
  for(let i=0;i<count;i++){
    const x=-halfSpan+(i+.5)*step;
    m.box(x,plank(x)-.063,0,step-.004,.126,2.3,i%3?0x97613b:0xa1724d,OAK,1.5)
  }
  for(const side of [-1,1]){
    // Sloped abutments meet the existing grade on both landings.
    const a=side*halfSpan,x=a+side*2.6,y=plank(a)-.012;
    const end=y-.155*2.6;
    m.quad([a,y,side*1.15],[x,end,side*1.15],[x,end,-side*1.15],[a,y,-side*1.15],
      0xa99b84,CUT_STONE);
    for(const edge of [-1.15,1.15]){
      const u=edge*side>0?a:x,v=u===a?x:a;
      const h=u===a?y:end,H=u===a?end:y;
      m.quad([u,h,edge],[u,h-.63,edge],[v,H-.63,edge],[v,H,edge],0x928679,CUT_STONE)
    }
    const z=side*1.09;
    for(let i=0;i<=4;i++){
      const x=(i-2)*halfSpan/2,y=plank(x);
      m.box(x,y+.37,z,.102,1.22,.102,0x55372b,OAK);
      if(!i)continue;
      const a=x-halfSpan/2;
      for(const h of [-.15,.48,.95])
        m.tube([a,plank(a)+h,z],[x,y+h,z],.057,.057,0x68402b,4,OAK)
    }
  }
  m.at()
}
