// Reusable architectural trim, lighting fixtures, and bespoke 3D furnishings
// for the eight public rooms around Memorial Union. Every helper builds pure
// VenueBuilder geometry so Node light baking and WebGPU/WebGL 2 stay identical.
import {broadcastDisplay,deskScreen,limnologyDisplay} from './neighbor-art.js';

const RAD=Math.PI/180;
export const PAL={
  walnut:0x5c3924,oak:0x966742,oakLight:0xb48458,brass:0xc89e54,bronze:0x544434,
  ivory:0xf2e7d2,plaster:0xeee7da,limestone:0xd8ccb4,sandstone:0xc9b494,
  brick:0x994a3c,charcoal:0x2b2d32,slate:0x424a52,cardinal:0x9b1f2e,
  crimson:0x7e1b28,cream:0xf6efe2,steel:0xbac0c6,copper:0xb67248,
  aqua:0x36a2be,teal:0x22687e,glassTint:0xa8c8d4,emerald:0x146348
};
const SPINES=[0x7d322c,0x2e4a44,0x2d3b56,0xa87d3e,0x5f4252,0x495b68,0x8b5a34,0x3c5840];

// Transform local (x right, y up, z forward along yaw) to building (u, y, v).
function frame(u,v,yaw){
  const a=yaw*RAD,c=Math.cos(a),s=Math.sin(a);
  return {
    at:(x,y,z)=>[u+x*c+z*s,y,v+x*s-z*c],
    box:(b,paint,x,y,z,w,h,d,o={})=>b.box(paint,u+x*c+z*s,y,v+x*s-z*c,w,h,d,{...o,turn:yaw+(o.turn||0)}),
    rod:(b,paint,p,q,r,o)=>b.rod(paint,[u+p[0]*c+p[2]*s,p[1],v+p[0]*s-p[2]*c],[u+q[0]*c+q[2]*s,q[1],v+q[0]*s-q[2]*c],r,o),
    sign:(b,x,y,z,w,h,o)=>b.sign(u+x*c+z*s,y,v+x*s-z*c,w,h,yaw,o),
    pane:(b,x,y,z,w,h,tint)=>{
      const p=[u+(x-w/2)*c+z*s,y-h/2,v+(x-w/2)*s-z*c];
      const q=[u+(x+w/2)*c+z*s,y-h/2,v+(x+w/2)*s-z*c];
      b.pane(p,[(q[0]-p[0])/w,0,(q[2]-p[2])/w],[0,1,0],w,h,tint)
    }
  }
}

// Continuous crown molding & chair rail around the rectangular perimeter.
export function perimeterTrim(b,R,D,h,{crown=PAL.walnut,rail=PAL.oak,railY=1.15,openSide=true,pilasters=0,pilasterColor=PAL.ivory}={}){
  // Crown molding on all four walls
  if(crown!=null){
    b.box(crown,0,h-.09,-.08,2*R-.04,.18,.12,{cell:2.6});
    b.box(crown,0,h-.09,-D+.08,2*R-.04,.18,.12,{cell:2.6});
    for(const s of [-1,1])b.box(crown,s*(R-.08),h-.09,-D/2,.12,.18,D-.04,{cell:2.6})
  }
  // Chair rail / dado cap on solid stretches (back wall + front wall beside door)
  if(rail!=null){
    b.box(rail,0,railY,-D+.07,2*R-.06,.075,.09,{cell:2.6});
    for(const s of [-1,1])b.box(rail,s*(R/2+.75),railY,-.07,R-1.6,.075,.09,{cell:2.4});
    if(!openSide)for(const s of [-1,1])b.box(rail,s*(R-.07),railY,-D/2,.09,.075,D-.06,{cell:2.6})
  }
  // Architectural pilasters framing side window bays
  if(pilasters>0){
    for(let i=0;i<=pilasters;i++){
      const z=-i*D/pilasters;
      if(i===0||i===pilasters)continue;
      for(const s of [-1,1]){
        b.box(pilasterColor,s*(R-.11),h/2,z,.14,h-.16,.34,{sides:'news',cell:2.4});
        b.box(pilasterColor,s*(R-.14),.18,z,.2,.36,.42);
        b.box(pilasterColor,s*(R-.14),h-.22,z,.2,.24,.44)
      }
    }
  }
}

// Projecting window sills and casings along the side window walls (spans 1 and 3).
export function windowCasings(b,R,D,n,y0,y1,sillColor=PAL.oak){
  const w=D/n*.69;
  for(let i=0;i<n;i++){
    const z=-(i+.5)*D/n;
    for(const s of [-1,1]){
      b.box(sillColor,s*(R-.11),y0-.035,z,.16,.07,w+.18);
      b.box(sillColor,s*(R-.09),y1+.04,z,.12,.08,w+.16)
    }
  }
}

// 3D framed artwork with mitered wood/gilt frame and optional brass picture light.
export function framedArt(b,u,y,v,w,h,yaw,art,{frameColor=PAL.walnut,gilt=PAL.brass,light=false}={}){
  const f=frame(u,v,yaw),t=.055,d=.055;
  f.box(b,frameColor,0,y+h/2+t/2,d/2,w+2*t,t,d);
  f.box(b,frameColor,0,y-h/2-t/2,d/2,w+2*t,t,d);
  f.box(b,frameColor,-w/2-t/2,y,d/2,t,h,d);
  f.box(b,frameColor,w/2+t/2,y,d/2,t,h,d);
  // Subtle inner gilt fillet
  f.box(b,gilt,0,y+h/2+.008,d*.65,w+.02,.016,.018);
  f.box(b,gilt,0,y-h/2-.008,d*.65,w+.02,.016,.018);
  f.sign(b,0,y,.028,w,h,art);
  if(light){
    f.rod(b,gilt,[0,y+h/2+t+.02,.02],[0,y+h/2+t+.08,.18],.01,{n:5});
    f.rod(b,gilt,[-w*.22,y+h/2+t+.08,.18],[w*.22,y+h/2+t+.08,.18],.018,{n:6,caps:true});
    b.glow=1.9;
    f.box(b,0xffe4b0,0,y+h/2+t+.064,.18,w*.4,.012,.024,{sides:'-'});
    b.glow=0
  }
}

// Recessed architectural interior door with frame, panels, handle, and transom.
export function doorPanel(b,u,v,yaw,{w=1.1,h=2.25,wood=PAL.walnut,trim=PAL.oak,glass=false,transom=false,plaqueText}={}){
  const f=frame(u,v,yaw),c=.09;
  // Door casing
  f.box(b,trim,-w/2-c/2,h/2,.03,c,h,.07);
  f.box(b,trim,w/2+c/2,h/2,.03,c,h,.07);
  f.box(b,trim,0,h+c/2,.035,w+2*c,c,.08);
  // Door leaf
  f.box(b,wood,0,h/2,.018,w-.04,h-.04,.032);
  if(glass){
    f.box(b,0x273540,0,h*.58,.038,w*.56,h*.52,.01);
    f.box(b,trim,0,h*.58,.044,w*.58,.03,.014)
  }else{
    for(const [py,ph] of [[h*.26,h*.32],[h*.7,h*.36]]){
      f.box(b,trim,0,py,.036,w*.66,ph,.014);
      f.box(b,wood,0,py,.042,w*.56,ph-.08,.012)
    }
  }
  // Brass lever handle
  f.box(b,PAL.brass,w*.36,1.02,.048,.05,.18,.016);
  f.rod(b,PAL.brass,[w*.36,1.02,.056],[w*.36,1.02,.1],.012,{n:5});
  f.rod(b,PAL.brass,[w*.36,1.02,.1],[w*.25,1.02,.1],.011,{n:5,caps:true});
  if(transom){
    f.box(b,trim,0,h+.38,.03,w+2*c,.07,.07);
    f.box(b,0x354652,0,h+.21,.02,w-.04,.3,.02);
    f.box(b,trim,0,h+.21,.035,.04,.3,.025)
  }
  if(plaqueText){
    f.sign(b,w/2+.36,1.58,.02,.48,.18,{text:plaqueText,bg:'#2b221c',fg:'#f6e8cf',px:220})
  }
}

// Carved full-height oak bookcase packed with varied hardcover books & call-number plaque.
export function bookcase(b,u,v,yaw,{w=2.6,h=2.3,d=.46,wood=PAL.walnut,shelfWood=PAL.oak,seed=1,callNo}={}){
  const f=frame(u,v,yaw),tiers=Math.max(4,Math.floor((h-.32)/.38)),S=Math.round(seed);
  // Back panel, side stiles, plinth & crown cornice
  f.box(b,wood,0,h/2,-d/2+.025,w,h,.05);
  for(const s of [-1,1])f.box(b,wood,s*(w/2-.04),h/2,0,.08,h,d);
  f.box(b,wood,0,.07,0,w+.04,.14,d+.04);
  f.box(b,wood,0,h-.05,0,w+.1,.12,d+.1);
  f.box(b,PAL.brass,0,h-.12,d/2+.015,w,.022,.022);
  const cols=Math.floor((w-.22)/.11);
  for(let i=0;i<tiers;i++){
    const sy=.16+i*((h-.28)/tiers);
    f.box(b,shelfWood,0,sy,.01,w-.14,.035,d-.06);
    for(let j=0;j<cols;j++){
      const k=(i*17+j*13+S*31)%19;
      if(k===0)continue; // occasional breathing gap
      const bh=.21+.007*(k%11),bw=.065+.004*(k%5),bd=.18+.01*(k%4);
      const bx=-(w-.24)/2+(j+.5)*(w-.24)/cols;
      const col=SPINES[(j+i*3+k+S)%SPINES.length];
      const tilt=k===1?14:k===2?-12:0;
      f.box(b,col,bx,sy+.02+bh/2,d/2-bd/2-.03,bw,bh,bd,{tilt});
      if(k%5===0)f.box(b,PAL.brass,bx,sy+.02+bh*.75,d/2-.026,bw+.002,.016,.008)
    }
  }
  if(callNo){
    f.sign(b,0,h-.19,d/2+.022,Math.min(.9,w*.45),.15,{text:callNo,bg:'#3b2416',fg:'#f2d79c',px:220})
  }
}

// Multi-layer woven area rug sitting cleanly on the floor.
export function rug(b,u,v,w,d,{main=0x6e2830,border=0xc9b48a,inner=0x461c22}={}){
  b.box(border,u,.006,v,w,.012,d,{mat:'carpet',sides:'news+'});
  b.box(main,u,.009,v,w-.28,.012,d-.28,{mat:'carpet',sides:'+'});
  b.box(inner,u,.011,v,w-.56,.01,d-.56,{mat:'carpet',sides:'+'})
}

// Refined walnut/oak coffee table with stacked art books and decorative tray.
export function coffeeTable(b,u,v,yaw,{w=1.3,d=.72,h=.45,wood=PAL.walnut,top=PAL.oak}={}){
  const f=frame(u,v,yaw);
  f.box(b,top,0,h-.025,0,w,.05,d);
  f.box(b,wood,0,.15,0,w-.16,.03,d-.16);
  for(const sx of [-1,1])for(const sz of [-1,1])
    f.box(b,wood,sx*(w/2-.07),h/2-.02,sz*(d/2-.07),.055,h-.04,.055);
  // Stacked hardcover books + brass decorative tray
  f.box(b,PAL.cardinal,-w*.22,h+.02,.04,.32,.04,.24,{turn:8});
  f.box(b,PAL.ivory,-w*.2,h+.055,.03,.27,.03,.2,{turn:-5});
  f.box(b,PAL.brass,w*.2,h+.012,-.04,.26,.024,.22);
  f.rod(b,0x3c687a,[w*.2,h+.024,-.04],[w*.2,h+.14,-.04],.06,{r2:.045,n:10,caps:true})
}

// Tall brass floor lamp with glowing warm linen drum shade.
export function floorLamp(b,u,v,{h=1.68,metal=PAL.brass,shade=0xfff0d4}={}){
  b.rod(metal,[u,0,v],[u,.035,v],.16,{n:12,caps:true});
  b.rod(metal,[u,.035,v],[u,h-.25,v],.018,{n:8});
  b.glow=2.2;
  b.rod(shade,[u,h-.32,v],[u,h,v],.21,{r2:.16,n:12});
  b.glow=0;
  b.rod(metal,[u,h,v],[u,h+.015,v],.165,{n:12})
}

// Warm desk/side-table lamp with glowing cream/amber shade.
export function tableLamp(b,u,y,v,{base=PAL.brass,shade=0xffeed0,h=.46}={}){
  b.rod(base,[u,y,v],[u,y+.03,v],.085,{n:10,caps:true});
  b.rod(base,[u,y+.03,v],[u,y+h*.56,v],.024,{n:8});
  b.glow=2.1;
  b.rod(shade,[u,y+h*.5,v],[u,y+h,v],.15,{r2:.095,n:10});
  b.glow=0
}

// Wall-mounted architectural brass sconce with glowing frosted glass cylinder.
export function sconce(b,u,y,v,yaw){
  const f=frame(u,v,yaw);
  f.box(b,PAL.brass,0,y,.02,.12,.26,.035);
  f.rod(b,PAL.brass,[0,y-.04,.035],[0,y-.04,.13],.014,{n:6});
  b.glow=2.4;
  f.rod(b,0xffe8be,[0,y-.02,.14],[0,y+.18,.14],.052,{r2:.058,n:10,caps:true});
  b.glow=0
}

// Suspended opal globe pendant fixture (paired with a plan.lamps entry for GI).
export function pendantGlobe(b,u,y,v,ceilY,{r=.2,metal=PAL.bronze}={}){
  b.rod(metal,[u,ceilY-.05,v],[u,ceilY,v],.09,{n:10,caps:true});
  b.rod(metal,[u,y+r,v],[u,ceilY-.04,v],.014,{n:6});
  b.rod(PAL.brass,[u,y+r*.85,v],[u,y+r*1.08,v],r*.38,{n:10});
  b.glow=2.3;
  const n=5;
  for(let i=0;i<n;i++){
    const a0=-r*.95+1.9*r*i/n,a1=-r*.95+1.9*r*(i+1)/n;
    const r0=Math.max(.08*r,Math.sqrt(Math.max(0,r*r-a0*a0)));
    const r1=Math.max(.08*r,Math.sqrt(Math.max(0,r*r-a1*a1)));
    b.rod(0xfff1d6,[u,y+a0,v],[u,y+a1,v],r0,{r2:r1,n:10,caps:!i})
  }
  b.glow=0
}

// Multi-tier wood-slat & stone reception / reference / concierge desk.
export function receptionDesk(b,u,v,yaw,{w=4.8,d=.95,h=1.04,wood=PAL.walnut,top=PAL.ivory,screenTitle='UW–MADISON',screens=2,lamp=true}={}){
  const f=frame(u,v,yaw);
  // Brass recessed toe kick + oak-slat front + stone top
  f.box(b,PAL.brass,0,.05,-.04,w-.08,.1,d-.1);
  f.box(b,wood,0,(h+.04)/2,0,w,h-.1,d,{mat:'slats'});
  f.box(b,top,0,h+.03,0,w+.1,.07,d+.1);
  // Raised transaction ledge on front
  f.box(b,wood,0,h+.12,d/2-.06,w*.68,.12,.06);
  f.box(b,top,0,h+.19,d/2-.04,w*.72,.04,.26);
  // Monitors facing staff behind the desk (or angled for display)
  for(let i=0;i<screens;i++){
    const mx=screens===1?0:(i-.5)*(w*.38);
    f.box(b,PAL.charcoal,mx,h+.08,-.12,.22,.02,.16);
    f.box(b,PAL.charcoal,mx,h+.19,-.1,.045,.22,.04);
    f.box(b,PAL.charcoal,mx,h+.37,-.08,.6,.36,.04);
    b.glow=1.15;
    b.sign(...f.at(mx,h+.37,-.106),.54,.31,(yaw+180)%360,deskScreen(screenTitle));
    b.glow=0
  }
  if(lamp){
    const [lx,ly,lz]=f.at(w*.36,h+.065,.12);
    tableLamp(b,lx,ly,lz,{shade:0xffe9c2,h:.42})
  }
}

// Rolling library book-return cart packed with colorful books.
export function bookCart(b,u,v,yaw){
  const f=frame(u,v,yaw);
  for(const sx of [-.45,.45]){
    f.box(b,PAL.walnut,sx,.52,0,.05,.88,.48);
    for(const sz of [-.18,.18])f.rod(b,PAL.charcoal,[sx,.04,sz],[sx,.08,sz],.045,{n:8,caps:true})
  }
  for(const sy of [.22,.56,.88])f.box(b,PAL.oak,0,sy,0,.88,.035,.44);
  for(const sy of [.24,.58])for(let i=0;i<8;i++){
    const bh=.22+.02*(i%3);
    f.box(b,SPINES[(i+Math.round(sy*10))%SPINES.length],-.34+i*.096,sy+bh/2,0,.08,bh,.24)
  }
}

// Open hardcover book resting on a reading table.
export function openBook(b,u,y,v,yaw,cover=PAL.crimson){
  const f=frame(u,v,yaw);
  f.box(b,cover,0,y+.006,0,.38,.012,.26);
  f.box(b,0xf7efdc,-.09,y+.022,0,.165,.02,.23,{tilt:9});
  f.box(b,0xf3e9d2,.09,y+.022,0,.165,.02,.23,{tilt:-9})
}

// Museum display vitrine with glass hood and 3D exhibit ('globe', 'relief', or 'radio').
export function vitrine(b,u,v,yaw,{w=1.35,d=1.05,kind='globe'}={}){
  const f=frame(u,v,yaw),baseH=.88,topH=1.78;
  // Pedestal cabinet with brass molding
  f.box(b,PAL.walnut,0,baseH/2,0,w,baseH,d);
  f.box(b,PAL.oak,0,baseH+.02,0,w+.06,.04,d+.06);
  f.box(b,PAL.brass,0,.06,0,w+.03,.12,d+.03);
  // Corner brass mullions + top canopy with warm internal LED strip
  for(const sx of [-1,1])for(const sz of [-1,1])
    f.box(b,PAL.brass,sx*(w/2-.02),(baseH+topH)/2,sz*(d/2-.02),.035,topH-baseH,.035);
  f.box(b,PAL.walnut,0,topH+.035,0,w+.06,.07,d+.06);
  b.glow=2.0;
  f.box(b,0xffeac2,0,topH-.006,0,w-.14,.014,d-.14,{sides:'-'});
  b.glow=0;
  // Four glass faces
  f.pane(b,0,(baseH+topH)/2,d/2-.01,w-.06,topH-baseH-.06,PAL.glassTint);
  f.pane(b,0,(baseH+topH)/2,-d/2+.01,w-.06,topH-baseH-.06,PAL.glassTint);
  // 3D Exhibit inside
  const ey=baseH+.04;
  if(kind==='globe'){
    f.rod(b,PAL.brass,[0,ey,0],[0,ey+.14,0],.16,{r2:.06,n:12,caps:true});
    f.rod(b,PAL.brass,[0,ey+.14,0],[.08,ey+.66,0],.018,{n:6});
    // Terrestrial globe built from latitudinal rings
    const cy=ey+.44,R=.24,bands=6;
    for(let i=0;i<bands;i++){
      const y0=-R+2*R*i/bands,y1=-R+2*R*(i+1)/bands;
      const r0=Math.max(.02,Math.sqrt(Math.max(0,R*R-y0*y0)));
      const r1=Math.max(.02,Math.sqrt(Math.max(0,R*R-y1*y1)));
      const col=i===0||i===bands-1?0xdde5e6:i%2?0x467996:0x648e66;
      f.rod(b,col,[0,cy+y0,0],[0,cy+y1,0],r0,{r2:r1,n:14,caps:i===0||i===bands-1})
    }
    // Equatorial brass meridian ring
    f.rod(b,PAL.brass,[0,cy-.01,0],[0,cy+.01,0],R+.035,{n:16})
  }else if(kind==='relief'){
    // Stepped 3D Wisconsin topographic relief model
    f.box(b,0x3a6f8f,0,ey+.03,0,w*.78,.06,d*.72);
    f.box(b,0x7d9e64,-.04,ey+.08,.02,w*.56,.06,d*.54);
    f.box(b,0xb5b87c,-.08,ey+.13,.04,w*.38,.05,d*.36);
    f.box(b,0xc9a870,-.12,ey+.175,.06,w*.22,.05,d*.22);
    f.box(b,0x8b6a48,-.14,ey+.215,.07,w*.11,.04,d*.11);
    f.box(b,PAL.cardinal,.08,ey+.12,-.08,.04,.06,.04) // Madison marker
  }else{
    // 1930s wooden cathedral tabletop vacuum-tube radio
    f.box(b,0x58331e,0,ey+.18,0,.44,.36,.26);
    f.box(b,0x6e4126,0,ey+.4,0,.32,.14,.24);
    f.box(b,0x2a1c14,0,ey+.24,.132,.26,.18,.01);
    for(let i=-2;i<=2;i++)f.box(b,PAL.brass,i*.045,ey+.24,.138,.012,.17,.01);
    b.glow=2.1;
    f.rod(b,0xffcf70,[0,ey+.11,.132],[0,ey+.11,.142],.055,{n:12,caps:true});
    b.glow=0;
    for(const kx of [-.14,.14])f.rod(b,PAL.charcoal,[kx,ey+.09,.13],[kx,ey+.09,.16],.024,{n:8,caps:true})
  }
}

// Sculpted Romanesque architectural pier with stepped stone base, integrated mezzanine
// corbel capital, and upper cushion capital + stepped abacus.
export function romanesquePier(b,u,v,h,{mezzY=null,shaft=0xebe1ce,stone=0xb78b6b,trim=0x8d5846}={}){
  // Stepped sandstone/terracotta plinth base
  b.box(trim,u,.1,v,1.24,.2,1.24);
  b.box(stone,u,.29,v,1.08,.18,1.08);
  b.rod(stone,[u,.38,v],[u,.48,v],.52,{r2:.44,n:16});
  // Main stone shaft
  b.rod(shaft,[u,.48,v],[u,h-.58,v],.43,{n:18,long:1.2});
  // Integrated mezzanine structural corbel & capital collar
  if(mezzY!=null){
    b.rod(stone,[u,mezzY-.52,v],[u,mezzY-.38,v],.46,{r2:.55,n:16});
    b.box(stone,u,mezzY-.28,v,1.16,.2,1.16);
    b.box(trim,u,mezzY-.12,v,1.24,.12,1.24)
  }
  // Upper Romanesque cushion capital + abacus cleanly supporting ceiling beams
  b.rod(trim,[u,h-.76,v],[u,h-.68,v],.47,{n:16});
  b.rod(stone,[u,h-.68,v],[u,h-.44,v],.45,{r2:.58,n:16});
  b.box(stone,u,h-.38,v,1.22,.12,1.22);
  b.box(trim,u,h-.28,v,1.3,.08,1.3)
}

// Stacked limestone & brick hearth fireplace with glowing embers, layered flame cards & oak mantel.
export function fireplace(b,u,v,yaw,h,{art}={}){
  const f=frame(u,v,yaw),W=3.4,D=.76,fbW=1.55,fbH=1.05;
  // Stepped hearthstone slab extending forward
  f.box(b,PAL.sandstone,0,.06,.24,W+.4,.12,D+.52,{mat:'stone'});
  // Chimney breast piers flanking the recessed firebox
  const pierW=(W-fbW)/2;
  for(const s of [-1,1])f.box(b,PAL.limestone,s*(fbW/2+pierW/2),(fbH+.22)/2,0,pierW,fbH+.22,D,{mat:'block'});
  // Upper limestone chimney breast rising to ceiling
  f.box(b,PAL.limestone,0,(fbH+.22+h)/2,0,W,h-(fbH+.22),D,{mat:'block'});
  // Recessed dark firebrick back & cheek walls
  f.box(b,0x271e1a,0,.12+fbH/2,-D/2+.16,fbW+.06,fbH,.12,{mat:'block'});
  for(const s of [-1,1])f.box(b,0x2f231e,s*(fbW/2-.03),.12+fbH/2,.02,.08,fbH,D-.2);
  // Heavy carved oak mantel beam + corbel brackets
  f.box(b,PAL.walnut,0,fbH+.24,.12,W+.22,.18,D+.26);
  for(const s of [-1,1])f.box(b,PAL.walnut,s*(W*.36),fbH+.08,D/2+.08,.18,.22,.18);
  // Wrought-iron fire grate & split logs
  for(let i=-3;i<=3;i++)f.box(b,PAL.charcoal,i*.16,.18,.04,.025,.08,.36);
  f.rod(b,0x3c2418,[-.46,.26,.04],[.46,.28,.02],.075,{n:8,caps:true});
  f.rod(b,0x492c1c,[-.38,.36,-.02],[.36,.33,.06],.065,{n:8,caps:true});
  // Glowing ember bed + organic tapered flame tongues
  b.glow=2.6;
  f.box(b,0xff5212,0,.17,.02,1.02,.07,.36);
  f.box(b,0xff8e24,0,.21,.03,.74,.06,.24);
  b.glow=3.1;
  for(const [fx,fz,r,fh,col] of [[-.28,.02,.12,.44,0xff6414],[-.1,.05,.15,.64,0xff9420],[.08,.01,.16,.72,0xffb42c],[.26,.04,.11,.46,0xff6c16],[0,.07,.09,.44,0xffe472]]){
    f.rod(b,col,[fx,.22,fz],[fx*.85,.22+fh,fz],r,{r2:.012,n:7})
  }
  b.glow=0;
  // Brass fireplace tool stand beside hearth
  const [tx,ty,tz]=f.at(W/2+.36,.12,.2);
  b.rod(PAL.brass,[tx,ty,tz],[tx,ty+.03,tz],.11,{n:10,caps:true});
  b.rod(PAL.brass,[tx,ty+.03,tz],[tx,ty+.78,tz],.016,{n:6});
  for(const k of [-.05,.05])b.rod(PAL.charcoal,[tx+k,ty+.08,tz],[tx+k,ty+.7,tz],.009,{n:5});
  // Framed oil painting centered above the mantel
  if(art){
    const [ax,ay,az]=f.at(0,fbH+1.26,D/2+.01);
    framedArt(b,ax,ay,az,1.8,1.15,yaw,art,{frameColor:PAL.walnut,light:true})
  }
}

// Authentic radio broadcast studio console with fader banks, glowing VU meters,
// dual waveform monitors, and twin boom-arm studio microphones with pop filters.
export function broadcastConsole(b,u,v,yaw,{w=4.4}={}){
  const f=frame(u,v,yaw),h=.78;
  // Desk legs, modest panel & angled console chassis
  f.box(b,PAL.walnut,0,h/2,-.22,w,h,.18,{mat:'slats'});
  for(const sx of [-w/2+.16,0,w/2-.16])f.box(b,PAL.charcoal,sx,h/2,0,.1,h,1.05);
  f.box(b,PAL.oak,0,h+.03,0,w+.08,.06,1.12);
  // Recessed stepped mixer surface with 16 multi-colored channel faders + lit channel LEDs
  f.box(b,PAL.charcoal,0,h+.09,.12,w*.68,.08,.52);
  f.box(b,0x22252b,0,h+.14,-.02,w*.68,.08,.26);
  for(let i=0;i<16;i++){
    const fx=-(w*.6)/2+(i+.5)*(w*.6)/16;
    const faderCol=i%5===0?PAL.cardinal:i%3===0?0x3a88c8:PAL.ivory;
    f.box(b,faderCol,fx,h+.145,.18+(i%3)*.045,.032,.035,.065);
    b.glow=1.9;
    f.box(b,i%4===0?0xff3838:0x42e078,fx,h+.185,-.02,.024,.012,.024,{sides:'+'});
    b.glow=0
  }
  // Raised glowing analog VU meter bridge
  f.box(b,PAL.charcoal,0,h+.28,-.18,1.5,.22,.16);
  b.glow=1.5;
  f.sign(b,0,h+.29,-.092,1.18,.18,broadcastDisplay('vu'));
  b.glow=0;
  // Dual broadcast waveform monitors flanking the meter bridge
  for(const s of [-1,1]){
    const mx=s*1.38;
    f.box(b,PAL.charcoal,mx,h+.16,-.26,.06,.24,.06);
    f.box(b,PAL.charcoal,mx,h+.44,-.24,.78,.46,.045);
    b.glow=1.35;
    f.sign(b,mx,h+.44,-.21,.72,.4,broadcastDisplay('waveform'));
    b.glow=0
  }
  // Twin articulated overhead boom arms + condenser mics + circular pop filters
  for(const s of [-1,1]){
    const bx=s*1.1;
    f.rod(b,PAL.charcoal,[bx,h+.06,-.38],[bx*.92,h+.58,-.24],.014,{n:6});
    f.rod(b,PAL.charcoal,[bx*.92,h+.58,-.24],[bx*.68,h+.48,.16],.014,{n:6});
    f.rod(b,PAL.steel,[bx*.68,h+.48,.16],[bx*.68,h+.34,.18],.032,{n:8,caps:true});
    f.rod(b,PAL.charcoal,[bx*.68,h+.4,.25],[bx*.68,h+.4,.27],.065,{n:10,caps:true})
  }
  // Studio monitor speakers on isolation stands at desk ends
  for(const s of [-1,1]){
    f.box(b,PAL.charcoal,s*(w/2-.22),h+.24,-.26,.28,.36,.28,{turn:s*-16});
    f.rod(b,0x454a52,[s*(w/2-.22),h+.2,-.11],[s*(w/2-.22),h+.2,-.13],.08,{n:10,caps:true});
    f.rod(b,PAL.brass,[s*(w/2-.22),h+.34,-.11],[s*(w/2-.22),h+.34,-.13],.035,{n:8,caps:true})
  }
}

// Glass hydraulic wave flume / limnology aquaria tank with glowing aqua water & sensors.
export function flumeTank(b,u,v,yaw,{w=4.0,d=1.25,h=1.65}={}){
  const f=frame(u,v,yaw),standH=.82,waterTop=h-.18;
  // Brushed aluminum base frame + plumbing pipes
  f.box(b,PAL.slate,0,standH/2,0,w-.08,standH-.04,d-.08);
  for(const sx of [-w/2+.08,0,w/2-.08])for(const sz of [-d/2+.08,d/2-.08])
    f.box(b,PAL.steel,sx,h/2,sz,.07,h,.07);
  // Rim beams
  for(const sy of [standH,h])f.box(b,PAL.steel,0,sy,0,w+.02,.06,d+.02);
  // Glowing translucent aqua water volume
  b.glow=1.35;
  f.box(b,PAL.aqua,0,(standH+waterTop)/2,0,w-.16,waterTop-standH-.04,d-.16,{mat:'water'});
  b.glow=0;
  // Front & back clear glass walls
  f.pane(b,0,(standH+h)/2,d/2-.01,w-.12,h-standH-.08,0xc4eaf4);
  f.pane(b,0,(standH+h)/2,-d/2+.01,w-.12,h-standH-.08,0xc4eaf4);
  // Submerged yellow/steel instrumentation probes & overhead gantry light bar
  for(const px of [-w*.28,0,w*.26]){
    f.rod(b,PAL.steel,[px,standH+.18,0],[px,h+.38,0],.018,{n:6});
    f.box(b,0xe8be3c,px,standH+.32,0,.09,.16,.09)
  }
  f.box(b,PAL.steel,0,h+.4,0,w-.2,.06,.16);
  b.glow=2.2;
  f.box(b,0xd8f8ff,0,h+.365,0,w-.35,.018,.12,{sides:'-'});
  b.glow=0
}

// Stainless & black-epoxy research lab bench with reagent flasks, microscopes & lab stools.
export function labBench(b,u,v,yaw,{w=3.8,d=1.0}={}){
  const f=frame(u,v,yaw),h=.92;
  f.box(b,0xc5cfd4,0,h/2-.03,0,w-.08,h-.06,d-.08);
  for(let i=-1;i<=1;i++)f.box(b,0xa5b3b9,i*(w*.31),h/2-.02,d/2-.02,w*.28,h-.16,.02);
  f.box(b,0x222a30,0,h+.025,0,w+.08,.05,d+.08);
  // Raised reagent shelf + colored chemical bottles/flasks
  for(const sx of [-w*.42,w*.42])f.box(b,PAL.steel,sx,h+.36,-.18,.04,.64,.04);
  f.box(b,0x2b363d,0,h+.52,-.18,w*.9,.035,.28);
  const bottleCols=[0xc47b2c,0x2f7ea8,0x3c9c72,0xd4dadc,0xb04838];
  for(let i=0;i<11;i++){
    const bx=-w*.38+i*(w*.76/10);
    f.rod(b,bottleCols[i%bottleCols.length],[bx,h+.54,-.18],[bx,h+.74+.04*(i%3),-.18],.045,{r2:.018,n:8,caps:true})
  }
  // Two binocular microscopes on the epoxy top
  for(const mx of [-w*.24,w*.22]){
    f.box(b,0xeef2f4,mx,h+.07,.16,.18,.04,.24);
    f.box(b,0xdfe6ea,mx,h+.22,.08,.06,.28,.08);
    f.box(b,PAL.charcoal,mx,h+.2,.18,.14,.02,.14);
    f.rod(b,PAL.charcoal,[mx,h+.34,.14],[mx,h+.44,.22],.028,{n:6,caps:true})
  }
  // Tucked stainless lab stools
  for(const sx of [-w*.28,w*.28]){
    f.rod(b,PAL.steel,[sx,0,d/2+.32],[sx,.58,d/2+.32],.024,{n:6});
    f.rod(b,PAL.steel,[sx,0,d/2+.32],[sx,.03,d/2+.32],.18,{n:10,caps:true});
    f.rod(b,PAL.charcoal,[sx,.58,d/2+.32],[sx,.64,d/2+.32],.17,{n:12,caps:true})
  }
}

// Glass-sash laboratory chemical fume hood with lit interior and ceiling exhaust stack.
export function fumeHood(b,u,v,yaw,ceilY){
  const f=frame(u,v,yaw),w=1.85,d=.92;
  f.box(b,0xc2ccd0,0,.46,0,w,.92,d);
  f.box(b,0x252d33,0,.94,0,w+.04,.04,d+.04);
  f.box(b,0xdde4e7,0,1.72,-d/2+.08,w,1.52,.14);
  for(const s of [-1,1])f.box(b,0xdde4e7,s*(w/2-.08),1.72,0,.16,1.52,d);
  f.box(b,0xc6d0d4,0,2.54,0,w,.26,d);
  f.box(b,PAL.steel,0,(2.67+ceilY)/2,-.08,.48,ceilY-2.67,.48);
  b.glow=1.7;
  f.box(b,0xe8f9ff,0,2.39,0,w-.4,.02,d-.3,{sides:'-'});
  b.glow=0;
  f.pane(b,0,1.82,d/2-.02,w-.34,.94,0xc8e4ec);
  f.box(b,PAL.steel,0,1.35,d/2-.01,w-.32,.04,.04);
  // Flasks inside hood
  for(let i=-2;i<=2;i++)f.rod(b,i%2?0x4aa2c0:0xd48e36,[i*.22,.96,0],[i*.22,1.18,0],.05,{r2:.018,n:8,caps:true})
}

// Laboratory emergency safety shower & bright yellow eyewash station.
export function safetyShower(b,u,v,yaw){
  const f=frame(u,v,yaw);
  f.rod(b,0xd9b624,[0,0,0],[0,2.35,0],.026,{n:8});
  f.rod(b,0xd9b624,[0,2.32,0],[0,2.32,.36],.022,{n:6});
  f.rod(b,0x2a8848,[0,2.24,.36],[0,2.32,.36],.14,{r2:.03,n:10,caps:true});
  f.rod(b,0xe4c626,[0,1.02,.18],[0,1.1,.18],.16,{r2:.18,n:12,caps:true});
  f.sign(b,0,1.68,.06,.52,.58,limnologyDisplay('lab-safety'))
}
