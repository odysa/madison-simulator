/** Store fronts of Hilldale that do not share the ordinary front in
 * hilldale-front.js: Apple, L.L.Bean, bartaco, lululemon, Sur La Table and
 * the way in to Macy's. They follow photographs, see
 * tests/hilldale-references.md. Each one draws a wall in local coordinates,
 * left to right as seen from the street. */
import {shade} from './mesh.js';
import {entrance,signLamps} from './street-kit.js';
import {face,blade,belt,glazing,recess,doors,shelf,threshold} from './landmark-corridor-kit.js';
import {slopedAwning} from './street-university-ave.js';
import {sign} from './hilldale-signs.js';
import {apple as fruit,circled,dragonfly,star} from './hilldale-marks.js';
import {room,shopWindow,WOOD,GLOSS,BRASS} from './hilldale-windows.js';
import {STREET_BRICK as B,CUT_STONE as S,ENAMEL,IRON_SASH as I,MILK_GLASS,OAK,PANELS as P,SIDING} from './landmark-surfaces.js';

const ink=0x24272a,ivory=0xf6f1e6,limestone=0xd0c6b2,clear=0xccd7d9,steel=0x8f9496;
const signed=(m,e,text,signBot,signTop)=>m.uaveMetrics?.push({kind:'sign',wall:e.index,signBot,signTop,text});
const grade=(level,L)=>Math.max(level(0),level(L/2),level(L));

/* ---- Apple --------------------------------------------------------------
 * A portal of pale panels, higher than the brick on each side of it. Five
 * panes of clear glass are as high as the opening, with the doors in the
 * middle one. The whole room behind them can be seen from the lawn. */
export const APPLE_DEPTH=8.5;
function table(m,x,y,z,near){
  const oak=0xc99a63,w=1.5,d=.95;
  m.box(x,y+.86,z,w,.1,d,oak,WOOD);
  for(const a of [-1,1])for(const c of near?[-1,1]:[1])m.box(x+a*(w/2-.08),y+.4,z+c*(d/2-.08),.14,.82,.14,shade(oak,.94),WOOD,0,true);
  if(!near)return;
  for(const a of [-.5,-.17,.17,.5]){
    const u=x+a,f=z+.18,t=z+.02;
    m.quad([u-.1,y+.93,f],[u+.1,y+.93,f],[u+.1,y+1.1,t],[u-.1,y+1.1,t],0x2b3036,GLOSS)
  }
}
// Shelves of boxes behind an oak frame, along a side wall of the room.
function niche(m,x,side,y,z0,z1){
  const oak=0xc0905a,stock=[0xf4f3ef,0xe5e3dc,0x38404a,0xdb7a52,0x9db7c6,0xf4f3ef];
  const plate=(a,b,bot,top,inset,tint,tile)=>{
    const u=x+side*inset,[p,q]=side>0?[a,b]:[b,a];
    m.quad([u,bot,p],[u,bot,q],[u,top,q],[u,top,p],tint,tile)
  };
  // z runs from the street (z0) to the back (z1).
  plate(z0,z1,y+.75,y+2.35,.03,oak,OAK);plate(z0-.1,z1+.1,y+.87,y+2.23,.05,shade(oak,.55),OAK);
  const n=8,w=(z0-z1-.2)/n;
  for(let i=0;i<n;i++)for(let k=0;k<4;k++){
    const a=z0-.1-w*(i+.12),b=a-w*.76,bot=y+.92+k*.33;
    plate(a,b,bot,bot+(i+k)%3*.04+.17,.08,stock[(i*2+k)%6],0)
  }
}
export function apple(m,e,top,level,foot){
  const L=e.len,c=L/2,W=Math.min(13.4,L-1.2),l=c-W/2,r=c+W/2,g=grade(level,L),near=!m.buildingLod,far=m.buildingLod===2;
  const brick=0xd8d4ca,panel=0xd9dadb,out=.36,H=top+.5,head=g+(H-g)*.67,jamb=W*.085,a=l+jamb,b=r-jamb,pane=-.35;
  // White brick on a stone base beside the portal, under a dark coping.
  for(const [u,v] of [[0,l],[r,L]]){
    face(m,u,v,foot,top,brick,B);
    belt(m,u,v,foot,g+.45,.04,0xa9a6a0,S);belt(m,u,v,top-.1,top+.05,.12,0x3f4143,ENAMEL)
  }
  for(const [u,v] of [[l,a],[b,r]])face(m,u,v,foot,H,panel,ENAMEL,out);
  face(m,a,b,head,H,panel,ENAMEL,out);
  for(const [x,s] of [[l,-1],[r,1]])m.quad([x,foot,s>0?out:-.4],[x,foot,s>0?-.4:out],[x,H,s>0?-.4:out],[x,H,s>0?out:-.4],shade(panel,.86),ENAMEL);
  shelf(m,l,r,H,-.4,out,shade(panel,1.04),true,ENAMEL);
  // Nothing but sky is behind the top of the portal.
  m.quad([r,top-.1,-.4],[l,top-.1,-.4],[l,H,-.4],[r,H,-.4],shade(panel,.8),ENAMEL);
  face(m,a,b,foot,g+.02,limestone,S,out);
  m.uaveMetrics?.push({kind:'room',wall:e.index,x:m.x,z:m.z,l:a,r:b,floor:g+.02,depth:APPLE_DEPTH});
  if(far){
    face(m,a,b,g+.02,head,0xe9e7e0,MILK_GLASS,.02);
    face(m,a,b,head-.55,head,0xffffff,MILK_GLASS,.03);
    return
  }
  // Panel joints: twelve columns and one line at the head of the opening.
  if(near){
    for(let i=1;i<12;i++)face(m,l+W*i/12-.012,l+W*i/12+.012,i===1||i===11?foot:head,H,0x9da0a2,ENAMEL,out+.006);
    for(const [u,v] of [[l,a],[b,r]])face(m,u,v,head-.012,head+.012,0x9da0a2,ENAMEL,out+.006)
  }
  fruit(m,c,(head+H)/2,out+.05,1.15,0xffffff,{tile:MILK_GLASS,deep:.05});
  signed(m,e,'Apple',head,H);
  room(m,a,b,g+.02,head,out,-APPLE_DEPTH);
  // Dark tracks between the light panels of the ceiling.
  for(let i=1;i<5;i++){
    const x=a+(b-a)*i/5;
    m.quad([x-.05,head-.01,-.9],[x-.05,head-.01,.5-APPLE_DEPTH],[x+.05,head-.01,.5-APPLE_DEPTH],[x+.05,head-.01,-.9],0x26292b,ENAMEL)
  }
  const sw=4.3,sh=2.25,sy=g+.75+sh/2,z=.04-APPLE_DEPTH;
  m.box(c,sy,z,sw+.06,sh+.06,.04,ink,GLOSS);
  m.quad([c-sw/2,sy-sh/2,z+.05],[c+sw/2,sy-sh/2,z+.05],[c+sw/2,sy+sh/2,z+.05],[c-sw/2,sy+sh/2,z+.05],0x8cc6ea,MILK_GLASS);
  if(near)for(const [u,y,w,h,tint] of [[-.9,-.62,1.9,.7,0x3f7fb0],[.7,-.35,1.7,.9,0x2b5d8c],[.1,.5,2.6,.35,0xd6ecf7]])
    m.panel(c+u,sy+y,z+.06+Math.abs(u)*.01,w,h,tint,MILK_GLASS);
  for(const x of [-4,-1.45,1.45,4])for(let k=0;k<(near?3:1);k++)table(m,c+x*(b-a)/11.2,g+.02,-2.3-k*2.1,near);
  niche(m,a,1,g,-1.2,-5.6);niche(m,b,-1,g,-1.2,-5.6);
  // The joints of the clear glass, and the steel frame of the doors.
  const P=(b-a)/5,dl=c-P/2,dr=c+P/2,dh=Math.min(head-.35,g+2.75);
  for(let i=0;i<=5;i++)m.box(a+P*i,(g+head)/2,pane,.022,head-g,.05,0xaebcc0,GLOSS);
  m.box(c,head-.14,pane,b-a,.03,.05,0xaebcc0,GLOSS);
  for(const x of [dl,dr])m.box(x,(g+dh)/2,pane,.07,dh-g,.09,steel,GLOSS);
  m.box(c,dh,pane,P+.07,.07,.09,steel,GLOSS);m.box(c,g+.05,pane,P,.07,.09,steel,GLOSS);
  m.box(c,(g+dh)/2,pane,.02,dh-g,.05,steel,GLOSS);
  if(near)for(const s of [-1,1])m.box(c+s*.13,g+1.25,pane+.09,.035,1,.035,ink,BRASS);
  entrance(m,'Apple Store, Hilldale',c,g,pane)
}

/* ---- lululemon ------------------------------------------------------------
 * Charcoal panels under a thin pale coping. The plan cuts the corner of the
 * block, which is where the name and the door are. On Price Place a window of
 * three tall panes has figures on a white plinth, beside a panel of slats. */
export const LULU_DEPTH=1.7;
export function lululemon(entry,text=true){
  return (m,e,top,level,foot)=>{
    const L=e.len,g=grade(level,L),near=!m.buildingLod,wall=0x53555a,wood=0xc08a50,frame=0x17191b;
    const head=Math.min(top-1.5,g+3.9);
    belt(m,0,L,top-.12,top+.05,.14,0xc9c8c3,ENAMEL);
    const name=(c,y,h,w)=>{
      circled(m,c-w*.5,y,.06,h*1.25);
      sign(m,'lululemon',c+h*.6,y,.06,w*.78,h*.92,ivory,{face:'bold'});
      signed(m,e,'lululemon',y-h*.8,y+h*.8)
    };
    if(entry){
      // Dark doors deep under a lintel in the cut corner.
      const c=L/2,y=level(c),d=near?-1:0,half=Math.min(1.25,L/2-.5),H=y+2.75;
      face(m,0,c-half,foot,top,wall,ENAMEL);face(m,c+half,L,foot,top,wall,ENAMEL);face(m,c-half,c+half,H,top,wall,ENAMEL);
      face(m,c-half,c+half,foot,y+.01,limestone,S);
      recess(m,c-half,c+half,y+.01,H,-d,shade(wall,.7),ENAMEL);
      if(near)threshold(m,level,c-half,c+half,d,.2,y+.01);
      for(const [a,b] of [[c-half,c-.96],[c+.96,c+half]])face(m,a,b,y,H,frame,ENAMEL,d);
      doors(m,c,y+.01,d+.01,1,frame,0xe6ebe6);
      glazing(m,c-.96,c+.96,y+2.34,H,d+.01,1,1,clear,I);
      entrance(m,'lululemon',c,y,d);
      name(c,(H+top)/2+.1,.5,Math.min(L-1,3.4));
      return
    }
    // Windows and slats take turns along the two long walls.
    const n=Math.max(1,Math.round(L/8)),W=L/n;
    for(let i=0;i<n;i++){
      const l=W*i+.35,r=L<4?l:W*i+W*.56,a=r+.3,b=W*(i+1)-.35,sill=Math.max(level(W*i),level(W*(i+1)))+.22;
      if(r>l){
        face(m,l-.35,l,foot,top,wall,ENAMEL);face(m,l,r,head,top,wall,ENAMEL);face(m,l,r,foot,sill,frame,ENAMEL,.02);
        shopWindow(m,e,l,r,sill,head,{show:'clothes',seed:i*2+3,frame,cols:3,depth:LULU_DEPTH})
      }
      face(m,r>l?r:W*i,W*(i+1),foot,top,wall,ENAMEL);
      if(b-a<1||L<4)continue;
      face(m,a,b,sill,head,shade(wood,.5),ENAMEL,.03);
      for(let k=0,N=near?15:1;k<N;k++)face(m,a,b,sill+(head-sill)*k/N,sill+(head-sill)*(k+(near?.72:1))/N,shade(wood,k%2?1:.93),OAK,near?.07:.05);
      if(text)circled(m,(a+b)/2,head-.75,.09,.85)
    }
  }
}

/* ---- L.L.Bean -------------------------------------------------------------
 * Upright boards of charred wood under a dark upper roof, and a wide window. */
export function bean(m,e,top,level,foot){
  const L=e.len,g=grade(level,L),near=!m.buildingLod,wood=0x2b2c2d,head=Math.min(top-1.35,g+3.3);
  face(m,0,L,head,top,wood,ENAMEL);belt(m,0,L,top-.14,top+.05,.16,0x1b1c1d,ENAMEL);
  if(near)for(let x=.15;x<L;x+=.3)face(m,x,x+.16,head,top-.14,0x383a3b,ENAMEL,.025);
  if(L>6){
    sign(m,'L.L.Bean',L/2,(head+top)/2+.05,.06,L*.62,.72,ivory,{face:'serif'});
    signed(m,e,'L.L.Bean',head+.1,top-.14)
  }
  const c=L/2,dg=level(c),half=1.04,d=near?-.45:0,door=L>6,end=.5;
  for(const [a,b] of [[0,end],[L-end,L]])face(m,a,b,foot,head,wood,ENAMEL);
  const pane=(a,b,k)=>{
    const sill=level((a+b)/2)+.3;
    face(m,a,b,foot,sill,0x3a3a39,S,.02);
    shopWindow(m,e,a,b,sill,head,{show:k?'shoes':'clothes',seed:k+6,frame:0x1d1f20})
  };
  if(!door)return pane(end,L-end,0);
  pane(end,c-half,0);pane(c+half,L-end,1);
  face(m,c-half,c+half,foot,dg+.01,limestone,S);
  recess(m,c-half,c+half,dg+.01,head,-d,wood,ENAMEL);
  if(near)threshold(m,level,c-half,c+half,d,.2,dg+.01);
  for(const [a,b] of [[c-half,c-.96],[c+.96,c+half]])face(m,a,b,dg,head,0x2c2e30,ENAMEL,d);
  doors(m,c,dg+.01,d,1,0x2c2e30,0xe6ebe6);
  glazing(m,c-half,c+half,dg+2.34,head,d+.01,1,1,clear,I);
  entrance(m,'L.L.Bean',c,dg,d)
}

/* ---- bartaco --------------------------------------------------------------
 * Gray boards over white ones, and a rusty steel canopy all the way around
 * with black lamps under it. */
export function bartaco(m,e,top,level,foot){
  const L=e.len,g=grade(level,L),near=!m.buildingLod,boards=0xa7a8a3,pale=0xeeece5,rust=0x8a5236;
  const H=Math.min(top-1.1,g+3.05),sill=g+.95;
  face(m,0,L,H,top,boards,SIDING);belt(m,0,L,top-.14,top+.05,.16,0x6e6f6c,ENAMEL);
  const door=L>6,c=L*.5,half=.97,n=Math.max(1,Math.round(L/3.4));
  if(L<3)return face(m,0,L,foot,H,pale,SIDING);
  const open=[];
  for(let i=0;i<n;i++){
    const l=L*i/n+.3,r=L*(i+1)/n-.3;
    open.push([l,r,door&&i===n>>1])
  }
  let from=0;
  for(const [l,r,way] of open){
    const x=(l+r)/2,dg=level(x),a=way?x-half:l,b=way?x+half:r;
    face(m,from,a,foot,H,pale,SIDING);from=b;
    if(way){
      const d=near?-.35:0;
      face(m,a,b,foot,dg+.01,limestone,S);recess(m,a,b,dg+.01,H,-d,pale,ENAMEL);
      if(near)threshold(m,level,a,b,d,.2,dg+.01);
      doors(m,x,dg+.01,d,1,0x2f4a63,0xe6ebe6);glazing(m,a,b,dg+2.34,H,d+.01,2,1,clear,I);
      entrance(m,'bartaco',x,dg,d);continue
    }
    face(m,a,b,foot,sill,pale,SIDING);
    shopWindow(m,e,a,b,sill,H,{show:'cafe',seed:2,frame:0xe9e7e0,cols:3});
    // A white planter under the window.
    if(near){m.box(x,level(x,.5)+.28,.42,(b-a)*.8,.56,.42,0xf1efe8,ENAMEL);m.oval(x,level(x,.5)+.62,.42,(b-a)*.38,.2,.2,0x5f7d45,8,3,0)}
  }
  face(m,from,L,foot,H,pale,SIDING);
  if(m.buildingLod===2)return;
  const y=Math.max(g+2.95,H-.1);
  m.box(L/2,y+.09,.75,L+.1,.18,1.5,rust,ENAMEL);
  m.uaveMetrics?.push({kind:'canopy',l:0,r:L,gMax:g,bottom:y,top:y+.18,signBot:y+.3,wall:e.index,shop:'bartaco'});
  if(near)for(let i=0,k=Math.round(L/2.4);i<k;i++){
    const x=L*(i+.5)/k;
    m.tube([x,y-.2,.95],[x,y,.95],.13,.03,0x1d1f20,6,ENAMEL);m.panel(x,y-.2,.96,.16,.05,0xffe4ae,MILK_GLASS)
  }
  if(!door)return;
  const Y=Math.min(top-.5,y+.75);
  m.box(c,Y,.1,Math.min(4.6,L*.6),.86,.08,pale,ENAMEL);
  dragonfly(m,c-1.55,Y,.15,.6,0x2f6f9f);
  sign(m,'bartaco',c+.35,Y,.15,2.7,.52,0x2b62a0,{face:'bold'});
  signed(m,e,'bartaco',Y-.43,Y+.43)
}

/* ---- Sur La Table ----------------------------------------------------------
 * 712: tan split stone, a dark grey front with black and white awnings, red
 * doors, and a steel pylon before the next shop. */
export function surLaTable(m,e,top,level,foot){
  const L=e.len,g=grade(level,L),near=!m.buildingLod,dark=0x45484b,stone=0xc6ab85,base=Math.min(top-1.2,g+3.55);
  face(m,0,L,base,top,stone,S);belt(m,0,L,top-.2,top+.05,.16,0xa58c69,ENAMEL);
  face(m,0,L,base-.5,base+.1,dark,ENAMEL,.06);
  belt(m,0,L,base+.06,base+.18,.14,shade(dark,1.15),ENAMEL);
  const mid=(base+top)/2;
  sign(m,'Sur la table',L*.46,mid+.07,.05,Math.min(7,L*.55),.82,0x2a1d18,{face:'script'});
  if(near)sign(m,'THE ART & SOUL OF COOKING',L*.46,mid-.48,.05,Math.min(4.6,L*.36),.16,0x2a1d18,{track:60});
  signed(m,e,'Sur la table',base+.1,top-.1);
  // Four windows and the door between the second and the third.
  const slots=[['w',.16],['w',.16],['d',.2],['w',.16],['w',.16],['b',.16]];
  let x=.35;const room=L-1.25;
  face(m,0,x,foot,base-.5,dark,ENAMEL);
  for(const [kind,share] of slots){
    const l=x,r=x+room*share,c=(l+r)/2,y=level(c);x=r;
    blade(m,l,.3,foot,base-.5,.1,dark,ENAMEL);
    if(kind==='b'){face(m,l,r,foot,base-.5,0x74777a,S);continue}
    if(kind==='d'){
      const d=near?-.45:0,half=Math.min(.97,(r-l)/2-.16);
      face(m,l,r,foot,y+.01,limestone,S);face(m,l,c-half,y,base-.5,dark,ENAMEL);face(m,c+half,r,y,base-.5,dark,ENAMEL);
      recess(m,c-half,c+half,y+.01,base-.5,-d,dark,ENAMEL);
      if(near)threshold(m,level,c-half,c+half,d,.2,y+.01);
      if(half>.9)doors(m,c,y+.01,d,1,0xa3262b,0xe6ebe6);else glazing(m,c-half,c+half,y+.01,y+2.3,d,2,1,clear,I);
      glazing(m,c-half,c+half,y+2.3,base-.5,d+.01,2,1,clear,I);
      if(near)sign(m,'712',c,y+2.52,d+.03,.5,.2,ivory);
      entrance(m,'Sur La Table',c,y,d);
      continue
    }
    const sill=y+.75;
    face(m,l,r,foot,sill,0x34373a,S,.03);belt(m,l,r,sill-.06,sill+.02,.08,0x26282a,ENAMEL);
    shopWindow(m,e,l+.15,r-.15,sill,base-.5,{show:'kitchen',seed:Math.round(l),frame:dark});
    slopedAwning(m,l+.18,r-.18,g,base-.02,.85,0xf0ede4,0x1f2122,{wall:e.index,shop:'Sur la table'})
  }
  blade(m,x,.3,foot,base-.5,.1,dark,ENAMEL);face(m,x,L,foot,base-.5,0x74777a,S);
  pylon(m,L-.45,foot,top)
}
// Rust-colored steel on both sides of a pale insert, higher than the roof.
export function pylon(m,x,foot,top){
  m.box(x,(foot+top+.9)/2,.16,.3,top+.9-foot,.34,0xb9bcbd,ENAMEL,0,true);
  for(const s of [-1,1])m.box(x+s*.24,(foot+top+.55)/2,.2,.16,top+.55-foot,.42,0xa85a2c,ENAMEL,0,true);
  if(!m.buildingLod)for(let y=1.2;y<top;y+=1.25)m.box(x,y,.35,.32,.05,.03,0x6f7375,ENAMEL)
}

/* ---- Macy's -----------------------------------------------------------------
 * The hall on Price Place: glass in dark green frames under a bowed roof,
 * between brick piers on stone bases, with a low pavilion on each side. */
export function macysHall(m,e,top,level,foot){
  const L=e.len,c=L/2,g=level(c),near=!m.buildingLod,green=0x20382f,brick=0x8c4b38,tan=0xc9a77d;
  const W=Math.min(10.4,L-6),l=c-W/2,r=c+W/2,spring=Math.min(top-2,g+6),rise=Math.min(2.6,top+1.3-spring),d=near?-.35:0,n=m.buildingLod?6:12;
  const bow=t=>spring+rise*(1-(2*t-1)**2);
  face(m,l,r,foot,g+.02,limestone,S);
  face(m,l,r,spring,top,tan,ENAMEL,d-.03);
  recess(m,l,r,g+.02,spring,-d,green,ENAMEL);
  glazing(m,l,r,g+2.5,spring,d,8,3,clear,I);
  for(let i=0;i<n;i++){
    const u=l+W*i/n,v=l+W*(i+1)/n,a=bow(i/n),b=bow((i+1)/n);
    m.quad([u,spring,.02],[v,spring,.02],[v,b,.02],[u,a,.02],0x7f989c,ENAMEL);
    m.quad([u,a,.3],[v,b,.3],[v,b+.34,.3],[u,a+.34,.3],green,ENAMEL);
    m.quad([u,a+.34,.3],[v,b+.34,.3],[v,b+.34,-.6],[u,a+.34,-.6],shade(green,1.2),ENAMEL);
    m.quad([v,b,0],[u,a,0],[u,a,.3],[v,b,.3],shade(green,.6),ENAMEL);
    // The back of the bow, above the roof.
    m.quad([v,spring,-.6],[u,spring,-.6],[u,a+.34,-.6],[v,b+.34,-.6],shade(tan,.8),ENAMEL);
    if(near&&i)face(m,u-.035,u+.035,spring,a,green,ENAMEL,.05)
  }
  m.box(c,spring,.06,W,.16,.14,green,ENAMEL);
  sign(m,"macy's",c+.55,spring-1,d+.14,4.9,1.3,0xe3e5e4,{face:'light',deep:.06});
  star(m,c-2.75,spring-.95,d+.14,1.1);
  signed(m,e,"macy's",spring-1.75,spring-.25);
  entrance(m,"Macy's",c,g,d);
  doors(m,c,g+.02,d,2,green,0xe6ebe6);
  for(const [a,b] of [[l,c-1.92],[c+1.92,r]])glazing(m,a,b,g+.02,g+2.5,d,2,1,clear,I);
  m.box(c,g+2.5,d+.08,W,.14,.14,green,ENAMEL);
  for(const s of [-1,1]){
    const p=s<0?l-.45:r+.45,[a,b]=s<0?[0,l-.9]:[r+.9,L],mid=(a+b)/2,y=level(mid),H=Math.min(top,g+5);
    // A brick pier on a stone base, then the pavilion.
    m.box(p,(foot+g+2.2)/2,.2,.9,g+2.2-foot,.5,limestone,S);m.box(p,(g+2.2+spring+.5)/2,.2,.86,spring+.5-g-2.2,.44,brick,B);
    m.box(p,spring+.56,.2,1,.14,.6,limestone,S);
    face(m,Math.min(p-.45,p+.45),Math.max(p-.45,p+.45),spring,top,tan,ENAMEL);
    face(m,a,b,foot,y+.35,limestone,S);face(m,a,b,y+3,top,tan,ENAMEL);
    glazing(m,a,b,y+.35,y+3,0,2,2,clear,I);
    m.box(mid,y+3.04,.07,b-a,.14,.14,green,ENAMEL);
    m.box(mid,H,.5,b-a,.24,1,green,ENAMEL);
    if(near)m.box(s<0?a+.16:b-.16,(foot+H)/2,.12,.32,H-foot,.24,brick,B)
  }
}
