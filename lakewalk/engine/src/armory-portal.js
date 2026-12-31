import {PI} from './geo.js';
import {shade} from './mesh.js';
import {TOWER_BOND,SPLIT_STONE} from './building-masonry.js';
import {GLASS,IRON_SASH,CUT_STONE,ENAMEL,OAK,BRONZE,PAVING,MILK_GLASS,STRAP,DATE,DENTIL,capitals} from './landmark-surfaces.js';
import {iron,oak,brick,signs,arch,fan,jambs,ledge,spandrel,voussoirs} from './armory-openings.js';

// The oak fan and both central leaves line up with redgym-sash.js.
const leafRadius=2.314,gauge=1.477;
const steel=0x2d3945,paint=0x764b36;
const nail=0x242322,bronzed=0x65503e;

// A built-up hardwood moulding. The light and dark edges are actual
// chamfers so they reverse as you pass from one side of the door to the other.
function moulding(m,n,x,y,z,a,b){
  const c=(a+b)*.5;
  arch(m,n,x,y,a,c-.018,z+.032,z+.097,oak,OAK);
  arch(m,n,x,y,c-.018,c+.018,z+.097,z+.097,0x976345,OAK);
  arch(m,n,x,y,c+.018,b,z+.097,z+.052,paint,OAK)
}

function joint(m,x,y,d,w,h){
  m.panel(x,y,d,w,h,steel,ENAMEL)
}

function strap(m,s,x,y,z,len,h){
  // Reflect just the scrollwork. The stub at U=0 belongs on the jamb.
  m.panel(x,y,z,len,h,0x516277,STRAP,-s,1)
}

function pull(m,x,y,z){
  // Ring on a short pintle with the pivot projecting from the lock plate.
  joint(m,x,y+.067,z+.002,.062,.095);
  m.tube([x,y+.061,z],[x,y+.061,z+.072],.027,.019,0x918a79,7,ENAMEL,1,true);
  m.ring(x,y,z+.051,.057,.011,0x958b79,12,4)
}

function levers(m,s,x,y,z){
  m.box(x,y,z+.013,.067,.239,.034,iron,ENAMEL);
  m.tube([x,y,z+.028],[x,y,z+.105],.021,.021,0x948575,6,BRONZE);
  m.tube([x,y,z+.097],[x+s*.154,y,z+.097],.014,.014,0x948575,6,BRONZE,1,true)
}

function hardware(m,s,x,y,z,r,u){
  const at=t=>x+s*t;
  const edge=u-.117;
  const rim=edge-.145;
  // Terminate the hinge under the forged strip without hiding the
  // outermost spiral beneath it.
  const length=edge-.214,center=.132+length*.5;
  // The studs trace the crossrails and the curved edge. Four facets meet
  // at a raised point. Vary the orientation of the small forged heads.
  const head=(a,b,d=z+.002,size=.011)=>{
    const l=at(a),k=y+b,start=m.tile.length;
    const turn=.278*Math.sin(l*21.26+k*112.51);
    const raised=d>z+.02;
    const rim=shade(raised?0x333c41:nail,.951+.136*turn);
    const tip=shade(raised?0x92978b:0x4c4944,.917+.273*turn);
    for(let i=0;i<4;i++){
      const theta=turn+i*PI*.5,u=Math.cos(theta),v=Math.sin(theta);
      m.v([l+size*u,k+size*v,d],[.6*u,.6*v,.8],rim,.5+.5*u,.5+.5*v,ENAMEL);
      m.idx.push(start+i,start+(i+1)%4,start+4)
    }
    m.v([l+size*.081,k-size*.114,d+size*.514],[0,0,1],tip,.5,.5,ENAMEL)
  };
  for(const h of [.592,2.152]){
    strap(m,s,at(center),y+h,z+.013,length,.708);
    m.box(at(edge),y+h,z+.021,.032,.121,.048,steel,ENAMEL)
  }
  for(const h of [.924,1.337,1.421,1.84]){
    for(let j=0;j<=13;j++)head(.192+j*(rim-.206)/13,h)
  }
  for(let i=0;i<18;i++){
    const a=(i+.39)*PI/36;
    head((rim-.031)*Math.cos(a),2.174+(rim-.031)*Math.sin(a))
  }
  for(let j=0;j<5;j++){
    head(.375+.092*j,2.642+.119*j);
    head(.378+.093*j,1.027+.101*j)
  }
  // One continuous forged plate along each moving edge.
  joint(m,at(edge-.073),y+1.087,z+.021,.146,2.174);
  joint(m,at(.079),y+(2.174+edge)*.5,z+.023,.142,2.174+edge);
  joint(m,at(edge*.5),y+.088,z+.026,edge-.015,.176);
  for(let j=0;j<16;j++){
    head(edge-.074,j*.121+.237,z+.025,.011)
  }
  for(let j=0;j<26;j++)head(.078,j*.123+.21,z+.027,.011);
  for(let j=0;j<14;j++){
    const a=(j+.27)*PI/28;
    head((edge-.071)*Math.cos(a),2.174+(edge-.071)*Math.sin(a),z+.021,.012)
  }
  pull(m,at(.08),y+.957,z+.024);

  const width=r-u-.159;
  const side=u+.083+width*.5;
  for(const h of [.333,1.179,1.914])strap(m,s,at(side),y+h,z+.008,width,.451);
  joint(m,at(side),y+.028,z+.008,width,.056);
  for(const h of [.089,1.596,2.039]){
    for(let i=0;i<9;i++)head(side+width*(i-4)/9,h,z+.01,.009)
  }
  levers(m,s,at(u+.164),y+.86,z+.009);
  // A pair of small patinated push plates, visible at eye level.
  for(const [size,d] of [[.151,.01],[.138,.014],[.127,.018]]){
    m.panel(at(rim-.085),y+1.14,z+d,size,size*1.273,size===.138?0xb8a584:0x6e5844,BRONZE)
  }
  // The two small plates carry two lines above opposing arrows.
  // At this scale each word is only a few pixels across.
  const label=at(rim-.085),ink=0xa99a7c,d=z+.019;
  for(const [u,v,w] of [[-.021,.028,.062],[.036,.028,.034],[-.023,.004,.039],[.023,.004,.037],[0,-.03,.036]]){
    m.panel(label+u,y+1.14+v,d,w,.008,ink,BRONZE)
  }
  const tip=label+s*.012;
  m.tri([tip,y+1.11+.014*s,d],[tip,y+1.11-.014*s,d],[tip+s*.016,y+1.11,d],ink,BRONZE);
}

function framing(m,s,x,y,d,r,u){
  const h=2.174,t=y+h;
  const side=x+s*(u+r)*.5;
  for(const a of [u,r-.075]){
    ledge(m,x+s*a,y+h*.5,d,.147,h,.167,paint,OAK,true);
    m.panel(x+s*(a-.042),y+h*.5,d+.169,.023,h,0x9a6b52,OAK)
  }
  ledge(m,side,t,d,r-u,.144,.152,oak,OAK);
  m.panel(side,t+.022,d+.157,r-u,.041,0xa17761,OAK);
  // Two radial mullions divide the three curving lights.
  const a=PI*.5+s*.469,v=Math.cos(a),w=Math.sin(a);
  const p=(l,b,f)=>[x+v*l-w*b,t+w*l+v*b,d+f];
  for(const b of signs){
    const c=b*.078;
    const l=b<0?r:u,k=b<0?u:r;
    m.quad(p(k,c,.003),p(l,c,.003),p(l,c,.162),p(k,c,.162),oak,OAK)
  }
  m.quad(p(u,-.078,.162),p(r,-.078,.162),p(r,.078,.162),p(u,.078,.162),paint,OAK);
  m.quad(p(u,-.03,.17),p(r,-.03,.17),p(r,.03,.17),p(u,.03,.17),0x956549,OAK)
}

function mainLeaves(m,x,y,d,r,n){
  const h=2.174,t=y+h,u=r*.596,z=d+.076;
  // The steel plate follows the jamb in a continuous quarter-circle.
  arch(m,n,x,t,u-.271,u-.102,z+.017,z+.017,steel,ENAMEL);
  moulding(m,n,x,t,d+.094,u-.119,u+.151);
  moulding(m,n,x,t,d+.083,r-.176,r);
  arch(m,n,x,t,u+.151,u+.151,d+.146,d,oak,OAK);
  arch(m,n,x,t,r-.176,r-.176,d,d+.115,oak,OAK);
  for(const s of signs){
    framing(m,s,x,y,d,r,u);
    hardware(m,s,x,y,z,r,u)
  }
  // Each board meets the underside of the curved band. Adjacent boards
  // share the same edge, eliminating black slivers at a grazing angle.
  const edge=u-.108;
  const plank=(a,b,index,side)=>{
    const height=k=>side?t:t+Math.sqrt(Math.max(0,edge*edge-k*k));
    const tone=shade(side?0xb58358:0xbc8a62,
      .993+.057*Math.sin(17.21*index)+.046*Math.cos(3.72*index));
    // A shallow V joint marks the narrow planks right up to the spring.
    // Keep both edges of each joint coincident, also on the arched heads.
    // A flat kerf below the two chamfers stays continuous at door
    // distance, where the individual slopes are narrower than a pixel.
    const bevel=.0031,saw=.0063,valley=z-.00096;
    const strip=(l,r,d,D,c)=>m.quad([x+l,y,d],[x+r,y,D],[x+r,height(r),D],[x+l,height(l),d],c,OAK);
    strip(a,a+saw,valley,valley,shade(tone,.729));
    strip(a+saw,a+saw+bevel,valley,z,shade(tone,.882));
    strip(a+saw+bevel,b-bevel,z,z,tone);
    strip(b-bevel,b,z,valley,shade(tone,.923))
  };
  for(let i=0;i<32;i++)plank(edge*(i/16-1),edge*((i+1)/16-1),i,false);
  for(const s of signs){
    const a=s<0?-r:edge;
    const w=(r-edge)/12;
    for(let j=0;j<12;j++)plank(a+j*w,a+(j+1)*w,s*(j+4),true);
    m.panel(x+s*(u-.044),t,d+.022,.285,.155,oak,OAK);
  }
  // A continuous rebate closes the joint between the swept heads and
  // their imposts, including oblique views under the moulding.
  arch(m,n,x,t,u-.171,u+.015,d+.007,d+.007,oak,OAK);
  arch(m,n,x,t,u,r,d,d,[1.108,1.153,.944],GLASS);
  // Close the back of the two leaves on the fanlight plane. Even from
  // the side of the porch there should be no daylight between planks.
  m.panel(x,y+h*.5,d,r*2,h,paint,OAK);
  fan(m,n,x,t,u,d,paint,OAK)
}

// The south entrance of the west stair has a much smaller transom. The
// other door is set at right angles, inside the brick return.
function westLeaves(m,x,y,d,r,n){
  const h=2.174,t=y+h,a=x-.093,w=1.087;
  m.panel(a,y+h*.5,d+.029,w*2,h,0x7a5036,OAK);
  fan(m,12,a,t,w,d+.031,0xdecbaa,IRON_SASH,4,2);
  m.panel(x,y+h*.5,d,2*r,h,brick,TOWER_BOND,2*r,h);
  fan(m,n,x,t,r,d,brick,TOWER_BOND,2*r,r);
  if(m.buildingLod)return;
  arch(m,12,a,t,w,w+.077,d+.036,d+.092,oak,OAK);
  ledge(m,a,t,d+.03,w*2+.141,.093,.077,oak,OAK,true);
  for(const s of signs){
    ledge(m,a+s*(w+.034),y+h*.5,d+.026,.087,h,.08,oak,OAK,true);
    for(let i=1;i<7;i++)m.panel(a+s*i*w/7,y+h*.5,d+.034,.004,h,0x60412e,OAK);
    for(const g of [1.947,1.052,.313]){
      strap(m,s,a+s*.596,y+g,d+.041,1.024,.411)
    }
    joint(m,a+s*.017,y+h*.5,d+.036,.032,h);
    m.box(a+s*.102,y+1.022,d+.069,.036,.187,.073,0x6c5d4c,ENAMEL);
    m.panel(a+s*w*.5,y+.091,d+.036,w,.181,0x887c6c,ENAMEL)
  }
  const side=(l,b,u,w,h,c,f)=>{
    const k=x+r-u;
    m.quad([k,y+b,d+l],[k,y+b,d+l+w],[k,y+b+h,d+l+w],[k,y+b+h,d+l],c,f)
  };
  side(.235,1.004,.025,.698,.852,0xddcebd,GLASS)
  side(.136,.042,.018,.893,1.931,0x715440,OAK);
  side(.072,0,.011,1.021,2.047,0x513629,ENAMEL);
}

// The relief of the gauged arches has its own bond axis. The last row
// alternates projecting brick ends and recesses around the whole curve.
function portalArch(m,x,t,z,r,n,main){
  const thickness=main?gauge:.524;
  voussoirs(m,n,x,t,r,z+.017,main?7:3,thickness);
  if(!main)return;
  const R=r+thickness,tip=R+.093;
  const count=Math.round(PI*tip/.141);
  const p=(a,q,d)=>[x+q*Math.cos(a),t+q*Math.sin(a),z+d];
  for(let i=0;i<count;i++){
    const a=i*PI/count,b=a+.491*PI/count;
    const A=p(a,R,.062),B=p(a,tip,.062),C=p(b,tip,.062),D=p(b,R,.062);
    const tone=shade(0xc97b5c,.994+.057*Math.sin(31.71*i));
    m.quad(A,B,C,D,tone,CUT_STONE);
    m.quad(A,D,p(b,R,.017),p(a,R,.017),0x9f624a,CUT_STONE);
    if(i*2<=count)m.quad(D,C,p(b,tip,0),p(b,R,0),0xae6a52,CUT_STONE);
    else m.quad(p(a,R,0),p(a,tip,0),B,A,0xae6a52,CUT_STONE)
  }
}

function lantern(m,x,y,z){
  m.cyl(x,y-.27,z,.014,.571,iron,6,.014,ENAMEL,false);
  m.cyl(x,y-.034,z,.086,.061,iron,8,.074,ENAMEL);
  m.cyl(x,y-.565,z,.063,.143,iron,8,.037,ENAMEL,false);
  m.cyl(x,y-.66,z,.221,.087,bronzed,12,.048,BRONZE,false);
  m.cyl(x,y-.712,z,.229,.026,0x8b7756,12,.224,BRONZE,false);
  m.cyl(x,y-.734,z,.196,.041,0xffe8bc,12,.212,MILK_GLASS)
}

function plaques(m,x,z){
  const relief=0xb29f81,glaze=0x39383a;
  const y=2.047,d=z+.049;
  for(const [a,w,h,metal,surface] of [[0,.421,.351,relief,glaze],[.666,.352,.216,0xc5c4be,0x707779]]){
    const u=x+a;
    ledge(m,u,y,z,w,h,.045,metal,ENAMEL,true);
    m.panel(u,y,d,w-.019,h-.02,surface,ENAMEL);
    if(a===0){
      capitals(m,'ARMORY AND GYMNASIUM',u,y+.135,d+.005,.316,.015,metal);
      capitals(m,'UNIVERSITY OF WISCONSIN MADISON',u,y+.113,d+.005,.369,.011,metal);
      capitals(m,'HAS BEEN DESIGNATED A',u,y+.093,d+.005,.227,.01,metal);
      capitals(m,'NATIONAL',u,y+.061,d+.005,.206,.018,metal);
      capitals(m,'HISTORIC LANDMARK',u,y+.034,d+.005,.357,.019,metal);
      for(const [v,l] of [[.08,.391],[.013,.391],[-.011,.31],[-.024,.274],
        [-.037,.291],[-.05,.216],[-.103,.154],[-.115,.279]]){
        m.panel(u,y+v,d+.003,l,.0032,metal,ENAMEL)
      }
    }else{
      m.tube([u,y+.097,d-.014],[u,y+.097,d+.002],.042,.04,metal,10,ENAMEL,1,true);
      m.panel(u,y+.026,d+.003,.259,.004,metal,ENAMEL);
      capitals(m,'WISCONSIN',u,y+.054,d+.005,.17,.017,metal);
      capitals(m,'STATE REGISTER OF',u,y+.003,d+.005,.306,.017,metal);
      capitals(m,'HISTORIC PLACES',u,y-.044,d+.005,.288,.018,metal)
    }
  }
}

// The oblique photo from Langdon shows brickwork around the
// wooden fanlight, set back within the deep, wider barrel vault. Keep
// the stone courses returning inside the porch on the way to the door.
function reveal(m,n,x,y,t,z,r,d){
  const a=leafRadius,width=r-a,h=1.578;
  const lod=m.buildingLod;
  if(lod)arch(m,n,x,t,a,r,d,d,0xbf8171,TOWER_BOND,0,0,width,(r+a)*PI*.5);
  else voussoirs(m,n,x,t,a,d,3,width,0xbc9287);
  for(const s of signs){
    const u=x+s*(a+width*.5),edge=x+s*r;
    if(lod){
      m.panel(u,(y+t)*.5,d,width,t-y,0xbf8171,TOWER_BOND,width,t-y);
      continue
    }
    m.panel(u,y+h*.5,d,width,h,0x94715e,SPLIT_STONE,.57,4);
    m.panel(u,t-.298,d,width,t-y-h,0xb89587,TOWER_BOND,width,t-y-h);
    // A slight projection exposes the top bed and the front stone face.
    const side=edge-s*.029,l=s>0?d:z,b=s>0?z:d;
    m.quad([side,y,l],[side,y,b],[side,y+h,b],[side,y+h,l],0x916d58,SPLIT_STONE,1.462,4);
    m.quad([side,y+h,l],[side,y+h,b],[edge,y+h,b],[edge,y+h,l],0xa67a68,CUT_STONE);
    m.panel((side+edge)*.5,y+h*.5,z,.029,h,0x816353,CUT_STONE)
  }
}

// The outer wall has been cut away up to 'ceiling'. Fill the spandrels,
// reveal a continuous brick vault and recess the door to the vestibule.
export function portal(m,x,y,z,ceiling,r,main){
  const h=2.174,t=y+h,depth=main?1.534:1.194,d=z-depth;
  const lod=m.buildingLod;
  const n=lod===2?6:lod?12:main?28:16;
  if(!lod){
    portalArch(m,x,t,z,r,n,main);
    if(main){
      for(const s of signs){
        ledge(m,x+s*(r+gauge*.5),t-.298,z,gauge,.596,.056,0xad8370,CUT_STONE,true)
      }
      lantern(m,x,t+r,z-.529)
    }
  }
  spandrel(m,n,x,t,r,ceiling,z);
  const face=lod?z:z+.017;
  jambs(m,x,y,face,2*r,h,face-d,0xc78e77);
  arch(m,n,x,t,r,r,d,face,0xd7a290,TOWER_BOND,0,0,face-d,PI*r);
  if(main)reveal(m,n,x,y,t,z,r,d);
  const a=main?leafRadius:r;
  if(lod===2){
    m.quad([x-r,y,z],[x+r,y,z],[x+r,y,d],[x-r,y,d],0xa49a8c,PAVING);
    m.panel(x,y-.263,z,2*r,.526,0x997d68,PAVING);
    m.panel(x,y+h*.5,d,2*a,h,0x583a2b,OAK);
    fan(m,n,x,t,a,d,0xa89582,GLASS);
    return
  }
  if(!main)westLeaves(m,x,y,d,r,n);
  else if(lod===1){
    m.panel(x,y+h*.5,d,2*a,h,0x986239,OAK);
    fan(m,n,x,t,a,d,0xdccbb8,GLASS);
    fan(m,n,x,t,a*.596,d+.036,0x986239,OAK);
    joint(m,x,y+1.773,d+.059,.203,3.517);
    for(const s of signs)joint(m,x+s*a*.552,y+h*.5,d+.041,.113,h)
  }else mainLeaves(m,x,y,d,a,n);
  m.box(x,y-.115,(z+d)*.5,2*r,.228,depth+.447,0xb9af9e,PAVING,1.12);
}

export function tablet(m,x,z){
  // A semicircular sash sits directly on the NPS-recorded stone tablet.
  // Use only the egg-and-dart strip of the existing dentil moulding.
  const c=0xa47158;
  ledge(m,x,2.357,z,2.127,1.471,.105,c,CUT_STONE,true);
  ledge(m,x,3.269,z,2.268,.269,.197,0x9d765d,CUT_STONE,true);
  if(m.buildingLod)return;
  // The pair of register plaques sits just west of the carved stone.
  plaques(m,x-2.193,z);
  const trim=0xba886d,ink=0x765044;
  m.panel(x,2.357,z+.108,1.964,1.265,0xb7846c,CUT_STONE);
  for(const s of signs){
    const a=x+s*1.002,y=2.355+s*.679;
    m.quad([x-1.036,y-.048,z+.129],[x+1.036,y-.048,z+.129],
      [x+1.036,y+.048,z+.129],[x-1.036,y+.048,z+.129],trim,DENTIL,8,.327,0,.069);
    m.quad([a+.048,1.714,z+.129],[a+.048,2.996,z+.129],
      [a-.048,2.996,z+.129],[a-.048,1.714,z+.129],trim,DENTIL,5,.327,0,.069)
  }
  capitals(m,'ARMORY AND GYMNASIUM',x,2.81,z+.117,1.731,.089,ink);
  capitals(m,'OF THE UNIVERSITY',x,2.623,z+.117,1.507,.087,ink);
  capitals(m,'OF WISCONSIN',x,2.446,z+.117,1.211,.082,ink);
  m.panel(x-.62,2.036,z+.119,.518,.293,0xd4997e,DATE);
  capitals(m,'ERECTED BY THE BOUNTY',x+.261,2.119,z+.117,1.16,.054,ink);
  capitals(m,'OF THE STATE',x+.261,1.975,z+.117,.828,.061,ink)
}
