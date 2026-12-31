import {sides,pi} from './rathskeller-plan.js';
import {tints as t,lid,oak,oakY,paint,stripe,leather,pattern,steel} from './rathskeller-frame.js';
import {notebook,cup} from './rathskeller-wood.js';
import {laptop,notes,takeaway,satchel} from './rathskeller-study.js';

const shell=0xe9e4d7,fawn=0xb48a5b,black=0x544d42;
function chair(m,x,z,a,table=.7635){
  m.side(x,z,a,()=>{
    m.post(0,0,.269);
    m.seat(.4785,table,'lakeview-lounge');
    m.box(0,.457,.012,.436,.043,.434,fawn,oak);
    m.box(0,.427,.011,.397,.041,.403,black,steel,16);
    for(const s of sides){
      for(const t of sides){
        const u=s*.202,d=t*.19;
        const L=[u-.022,.013,d-.022],R=[u+.022,.013,d-.022],A=[u+.022,.013,d+.022],B=[u-.022,.013,d+.022];
        const p=v=>[v[0]-.036*s,.446,v[2]-.022*t];
        for(const [X,Y] of [[A,R],[B,A],[R,L],[L,B]])m.quad(X,Y,p(Y),p(X),shell,paint)
      }
      m.rod([s*.183,.451,.189],[s*.179,.832,.235],.017,0x777568,steel,5)
    }
    for(let j=0;j<4;j++){
      const p=(i,h,d=0)=>{
        const t=i*.5-1;
        return [.221*t,h,.233-.043*t*t+(h-.81)*.127+d]
      };
      for(const d of [0,.026]){
        const a=d?j:j+1,b=d?j+1:j;
        m.quad(p(a,.697,d),p(b,.697,d),p(b,.876,d),p(a,.876,d),fawn,oak,[a*.114,0,(b-a)*.114,.177])
      }
      m.quad(p(j,.876),p(j,.876,.026),p(j+1,.876,.026),p(j+1,.876),0xd3ac7b,oak)
    }
  })
}
function foot(m,x,z){
  m.box(x,.035,z,.432,.061,.432,0x444441,steel,32);
  m.cyl(x,.398,z,.046,.713,black,steel,6,false);
  m.box(x,.69,z,.231,.079,.322,0x50463b,steel)
}
function cafe(m,x,z,a,i=0,w=.817,d=.761){
  m.side(x,z,a,()=>{
    m.block(0,0,w-.056,d-.056,.032);
    m.box(0,.741,0,w,.045,d,0xcaa471,oak);
    foot(m,0,0);
    for(const s of sides)chair(m,s*d*.745,.046*s,s<0?pi/2+.036*i:-pi/2+.029*i);
    if(i%3===1)cup(m,-.242,.768,.183,i+1);
    if(i%3===2)notebook(m,.148,.764,.02,i+2);
    if(i===3||i===7)laptop(m,-.172,.764,-.042,pi*.5-.063);
    if(i===4||i===8)takeaway(m,.171,.764,-.214,.236)
  })
}

// Bands follow arc length so the multicoloured upholstery continues
// through the rolled top and around the curved ends of the banquettes.
function curved(m,x,z,a,i){
  const c=0xb1824b;
  m.side(x,z,a,()=>{
    const P=(t,r,h)=>[Math.sin(t)*r,h,Math.cos(t)*r];
    const fabric=i%2===0?stripe:pattern;
    const profile=[
      [1.239,.111],[1.227,.436,0xe3b862,fabric],[1.206,.882,0xc8a05b,fabric],
      [1.154,.919,0xe1af64,fabric],[1.09,.915,0xe6bf62,fabric],[1.036,.877,0xdda65e,fabric],
      [.997,.468,0xe4b35f,fabric],[.641,.462,i%2===0?0xe0b52f:0x866245,leather],[.603,.431,0xb58640,leather],
      [.602,.341,0xac7e3d,leather],[.666,.326,0xa76d3d,leather],[.682,.093,0x76502c,oakY],
      [.771,.063,black,steel],[.771,.023,black,steel]
    ];
    const arc=1.537,n=16;
    for(let j=0;j<n;j++){
      const p=(j*2/n-1)*arc,q=((j+1)*2/n-1)*arc;
      for(let l=1;l<profile.length;l++){
        const [r,h]=profile[l-1],[R,H,color,f]=profile[l];
        m.quad(P(p,r,h),P(q,r,h),P(q,R,H),P(p,R,H),color,f,[p*1.17,h,(q-p)*1.17,H-h]);
        if(!j||j===n-1){
          const a=j?q:p;
          m.tri(P(a,.964,.395),P(a,r,h),P(a,R,H),c,oakY)
        }
      }
      const u=(p+q)*.5;
      if(j%3===0)m.box(1.156*Math.sin(u),.067,1.156*Math.cos(u),.077,.139,.072,0xb98038,oakY,32);
      m.post(.921*Math.sin(u),.921*Math.cos(u),.317)
    }
    m.post(0,-.114,.491);
    m.cyl(0,.734,-.114,.491,.048,0xc59a62,oak,16,false);
    lid(m,0,.759,-.114,.491,0xe7dfcb,paint,16);
    foot(m,0,-.114);
    chair(m,i%2?.126:-.116,-.782,pi+(i-1)*.131,.759);
    if(i%2)notebook(m,.121,.76,-.151,i);
    if(i===2)cup(m,-.249,.76,-.024,1);
    if(i===0||i===2){
      laptop(m,.025,.76,-.192,pi-.107);
      takeaway(m,.312,.76,-.114,.588);
      if(!i)notes(m,-.284,.76,-.112,pi-.191)
    }
    if(i===1||i===2||i===4){
      const a=i===1?.792:-.855;
      satchel(m,Math.sin(a)*.804,Math.cos(a)*.804,pi-a,i===2?0x6e2424:0x373b44)
    }
  })
}
function booth(m,x,z,a){
  m.side(x,z,a,()=>{
    m.block(0,0,1.448,1.921,.014);
    foot(m,0,0);
    m.box(0,.741,0,1.185,.049,.732,0xc8a671,oak);
    if(z< -10){
      notes(m,.143,.766,.058,.119);
      takeaway(m,-.163,.766,-.231,.25)
    }
    for(const s of sides){
      m.box(0,.264,.702*s,1.418,.484,.496,0x78543d,oakY);
      m.box(0,.451,.658*s,1.429,.109,.457,0xb95b30,leather);
      m.box(0,.817,.912*s,1.429,.748,.115,0xc96b35,leather);
      m.box(0,1.191,.912*s,1.452,.052,.16,0x6e4328,oak);
      m.box(.706,.252,.692*s,.039,.483,.444,0x805127,oakY)
    }
  })
}

export function loungeSeating(m){
  m.batch('Lakeview seating');
  for(const [i,x] of [16.372,23.527,30.871,34.583,38.293,42.007,45.711,53.107].entries()){
    cafe(m,x,-24.594,0,i)
  }
  for(const [i,z] of [-17.091,-13.444,-6.686].entries())cafe(m,15.16,z,pi/2,i+3);
  for(const [i,p] of [[21.457,-18.628,.833],[27.144,-19.172,.09],[43.994,-19.968,-1.204],
    [50.447,-19.407,1.576],[18.863,-8.271,.962]].entries()){
    curved(m,...p,i)
  }
  for(const [i,x] of [25.741,28.417,44.27,48.733,51.855].entries()){
    cafe(m,x,-16.263,0,i+1,1.021,.859)
  }
  for(const x of [32.152,41.587])booth(m,x,-17.672,0);
  booth(m,22.593,-7.974,0);
  booth(m,22.593,-5.975,0);
  cafe(m,20.862,-14.571,0,3,1.231,.89);
  // Stagger the occupied bays to keep both long through-aisles open.
  cafe(m,17.513,-17.897,.073,6);
  cafe(m,18.08,-11.309,-.047,5);
  cafe(m,23.729,-21.181,.16,9);
  cafe(m,30.316,-19.138,1.561,10);
  cafe(m,47.665,-20.135,-.085,11);
  cafe(m,53.473,-17.982,1.63,12)
}
