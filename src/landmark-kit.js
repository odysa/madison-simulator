/** Reusable details in the local coordinate frame of a facade.
 * Positive z faces out toward the viewer. Dimensions are meters. */
import { PI } from './geo.js';
import { shade } from './mesh.js';
import {capitals,GLASS,ENAMEL,CUT_STONE,OAK,BRONZE,COLUMN,TERRACOTTA,STAIR} from './landmark-surfaces.js';
import {flagSheet,US_FLAG_TILE} from './flag-cloth.js';
export const limestone=0xe2d1b8, ivory=0xf9f1de, iron=0x383832, brick=0xe8c3b6, bronze=0x554733;

export function hipRoof(m,x,y,z,w,d,height,color=0xffffff,mat=13,hip=.7){
  const a=x-w/2,b=x+w/2,t=z-d/2,f=z+d/2,l=y+height;
  const u=[a,y,f],v=[b,y,f],A=[a,y,t],B=[b,y,t];
  const h=Math.min(w,d)*.493*hip;
  if(w>d){
    const topA=[a+h,l,z],topB=[b-h,l,z];
    m.quad(u,v,topB,topA,color,mat,w/3,Math.hypot(height,d*.5)/3).quad(B,A,topA,topB,color,mat,w/3,Math.hypot(height,d*.5)/3);
    m.tri(A,u,topA,color,mat,d/3,height/3).tri(v,B,topB,color,mat,d/3,height/3);
  }else{
    const topA=[x,l,t+h],topB=[x,l,f-h];
    m.quad(A,u,topB,topA,color,mat,d/3,Math.hypot(height,w*.5)/3).quad(v,B,topA,topB,color,mat,d/3,Math.hypot(height,w*.5)/3);
    m.tri(u,v,topB,color,mat,w/3,height/3).tri(B,A,topA,color,mat,w/3,height/3);
  }
}
export function gable(m,x,y,z,width,rise,d,co,mat=7,roof=0xc3cbd1,extend=.34){
  const a=x-width*.5,b=x+width*.5,r=y+rise;
  m.tri([a,y,z],[b,y,z],[x,r,z],co,mat,width/2.25,rise/2.25);
  m.tri([b,y,z-d],[a,y,z-d],[x,r,z-d],co,mat,width/2.25,rise/2.25);
  const top=[x,r+.07,z+extend],end=[x,r+.07,z-d-extend];
  for(const s of [-1,1]){
    let l=x+s*(width*.5+extend),h=y-extend*rise*2/width;
    const p=[l,h,z+extend],q=[l,h,z-d-extend];
    if(s<0)m.quad(p,top,end,q,roof,13,width/5,d/3);
    else m.quad(q,end,top,p,roof,13,width/5,d/3);
    m.tube(p,top,.124,.124,0x6b6860,5);
    m.tube(p,q,.145,.145,0x635d56,5)
  }
  m.tube(top,end,.15,.15,0x666662,6)
}
export function colonnade(m,x,y,z,width,n,h,r,co=ivory,detail=1){
  const slices=detail===0?16:detail===1?10:7;
  for(let i=0;i<n;i++){
    const u=x+(n===1?0:i/(n-1)-.5)*width;
    if(detail>0){
      m.box(u,y+.31*r,z,2.77*r,.62*r,2.77*r,co);
      m.cyl(u,y+h*.5,z,r,h-.873*r,co,slices,r*.85,COLUMN,false);
      m.box(u,y+h-.394*r,z,2.775*r,.79*r,2.775*r,co);
      continue
    }
    m.box(u,y+.235*r,z,2.96*r,.45*r,2.96*r,shade(co,.933),CUT_STONE);
    m.box(u,y+.07*r,z,2.975*r,.119*r,2.975*r,shade(co,.771),CUT_STONE);
    m.cyl(u,y+.64*r,z,r*1.32,.35*r,shade(co,.946),slices,r*1.25,CUT_STONE);
    m.tube([u,y+.808*r,z],[u,y+h-1.064*r,z],r,r*.84,co,slices,COLUMN,1);
    m.cyl(u,y+h-.88*r,z,r*.86,.52*r,co,slices,r*1.29,CUT_STONE);
    m.box(u,y+h-.275*r,z,2.92*r,.55*r,2.92*r,co,CUT_STONE);
    if(detail===0){
      for(const [at,rad,ht] of [[1,1.09,.17],[h/r-1.6,.935,.12],[h/r-1.36,.92,.12],[h/r-.61,1.32,.17]]){
        m.cyl(u,y+at*r,z,rad*r,ht*r,shade(co,.96),slices,rad*r,CUT_STONE,false)
      }
      m.cyl(u,y+.867*r,z,1.057*r,.112*r,shade(co,.77),slices,1.05*r,CUT_STONE,false)
    }
  }
}
export function cornice(m,x,y,z,width,co=limestone,d=.3){
  if(m.buildingLod===2){m.box(x,y,z,width,.37,d,co);return}
  m.box(x,y-.29,z,width-.16,.13,d*.5,shade(co,.71),CUT_STONE);
  m.box(x,y-.1,z,width,.27,d,co,CUT_STONE);
  m.box(x,y+.092,z,width+.25,.115,d+.26,shade(co,1.06),CUT_STONE);
}
export function pediment(m,x,y,z,width,h,co=ivory){
  m.tri([x-width*.5,y,z],[x+width*.5,y,z],[x,y+h,z],co,CUT_STONE);
  cornice(m,x,y,z,width+.21,co);
  for(const side of [-1,1]){
    const a=x+side*(width*.5+.16);
    for(const [v,d,r,c] of [[-.14,.065,.14,shade(co,.81)],[.084,.159,.18,co],[.28,.045,.083,0x726961]]){
      m.tube([a,y+v,z+d],[x,y+h+v,z+d],r,r,c,6)
    }
  }
}
export function arch(m,x,y,z,r,thick,co,segments=13){
  const P=(a,scale,d)=>[x+scale*Math.cos(a),y+scale*Math.sin(a),z+d];
  for(let i=0;i<segments;i++){
    const a=i*PI/segments,b=(i+1)*PI/segments;
    const key=i*2===segments-1,outer=r+thick*(key?1.23:1),depth=key?.17:.105;
    m.quad(P(a,r,depth),P(a,outer,depth),P(b,outer,depth),P(b,r,depth),shade(co,key?1.08:1-.085*(i%2)));
    m.quad(P(a,r,-.05),P(a,r,depth),P(b,r,depth),P(b,r,-.05),shade(co,.66));
  }
}
// Applied door trim has no rear face. Stop the returns inside the
// backing, leaving the outside profiles and their UVs in place.
function applied(m,x,y,w,h,back,front,color,tile,sill=false){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
  const L=[l,b,front],R=[r,b,front],A=[l,t,front],B=[r,t,front];
  const p=[l,b,back],q=[r,b,back],u=[l,t,back],v=[r,t,back];
  m.quad(L,R,B,A,color,tile);
  m.quad(p,L,A,u,color,tile);
  m.quad(R,q,v,B,color,tile);
  m.quad(A,B,v,u,color,tile);
  if(!sill)m.quad(p,q,R,L,color,tile)
}

export function leafDoor(m,x,y,z,w,h,n=2,wood=bronze){
  if(m.buildingLod){
    m.panel(x,y+h*.5,z+.053,w+.083,h+.056,0xbbafa3,18,n,1);
    return
  }
  // Raised face frame, glazed lights and recessed kick panels. Pulls sit
  // on the lock stiles rather than directly over the glazing.
  const dressed=m.featureDoor,aged=0x8f7449,frame=dressed?OAK:ENAMEL;
  m.panel(x,y+h*.5,z,w+.126,h+.089,0x201c18);
  m.box(x,y+.035,z+.127,w+.099,.074,.294,0x847967,BRONZE);
  for(let j=0;j<n;j++){
    const a=x+w*((j+.5)/n-.5),d=w/n;
    const g=d*.754,gh=h*.673,glazed=y+h*.605;
    const polished=shade(wood,1.13);
    // The bronze sill covers the lower ends of all door leaves.
    applied(m,a,y+h*.5,d-.037,h-.061,z-.0005,z+.0685,wood,frame,true);
    m.panel(a,glazed,z+.074,g+.057,gh+.059,0x1b1916);
    m.panel(a,glazed,z+.084,g,gh,0xf6f3e9,GLASS);
    m.panel(a,y+h*.136,z+.079,d*.771,h*.143,shade(wood,.754),frame);
    applied(m,a,y+h*.558,g+.076,.057,z+.068,z+.15,polished,frame);
    applied(m,a,glazed,.033,gh+.017,z+.073,z+.139,wood,frame);
    m.panel(a,y+.138,z+.09,d-.097,.118,0x837452,BRONZE);
    const latch=a+(j%2?-1:1)*d*.429,level=y+Math.min(h*.42,1.222);
    if(!dressed){
      applied(m,latch,level,.04,.412,z+.068,z+.1995,0xb18e59,BRONZE);
      continue
    }
    for(const side of [-1,1]){
      m.panel(a+side*(g*.5+.033),glazed,z+.087,.058,gh+.119,polished,OAK);
      m.panel(a,y+h*.136+side*h*.069,z+.101,d*.759,.022,shade(wood,1.244),OAK);
      m.panel(a,glazed+side*(gh*.5+.036),z+.088,g+.109,.061,wood,OAK);
      m.panel(a+side*d*.368,y+h*.136,z+.102,.021,h*.14,shade(wood,1.222),OAK)
    }
    m.panel(latch,level,z+.117,.109,.637,aged,BRONZE);
    m.cyl(latch,level,z+.246,.022,.519,0xc9a572,7,.022,BRONZE);
    for(let side of [-1,1]){
      const Y=level+side*.221;
      m.tube([latch,Y,z+.121],[latch,Y,z+.243],.035,.019,0xb79a6a,6,BRONZE);
      m.panel(latch,Y+side*.066,z+.132,.023,.017,0x453529)
    }
  }
}
export function entrance(m,x,y,z,w,h,n=2,co=limestone){
  m.box(x,y+h*.5,z,w+.52,h+.38,.28,co,CUT_STONE);
  m.box(x,y+h*.5,z+.154,w+.09,h+.08,.09,0x352922,OAK);
  leafDoor(m,x,y,z+.205,w,h,n);
  m.box(x,y+h+.23,z+.12,w+.77,.25,.65,shade(co,1.07),CUT_STONE);
  if(m.featureDoor){
    for(let s of [-1,1]){
      const a=x+s*(w*.5+.192);
      m.box(a,y+h*.5,z+.289,.217,h+.253,.391,co,CUT_STONE);
      m.box(a,y+.243,z+.311,.287,.478,.453,shade(co,.874),CUT_STONE);
      m.panel(a,y+h*.54,z+.491,.08,h-.566,shade(co,.811),CUT_STONE)
    }
    m.box(x,y+h+.433,z+.303,w+.962,.119,.594,shade(co,1.108),CUT_STONE)
  }
}
export function archedEntry(m,x,y,z,w,h,n=2,co=limestone,frame=iron){
  const r=w*.5,spring=y+h;
  if(m.buildingLod){
    m.panel(x,y+(h+r)*.49,z+.102,w*1.38,(h+r)*1.22,0xe8dace,19);
    leafDoor(m,x,y,z+.139,w,h,n,frame);
    return
  }
  leafDoor(m,x,y,z+.054,w,h,n,frame);
  for(const s of [-1,1]){
    m.box(x+s*(r+.185),y+h*.5,z+.143,.37,h,.29,co,CUT_STONE);
    m.box(x+s*(r+.181),spring-.03,z+.181,.52,.133,.363,shade(co,1.08));
  }
  // A continuous fanlight avoids texture seams along the metal muntins.
  const start=m.tile.length;
  const point=(u,v)=>m.v([x+r*u,spring+r*v,z+.104],[0,0,1],[.854,.888,.89],.5+u*.5,v,GLASS);
  point(0,0);
  for(let j=0;j<=18;j++){
    const t=j*PI/18;
    point(Math.cos(t),Math.sin(t));
    if(j)m.idx.push(start,start+j,start+j+1)
  }
  for(let j=1;j<8;j++)m.tube([x,spring,z+.136],[x+r*Math.cos(j*PI/8),spring+r*Math.sin(j*PI/8),z+.136],.025,.025,frame,4);
  arch(m,x,spring,z+.154,r,.377,co);
  m.box(x,spring,z+.158,w,.117,.136,frame,ENAMEL);
  if(m.featureDoor){
    const mat=m.warmMasonry?TERRACOTTA:CUT_STONE;
    m.ring(x,spring,z+.259,r+.024,.054,shade(co,.846),19,4,'xy',0,PI);
    m.ring(x,spring,z+.246,r+.336,.047,shade(co,1.08),19,4,'xy',0,PI);
    for(let s of [-1,1]){
      const a=x+s*(r+.188);
      m.box(a,y+.253,z+.203,.448,.507,.424,shade(co,.89),mat);
      for(let k=1;k<6;k++)m.panel(a,y+k*h/6,z+.301,.373,.018,shade(co,.644),mat);
      m.box(a,spring-.186,z+.17,.466,.116,.344,shade(co,.94),mat)
    }
    m.box(x,spring+r+.151,z+.344,.223,.346,.083,shade(co,1.116),mat)
  }
}
export function handrail(m,x,y,z,n,depth,rise){
  // Snap feet to tread centers. A short rolled return joins the handrail
  // and the lower crossbar at each end, leaving no exposed tube ends.
  const d=depth/n,h=rise/n,first=z+d*.5,last=z+depth-d*.5;
  const high=y+1.036,low=high-rise+h,cnt=Math.max(1,Math.ceil((last-first)/1.863));
  const radius=.031,offset=.123,c=0x343636;
  for(let k=0;k<=cnt;k++){
    const j=Math.round(k*(n-1)/cnt),Z=first+j*d,Y=high-j*h;
    m.cyl(x,Y-.499,Z,.029,1.013,c,6,.029,ENAMEL,false);
    m.cyl(x,Y-.958,Z,.085,.057,0x494a44,7,.063,ENAMEL);
    m.cyl(x,Y-.896,Z,.038,.087,0x685e49,6,.036,BRONZE,false)
  }
  for(const h of [0,offset*2]){
    m.tube([x,high-h,first],[x,low-h,last],radius,radius,c,7,ENAMEL);
    for(const s of [-1,1]){
      const Y=(s===1?low:high)-h,Z=s===1?last:first;
      m.tube([x,Y,Z],[x,Y,Z+s*.184],radius,radius,c,6,ENAMEL)
    }
  }
  m.ring(x,high-offset,first-.184,offset,radius,c,7,5,'zy',PI*.5,PI*1.5);
  m.ring(x,low-offset,last+.184,offset,radius,c,7,5,'zy',-PI*.5,PI*.5)
}
export function steps(m,x,y,z,w,n,depth,rise,rail=false,co=limestone){
  if(m.buildingLod){
    const a=x-w*.5,b=x+w*.5,l=z+depth,r=y-rise;
    m.quad([a,r,l],[b,r,l],[b,y,z],[a,y,z],co);
    m.quad([a,r-1,l],[b,r-1,l],[b,r,l],[a,r,l],shade(co,.77));
    for(const x of [a,b])m.quad([x,r-1,z],[x,r-1,l],[x,r,l],[x,y,z],shade(co,.87));
    return
  }
  const d=depth/n,h=rise/n,unit=w/Math.max(1,Math.round(w/2.04));
  for(let j=0;j<n;j++){
    const Y=y-j*h,Z=z+(j+.5)*d;
    m.box(x,Y-1.023,Z,w,2.051,d+.018,shade(co,.826),STAIR,unit,true);
    m.box(x,Y+.017,Z+.018,w+.015,.074,d+.048,co,STAIR,unit);
    if(m.featureDoor){
      const F=Z+d*.5,L=x-w*.5,R=x+w*.5;
      m.panel(x,Y-.031,F+.015,w,.027,shade(co,.624),CUT_STONE);
      m.quad([L,Y+.058,F-.044],[R,Y+.058,F-.044],[R,Y+.058,F-.072],[L,Y+.058,F-.072],
        shade(co,.618),STAIR,w/unit,.01)
    }
  }
  if(rail){
    for(let i of [-1,1]){
      const a=x+(w*.5-.24)*i;
      if(m.featureDoor&&n>1){handrail(m,a,y,z,n,depth,rise);continue}
      const cnt=Math.ceil(depth/1.95);
      for(let j=0;j<=cnt;j++){
        const f=j/cnt;
        m.cyl(a,y+.49-f*rise,z+f*depth,.035,1.067,iron,6)
      }
      m.tube([a,y+.995,z],[a,y+.995-rise,z+depth],.046,.046,iron,7)
    }
  }
}

export function inscription(m,text,x,y,z,w,h,co=bronze){
  if(m.buildingLod===2||m.buildingLod===1&&h<.75)return;
  capitals(m,text,x,y,z,w,h,co)
}
export function plaque(m,title,x,y,z,w,h=.53){
  if(m.buildingLod){m.panel(x,y,z+.078,w,h,0x514c43);return}
  m.box(x,y,z,w,h,.082,0x26221f,BRONZE);
  m.box(x,y,z+.049,w-.08,h-.079,.026,0x494039,BRONZE);
  for(let s of [-1,1]){
    m.panel(x,y+s*(h*.5-.055),z+.071,w-.111,.011,0xad946e,BRONZE);
    m.panel(x+s*(w*.5-.055),y,z+.072,.011,h-.102,0xad946e,BRONZE);
    for(let d of [-1,1])m.panel(x+s*(w*.5-.102),y+d*(h*.5-.101),z+.073,.027,.026,0xa9916a,BRONZE)
  }
  inscription(m,title,x,y,z+.081,w-.351,h*.437,0xf4dfb9)
}
export function flag(m,x,y,z,h,detail=0){
  m.cyl(x,y+h*.5,z,.067,h,0xdad8d1,8,.048);
  m.oval(x,y+h,z,.102,.106,.102,0xbc9863,7,4);
  const w=h*.31,f=w*.534;
  flagSheet(m,{
    x,y:y+h-.18,z,width:w,height:f,poleR:.048,
    flyDir:[-.94,.34],cols:detail===0?18:8,rows:detail===0?8:4,tile:US_FLAG_TILE
  })
}

