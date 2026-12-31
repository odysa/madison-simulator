import {PI} from './geo.js';
import {shade} from './mesh.js';
import {ivory,hipRoof,arch,steps,leafDoor} from './landmark-kit.js';
import {casement,shelf,balustrade,halfLight} from './landmark-masonry.js';
import {shrubs} from './landmark-planting.js';
import {COLUMN,CUT_STONE,PAVING,BRONZE,ENAMEL,GLASS,BALUSTER,CARTOUCHE,VOLUTE,FRET,ROSETTE,LEADED,DENTIL,capitals} from './landmark-surfaces.js';

// The State Historical Society library, Ferry & Clas, 1896–1900.
// Bedford limestone and three visible stories. The upper two rings of
// windows light a single reading room. The book stacks continue west.
const trim=0xe5dac6,cream=0xf6eddb,honey=0xcfc0a8,dark=0x554b40,metal=0x484035;
const A=-PI*.5+.01547,X=27.926,Z=177.593;
const entryBay=3.386;

function ionic(m,x,z){
  const near=!m.buildingLod;
  m.tube([x,6.433,z],[x,16.809,z],.556,.437,cream,near?20:8,COLUMN);
  if(!near){
    m.box(x,16.831,z,1.189,.454,1.106,cream);
    return
  }
  m.box(x,6.479,z,1.362,.236,1.362,trim,CUT_STONE);
  for(const [y,r,R,h,c] of [[6.639,.669,.641,.119,cream],[6.75,.641,.562,.103,honey],[6.862,.602,.566,.11,cream],
    [16.407,.465,.464,.086,trim],[16.538,.445,.545,.153,cream],[16.672,.563,.601,.137,honey]]){
    m.cyl(x,y,z,r,h,c,14,R,CUT_STONE,false)
  }
  m.box(x,16.946,z,1.276,.232,1.337,trim,CUT_STONE);
  m.panel(x,16.59,z+.694,1.584,1.033,cream,VOLUTE);
  for(const s of [-1,1]){
    const u=x+.469*s;
    m.tube([u,16.73,z-.579],[u,16.73,z+.679],.223,.204,trim,10,CUT_STONE,1,true);
    m.panel(u,16.704,z+.689,.635,.451,trim,DENTIL)
  }
}

// Segmental and triangular caps alternate on each of the end pavilions.
function hood(m,x,y,segmental){
  const n=segmental?10:2;
  const p=(j,dy,z)=>{
    const t=j/n*2-1;
    return [x+1.438*t,y+dy+(segmental?.538*(1-t*t):.64*(1-Math.abs(t))),z]
  };
  for(let i=0;i<n;i++){
    m.quad(p(i,-.052,.241),p(i+1,-.052,.241),p(i+1,.12,.241),p(i,.12,.241),honey,CUT_STONE);
    m.quad(p(i,.036,.469),p(i+1,.036,.469),p(i+1,.143,.469),p(i,.143,.469),cream,CUT_STONE);
    m.quad(p(i,.143,.469),p(i+1,.143,.469),p(i+1,.143,.019),p(i,.143,.019),trim,CUT_STONE);
    m.quad(p(i,.036,.249),p(i+1,.036,.249),p(i+1,.036,.469),p(i,.036,.469),0xb2a18e,CUT_STONE)
  }
  m.panel(x,y-.282,.356,1.854,1.023,trim,CARTOUCHE)
}

function windowStack(m,x,z,outer,segmental){
  const near=!m.buildingLod;
  casement(m,x,6.807,z,1.724,3.649,0,2,metal,near);
  if(!near){
    m.panel(x,13.847,z+.056,1.715,2.557,0xc5c4c2,outer?GLASS:LEADED,4,6);
    return
  }
  m.panel(x,6.596,z+.083,2.36,.21,honey,DENTIL,4);
  if(outer){
    shelf(m,x,11.013,.136,2.649,.351,trim);
    hood(m,x,11.499,segmental)
  }else{
    m.box(x,11.411,z+.099,2.673,.752,.233,trim,CUT_STONE);
    m.panel(x,11.414,z+.228,1.257,.509,honey,PAVING);
    for(const s of [-1,1])m.panel(x+s*.978,11.4,z+.234,.6,.632,trim,CARTOUCHE)
  }
  // A shallow segmental arch above a taller double-hung sash.
  const bottom=12.416,h=2.532,d=z+.16;
  m.panel(x,bottom+h*.5,z+.041,1.729,h,0xd6dddc,outer?GLASS:LEADED,4,6);
  if(outer)m.panel(x,bottom+h*.508,z+.064,1.735,.083,metal,ENAMEL);
  m.box(x,bottom-.11,d,2.191,.161,.309,trim,CUT_STONE);
  for(const s of [-1,1]){
    m.box(x+s*.94,bottom+h*.5,z+.117,.161,h+.112,.266,trim,CUT_STONE);
    m.panel(x+s*.84,bottom+h*.5,z+.054,.048,h,metal,ENAMEL);
    m.panel(x+s*.915,bottom+h*.5,z+.258,.016,h,honey)
  }
  const top=(j,y,Z)=>{
    const t=j*.33333333-1;
    return [x+t*1.031,bottom+h-.108+y+.228*(1-t*t),Z]
  };
  for(let j=0;j<6;j++){
    m.quad(top(j,-.011,z+.048),top(j+1,-.011,z+.048),top(j+1,-.011,z+.269),top(j,-.011,z+.269),dark);
    m.quad(top(j,-.011,z+.269),top(j+1,-.011,z+.269),top(j+1,.175,z+.269),top(j,.175,z+.269),trim,CUT_STONE)
  }
  m.panel(x,bottom+h+.342,z+.285,1.863,.861,cream,CARTOUCHE)
}

// The original first-floor windows have been blocked with stone. A
// shallow strip continues into the recess, with a flat arch above it.
function blindWindow(m,x,front){
  const z=front?.062:.029,h=2.667,y=1.009,w=1.753;
  if(m.buildingLod){
    m.panel(x,y+h*.5,z+.028,w,h,0xcebea8,PAVING,1.87,3.1);
    return
  }
  m.panel(x,y+h*.5,z+.014,w,h,0xbcab93,CUT_STONE);
  for(let i=0;i<5;i++){
    m.panel(x,y+(i+.5)*h/5,z+.023,w-.039,h/5-.013,shade(trim,.848+i*.012),CUT_STONE)
  }
  m.box(x,y-.064,z+.139,w+.248,.138,.378,trim,CUT_STONE);
  for(const s of [-1,1]){
    const u=x+s*w*.5;
    m.quad([u,y,z],[u,y,z+.297],[u,y+h,z+.297],[u,y+h,z],honey,CUT_STONE,1,1,0,0,[-s,0,0])
  }
  m.quad([x-w*.5,y+h,z],[x+w*.5,y+h,z],[x+w*.5,y+h,z+.293],[x-w*.5,y+h,z+.293],0x82786d);
  for(let i=0;i<7;i++){
    const p=(j,d)=>[x+(j/7-.5)*(w+.62*d),y+h+.836*d,z+.307];
    m.quad(p(i,0),p(i+.983,0),p(i+.983,1),p(i,1),i%2?cream:trim,CUT_STONE)
  }
}

function elevation(m,half,center,n,outerCount,front){
  const far=m.buildingLod===2,near=!m.buildingLod;
  const width=2*half,bay=(2*center-2.419)/(n-1),wing=half-center;
  const recess=-2.229;
  m.panel(0,9.324,recess,center*2+.196,22.323,0xe3dccd,9,center*.532,6.298);
  m.box(0,1.711,-1.234,width,7.708,2.507,cream,PAVING,.993);
  m.box(0,18.371,-1.112,width,2.738,2.283,cream,PAVING,1.25);
  m.box(0,17.161,-.27,width+.036,.35,1.405,trim,CUT_STONE);
  m.box(0,19.479,-.661,width+.836,.385,2.703,cream,CUT_STONE);
  m.box(0,5.591,-1.182,width+.107,1.482,2.473,trim,CUT_STONE);
  for(const s of [-1,1]){
    const u=s*(center+wing*.5);
    m.box(u,11.669,-1.208,wing,10.787,2.471,trim,PAVING,1.191);
    if(far)continue;
    for(let j=0;j<outerCount;j++){
      windowStack(m,u+(j-(outerCount-1)*.5)*(wing-.608)/outerCount,.047,true,j===1)
    }
    m.panel(u,5.826,.097,wing-.881,.65,honey,BALUSTER,Math.round(wing/.302));
    // Jambs close the gap between the front and the deep portico wall.
    m.box(s*(center-.202),11.649,-1.012,.619,10.881,2.345,cream,PAVING,1.021)
  }
  if(far){
    for(let j=0;j<n;j++)m.box((j-(n-1)*.5)*bay,11.66,-.688,1.123,10.721,1.087,cream);
    return
  }
  for(let j=0;j<n;j++){
    const x=(j-(n-1)*.5)*bay;
    ionic(m,x,-.592);
    m.box(x,5.808,-.113,1.463,.867,.814,cream,CUT_STONE);
    if(j<n-1){
      windowStack(m,x+bay*.5,recess,false,false);
      m.panel(x+bay*.5,5.789,.129,bay-1.386,.779,trim,BALUSTER,6);
    }
  }
  shelf(m,0,6.307,.154,width+.093,.46,cream);
  shelf(m,0,5.173,.192,width+.226,.545,trim);
  shelf(m,0,19.107,.31,width+.405,.661,cream,1);
  shelf(m,0,17.464,.067,width+.169,.591,cream);
  if(near){
    m.panel(0,4.893,.34,width,.276,trim,FRET,Math.round(width/.379));
    m.box(0,.376,.186,width,.932,.461,trim,PAVING,1.328);
    shelf(m,0,.783,.251,width+.024,.383,trim);
    m.panel(0,17.824,.046,width,.239,honey,DENTIL,Math.round(width/.611));
    m.panel(0,18.72,.041,width,.257,trim,DENTIL,Math.round(width/.459))
  }
  const stepCount=front?18:10,spacing=width/stepCount;
  for(let i=0;i<stepCount;i++){
    const u=(i+.5)*spacing-half;
    if(front&&Math.abs(u)<5.98)continue;
    blindWindow(m,u,front);
    if(!near)continue;
    const off=front?.359:.326;
    // Short panels between the openings, cut along the joint courses.
    for(const s of [-1,1]){
      const w=spacing*.5-.876;
      m.panel(u+s*(spacing*.5-w*.5),2.336,off,w,2.691,cream,PAVING,1,2.728)
    }
  }
  if(front){
    balustrade(m,0,19.654,.098,center*2,12);
    for(let s of [-1,1]){
      const u=s*(center+wing*.5);
      m.box(u,20.172,.056,wing,.987,.521,cream,CUT_STONE);
      m.box(u,20.698,.081,wing+.063,.122,.684,trim,CUT_STONE);
      if(!near)continue;
      for(let j=-1;j<=1;j++){
        const a=u+j*wing*.314;
        m.box(a,20.136,.341,1.012,1.132,.178,trim,CUT_STONE);
        m.panel(a,20.177,.439,.756,.812,cream,CUT_STONE)
      }
    }
  }else balustrade(m,0,19.654,0,width,8)
}

function arcade(m){
  const z=1.806,y=2.916,r=1.157;
  m.box(0,4.779,z*.5,11.418,1.294,z,trim,PAVING,.875);
  for(let j=-1;j<=1;j++){
    const x=j*entryBay;
    leafDoor(m,x,.048,.139,r*2.013,y-.089,2,0x796050);
    halfLight(m,x,y,.091,r,trim,metal,5);
    const point=(a,b,d)=>[x+b*Math.cos(a),y+b*Math.sin(a),d];
    const n=m.buildingLod?7:17;
    for(let i=0;i<n;i++){
      const a=i*PI/n,b=(i+1)*PI/n;
      const A=point(a,r,z),B=point(b,r,z);
      m.quad(A,B,[B[0],4.16,z],[A[0],4.16,z],trim,CUT_STONE);
      m.quad(point(a,r,.044),point(b,r,.044),B,A,honey,CUT_STONE);
      if(!m.buildingLod&&i%2===0)
        m.quad(point(a,r-.007,.17),point(b,r-.007,.17),point(b,r-.007,z-.064),point(a,r-.007,z-.064),trim,ROSETTE,1,4)
    }
    if(m.buildingLod)continue;
    arch(m,x,y,z,r,.264,cream,13);
    m.ring(x,y,z+.121,r+.049,.044,trim,20,4,'xy',0,PI);
    m.ring(x,y,z+.112,r+.234,.036,ivory,20,4,'xy',0,PI);
    m.panel(x,y+r+.312,z+.193,.884,.549,cream,ROSETTE);
  }
  for(const i of [-1.5,-.5,.5,1.5]){
    const x=i*entryBay;
    m.box(x,2.088,z*.5,entryBay-r*2,4.164,z,cream,PAVING,.964);
    m.box(x,y-.032,z*.5,1.238,.17,z+.19,trim,CUT_STONE);
    if(m.buildingLod)continue;
    m.box(x,.279,z*.5,1.241,.519,z+.216,honey,CUT_STONE);
    m.box(x,y-.16,z*.5,1.171,.089,z+.129,honey,CUT_STONE);
    m.panel(x,2.103,z+.114,.932,1.212,trim,CARTOUCHE);
    m.panel(x,2.106,z+.062,1.011,1.316,honey,CUT_STONE);
    m.box(x,3.91,z+.217,.729,1.075,.477,trim,CUT_STONE);
    m.box(x,4.386,z+.354,.878,.391,.636,cream,CUT_STONE);
    m.panel(x,3.898,z+.469,.776,1.131,trim,CARTOUCHE);
    m.panel(x,4.385,z+.678,.904,.462,cream,DENTIL)
  }
  shelf(m,0,4.683,z+.322,11.714,1.113,trim,1);
  m.box(0,4.998,z+.194,11.522,.508,1.351,honey,CUT_STONE);
  balustrade(m,0,5.257,z+.447,11.298,5)
}
function landing(m,b){
  // The three paths on Library Mall meet the same broad brass-railed
  // stair. Ground on the lawn is almost two metres below the threshold.
  const stone=0xd0c7b8;
  m.box(0,-.481,3.026,64.829,1.068,6.091,stone,PAVING,1.334);
  m.box(0,-1.034,7.624,18.144,2.175,3.483,stone,PAVING,1.334);
  steps(m,0,-.003,9.353,12.27,10,4.866,1.675,false,stone);
  for(const s of [-1,1]){
    const u=s*20.897;
    m.box(u,-.536,6.028,23.774,1.182,.691,honey,PAVING,1.228);
    balustrade(m,u,.047,6.021,23.246,6);
    m.box(s*7.704,-.65,9.218,3.018,1.402,.631,honey,PAVING,1.333);
    balustrade(m,s*7.687,.047,9.218,2.666,1);
    m.box(s*9.124,-.821,7.619,.581,1.714,3.416,honey,PAVING,1.286);
    const p=m.point(s*9.124,0,7.619);
    m.at(p[0],b[3],p[2],A-s*PI*.5);
    balustrade(m,0,.047,0,3.099,1);
    const d=s<0?-.495:-.431;
    m.at(X,b[3],Z,A);
    const q=m.point(s*32.42,0,3.078);
    m.at(q[0],b[3],q[2],A-s*PI*.5);
    steps(m,0,0,0,5.819,4,1.922,-d+.061,false,stone);
    m.at(X,b[3],Z,A);
    if(m.buildingLod)continue;
    const brass=0xd7b26f;
    for(const u of [2.083*s,5.923*s]){
      for(let i=0;i<4;i++){
        const v=9.469+1.464*i,y=.061-.491*i;
        m.cyl(u,y+.479,v,.046,1.098,brass,7,.046,BRONZE);
        m.cyl(u,y+.094,v,.103,.069,0x9f8154,10,.084,BRONZE);
        m.cyl(u,y+.959,v,.071,.083,brass,8,.071,BRONZE)
      }
      const p=[u,1.096,9.456],q=[u,-.39,13.924];
      m.tube(p,q,.052,.052,brass,10,BRONZE);
      m.tube(p,[u,p[1],p[2]-.327],.053,.056,brass,10,BRONZE,1,true);
      m.tube(q,[u,q[1],q[2]+.294],.053,.056,brass,10,BRONZE,1,true)
    }
    // Wayfinding signs in the garden are much smaller than the windows.
    const x=s*15.852,y=-.731,z=10.127;
    const blue=0x112e62;
    for(const a of [-1,1])m.box(x+a*.939,y+.07,z,.062,1.701,.071,blue,ENAMEL);
    m.box(x,y+.534,z,1.873,.733,.068,blue,ENAMEL);
    m.panel(x-.891,y+.534,z+.039,.093,.705,0xc5a466,BRONZE);
    for(const [str,h] of [['WISCONSIN',.673],['HISTORICAL',.528],['SOCIETY',.383]]){
      capitals(m,str,x,y+h,z+.047,1.414,.11,ivory)
    }
  }
}

export function historicalSociety(m,b,w,lod){
  m.at(X,b[3],Z,A);
  hipRoof(m,0,19.823,-34.391,18.817,68.309,3.314,0xb5bbb0,13,.321);
  m.box(0,19.761,-16.96,65.12,.349,32.578,0xc9c5bd,37,2.84);
  elevation(m,32.453,19.543,12,3,true);
  if(lod!==2){
    arcade(m);
    landing(m,b);
    for(const s of [-1,1]){
      shrubs(m,w,12.53*s,7.713,4.463,5,1.2,312+s);
      shrubs(m,w,24.86*s,7.034,14.145,10,1.468,561+s);
      shrubs(m,w,22.78*s,7.988,7.998,6,.88,731+s);
    }
  }
  for(const s of [-1,1]){
    m.at(X,b[3],Z,A);
    const half=s<0?16.316:17.108;
    const p=m.point(s*32.432,0,-half);
    m.at(p[0],b[3],p[2],A-s*PI*.5);
    elevation(m,half,7.471,4,2,false);
    // The two smaller porticoes on the ends are slightly advanced.
    m.box(0,2.133,.682,14.751,5.885,1.226,cream,PAVING,.868);
    m.box(0,5.104,.795,15.228,.336,1.514,trim,CUT_STONE);
    if(lod===2)continue;
    for(let i=-1;i<=1;i++){
      const u=3.724*i;
      m.panel(u,1.661,1.304,2.078,2.234,0xb9bbb9,GLASS);
      if(!lod){
        arch(m,u,2.674,1.357,1.076,.281,trim);
        halfLight(m,u,2.674,1.319,1.026,cream,metal,3);
        m.panel(u,1.608,1.329,2.009,2.11,0xd1d6d7,LEADED,4,5);
        for(const j of [-1,1])m.box(u+j*1.162,1.654,1.376,.247,2.209,.247,trim,CUT_STONE)
      }
    }
    balustrade(m,0,5.287,1.121,14.488,4)
  }
  m.at()
}
