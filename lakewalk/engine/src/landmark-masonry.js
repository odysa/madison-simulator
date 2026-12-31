import {PI} from './geo.js';
import {shade} from './mesh.js';
import {arch,ivory,limestone} from './landmark-kit.js';
import {GLASS,ENAMEL,CUT_STONE,PAINTED_SASH,IRON_SASH,DENTIL,BALUSTER,CREST,PAVING} from './landmark-surfaces.js';

const trim=0xddd1bb,shadow=0x766657;
export const paint=0xd3cfbc,green=0x40504b,metal=0x353934;

// True inset between the projecting masonry strips and the wooden stops.
// Window dimensions describe the opening itself, excluding the trim.
export function casement(m,x,y,z,w,h,cols=4,rows=6,frame=paint,dressed=false){
  const near=!m.buildingLod;
  const a=x-w*.5,b=x+w*.5,t=y+h,c=y+h*.5;
  const mat=cols<1?GLASS:frame===paint||frame===ivory?PAINTED_SASH:IRON_SASH;
  const glass=frame===paint?0xe2e6e7:0xdde2df;
  m.panel(x,c,z+.037,w+.15,h+.15,0x302e2b);
  m.panel(x,c,z+.058,w,h,glass,mat,Math.max(1,cols),rows);
  if(!near)return;
  const D=dressed?.233:.14,band=dressed?.194:.072;
  for(const s of [-1,1]){
    const u=x+s*w*.5,v=u+band*s;
    m.panel(u-s*.022,c,z+.076,.063,h+.018,frame,ENAMEL);
    m.panel((u+v)*.5,c,z+D,band,h+.121,trim,CUT_STONE);
    if(s<0){
      m.quad([u,y,z+D],[u,y,z+.047],[u,t,z+.047],[u,t,z+D],shade(trim,.749),CUT_STONE);
      if(dressed)m.quad([v,y,z],[v,y,z+D],[v,t,z+D],[v,t,z],trim,CUT_STONE)
    }else{
      m.quad([u,y,z+.047],[u,y,z+D],[u,t,z+D],[u,t,z+.047],shade(trim,.674),CUT_STONE);
      if(dressed)m.quad([v,y,z+D],[v,y,z],[v,t,z],[v,t,z+D],trim,CUT_STONE)
    }
    m.panel(x,c+s*(h*.5-.021),z+.081,w,.066,frame,ENAMEL);
    if(dressed)m.panel(v-s*.054,c,z+D+.006,.021,h,shadow)
  }
  m.panel(x,c,z+.091,w,.093,frame,ENAMEL);
  m.panel(x,y-.137,z+.018,w+2.7*band,.121,shadow,CUT_STONE);
  if(dressed){
    m.box(x,y-.071,z+.161,w+.589,.14,.403,limestone,CUT_STONE);
    m.box(x,t+.063,z+.103,w+2.35*band,.165,.274,limestone,CUT_STONE);
    m.box(x,t+.162,z+.169,w+2.49*band,.061,.282,trim,CUT_STONE);
    m.panel(x,t-.066,z+.078,w-.12,.044,0x28251e)
  }else{
    m.quad([a-.123,y-.094,z+.199],[b+.123,y-.094,z+.199],
      [b+.123,y,z+.199],[a-.123,y,z+.199],trim,CUT_STONE);
    m.quad([a-.123,y,z+.199],[b+.123,y,z+.199],[b+.123,y+.021,z],[a-.123,y+.021,z],ivory,CUT_STONE);
    m.panel(x,t+.031,z+.113,w+.141,.089,trim,CUT_STONE)
  }
}

export function halfLight(m,x,y,z,r,co=trim,frame=green,divisions=5){
  const n=m.buildingLod?7:15,start=m.tile.length;
  const pt=(u,v)=>m.v([x+u*r,y+v*r,z+.029],[0,0,1],[.823,.869,.867],(u+1)*divisions*.5,v*divisions*.5,IRON_SASH);
  pt(0,0);
  for(let j=0;j<=n;j++){
    pt(Math.cos(j*PI/n),Math.sin(j*PI/n));
    if(j)m.idx.push(start,start+j,start+j+1)
  }
  if(m.buildingLod)return;
  arch(m,x,y,z+.066,r,.189,co,11);
  m.box(x,y,z+.072,2*r+.083,.121,.139,frame,ENAMEL);
  m.box(x,y+r+.122,z+.134,.192,.299,.225,ivory,CUT_STONE)
}

// Horizontal masonry ledge with a dark drip under the overhang.
export function shelf(m,x,y,z,w,d=.46,co=limestone,lace=0){
  if(m.buildingLod){
    m.box(x,y,z,w,.27,d,co);
    return
  }
  m.box(x,y-.146,z,w-.087,.168,d*.698,shade(co,.789),CUT_STONE);
  m.box(x,y,z,w,.191,d,co,CUT_STONE);
  m.box(x,y+.107,z+.048,w+.121,.063,d+.113,shade(co,1.099),CUT_STONE);
  if(lace){
    m.panel(x,y-.213,z+d*.423,w-.142,.239,co,DENTIL,Math.max(2,Math.round(w/.479)),1);
    if(lace===2)m.panel(x,y+.435,z+.095,w-.247,.693,co,CREST,Math.max(2,Math.round(w/.848)),1)
  }
}

// Two hand-height rails sandwich the turned stone uprights. Each section
// ends with an ashlar pier, occasionally capped by a carved urn.
export function balustrade(m,x,y,z,w,sections,urns=false){
  const bay=w/sections;
  if(m.buildingLod){
    m.panel(x,y+.432,z,w,.863,trim,BALUSTER,Math.round(w/.283),1);
    m.box(x,y+.926,z,w+.189,.162,.361,limestone);
    return
  }
  m.box(x,y+.088,z,w+.151,.166,.381,trim,CUT_STONE);
  m.box(x,y+.931,z,w+.168,.134,.374,trim,CUT_STONE);
  m.box(x,y+1.004,z,w+.226,.063,.476,ivory,CUT_STONE);
  for(let i=0;i<=sections;i++){
    const u=x+(i-sections*.5)*bay;
    m.box(u,y+.51,z,.347,.758,.416,limestone,CUT_STONE);
    m.box(u,y+.911,z,.448,.213,.513,trim,CUT_STONE);
    if(i<sections)m.panel(u+.5*bay,y+.507,z+.045,bay-.318,.763,limestone,BALUSTER,Math.max(1,Math.round(bay/.316)),1);
    if(!urns)continue;
    m.box(u,y+1.082,z,.474,.174,.467,trim,CUT_STONE);
    m.cyl(u,y+1.25,z,.102,.19,trim,8,.271,CUT_STONE,false);
    m.cyl(u,y+1.387,z,.271,.085,trim,8,.263,CUT_STONE,false);
    m.cyl(u,y+1.486,z,.219,.116,trim,8,.072,CUT_STONE)
  }
}

export function quoins(m,x,base,z,h,w=1.199){
  if(m.buildingLod){
    m.panel(x,base+h/2,z+.032,w,h,limestone,PAVING,1,h/w);
    return
  }
  m.box(x,base+h/2,z+.046,w,h,.148,trim,PAVING,w/1.33,h>4);
  m.panel(x,base+h/2,z+.122,w-.021,h,trim,PAVING,.701,h/1.113)
}

// Shallow tapered finials above the roof tiles of the older buildings.
export function pots(m,x,y,z,count=2){
  const w=count*.523+.157;
  m.box(x,y-.824,z,w,3.086,.717,0xe5d6bc,PAVING,.974);
  m.box(x,y+.716,z,w+.092,.112,.824,trim,CUT_STONE);
  for(let k=0;k<count;k++){
    const u=x+(k-(count-1)*.5)*.524;
    m.cyl(u,y+1.127,z,.194,.735,0x966049,8,.175,CUT_STONE);
    if(!m.buildingLod){
      m.cyl(u,y+1.487,z,.231,.153,0x673d2d,9,.231,CUT_STONE);
      m.cyl(u,y+1.568,z,.161,.021,0x312620,9)
    }
  }
}

