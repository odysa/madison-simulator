import {shade} from './mesh.js';
import {steps,limestone} from './landmark-kit.js';
import {GRANITE,capitals,PAVING,BRONZE} from './landmark-surfaces.js';
import {shrubs} from './landmark-planting.js';

const stone=0xc7bbab,cap=0xd3cabe;
const X=-300.52,Z=186.88,Y=31.219,A=-1.423;
const R=3.874,center=.528,limit=1.197;
const curved=(t,d=R,y=0)=>[d*Math.sin(t),y,center-d*Math.cos(t)];
const frame=m=>m.at(X,Y,Z,A);

// Bascom Hill's low, curved exedra wraps the back of the sculpture.
// The quotation faces visitors as they come up the hill. Each stone is
// an annular sector, so the lettering follows the face without stretching.
function seat(m){
  const n=m.buildingLod?10:28;
  const section=(a,b,r,h,k,d,co)=>{
    const p=(side,u,y)=>curved(side?b:a,u,y);
    m.quad(p(0,r,h),p(1,r,h),p(1,r,k),p(0,r,k),co,GRANITE);
    m.quad(p(0,r,k),p(1,r,k),p(1,r+d,k),p(0,r+d,k),shade(co,1.092),GRANITE);
    m.quad(p(1,r+d,h),p(0,r+d,h),p(0,r+d,k),p(1,r+d,k),co,GRANITE)
  };
  for(let j=0;j<n;j++){
    const a=limit*(2*j/n-1),b=a+2*limit/n;
    section(a,b,R-.694,-.048,.238,1.12,stone);
    section(a,b,R-.439,.221,.572,.943,stone);
    section(a,b,R-.511,.548,.694,1.054,cap);
    section(a,b,R,.674,1.392,.569,stone);
    section(a,b,R-.038,1.373,1.449,.681,cap);
    m.quad(curved(a,R+.519,1.259),curved(b,R+.519,1.259),curved(b,R+1.71,1.203),curved(a,R+1.71,1.203),0x655541,6,1,1);
    if(!m.buildingLod){
      m.quad(curved(a,R-.004,.697),curved(a+.002,R-.004,.697),curved(a+.002,R-.004,1.378),curved(a,R-.004,1.378),0x8e806e);
      m.tube(curved(a,R-.533,.625),curved(b,R-.533,.625),.061,.061,cap,6,GRANITE)
    }
  }
  if(m.buildingLod)return;
  const quote='LET US HAVE FAITH THAT RIGHT MAKES MIGHT AND IN THAT FAITH LET US TO THE END DARE TO DO OUR DUTY AS WE UNDERSTAND IT';
  for(let j=0;j<quote.length;j++){
    if(quote[j]===' ')continue;
    const a=(j+.5-quote.length*.5)*2*(limit-.024)/quote.length;
    const p=m.point(...curved(a,R-.018,1.128));
    m.at(p[0],p[1],p[2],A+a);
    capitals(m,quote[j],0,0,.003,.074,.117,0x7d6b57);
    frame(m)
  }
}

export function plaza(m,w){
  frame(m);
  seat(m);
  for(let s of [-1,1]){
    // The bench turns inward at either end. Close the cut faces of the
    // curved stones where they meet the square tablet supports.
    m.box(s*3.514,.111,-.869,.877,.292,1.361,stone,GRANITE);
    m.box(s*3.557,.383,-.921,.696,.422,.933,stone,GRANITE);
    m.box(s*3.556,.627,-.903,.815,.137,1.037,cap,GRANITE);
    m.box(s*3.798,1.027,-.997,.437,.734,.775,stone,GRANITE);
    m.box(s*3.777,1.409,-.996,.413,.089,.825,cap,GRANITE);
    m.box(s*4.842,.635,-.868,2.421,1.507,.903,stone,GRANITE);
    m.box(s*4.842,1.412,-.868,2.476,.074,.971,cap,GRANITE);
    m.box(s*4.838,.112,-.718,2.562,.27,1.546,cap,GRANITE);
    m.box(s*4.838,.986,-.394,.645,.341,.071,0x59402f,BRONZE);
    m.box(s*4.861,.682,-2.438,2.373,1.434,2.499,0x8b7959,PAVING,1.302);
    m.box(s*6.12,.628,-.491,.404,1.563,1.094,stone,GRANITE);
    m.box(s*6.12,1.425,-.491,.533,.095,1.182,cap,GRANITE);
    steps(m,s*9.021,1.241,-4.271,5.449,7,6.388,1.198,false,limestone);
    if(!m.buildingLod){
      for(let j=0;j<8;j++)m.panel(s*4.841,1.081-j*.029,-.356,.483-(j%3)*.026,.009,0xc39b72);
      shrubs(m,w,s*5.211,-2.821,1.555,4,.748,614+s,1.367)
    }
  }
  for(let i=-11;i<=11;i++){
    const a=i*.0993;
    const [x,,z]=curved(a,4.985);
    shrubs(m,w,x,z,.446,1,.79,842+i,1.278)
  }
  frame(m)
}
