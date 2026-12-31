import {arc,center,stageRadius,topOfStairs as landing,lowerStart,lowerFlight} from './waterfront.js';
import {PI,TAU,dist,clamp} from './geo.js';
import {shade} from './mesh.js';

const steel=0xd7d8cc,iron=0x383c39,charcoal=0x272627,brass=0x837960;
function rail(b,a,z,r=.023,c=steel,sides=7){b.tube(a,z,r,r,c,sides)}
const glyph={
  U:['090110304149'],W:['0901244149'],C:['4839190801103041'],R:['00093948463505','2540'],
  E:['49090040','0545'],D:['00092948412000'],I:['0949','2920','0040'],
  T:['0949','2920'],N:['00094049'],A:['002940','1333'],S:['483919080615354441301001'],
  G:['48391908011030414424'],O:['011030414839190801']
};
// Straight cut metal letter strokes fixed to the truss.
function letters(b,text,y,h,gap){
  const advance=h*gap,start=-advance*(text.length-1)*.5;
  for(let i=0;i<text.length;i++){
    const paths=glyph[text[i]];
    if(!paths)continue;
    for(const path of paths){
      for(let j=0;j<path.length-2;j+=2){
        const x=start+i*advance;
        const p=j=>[x+(+path[j]-2)*h*.169,y+(+path[j+1])*.111*h,3.632];
        const a=p(j),z=p(j+2),dx=z[0]-a[0],dy=z[1]-a[1],l=Math.hypot(dx,dy);
        if(!l)continue;
        const r=.072*h/l,s=(v,d)=>[v[0]+dy*r*d,v[1]-dx*r*d,v[2]];
        b.quad(s(a,1),s(z,1),s(z,-1),s(a,-1),[1.52,1.5,1.42],0,1,1,0,0,[0,.33,.944]);
      }
    }
  }
}
function lampRig(b,x,y,z,turn){
  b.box(x,y+.02,z,.267,.069,.191,iron);
  rail(b,[x,y+.03,z],[x,y+.224,z],.026,iron);
  const rot=turn*.21;
  const a=[x,y-.11,z-.035],f=[x+rot*.33,y-.27,z+.19];
  b.tube(a,f,.151,.163,charcoal,9,0,1,true);
  b.tube(f,[f[0],f[1]-.013,f[2]+.023],.13,.112,0x526069,9,0,1,true);
  b.oval(f[0],f[1]-.03,f[2]+.035,.082,.056,.031,0xc2c7c1,7,4);
  for(const s of [-1,1]){
    b.box(x+s*.156,y-.072,z+.021,.023,.219,.063,iron);
    rail(b,[x+s*.153,y-.163,z+.031],[x+s*.186,y-.163,z+.031],.032,brass)
  }
  b.box(x,y+.017,z+.021,.347,.035,.073,iron)
}
function stageArch(b){
  const width=5.14,depth=3.51;
  const roof=4.691,peak=5.85;
  const y=x=>peak-(peak-roof)*Math.abs(x)/width;
  for(let side of [-1,1]){
    const x=side*width;
    const end=side*depth;
    // Standing seam green roof with a real ridge, fascia and rafter tails.
    b.quad([0,peak,-depth],[x,roof,-depth],[x,roof,depth],[0,peak,depth],
      0x679382,14,2.83,3.,0,0,[side*.213,.976,0]);
    for(let j=0;j<=16;j++){
      const d=depth*(j/8-1);
      rail(b,[0,peak+.026,d],[x,roof+.026,d],.017,0x446a60,5)
    }
    b.box(x,roof-.035,0,.121,.192,7.146,0x466558);
    b.box(x*.936,roof-.13,0,.14,.243,6.836,steel);
    for(const s of [-1,1]){
      const u=x*.909,d=end*.817*s;
      b.box(u,2.56,d,.179,4.626,.2,steel);
      b.box(u,.769,d,.263,.383,.263,0x777769);
      b.box(u,3.55,d,.251,.09,.238,0xa7aea3);
      for(let j=0;j<9;j++){
        const start=k=>{
          const a=k*PI/18;
          return [u-side*(1.-Math.cos(a)),3.525+Math.sin(a)*1.043,d]
        };
        rail(b,start(j),start(j+1),.043,0xb7b8ad,5)
      }
      rail(b,[u,3.537,d],[u,4.433,d-s*side*.9],.041);
      rail(b,[u,4.535,end],[0,4.535,end],.044,steel);
      rail(b,[0,peak-.06,end],[s*width,roof-.06,end],.088,0x506f61,6);
      rail(b,[0,peak-.21,end],[s*width*.918,roof-.16,end],.034,steel);
      for(let i=0;i<6;i++){
        const a=i*width*.155,c=(i+1)*width*.155;
        rail(b,[s*a,4.56,end],[s*a,y(a)-.16,end],.026,steel,5);
        rail(b,[s*a,4.56,end],[s*c,y(c)-.16,end],.027,0xbac1b6,5)
      }
    }
  }
  for(let i=-6;i<=6;i++){
    let z=i*.512;
    for(const s of [-1,1])rail(b,[0,peak-.14,z],[s*width,roof-.103,z],.08,0x867353,4)
  }
  b.box(0,4.482,3.51,10.22,.137,.128,steel);
  rail(b,[-4.718,4.28,2.7],[4.718,4.28,2.7],.051,iron);
  for(let i=-4;i<=4;i++)lampRig(b,i*.726,4.164,2.706,-i*.21);
  for(let s of [-1,1]){
    const x=3.851*s;
    for(let i=0;i<4;i++){
      b.box(x,4.069-i*.35,2.674,.759,.315,.547,charcoal);
      b.box(x,4.069-i*.35,2.964,.667,.241,.046,0x1b1d20);
      for(let j of [-1,1])b.box(x+j*.352,4.069-i*.35,2.961,.032,.302,.037,iron)
      for(let k=-3;k<=3;k++)b.panel(x,4.069-i*.35+k*.033,2.989,.617,.009,iron);
      b.panel(x,3.974-i*.35,2.992,.084,.031,0x82735e);
      rail(b,[x-.327,4.177-i*.35,2.906],[x-.32,3.909-i*.35,2.906],.011,0x979782,4)
    }
    b.box(4.217*s,1.18,2.931,.723,1.035,.747,0x191d1e);
    for(let k=0;k<3;k++)b.box(4.217*s,.872+.317*k,3.294,.66,.298,.075,iron)
    for(const v of [-1,1]){
      const a=x+v*.248;
      rail(b,[a,4.199,2.591],[a,4.623,2.606],.019,iron);
      rail(b,[a,4.607,2.606],[a,4.607,3.487],.022,iron)
    }
  }
  letters(b,'UW CREDIT UNION',5.124,.166,1.04);
  letters(b,'TERRACE STAGE',4.688,.267,1.39)
}

function stageGear(b){
  // Touring microphone with a tripod foot, mesh head, angled boom and
  // weighted floor monitors. Keep the view across the lake open.
  const x=-.918,z=2.143;
  for(let k=0;k<3;k++){
    const a=TAU*k/3;
    rail(b,[x,.78,z],[x+.327*Math.cos(a),.614,z+.327*Math.sin(a)],.017,iron)
  }
  rail(b,[x,.643,z],[x,1.941,z],.017,iron);
  for(const h of [.801,1.533,1.929])b.cyl(x,h,z,.033,.089,iron,7);
  rail(b,[x-.356,1.766,z+.238],[x+.485,2.148,z-.306],.012,iron);
  rail(b,[x+.465,2.141,z-.29],[x+.524,2.207,z-.419],.027,iron);
  b.oval(x+.539,2.216,z-.451,.042,.04,.051,0xb0b1ae,8,5);
  for(const s of [-1,1]){
    const u=s*2.024;
    b.box(u,.74,2.737,.779,.272,.481,0x242324);
    const p=(side,d,h)=>[u+side*.354,h,d];
    b.quad(p(-1,2.478,.813),p(1,2.478,.813),p(1,2.966,1.029),p(-1,2.966,1.029),0x494846);
    for(const side of [-1,1]){
      b.tri(p(side,2.479,.813),p(side,2.967,.813),p(side,2.967,1.029),0x211f20)
    }
    b.box(u,.906,2.968,.711,.235,.032,iron);
    b.panel(u,.957,2.987,.138,.044,0x958467);
    for(let j=0;j<3;j++)b.ring(u+.141,.614+.017*j,2.129,.226+j*.032,.008,0x272522,15,4,'xz')
  }
  let p=[x,.609,z];
  for(let j=1;j<=15;j++){
    const t=j/15,q=[x+t*3.269,.61,z+.104*Math.sin(12*t)-.09*t];
    rail(b,p,q,.0075,0x292725,4);
    p=q
  }
}

export function pavilion(b,w){
  const angle=.129,ox=26.54,oz=10.483;
  b.at(ox,landing,oz,angle);
  b.box(0,.287,0,10.06,.574,6.59,0xf9efe1,10,2.37);
  b.box(0,.586,0,10.045,.024,6.57,0xf3e5d5,12,2.379);
  b.box(0,.567,3.294,10.11,.069,.115,0xc2b9ab);
  stageArch(b);
  stageGear(b);
  // A pair of low equipment cabinets on the unoccupied stage.
  for(let i of [-1,1]){
    const x=i*3.56;
    b.box(x,1.16,-1.898,.727,1.103,.692,0x373a3d);
    for(let j of [-1,1])b.box(x+j*.347,1.16,-1.556,.021,1.105,.031,0xa4a39b);
    for(let j=0;j<5;j++)b.box(x,1.647-j*.076,-1.541,.604,.054,.022,0x242521)
  }
  for(let s of [-1,1]){
    for(let j=0;j<4;j++){
      const h=(4-j)*.148;
      b.box(s*(5.15+.301*j),h*.5,1.32,.308,h,2.48,0xdad4bf,10,1.69)
    }
    for(let z of [.135,2.49]){
      const x0=s*5,x1=s*6.224;
      rail(b,[x0,.53,z],[x0,1.532,z],.028);
      rail(b,[x1,.018,z],[x1,1.028,z],.028);
      rail(b,[x0,1.532,z],[x1,1.028,z],.037)
    }
  }
  b.at();
  // Cable railing on the half-oval apron behind the roof.
  const p=(i,dy)=>{
    const t=i*PI/26,x=center-(stageRadius-.053)*Math.cos(t);
    return [x,landing+dy,arc(x)+.036]
  };
  for(let i=0;i<=26;i++){
    if(i%2===0){
      rail(b,p(i,0),p(i,1.085),.041,0x7b8281);
      const [x,y,z]=p(i,.028);b.cyl(x,y,z,.108,.064,0x71756f,8);
    }
    if(i<26){
      for(let j=1;j<7;j++)rail(b,p(i,j*.151),p(i+1,j*.151),.0082,0x848680,4);
      rail(b,p(i,1.074),p(i+1,1.074),.036,0xb7bdbb);
      rail(b,p(i,.054),p(i+1,.054),.049,0x777b73);
    }
  }
  for(let i=0;i<=42;i++){
    let x=center-stageRadius*Math.cos(i*PI/42);
    w.circle(x,arc(x)+.079,.281,'railing');
  }
  for(let i=0;i<=14;i++)for(let j=0;j<=10;j++){
    const x=i*.703-4.921,z=j*.633-3.167;
    w.circle(ox+x*Math.cos(angle)-z*Math.sin(angle),oz+x*Math.sin(angle)+z*Math.cos(angle),.46,'stage')
  }
  // Lower straight steps are separated by stainless handrails.
  for(let x of [10.2,18.84,34.09,46.54,56.25]){
    const start=lowerStart(x);
    const y=.912;
    for(let side of [0,1]){
      const z=start+side*.071;
      const run=lowerFlight.run*lowerFlight.n;
      const at=(v,h)=>[x+side*.083,y+h+(landing-y)*v,z+v*run];
      for(let i of [0,.5,1]){
        rail(b,at(i,-.06),at(i,1),.021);
        if(!side)w.circle(x,start+i*run,.054,'railing')
      }
      for(let h of [.58,1])rail(b,at(0,h),at(1,h),.024);
      for(let i of [0,1])rail(b,at(i,1),[x+side*.083,(i?landing:y)+1,z+i*run+(i?.247:-.247)],.026)
    }
  }
}
