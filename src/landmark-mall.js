import {PI,TAU} from './geo.js';
import {hagenah} from './hagenah-site.js';
import {libraryWest} from './landmark-library-west.js';
import {librarySouth} from './landmark-library.js';
import {IRON_SASH,ENAMEL,GRANITE,PATINA,BRONZE} from './landmark-surfaces.js';
import {upperVolumes} from './library-roof.js';
import {CIVIC_STONE} from './building-masonry.js';

const travertine=0xe2d0b3;

export {historicalSociety} from './landmark-history.js';

export function fountain(m,lod){
  const {x,y,z,radius,water}=hagenah;
  m.at(x,y,z);
  if(lod===2){
    // A single, bevel-free silhouette at skyline scale.
    m.cyl(0,.18,0,radius,.5,0x874e48,13,4.65,GRANITE);
    m.at();return
  }
  const n=lod?32:64;
  const point=(i,r,h)=>[Math.sin(TAU*i/n)*r,h,Math.cos(TAU*i/n)*r];
  // Turn the stepped profile with a bevel and dark mortar joints.
  const rim=lod===0?[[radius,-.16],[radius,.085],[4.859,.107],[4.649,.111],
    [4.649,.399],[4.612,.43],[4.285,.43],[4.285,.15]]:
    [[radius,-.16],[radius,.106],[4.649,.11],[4.649,.43],[4.285,.43],[4.285,.15]];
  for(let i=0;i<n;i++){
    const block=Math.floor(i*16/n),color=[0x884f49,0x824b45,0x90534c,0x804643][block%4];
    // Continuous block coordinates let the shader integrate the thin
    // joints over a pixel instead of drawing subpixel sliver triangles.
    const strip=(u,v,c)=>m.quad(point(i,...u),point(i+1,...u),point(i+1,...v),
      point(i,...v),c,GRANITE-.25,16/n,1,i*16/n);
    for(let k=1;k<rim.length;k++)strip(rim[k-1],rim[k],color);
    // Exposed inner edge of the water is hidden in the granite profile.
    m.tri([0,water,0],point(i,4.29,water),point(i+1,4.29,water),0x798379,hagenah.tile);
    strip([hagenah.apron,.024],[4.85,.028],block%2?0xada299:0xb4a89e);
    strip([hagenah.apron,-.12],[hagenah.apron,.024],0x9c9180);
  }
  const seg=lod?10:12,cast=0x4c4738;
  const profile=[[.232,.21],[.232,.33],[.109,.52],[.32,.576],
    [.349,.614],[.341,.651],[.213,.71],[.078,.732],[.064,.865],[.072,hagenah.nozzle]];
  for(let i=1;i<profile.length;i++){
    const [a,h]=profile[i-1],[b,t]=profile[i];
    m.cyl(0,(h+t)*.5,0,a,t-h,cast,seg,b,i>6?BRONZE:PATINA,false)
  }
  if(!lod)for(let j=0;j<16;j++){
    m.at(x,y,z,TAU*j/16);
    const root=[0,.727,.102],tip=[0,.659,.361],rib=[0,.733,.248];
    for(const side of [-1,1]){
      const edge=[side*.046,.687,.256];
      m.tri(root,edge,rib,0x635840,PATINA);
      m.tri(rib,edge,tip,0x60543d,PATINA)
    }
  }
  m.at()
}

export function library(m,b,w,lod){
  librarySouth(m,b,w,lod);
  libraryWest(m,b,w,lod);
  // The original reading rooms are low. The progressively taller rear
  // stacks follow separate plateaus in the campus 3DEP roof returns.
  m.at();
  const block=(l,r,a,z,base,h,col=travertine)=>{
    const x=(l+r)/2,d=(a+z)/2;
    m.box(x,(h+base)*.5-.041,d,r-l,h-base+.082,z-a,col,CIVIC_STONE);
    m.box(x,h+.039,d,r-l+.227,.139,z-a+.226,0xbab8ad,ENAMEL)
  };
  for(const volume of upperVolumes)block(...volume);
  if(lod<2){
    m.at(137.41,0,182.418,PI/2);
    for(let j=-7;j<=7;j++)m.panel(j*2.778,24.76,.026,.792,1.51,0xc6c6c1,IRON_SASH,2,3);
    m.at(145.33,0,181.709,PI/2);
    for(let j=-2;j<=2;j++)m.panel(j*4.968,31.061,.035,2.116,2.328,0xe0ded4,IRON_SASH,3,3);
    m.at(158.16,0,199.216,PI/2);
    for(const y of [28.643,33.113]){
      m.panel(-1.421,y,.043,26.581,1.649,0x85898a,IRON_SASH,22,2)
    }
  }
  m.at();
  fountain(m,lod)
}
