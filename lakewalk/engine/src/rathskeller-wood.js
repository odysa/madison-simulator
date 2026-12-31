import {pi,turn,sides} from './rathskeller-plan.js';
import {shade,lid,oak,oakY,brass,ceramic,art,walnut,walnutY,leather,bench,stone,linen} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {random} from './geo.js';
import {laptop,notes,takeaway} from './rathskeller-study.js';

// A continuous steam-bent hoop. Use longitudinal grain through the
// curve and polished edges turning back over the ends of both arms.
function hoop(m,r,a,b,n,h,f,w,c){
  const P=(t,d,y)=>[Math.sin(t)*d,y,Math.cos(t)*d];
  for(let i=0;i<n;i++){
    const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n;
    const y=h(u),Y=h(v),d=r-w;
    const p=P(u,r,y),q=P(v,r,Y),s=P(v,r,Y+f),t=P(u,r,y+f);
    const A=P(u,d,y),B=P(v,d,Y),C=P(v,d,Y+f),D=P(u,d,y+f);
    const normals=u=>[Math.sin(u),0,Math.cos(u)],x=normals(u),X=normals(v);
    m.quad(p,q,s,t,c,walnut,[r*u,y,r*(v-u),f],[x,X,X,x]);
    m.quad(B,A,D,C,c,walnut,[r*u,y,r*(v-u),f]);
    m.quad(t,s,C,D,shade(c,1.12),walnut,[r*u,0,r*(v-u),w]);
    if(!i)m.quad(A,p,t,D,c,oakY);
    if(i===n-1)m.quad(q,B,C,s,c,oakY)
  }
}

// Squat barrel-back armchairs with a low carved yoke, turned spindles,
// two pairs of splayed legs and stretcher rails just above the floor.
function captain(m,c){
  const edge=shade(c,.842),dark=shade(c,.675);
  m.post(0,0,.274);
  m.seat(.468,.758,m.origin[0]<-9.151?'stiftskeller':'rathskeller');
  lid(m,0,.468,0,.228,c,walnut,12,.221);
  m.lathe(0,0,[[.421,.211],[.442,.229],[.469,.226]],edge,walnut,12);
  const high=a=>.604+.070*Math.cos(a);
  hoop(m,.272,-2.174,2.174,12,high,.048,.045,c);
  hoop(m,.262,-.693,.693,5,a=>high(a)+.041,.078,.029,shade(c,.954));
  for(const a of [-2.007,-1.391,-.784,-.251,.251,.784,1.391,2.007]){
    const u=Math.sin(a),v=Math.cos(a),h=high(a);
    const p=[u*.184,.454,v*.186],q=[u*.244,h+.024,v*.247];
    m.tube(p,q,.013,.017,edge,walnutY,5);
    if(Math.abs(a)>1.77||Math.abs(a)<.51){
      m.tube([u*.19,.469,v*.19],[u*.208,.518,v*.209],.023,.021,c,walnutY,5)
    }
  }
  for(const s of sides){
    for(const d of sides){
      m.tube([s*.204,.012,d*.194],[s*.124,.441,d*.124],.022,.031,dark,oakY,5);
      m.tube([s*.199,.034,d*.191],[s*.193,.083,d*.183],.031,.025,edge,oakY,5)
    }
    m.rod([s*.179,.164,-.178],[s*.179,.164,.178],.018,edge,oak,5);
    m.rod([-.179,.133,s*.173],[.179,.133,s*.173],.018,dark,oak,5)
  }
}

export function cup(m,x,y,z,salt=1){
  const c=salt%3===0?0x903525:salt%3===1?0xd9caad:0xb79764;
  m.at(x,y,z,salt*2.04,()=>{
    m.tube([0,0,0],[0,.101,0],.038,.045,c,ceramic,8);
    lid(m,0,.099,0,.043,0x523422,ceramic,8);
    const a=[[.036,.02],[.066,.031],[.069,.073],[.042,.086]];
    for(let i=1;i<a.length;i++)m.rod([...a[i-1],0],[...a[i],0],.007,c,ceramic,4)
  })
}
export function notebook(m,x,y,z,k){
  m.at(x,y,z,k*.39,()=>{
    const c=[0x72452b,0x233b40,0x7b2a20,0x555142][k%4];
    m.box(0,.003,0,.191,.006,.246,c,linen,32);
    m.box(0,.014,0,.182,.019,.242,0xddcba9,stone,32);
    m.box(0,.024,0,.191,.004,.246,c,linen,32);
    m.box(-.086,.015,0,.026,.022,.247,c,leather,32);
    for(const d of [-.088,.091])m.flat(.009,.0264,d,.132,.004,0xc0995e,brass);
    m.rod([.127,.005,.048],[.142,.005,-.113],.0041,0xffc455,oak,4)
  })
}
export function plate(m,x,y,z){
  m.lathe(x,z,[[y,.087],[y+.021,.138],[y+.024,.133],[y+.01,.076],[y+.01,0]],0xffedce,ceramic,12);
  // Soft-baked pretzel with two crossing arms on a cream plate.
  let p;
  for(let i=0;i<=22;i++){
    const a=i/22*turn,b=[x+.092*Math.sin(a)*.93+.012*Math.sin(3*a),
      y+.037+.012*Math.sin(a*5),z-.023*Math.cos(2*a)+.057*Math.cos(3*a)];
    if(p)m.rod(p,b,.015,i%3?0xc4742a:0xb56728,oak,6);
    p=b
  }
}

function trestles(m,w,d,h,f){
  const co=0x4f3120,u=w*.297;
  m.box(0,h-.151,0,2*u+.131,.118,.084,co,oak);
  m.box(0,.178,0,2*u+.153,.066,.084,0x52321f,oak);
  for(const s of sides){
    for(const t of sides){
      m.tube([s*u,.067,t*d*.37],[s*u,h-.073,t*d*.136],.038,.056,co,oakY,6);
      m.box(s*u,.042,t*d*.366,.102,.079,.139,co,oak,32);
      m.box(s*(u+.081),.17,0,.019,.109,.026,0xac7852,oakY)
    }
    m.box(s*u,.104,0,.086,.085,d*.809,co,oak);
    m.box(s*u,h-.119,0,.114,.082,d*.787,co,oak)
  }
}
function roundBase(m,r,h){
  const c=0x523221;
  m.lathe(0,0,[[.083,.074],[.11,.105],[.179,.091],[.227,.062],[h-.163,.068],
    [h-.125,.098],[h-.067,.117]],c,oakY,7);
  for(const s of sides)for(const d of sides){
    const x=s*r*.409,z=d*r*.409;
    m.rod([x,.036,z],[s*.031,.174,d*.031],.037,c,oak,6);
    m.box(x,.045,z,.069,.089,.077,0x412819,oakY,32)
  }
}

export function plank(m,w,d,k,h=.758){
  const c=[0xa26b42,0x9d623a,0x895433,0xa16c3d][k%4];
  m.block(0,0,w-.111,d-.111,.068);
  m.box(0,h-.05,0,w-.041,.075,d-.029,0x60341f,walnut);
  m.box(0,h-.017,0,w,.028,d,0x875132,walnut,16);
  m.flat(0,h,0,w,d,c,bench,ink(k%2?'carving1':'carving2'));
  trestles(m,w,d,h)
}
function round(m,r,k,h=.758){
  const color=k%2?0x905433:0x9f6437;
  m.post(0,0,r);
  m.lathe(0,0,[[h-.076,r-.027],[h-.051,r],[h-.013,r],[h,r-.008,0xbd8450]],0x6e3e26,walnut,16);
  lid(m,0,h,0,r-.008,color,bench,16,r-.008,ink(k%2?'carving1':'carving2'));
  roundBase(m,r,h)
}

function cluster(m,x,z,n,k,spin=0,r=.527){
  const R=random(k+118);
  m.side(x,z,spin,()=>{
    round(m,r,k);
    for(let i=0;i<n;i++){
      const a=turn*i/n+(R()-.5)*.231;
      const d=r+.136+R()*.141;
      m.side(Math.sin(a)*d,Math.cos(a)*d,-a+(R()-.5)*.43,()=>{
        captain(m,shade(0x8f5633,.858+R()*.189))
      })
    }
    if(k%3===2)cup(m,-r*.221,.758,.291,k);
    if(k%4===0)notebook(m,.085,.758,-.209,k);
    if(k===40||k===9||k===7)takeaway(m,-.121,.758,.159,1.31);
    if(k===12||k===6)cup(m,-.207,.758,.066,2);
    if(k===19)notes(m,.113,.759,.087,-.432)
  })
}
function refectory(m,x,z,k,a=0,n=4,w=1.614){
  const R=random(k+383);
  m.side(x,z,a,()=>{
    plank(m,w,.851,k);
    for(let j=0;j<n;j++){
      const s=j%2?-1:1,d=j<2?-1:1;
      m.side(w*.226*d+(R()-.5)*.139,s*(.605+.092*R()),s>0?0+(R()-.5)*.318:pi+(R()-.5)*.293,
        ()=>captain(m,shade(0x965935,.862+.159*R())))
    }
    // A loose chair against the end of selected trestle tables. Keeping this
    // on the inside leaves the full width beside the square capital piers.
    if(k!==2&&k!==5){
      const s=Math.sign(x);
      m.side(-s*(w*.5+.206),.068+.09*R(),s*pi*.5+s*.131,()=>captain(m,0x784325))
    }
    if(k%3===0)notebook(m,.306,.758,-.023,k);
    if(k%3===0||k===4)cup(m,-.496,.758,.22,k);
    if(k===4)plate(m,-.273,.758,-.012);
    if(k===8){
      laptop(m,-.348,.758,-.178,pi-.056);
      cup(m,-.618,.758,-.175,3)
    }
    if(k===2)takeaway(m,.128,.758,.047,.321,0xcfc3ac);
    if(k===7)notes(m,.193,.759,-.092,pi+.396)
  })
}

function club(m,x,z,a){
  m.side(x,z,a,()=>{
    const c=0x784432;
    m.block(0,0,.701,.662,.073);
    m.box(0,.246,0,.691,.332,.616,0x513125,leather);
    m.box(0,.447,.033,.593,.166,.592,0x8b513c,leather);
    m.box(0,.619,-.293,.673,.654,.153,0x643726,leather);
    for(const s of sides){
      m.box(.341*s,.423,0,.118,.436,.676,c,leather);
      m.rod([.333*s,.637,-.316],[.333*s,.637,.299],.069,0x86482d,leather,8,true);
      // Narrow welt under the rolled arm, picked out with brass tacks.
      const x=.392*s;
      m.rod([x,.603,.298],[x,.281,.298],.008,0x4d2821,leather,5);
      for(let i=0;i<9;i++){
        const y=.286+i*.0386;
        m.rod([x,y,.336],[x,y,.341],.0079,0xa57846,brass,5,true)
      }
      for(const j of sides)m.cyl(s*.286,.054,j*.246,.036,.111,0x50301e,oakY,6)
    }
    for(let j=0;j<9;j++){
      const a=(j/9-.5)*1.72,b=a+1.72/9;
      const p=(u,z)=>[.433*Math.sin(u),.839+.161*Math.cos(u),z];
      m.quad([p(a,0)[0],.797,-.209],[p(b,0)[0],.797,-.209],p(b,-.242),p(a,-.242),c,leather);
      m.quad(p(a,-.242),p(b,-.242),p(b,-.383),p(a,-.383),c,leather)
    }
  })
}

export function banquet(m,x,z,a,w,base=.753){
  m.side(x,z,a,()=>{
    m.block(0,0,w,.527,.014);
    m.box(0,.234,0,w,.414,.581,0x563020,oakY,32);
    m.box(0,.458,.071,w,.045,.503,0x95603a,walnut);
    m.box(0,base,-.217,w,.616,.104,0x784628,oakY);
    m.box(0,base+.341,-.211,w+.026,.078,.148,0x583421,walnut);
    for(const s of sides)m.box(s*w*.5,.451,.018,.044,.681,.566,0x70432c,oakY)
  })
}

export function oldSeating(m){
  m.batch('Oak tables');
  // Keep the central sightline and the full east-west through aisle clear.
  refectory(m,-1.959,5.071,4,-.027);
  refectory(m,1.919,5.119,2,.01);
  refectory(m,-1.988,9.418,3,.017);
  refectory(m,1.953,9.411,7,-.023);
  refectory(m,-1.88,12.325,5,.004);
  refectory(m,1.906,12.319,8,.015);
  cluster(m,-5.537,2.54,2,35,1.457,.424);
  cluster(m,5.809,2.491,2,40,1.629,.422);
  cluster(m,-5.965,5.027,4,8,.66);
  cluster(m,6.417,4.627,4,9,.617);
  cluster(m,-6.344,9.73,4,11,1.2);
  cluster(m,6.319,9.737,4,12,-.33);
  for(const s of sides){
    // Short benches beside the stage and the armchairs by each fireplace.
    banquet(m,s*4.004,1.231,0,1.324);
    for(const k of sides)club(m,s*6.292+k*.813,12.657,k*.539);
    m.side(s*6.316,13.06,0,()=>{
      round(m,.312,2,.578);
      cup(m,-.107,.578,.054,3);
      m.side(.078,-.046,.459,()=>{
        for(let i=0;i<4;i++)m.side(.008*i,-.007*i,.117*i,()=>{
          m.flat(0,.58+i*.0011,0,.115,.083,0xe2d0b5,art,ink('badge'))
        })
      })
    })
  }
  m.batch('Bayside tables');
  for(const s of sides){
    cluster(m,s*5.009,-6.007,3,s>0?1:19,s*.543,.468);
    cluster(m,s*1.739,-7.992,4,s>0?7:29,-.488*s,.523);
    cluster(m,s*7.611,-4.378,2,s>0?11:32,1.616*s,.46)
  }
  m.batch('Stiftskeller seating');
  cluster(m,-15.572,12.585,3,6,-1.963,.407);
  cluster(m,-12.202,12.101,4,11,.604,.441);
  cluster(m,-10.548,10.073,2,7,.301,.414);
  for(const x of [-15.744,-12.981,-10.459]){
    banquet(m,x,15.518,pi,1.939);
    m.side(x,14.774,0,()=>{
      plank(m,1.218,.787,Math.abs(Math.round(x)));
      if(x< -14)plate(m,-.107,.758,-.041);
      else cup(m,.237,.758,.11,3);
      for(const d of sides)m.side(d*.311,-.593,pi+d*.064,()=>captain(m,0x8b5533))
    })
  }
}
