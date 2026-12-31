import {random} from './geo.js';
import {origin,floor,angle} from './college-plan.js';

// Observatory Drive climbs above the reading tables on two sides.
// Keep the drop at the foot of the street sharp, instead of draping
// a triangulated road through the glass. The curb profiles are reduced
// from the 2017 terrain returns. Wall finishes and planting are estimates.
const concrete=0xada390,cap=0xb7ad9b,iron=0x454644;
function local(b,x=0,z=0,a=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  b.at(origin.x+c*x-s*z,floor,origin.z+s*x+c*z,angle+a)
}

function rail(b,x,y,X,Y,z,compact){
  const n=Math.ceil((X-x)/1.787);
  for(let i=0;i<n;i++){
    const t=i/n,u=x+t*(X-x),h=y+t*(Y-y);
    b.box(u,h+.563,z,.051,1.122,.051,iron,209);
    if(!compact)b.box(u,h+.151,z,.122,.092,.109,iron,209)
  }
  for(const h of [.443,1.092])
    b.tube([x,y+h,z],[X,Y+h,z],.034,.034,iron,5,209)
}

function wall(b,points,compact){
  let span=0;
  for(let i=1;i<points.length;i++){
    const [x,h]=points[i-1],[u,k]=points[i];
    b.quad([x,-.37,0],[u,-.37,0],[u,k,0],[x,h,0],concrete,214);
    b.quad([x,h,0],[u,k,0],[u,k+.087,0],[x,h+.087,0],cap,202);
    b.quad([x,h+.087,.067],[u,k+.087,.067],[u,k+.087,-2.37],[x,h+.087,-2.37],cap,202);
    b.tube([x,h+.051,.061],[u,k+.051,.061],.045,.045,cap,6,202);
    rail(b,x,h,u,k,-.302,compact);
    const n=Math.round((u-x)/3.41);
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,v=h+(k-h)*j/n;
      b.box(a,v*.5,.026,.067,v,.047,0x8d877c,202);
      b.box(a,1.122,.049,.119,.191,.061,0x746c5d,209);
      b.box(a,1.126,.088,.094,.142,.011,0x463b35,216)
    }
    span+=u-x
  }
  const l=points[0][0];
  b.box(l+span*.5,.216,.106,span,.367,.298,0x706357,202);
  b.box(l+span*.5,.403,.115,span,.038,.348,cap,209)
}

function creepers(b,start,end,compact,seed){
  const r=random(seed),c=[0x923c2a,0x939037,0xcd6822,0xb34934,0x7a7229,0xad4527];
  let u=start+.339;
  while(u<end-.3){
    const h=1.114+r()*1.849,curve=.11+.264*r();
    const n=compact?4:8,phase=r()*6.28;
    let a=u;
    for(let j=0;j<n;j++){
      const t=(j+1)/n,x=u+curve*Math.sin(phase*.377+t*5);
      const y=.351+h*t,z=.302+.115*Math.cos(t*5+phase);
      b.quad([a-.008,y-h/n,z],[a+.008,y-h/n,z],[x+.006,y,z],[x-.006,y,z],0x6b4a2c,209);
      for(let k=0;k<3;k++){
        const s=(j+k)%2?1:-1;
        const g=(compact?.135:.079)+.091*r();
        const dx=(k?.247:.034)*s;
        const X=x+(g*.371+Math.abs(dx)*r())*s;
        const Y=y-.156*r(),Z=z+.094*r();
        const co=c[Math.floor(r()*c.length)];
        b.quad([X-g*.613,Y-g*.393,Z],[X+g*.613,Y-g*.721,Z+.014],
          [X+g*.613,Y+g*.591,Z+.031],[X-g*.613,Y+g*.411,Z+.075],co,215)
      }
      a=x
    }
    u+=.682+r()**2*1.484
  }
}

export function bank(b,compact){
  local(b);
  b.box(-46.601,-.209,43.981,8.041,.391,46.861,0xb7ad9b,200);
  b.box(-30.172,-.099,66.381,40.699,.446,6.032,0xb7ad9b,200);
  // The western windows look across a narrow light well. On the south
  // side the cycle parking has a full-width paved footway underneath it.
  local(b,-50.51,69.303,-Math.PI*.5);
  wall(b,[[0,5.16],[11.3,5.798],[21.9,6.17],[38.1,6.739],[49,7.112]],compact);
  creepers(b,6.94,45.9,compact,77539);
  local(b,-10.128,69.296,Math.PI);
  wall(b,[[0,2.12],[8,2.201],[15,2.959],[24,3.949],[32,4.692],[40.4,5.147]],compact);
  creepers(b,13.119,17.582,compact,1587);
  creepers(b,27.089,39.56,compact,89177);
  local(b);
  for(const x of [-41.79,-35.39,-22.578,-15.97]){
    b.cyl(x,.662,68.867,.046,1.186,iron,7,.048,209);
    b.cyl(x,1.339,68.867,.117,.204,0x635e58,7,.117,209);
    b.cyl(x,1.317,68.867,.126,.118,0xe8dbc4,8,.126,209)
  }
  b.at()
}
