import {PI} from './geo.js';

import {GLASS,ENAMEL,CUT_STONE,BRONZE,PAVING,MILK_GLASS} from './landmark-surfaces.js';
import {inscription} from './landmark-kit.js';

// Covered concessions. The open service counters occupy the footprints
// of two mapped structures. Keep the roof edges, hatch and slab on the
// same frame so oblique approaches never reveal a second facade.
export const stands=[
  {id:565832283,brat:true,x:4.976,z:21.416,a:-PI*.5+.009,w:8.794,d:7.729},
  {id:565832280,brat:false,x:62.267,z:12.369,a:-.064,w:8.927,d:5.419}
];
const painted=0xbcc7bd,steel=0x788681,border=0x435d59,iron=0x242523;
const pale=0xfff7e6,stone=0xf2e6cb;
export function kiosk(m,b,w,lod){
  const stand=stands.find(s=>s.id===b[0]);
  const {x,z,a,brat,w:W,d:D}=stand;
  m.at(x,2.352,z,a);
  const l=W*.5,d=D*.5,F=d+.434;
  if(lod===2){
    m.box(0,.321,0,W,3.362,D,stone,46,2.363);
    m.box(0,2.416,0,W-.251,1.154,D-.259,0x484d47);
    m.box(0,3.167,0,W+.873,.492,D+.923,border);
    return
  }
  // Red granite sill over a rock-faced limestone plinth.
  m.box(0,-.579,0,W,3.183,D,stone,46,2.19);
  m.box(0,1.061,d-.293,W+.051,.097,.979,0x986856,37,.426);
  m.box(0,1.012,d+.084,W-.068,.026,.152,0x694e42);
  m.box(0,1.988,-d+.883,W-.359,2.238,1.554,0x5c635d,PAVING,1.335);
  m.box(0,1.041,-d+.059,W-.239,.163,.352,steel,ENAMEL);
  m.box(0,2.978,.026,W+.558,.143,D+.551,0xa3aaa2,ENAMEL);
  m.box(0,3.181,.017,W+.794,.258,D+.822,painted,ENAMEL);
  m.box(0,3.351,.017,W+.854,.104,D+.862,brat?0x8a938a:border,ENAMEL);
  for(const s of [-1,1]){
    const u=s*(l-.161);
    for(const v of [d-.141,-d+.164]){
      m.box(u,2.041,v,.178,2.081,.172,painted,ENAMEL);
      m.box(u,2.899,v,.235,.219,.222,steel,ENAMEL);
      m.box(u,1.107,v,.234,.151,.212,steel,ENAMEL)
    }
    m.box(u,2.868,0,.194,.182,D+.546,0xaeb8af,ENAMEL);
    m.box(u,1.08,.016,.534,.124,D+.089,0x9b6d57,37,.694);
    m.box(u,1.862,-.634,.117,1.559,D-1.723,0xc5cfcf,GLASS);
    if(!lod){
      for(let v of [-.348,.21,.701])m.box(u,1.881,(D-1.65)*(v-.218),.161,1.578,.072,painted,ENAMEL);
      m.box(u,2.627,-.603,.189,.111,D-1.599,steel,ENAMEL)
    }
  }
  m.box(0,2.835,d-.362,W+.044,.146,.169,0x7c8c84,ENAMEL);
  // Back panels and recessed equipment well.
  m.box(0,2.023,-d-.022,W-.136,1.926,.156,0xbac4b8,ENAMEL);
  for(let j=-2;j<=2;j++){
    const u=j*1.661;
    m.panel(u,2.062,-d+1.709,1.562,1.416,0xc4cbc0,GLASS);
    if(!lod)m.box(u-.819,2.014,-d+1.707,.052,1.836,.066,steel,ENAMEL)
  }
  for(let i=-1;i<=1;i++){
    const u=1.972*i+(brat?0:1.118);
    m.box(u,2.482,d-.039,1.865,.763,.085,iron,ENAMEL);
    m.panel(u,2.482,d+.009,1.803,.699,brat?0xc78e49:0x38332e);
    if(!lod){
      for(const s of [-1,1])m.box(u+s*.697,2.892,d-.059,.039,.217,.053,iron,ENAMEL)
    }
  }
  const offset=brat?0:-1.166;
  const sign=(s,length,text,h)=>{
    m.box(offset+s*1.027,3.242,F+.024,1.682,.552,.184,pale,ENAMEL);
    m.box(offset+s*1.027,3.242,F+.135,1.681,.477,.047,0xf5aa28,ENAMEL);
    inscription(m,text,offset+s*1.058,3.245,F+.217,length,h,iron)
  };
  sign(-1,1.264,brat?'BRAT':'BBQ',.298);
  sign(1,1.307,'STAND',.272);
  // Original round, raised badge centered between the two words.
  m.tube([offset,3.257,F-.011],[offset,3.257,F+.282],.416,.416,pale,lod?13:23,ENAMEL,1,true);
  m.tube([offset,3.257,F+.283],[offset,3.257,F+.32],.39,.39,0xed982e,22,ENAMEL,1,true);
  m.tube([offset,3.257,F+.321],[offset,3.257,F+.336],.306,.306,0x342e29,20,ENAMEL,1,true);
  if(lod)return;
  for(let k=-1;k<=1;k++){
    const a=offset+k*.113;
    m.tri([a-.064,3.209,F+.341],[a+.062,3.204,F+.341],[a-.053,3.401+(1-Math.abs(k))*.074,F+.341],k?0xf6882e:0xffc432);
    m.panel(a,3.159,F+.341,.061,.102,0xd05a29)
  }
  // Sign mounting brackets, folded roof seam and recessed downlights.
  for(let i=0;i<8;i++){
    const u=(i-3.5)*1.119;
    m.box(u,2.883,.012,.047,.086,D+.582,steel,ENAMEL);
    m.box(u,3.411,.012,.039,.047,D+.833,border,ENAMEL);
    if(i%2===0){
      m.cyl(u,2.832,d-.476,.113,.056,steel,8,.09,ENAMEL);
      m.cyl(u,2.798,d-.476,.071,.019,0xffdfae,8,.071,MILK_GLASS)
    }
  }
  for(const s of [-1,1]){
    m.box(offset+s*.703,3.575,F-.066,.041,.336,.062,steel,ENAMEL);
    const u=s*3.92;
    m.oval(u,2.921,d+.212,.089,.066,.084,0x454744,7,4);
    m.cyl(u,2.975,d+.219,.101,.064,painted,9)
  }
  m.box(offset,3.728,F-.066,1.407,.036,.062,steel,ENAMEL);
  m.box(0,1.493,-d+1.994,W-.431,.97,.66,0x666f68,ENAMEL);
  m.box(0,1.979,-d+1.979,W-.286,.072,.731,0x8f978d,ENAMEL);
  equipment(m,brat,d);
  m.at(x,2.352,z,a+PI);
  for(let i=-2;i<=2;i++){
    const u=i*1.696;
    m.box(u,2.002,d+.138,1.635,1.598,.107,0x54615a,ENAMEL);
    m.panel(u,2.003,d+.203,1.495,1.472,0xcec9b7,brat&&i===0?ENAMEL:GLASS);
    m.box(u,2.836,d+.155,1.696,.108,.116,steel,ENAMEL)
  }
  m.box(0,.217,d+.069,W-.169,.145,.222,0xb6a891,CUT_STONE);
  if(!brat){
    m.box(0,3.311,d+.472,3.781,.503,.203,0xf1a72f,ENAMEL);
    inscription(m,'BBQ STAND',0,3.317,d+.586,3.163,.328,iron)
  }
  m.at()
}


function equipment(m,brat,d){
  const counter=d-.318;
  // Stainless tap manifolds, wooden levers and contrasting ferrules.
  for(const s of [-1,1]){
    const x=brat?s*1.876:s*1.722+.018;
    for(let k of [-1,1]){
      m.cyl(x+k*.484,1.202,counter,.033,.183,steel,7,.033,ENAMEL);
      m.cyl(x+k*.484,1.119,counter,.084,.029,painted,8,.083,ENAMEL)
    }
    m.box(x,1.32,counter,1.123,.119,.173,0xadaca6,ENAMEL);
    m.box(x,1.385,counter,1.122,.032,.177,painted,ENAMEL);
    for(let i=0;i<7;i++){
      const u=x+(i-3)*.146,top=1.634+.037*Math.cos(i*8.473);
      const tint=[0xf0e1bb,0xae4336,0xeaaa26,0x334f52,0xdcd4bc,0x8b5331,0x566f54][i];
      m.cyl(u,1.436,counter,.016,.087,0xcebe9c,6,.016,BRONZE);
      m.cyl(u,(1.471+top)*.5,counter,.031,top-1.471,tint,7,.047,ENAMEL);
      m.panel(u,top-.039,counter+.044,.043,.06,0xeee3c8);
      m.tube([u,1.337,counter+.074],[u,1.251,counter+.143],.014,.012,steel,6,ENAMEL)
    }
  }
  // Two slim ordering terminals and a refrigerated display.
  for(const u of brat?[-3.391,.19,3.204]:[-3.062,.191,2.778]){
    m.box(u,1.141,counter+.076,.363,.08,.173,iron,ENAMEL);
    m.box(u,1.236,counter+.077,.061,.238,.063,0x434d4d,ENAMEL);
    m.box(u,1.39,counter+.075,.371,.247,.063,iron,ENAMEL);
    m.panel(u,1.391,counter+.112,.329,.214,0x40818f,ENAMEL);
    m.panel(u,1.394,counter+.121,.279,.071,pale);
    m.box(u+.199,1.172,counter+.19,.103,.148,.051,iron,ENAMEL)
  }
  m.box(3.006,1.471,-.116,1.032,1.571,.897,0x303532,ENAMEL);
  m.panel(3.009,1.529,.341,.951,1.026,0xe4f2fb,GLASS);
  m.panel(3.009,2.167,.342,.953,.141,0xbf4434,ENAMEL);
  for(let i=0;i<4;i++)m.panel(3.006,1.252+.193*i,.35,.958,.03,steel,ENAMEL);
  m.box(-1.932,1.576,-.417,2.229,1.201,.742,0x585f59,ENAMEL);
  for(let i=0;i<11;i++)m.panel(-1.931,1.527+.049*i,-.039,1.984,.022,0x302f2b);
  m.box(-1.924,2.214,-.499,2.437,.106,.978,0x747a73,ENAMEL);
  for(let j=-2;j<=2;j++){
    const u=j*1.354;
    m.box(u,2.798,.236,.86,.092,.244,0x73776c,ENAMEL);
    m.box(u,2.726,.237,.734,.06,.186,0xffdaa3,MILK_GLASS)
  }
}

