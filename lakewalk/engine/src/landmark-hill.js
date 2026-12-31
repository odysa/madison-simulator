import {PI} from './geo.js';
import {hipRoof,gable,cornice,archedEntry,entrance,leafDoor,plaque,inscription,steps,limestone} from './landmark-kit.js';

const tan=0xf1dfc8,trim=0xd3be9f,metal=0x605e54;

export function dormitory(m,b,w,lod){
  const north=b[0]===37751913,a=(north?.144:.137)+(!north?PI:0);
  m.at(b.x,b[3],b.z,a);
  hipRoof(m,0,14.149,0,14.098,35.177,3.261,0xb3b4b8,13,.854);
  m.box(0,14.047,0,13.957,.35,35.013,0x715f51);
  for(let x of [-3.94,3.94])for(let z of [-12.752,12.752]){
    m.box(x,16.39,z,1.228,4.63,1.225,tan,8,3.327);
    if(lod<2)m.box(x,18.591,z,1.493,.268,1.499,trim)
  }
  if(lod===2)return;
  const rise=north?.657:.975,title=north?'NORTH HALL':'SOUTH HALL';
  for(let s of [-1,1]){
    m.at(b.x,b[3],b.z,a+(s===1?0:PI));
    cornice(m,0,13.852,17.34,13.547,trim,.407);
    for(let side of [-1,1])m.box(6.318*side,7.021,17.137,.539,13.872,.517,trim);
    m.box(0,2.126,17.164,5.557,4.333,.572,tan,8,3.211);
    entrance(m,0,.584,17.55,2.173,2.708,2,0xd9c5a9);
    m.box(0,3.982,17.603,4.049,.969,.576,trim);
    cornice(m,0,4.51,17.801,4.482,limestone,.66);
    plaque(m,title,0,3.944,17.938,3.282,.553);
    steps(m,0,.567,17.982,4.532,5,2.183,s===1?rise:1.66,lod===0)
  }
  m.at()
}

export function education(m,b,w,lod){
  m.at(-187,b[3],159.78,.013);
  hipRoof(m,-18.635,18.301,-18.829,16.229,42.76,4.205,0xe1d6c3,13,.587);
  hipRoof(m,.557,18.302,-8.977,28.471,19.018,2.298,0xc4c6bb,13,.957);
  m.box(18.317,19.099,-17.066,14.217,2.097,14.752,tan,8,3.259);
  m.box(18.317,20.212,-17.066,14.861,.477,15.448,trim);
  if(lod===2)return;
  m.box(0,3.672,.227,21.863,6.42,.714,tan,9,3.287);
  m.box(0,6.954,.601,22.294,.987,1.067,limestone);
  m.box(0,7.542,.663,22.683,.251,1.314,trim);
  for(let i=-1;i<=1;i++)archedEntry(m,i*4.255,1.114,.653,3.466,3.225,3,limestone,metal);
  m.box(0,.557,1.081,17.191,1.179,1.948,trim);
  steps(m,0,1.12,1.953,16.914,4,3.956,.546,true,0xdacdb7);
  inscription(m,'EDUCATION',0,6.909,1.179,8.539,.534,0x614938,.133);
  for(let s of [-1,1]){
    m.panel(s*8.476,3.954,.642,3.269,4.336,0xe9d5bb,19);
    const x=s*18.976;
    m.box(x,18.298,1.641,16.542,.726,.616,trim);
    cornice(m,x,18.863,1.886,16.702,limestone,.683);
    for(let j=-2;j<=2;j++){
      let u=x+3.777*j;
      m.box(u,11.337,1.669,.678,13.191,.428,trim);
      m.box(u,17.749,1.748,.966,.497,.479,limestone)
    }
  }
  cornice(m,0,17.961,.266,21.816,limestone,.68);
  for(let i=-2;i<=2;i++)m.box(i*4.059,12.646,.188,.716,9.948,.449,trim);
  m.at()
}

export function music(m,b,w,lod){
  const y=b[3],red=0xdcafa6,slate=0xaaa9a6;
  // Music Hall's steep paired gables and the broad auditorium behind.
  m.at(-127.339,y,277.921,.012);
  gable(m,0,8.976,.065,16.055,9.557,23.819,red,7,slate);
  hipRoof(m,25.469,9.019,-14.866,24.659,24.604,9.5,slate,13,.817);
  hipRoof(m,12.779,9.023,-13.64,18.008,10.561,5.48,slate,13,.345);
  m.at(-89.602,y,263.326,-PI/2+.009);
  gable(m,0,8.968,.052,14.346,9.625,13.837,red,7,slate);
  if(lod===2)return;
  for(let i=0;i<3;i++){
    if(i===1)m.at(-127.339,y,277.921,.012);
    if(i===2)m.at(-126.823,y,254.149,PI+.012);
    for(let j=-1;j<=1;j++){
      const h=j===0?6.239:4.147;
      m.panel(j*2.342,9.761+h*.5,.153,2.488,h,0xf0d1be,19);
      m.box(j*2.342,10.011,.237,1.857,.16,.408,0xb27e59)
    }
    m.box(0,9.307,.197,10.289,.273,.382,0xb16e48);
    for(let s of [-1,1]){
      m.box(s*4.76,8.623,.063,.707,8.08,.713,red,7,2.209);
      m.box(s*4.76,12.504,.071,.996,.331,.972,0xb38863)
    }
  }
  m.at(-127.339,y,277.921,.012);
  m.box(0,2.669,.064,5.113,5.754,.446,red,7,2.261);
  archedEntry(m,0,.554,.361,3.128,2.599,3,0xb27756);
  plaque(m,'MUSIC HALL',0,5.618,.329,3.653,.56);
  steps(m,0,.511,.686,5.486,5,2.558,.845,true);
  m.at()
}

export function vanHise(m,b,w,lod){
  // Low teaching wing, sunken plaza and the narrow nineteen-story tower.
  const a=.01,gold=0xdebb86;
  m.at(-577.05,b[3],151.487,a);
  m.box(0,4.699,0,47.334,15.507,22.976,0xe2c6a4,8,3.354);
  m.box(0,12.272,0,48.132,.675,23.68,0x968462);
  for(let j=0;j<4;j++){
    m.at(-577.05,b[3],151.487,a+j*PI/2);
    const side=j%2,e=side?23.722:11.576,len=side?22.772:47.173;
    m.panel(0,6.393,e,len,10.321,0xc9bfa8,18,side?6:12,3);
    if(lod<2)for(let i=0;i<4;i++)m.box(0,1.139+i*3.517,e+.146,len,.511,.464,gold)
  }
  m.at(-540.187,b[3],168.131,a);
  m.box(0,-3.018,0,36.808,7.741,42.694,0xd0beb0,10,4.22);
  m.box(0,1.065,0,37.135,.616,43.041,0xc5baa9,10,3.173);
  const x=-544.525,z=145.782;
  m.at(x,b[3],z,a);
  m.box(0,29.631,0,19.237,62.071,41.119,0xf2d7ae,8,3.376);
  m.box(0,60.313,0,20.293,1.054,41.921,0xbba174);
  m.box(0,61.122,0,12.264,1.071,40.476,gold);
  for(let j=0;j<4;j++){
    m.at(x,b[3],z,a+j*PI/2);
    const side=j%2,d=side?9.706:20.621,len=side?40.861:18.556,n=side?12:5;
    m.panel(0,31.667,d,len,55.704,0xc3bba6,18,n,17);
    for(let i=0;i<=n;i++){
      const u=len*(i/n-.5);
      m.box(u,31.599,d+.088,i===0||i===n?.961:.51,55.993,.672,gold);
      if(lod<2)m.panel(u,31.607,d+.448,.167,55.974,0x806748)
    }
    if(lod!==2)for(let k=0;k<17;k++)m.panel(0,3.951+k*3.275,d+.084,len,.572,0x6f604e);
    if(!side){
      m.box(0,31.67,d+.512,6.561,56.01,.95,0xf3d6ae,8,3.441);
      m.box(0,31.65,d+1.05,5.992,55.721,.271,0xdbc39d)
    }
  }
  if(lod===0){
    m.at(x,b[3],166.425,a);
    m.box(0,4.913,1.286,14.031,.796,3.752,trim);
    leafDoor(m,0,1.372,.624,8.65,3.004,6,metal);
    inscription(m,'VAN HISE HALL',0,4.917,3.209,8.721,.474,0x514231,.108)
  }
  m.at()
}

// The Van Vleck tower rises from the southeast end of a much lower lecturing
// wing. Extruding its full footprint would hide the rear of Bascom.
export function vanVleck(m,b,w,lod){
  const x=-380.45,y=b[3],z=250.487,a=.01,concrete=0xe1d3b9;
  m.at(x,y,z,a);
  m.box(0,19.765,0,15.54,33.773,32.31,concrete,10,3.567);
  m.box(0,36.637,0,16.224,.662,32.994,trim);
  m.box(.316,37.631,1.988,11.103,2.602,21.558,0xbeb19b,10,3.189);
  for(let j=0;j<4;j++){
    m.at(x,y,z,a+j*PI/2);
    const wide=j%2===1,d=wide?7.831:16.217,n=wide?9:4,len=wide?31.842:15.076;
    m.panel(0,20.551,d,len,30.836,0xdcd5cc,18,n,9);
    if(lod<2){
      for(let i=0;i<=9;i++)m.box(0,5.06+i*3.431,d+.105,len+.329,.934,.479,concrete);
      for(let i=0;i<=n;i++)m.box(len*(i/n-.5),20.613,d+.147,.671,31.783,.52,concrete)
    }
  }
  m.at(-416.447,y,241.991,a);
  m.box(0,6.456,0,55.77,4.944,16.354,concrete,10,3.359);
  m.panel(0,6.784,8.232,55.028,3.36,0xe4d8c6,18,14,1);
  m.box(0,8.951,0,56.249,.515,16.941,trim);
  if(lod===0){
    m.at(-380.34,y,234.081,PI+a);
    m.box(0,7.229,.864,11.288,.617,2.61,trim);
    leafDoor(m,0,3.511,.234,6.77,3.049,6,metal);
    inscription(m,'VAN VLECK HALL',0,7.221,2.212,8.432,.413,0x382f25,.13)
  }
  m.at()
}

export function birge(m,b,w,lod){
  const y=b[3],a=.146;
  m.at(-349.491,y,285.516,a);
  m.box(0,23.723,0,15.692,2.969,41.367,tan,8,3.292);
  m.box(0,25.217,0,16.273,.487,41.839,trim);
  for(let z of [-11.945,11.725])m.box(0,27.034,z,11.44,4.251,8.527,0xc2b9aa,10,3.627);
  m.at(-300.058,y,268.096,PI+a);
  m.box(0,22.977,-7.072,18.247,1.824,13.993,tan,8,3.396);
  if(lod<2){
    const floor=w.altitude(-300.058,267.812)-y+.374;
    m.box(0,floor+2.479,.228,12.181,5.361,1.377,tan,9,3.391);
    for(let j=-1;j<=1;j++)archedEntry(m,j*3.517,floor,.981,2.363,2.987,2,trim,0x504337);
    m.box(0,floor+5.282,.647,12.83,.853,1.171,trim);
    cornice(m,0,floor+5.911,.993,13.028,limestone,.692);
    inscription(m,'BIRGE HALL',0,floor+5.294,1.299,6.719,.466,0x4b3a2b,.131);
    steps(m,0,floor-.064,1.229,11.909,5,2.933,.663,true);
    for(let s of [-1,1])for(let i=0;i<2;i++){
      const x=s*(6.2+3.399*i);
      m.box(x,16.046,.13,.713,11.589,.431,trim);
      m.box(x,10.189,.123,.899,.401,.566,limestone);
      m.box(x,21.824,.129,1.07,.341,.538,limestone)
    }
  }
  m.at()
}

export function law(m,b,w,lod){
  // Glazed atrium overlooking the lawn on the long north face.
  const y=b[3];
  m.at(-189.72,y,238.92,PI+.005);
  m.box(0,10.265,-4.361,16.465,13.852,9.509,0x594e45);
  m.panel(0,10.242,.461,15.898,13.008,0xe3ddd2,18,5,3);
  m.box(0,17.326,-4.447,17.126,.489,9.888,0x73614c);
  hipRoof(m,0,17.51,-4.428,17.27,10.06,2.211,0xe0e2d9,14,.607);
  if(lod<2){
    for(let i=-3;i<=3;i++)m.box(i*2.674,10.356,.612,.197,13.551,.438,metal);
    m.box(0,7.692,1.323,15.527,.774,2.375,trim);
    m.box(0,7.156,1.393,15.856,.329,2.777,metal);
    const floor=w.altitude(-189.72,238.472)-y+.438;
    leafDoor(m,0,floor,.924,8.731,3.671,6,metal);
    inscription(m,'LAW SCHOOL',0,7.691,2.577,6.131,.456,0x473125,.117);
    m.box(0,floor-.358,1.29,11.863,.795,2.664,limestone);
    steps(m,0,floor,2.525,11.813,5,2.44,.731,false)
  }
  m.at()
}

export function universityClub(m,b,w,lod){
  const y=b[3];
  m.at(56.986,y,244.287,PI+.012);
  hipRoof(m,0,14.136,-18.734,21.921,37.467,4.313,0xb3b5af,13,.393);
  hipRoof(m,0,14.064,-42.273,25.272,11.763,4.732,0xb3b5af,13,.628);
  for(let s of [-1,1]){
    const x=s*6.337;
    gable(m,x,13.989,.164,6.61,3.491,7.63,tan,8,0xbdb9b3,.271);
    m.panel(x,15.346,.235,3.019,2.315,0xfaf0dc,16);
    m.box(x+s*2.06,15.645,-4.108,1.146,5.764,1.322,tan,8,3.29)
  }
  if(lod<2){
    m.box(0,2.831,.249,5.758,5.971,.782,tan,8,3.041);
    archedEntry(m,0,.214,.763,2.896,2.838,2,trim);
    plaque(m,'UNIVERSITY CLUB',0,5.289,.794,4.617,.579);
    steps(m,0,.206,1.029,5.638,4,2.45,.66,true)
  }
  m.at()
}
