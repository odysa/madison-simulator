import {ENAMEL,GLASS,CUT_STONE,IRON_SASH,capitals} from './landmark-surfaces.js';
import {elevations,lobbyDoor} from './district-kit.js';

// McArdle's characteristic pale, mottled stone and small, widely spaced
// square lights. The broad east end is windowless. The plant level sits
// along the north half of the roof, leaving a lower rim on Linden Drive.
const stone=[1.071,1.129,1.253],pale=0xe5e0da,grey=0xc8c4bd;
const tower=[-746.52,274.425,-705.1,274.7,-705.2,295.9,-746.61,295.717];
const plant=[-746.52,274.425,-705.1,274.7,-705.163,287.38,-746.58,287.16];
const podium=3.39,roof=33.837,top=37.627;
function pier(m,l,r,b,t){
  // White facing units interspersed with dark flecks and taller
  // grey panels. Carry the same module over the punched windows.
  // UW McArdle Laboratory history, photo McArdle_MC1_perspectiveCX.
  const W=(tower[2]-tower[0])/42,H=(roof-podium)/24;
  m.quad([l,b,0],[r,b,0],[r,t,0],[l,t,0],stone,9.125,
    (r-l)/W,(t-b)/H,l/W,(b-podium)/H)
}
function stack(m,a,lod){
  const cols=14,rows=8,d=a/cols,h=(roof-podium)/rows;
  if(lod)pier(m,0,a,podium,roof);
  for(let j=0;j<rows;j++){
    const u=podium+h*j,v=u+h,b=u+h*.35,t=u+h*.651;
    for(let i=0;i<cols;i++){
      const x=(i+.5)*d,l=x-.549,r=x+.549;
      if(lod){
        m.panel(x,(b+t)/2,.045,r-l,t-b,0x424e60,GLASS);continue
      }
      const deep=-.546;
      pier(m,d*i,l,u,v);pier(m,l,r,u,b);pier(m,l,r,t,v);
      pier(m,r,d*(i+1),u,v);
      m.quad([l,b,0],[l,b,deep],[l,t,deep],[l,t,0],grey,CUT_STONE);
      m.quad([r,b,deep],[r,b,0],[r,t,0],[r,t,deep],grey,CUT_STONE);
      m.quad([l,t,0],[l,t,deep],[r,t,deep],[r,t,0],0x6a6a69,CUT_STONE);
      m.quad([l,b,deep],[l,b,0],[r,b,0],[r,b,deep],pale,CUT_STONE);
      m.panel(x,(b+t)/2,deep,r-l,t-b,0x62676b,IRON_SASH,1,1)
    }
  }
}
function blank(m,a,lo,hi,lod){
  pier(m,0,a,lo,hi)
}
export function mcardle(m,b,w,lod){
  const [,,,y,,,[p]]=b;
  m.flat([p],y+podium,grey,10,3.17);
  elevations(m,p,y,(a,i)=>{
    m.panel(a/2,(podium-1.44)/2,0,a,podium+1.44,pale,CUT_STONE);
    if(i===3||i===1){
      const east=i===1,x=east?9.515:2.25;
      const g=w.altitude(...(east?[-704.91,286.39]:[-750.711,276.65]))-y;
      const length=east?12.74:4.324;
      if(lod===0){
        const u=east?x:x+.866;
        const dark=0x44383a;
        m.panel(u,g+1.404,.028,east?7.898:3.472,2.92,0x848683,IRON_SASH,east?7:3,2);
        m.box(u,g+3.082,.77,length,.555,1.811,dark,ENAMEL);
        capitals(m,'MCARDLE BUILDING',u,g+3.124,1.698,east?3.311:2.541,.15,0xe9e0d1);
        m.box(x-1.161,g+1.117,.148,.152,.233,.097,0x403c39,ENAMEL)
      }
      lobbyDoor(m,x,g,.107,2,lod)
    }else if(i===2)m.panel(a*.7,1.777,.061,a*.339,2.34,0x868a90,IRON_SASH,11,1);
    m.panel(a/2,podium-.212,.109,a,.419,grey,ENAMEL)
  });
  elevations(m,tower,y,(a,i)=>{
    if(i%2)stack(m,a,lod);
    else blank(m,a,podium,roof,lod);
    m.panel(a/2,roof-.118,.047,a,.236,pale,ENAMEL)
  });
  m.flat([tower],y+roof,grey,10,3.15);
  elevations(m,plant,y,a=>{
    const n=Math.max(1,Math.round(a/1.752));
    m.panel(a/2,(roof+top)/2,0,a,top-roof,pale,CUT_STONE);
    if(lod!==2)for(let j=0;j<n;j++){
      const x=a*(j+.5)/n,W=a/n*.673;
      m.panel(x,top-1.886,.035,W,2.838,0xbfb9af,CUT_STONE);
      m.panel(x,top-.557,.046,W,.157,0x656360,ENAMEL);
      if(!lod)m.box(x-W*.5-.123,top-1.854,.063,.238,3.271,.18,pale,CUT_STONE)
    }
    m.panel(a/2,top-.21,.171,a+.309,.454,pale,CUT_STONE)
  });
  m.flat([plant],y+top,0xb6b3a8,10,3.15)
}
