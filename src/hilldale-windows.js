/** What can be seen through the shop windows at Hilldale. A window is a
 * shallow lit room behind black bars, with a display for the kind of shop:
 * figures in clothes, shelves, a sofa, tables under lamps. The displays are
 * made up. Every figure is a few dozen triangles, and all of it is left out
 * beyond the nearest blocks. */
import {shade} from './mesh.js';
import {face,shelf,glazing} from './landmark-corridor-kit.js';
import {sign} from './hilldale-signs.js';
import {CUT_STONE as S,ENAMEL,IRON_SASH as I,MILK_GLASS,OAK,BRONZE,SHELTERED} from './landmark-surfaces.js';

// What stands in a room keeps clear of snow.
export const FLOOR=S+SHELTERED,WOOD=OAK+SHELTERED,GLOSS=ENAMEL+SHELTERED,BRASS=BRONZE+SHELTERED,GLOW=MILK_GLASS+SHELTERED;
const clear=0xccd7d9,oak=0xb98a58,ivory=0xf6f1e6,dark=0x26282b;

// A lit room behind an open front. Every surface faces the street.
export function room(m,l,r,y,h,front,back,{wall=0xf1efe9,floor=0xcfcac0,ceiling=0xffffff}={}){
  const end=(x,a,b)=>m.quad([x,y,a],[x,y,b],[x,h,b],[x,h,a],shade(wall,.9),MILK_GLASS);
  face(m,l,r,y,h,wall,MILK_GLASS,back);
  end(l,front,back);end(r,back,front);
  shelf(m,l,r,y,back,front,floor,true,FLOOR);
  shelf(m,l,r,h,back,front,ceiling,false,MILK_GLASS)
}
export function figure(m,x,y,z,top,legs,{dress=false,skin=0xe4dfd5}={}){
  const tube=(a,b,r,s,tint,n)=>m.tube(a,b,r,s,tint,n,GLOSS);
  if(dress){
    tube([x,y+.42,z],[x,y+1.02,z],.27,.13,top,6);
    for(const s of [-1,1])tube([x+s*.09,y+.02,z],[x+s*.08,y+.46,z],.04,.055,skin,4)
  }else for(const s of [-1,1])tube([x+s*.1,y+.02,z],[x+s*.09,y+.94,z],.058,.09,legs,5);
  tube([x,y+.9,z],[x,y+1.46,z],.145,.19,top,6);
  for(const s of [-1,1])tube([x+s*.22,y+1.43,z],[x+s*.28,y+.9,z+.07],.055,.04,dress?skin:top,4);
  tube([x,y+1.44,z],[x,y+1.6,z],.05,.05,skin,4);
  m.tube([x,y+1.57,z],[x,y+1.84,z],.088,.068,skin,6,GLOSS,0,true)
}
export function rail(m,x,y,z,w,tints){
  for(const s of [-1,1])m.panel(x+s*w/2,y+.8,z,.035,1.6,0x8a7352,BRASS);
  m.panel(x,y+1.6,z,w+.03,.035,0x8a7352,BRASS);
  for(let i=0,n=Math.round(w/.15);i<n;i++){
    const u=x+w*((i+.5)/n-.5),tint=tints[(i>>1)%tints.length],drop=i%3?.62:.4;
    m.quad([u-.07,y+drop,z+.1],[u+.07,y+drop,z+.1],[u+.05,y+1.52,z+.05],[u-.05,y+1.52,z+.05],tint,GLOSS)
  }
}
// A box without the faces that nobody can see from the street.
function block(m,x,y,z,w,h,d,tint,tile=GLOSS){
  const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2;
  m.quad([l,y,f],[r,y,f],[r,y+h,f],[l,y+h,f],tint,tile,w,h);
  m.quad([l,y+h,f],[r,y+h,f],[r,y+h,b],[l,y+h,b],shade(tint,1.06),tile,w,d);
  m.quad([l,y,b],[l,y,f],[l,y+h,f],[l,y+h,b],shade(tint,.86),tile,d,h);
  m.quad([r,y,f],[r,y,b],[r,y+h,b],[r,y+h,f],shade(tint,.86),tile,d,h)
}
const wear=[0x23262b,0x7a8f8a,0xa23a44,0xd7cdbd,0x46536b,0xb99a86,0xe9e6dd,0x5d6b4c];
const goods={
  shoes:[0x8b5a3a,0x2f2b28,0xc9a27a,0x5b6e86,0xe6e0d2,0x9c3b34],
  books:[0xa8322f,0x2f5d8a,0xe2b84a,0x3e7a55,0xe9e2d0,0x6a4a7a],
  cards:[0xf0a7b4,0x8fc6c9,0xf3e2a2,0xe9e6dd,0xd5675a,0x9fb98a],
  beauty:[0xf3ecec,0xd98a9a,0x2a2a2d,0xc9a27a,0xe9d3d6,0x8b6bb0],
  jars:[0xe7c46a,0xb64a34,0x6f8a4a,0xe9e2d0,0x8a5a3a,0xd98a35],
  kitchen:[0xb3262b,0xe8e2d2,0x2d4a63,0xd98a35,0x9aa0a2,0x4b7a6a],
  glasses:[0x3a2c24,0x8b5a3a,0x23262b,0x4f6a86,0xb08a5c,0x6a4a4a]
};
// Boards on the back wall with a row of goods on each.
function shelves(m,l,r,y,h,back,tints,seed,step=.3){
  const w=r-l-.3,rows=Math.min(4,Math.floor((h-y-.5)/.52)),n=Math.max(2,Math.floor(w/step));
  for(let k=0;k<rows;k++){
    const Y=y+.45+k*.52;
    face(m,l+.15,r-.15,Y-.05,Y,oak,WOOD,back+.3);
    for(let i=0;i<n;i++){
      const q=(i*7+k*3+seed)%11;
      if(q===5)continue;
      const u=l+.15+w*(i+.5)/n,W=step*(.3+(q%3)*.07);
      face(m,u-W,u+W,Y,Y+.16+(q%4)*.055,tints[(q+k)%tints.length],GLOSS,back+.24)
    }
  }
}
// Fruit seen from the front. Six corners are enough at this size.
function piece(m,x,y,z,r,tint){
  const i=m.tile.length,co=shade(tint,1);
  for(let k=0;k<6;k++)m.v([x+r*Math.cos(k*Math.PI/3),y+r*Math.sin(k*Math.PI/3),z],[0,0,1],k<3?shade(tint,1.12):co,0,0,GLOSS);
  for(let k=2;k<6;k++)m.idx.push(i,i+k-1,i+k)
}
const table=(m,x,y,z,w,d=.6,tint=oak,h=.78)=>{
  block(m,x,y+h-.06,z,w,.06,d,tint,WOOD);
  for(const s of [-1,1])m.panel(x+s*(w/2-.06),y+(h-.06)/2,z+d/2-.06,.06,h-.06,shade(tint,.7),WOOD)
};
const pendant=(m,x,h,z,tint)=>{
  m.panel(x,h-.28,z,.014,.56,dark,GLOSS);
  m.tube([x,h-.78,z],[x,h-.52,z],.17,.04,tint,7,GLOSS);
  m.panel(x,h-.79,z+.02,.2,.05,0xffe7b5,MILK_GLASS)
};
/** kind → draw(m,l,r,y,h,back,seed). y is the floor of the room. */
const displays={
  clothes(m,l,r,y,h,back,seed){
    const w=r-l,c=(l+r)/2,n=Math.max(1,Math.min(3,Math.floor((w-.3)/.85)));
    block(m,c,y,-.72,w-.4,.12,.62,0xe8e3d8);
    for(let i=0;i<n;i++)
      figure(m,c+(i-(n-1)/2)*Math.min(.95,(w-.7)/n),y+.12,-.72+(i%2?.08:-.06),wear[(seed*3+i*2)%8],wear[(seed+i*5+4)%8],{dress:(seed+i)%3===0});
    if(w>1.9)rail(m,c,y,back+.28,Math.min(2.2,w-.7),wear.map((_,k)=>wear[(k*3+seed)%8]))
  },
  mens(m,l,r,y,h,back,seed){
    const w=r-l,c=(l+r)/2,n=Math.max(1,Math.min(3,Math.floor(w/.9))),suits=[0x2b3444,0x3b3d42,0x6b5a48,0x8a93a0];
    for(let i=0;i<n;i++)figure(m,c+(i-(n-1)/2)*.85,y+.02,-.7,suits[(i+seed)%4],suits[(i+seed+(seed%2))%4]);
    shelves(m,l,r,y,h,back,[0xe9ecef,0x9db4cc,0x3d4c63,0xc9b79f],seed,.36)
  },
  jewels(m,l,r,y,h,back,seed){
    const w=r-l,c=(l+r)/2,n=Math.max(2,Math.floor(w/.7));
    for(let i=0;i<n;i++){
      const x=c+(i-(n-1)/2)*(w-.4)/n,H=.75+(i+seed)%3*.18;
      block(m,x,y,-.62,.3,H,.3,0xf2eee4);
      m.tube([x,y+H,-.62],[x,y+H+.3,-.62],.1,.04,i%2?0xdcc07a:0xeae2d2,6,GLOSS)
    }
    face(m,c-w*.3,c+w*.3,y+1,h-.5,0xe3c46a,MILK_GLASS,back+.05)
  },
  sofa(m,l,r,y,h,back,seed){
    const c=(l+r)/2,w=Math.min(2.3,r-l-.5),tint=[0xe8e4da,0x8d98a3,0xcfc4b0][seed%3],z=-.95;
    block(m,c,y+.08,z,w,.36,.8,tint);block(m,c,y+.44,z-.3,w,.4,.2,shade(tint,.95));
    for(const s of [-1,1])block(m,c+s*(w/2-.1),y+.44,z,.2,.2,.8,shade(tint,1.02));
    for(const s of [-1,1])m.panel(c+s*w*.2,y+.62,z-.16,.38,.34,s>0?0x49677e:0xc98a4a,GLOSS);
    face(m,c-.8,c+.8,y+1.25,y+2.05,0x9fc3cf,MILK_GLASS,back+.05)
  },
  phones(m,l,r,y,h,back,seed){
    const c=(l+r)/2,w=Math.min(2.2,r-l-.4);
    table(m,c,y,-.8,w,.55,0xe9eaec,.95);
    for(let i=0,n=Math.floor(w/.42);i<n;i++){
      const x=c+(i-(n-1)/2)*.4;
      m.quad([x-.08,y+.97,-.66],[x+.08,y+.97,-.66],[x+.08,y+1.16,-.8],[x-.08,y+1.16,-.8],dark,GLOSS)
    }
    face(m,l+.2,r-.2,y+1.3,h-.45,[0x1f6fb5,0x3aa0d8,0xe9f2f7][seed%3],MILK_GLASS,back+.05);
    face(m,c-.4,c+.1,y+1.45,h-.7,0xf4f8fb,MILK_GLASS,back+.07)
  },
  cafe(m,l,r,y,h,back,seed){
    const w=r-l,n=Math.max(1,Math.min(3,Math.floor(w/1.3)));
    face(m,l+.3,r-.3,y+.95,h-.55,0x2e2a27,GLOSS,back+.04);
    for(let k=0;k<4;k++)face(m,l+.5+k%2*w*.4,l+.5+k%2*w*.4+w*.26,h-1-(k>>1)*.34,h-.95-(k>>1)*.34,0xd9d0bc,GLOSS,back+.05);
    block(m,(l+r)/2,y,back+.34,w-.3,1,.4,0x8a6442,WOOD);
    for(let i=0;i<n;i++){
      const x=l+w*(i+.5)/n,z=-.68;
      table(m,x,y,z,.62,.6,oak,.74);
      for(const s of [-1,1]){
        const u=x+s*.46;
        block(m,u,y+.42,z,.34,.05,.36,seed%2?0x30343a:0x7a4a30);
        m.quad([u+s*.16,y+.46,z+.18],[u+s*.16,y+.46,z-.18],[u+s*.2,y+.86,z-.18],[u+s*.2,y+.86,z+.18],seed%2?0x30343a:0x7a4a30,GLOSS);
        m.quad([u+s*.16,y+.46,z-.18],[u+s*.16,y+.46,z+.18],[u+s*.2,y+.86,z+.18],[u+s*.2,y+.86,z-.18],seed%2?0x30343a:0x7a4a30,GLOSS);
        m.panel(u,y+.21,z+.14,.3,.42,0x55504a,GLOSS)
      }
      pendant(m,x,h,z,seed%2?0x2b2d30:0xc58a3a)
    }
  },
  // Tall posters with a round head, close behind the glass.
  posters(m,l,r,y,h,back,seed,tint=0xbcd9e8){
    const w=r-l,n=Math.max(1,Math.round(w/.95));
    for(let i=0;i<n;i++){
      const x=l+w*(i+.5)/n,H=Math.min(1.7,h-y-.8);
      face(m,x-.26,x+.26,y+.12,y+H,tint,MILK_GLASS,-.2);
      m.tube([x,y+H,-.21],[x,y+H,-.2],.26,.26,tint,12,GLOW,0,true);
      for(let k=0;k<3;k++)m.panel(x,y+H-.15-k*.24,-.19,.3-k*.05,.05,0x45657c,GLOSS)
    }
  },
  frosted(m,l,r,y,h){
    face(m,l,r,y,y+(h-y)*.62,0xd5dadb,MILK_GLASS,-.16)
  },
  produce(m,l,r,y,h,back,seed){
    const w=r-l,n=Math.max(1,Math.floor(w/.75)),fruit=[0xd8402f,0xe9a32c,0x6f9a3c,0xe8cf4a,0x9a3b5a,0xd9772c];
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){
      const x=l+w*(i+.5)/n,Y=y+k*.42,z=-.6-k*.42;
      block(m,x,Y+.3,z,w/n-.08,.22,.4,0x9a7246,WOOD);
      for(let j=0;j<5;j++)piece(m,x+(j-2)*.105,Y+.53+(j%2)*.07,z+.12-(j%2)*.06,.085,fruit[(i+k*2+seed)%6])
    }
    shelves(m,l,r,y,h,back,goods.jars,seed,.26)
  }
};
for(const [name,tints] of Object.entries(goods))displays[name]=(m,l,r,y,h,back,seed)=>{
  shelves(m,l,r,y,h,back,tints,seed,name==='books'?.2:name==='glasses'?.24:.3);
  const c=(l+r)/2,w=Math.min(1.5,r-l-.5);
  if(w<.5)return;
  table(m,c,y,-.62,w,.5);
  for(let i=0;i<3;i++)block(m,c+(i-1)*w*.3,y+.78,-.62,.2,.14+(i+seed)%3*.07,.2,tints[(i+seed)%tints.length])
};
export const showable=kind=>kind in displays;

export const WINDOW_DEPTH=1.75;
// Walls of the rooms: paper, plaster or boards under warm light.
const tones={clothes:[0xb9b0a2,0xa8896a],mens:[0x8f8578,0x6d5540],cafe:[0xa58a68,0x7a5c42],jewels:[0xc9c0ae,0xb9a98a],sofa:[0xc3beb3,0xa58a6a],phones:[0xb7bfc5,0x9aa0a4],
  posters:[0x8d9aa2,0xa39a8c],frosted:[0x9aa1a4,0x8a8680],beauty:[0xc2bcb8,0x8f8a86],produce:[0xb3a583,0xa39a8c]};
/** One window from sill to head. Near: a room with its display behind bars.
 * Farther away: one pane with the same bars drawn on it. */
export function shopWindow(m,e,l,r,sill,head,{show='clothes',seed=0,frame=dark,cols,transom=.62,depth=WINDOW_DEPTH,text}={}){
  const w=r-l,bars=cols??Math.max(1,Math.round(w/1.45));
  if(w<.06||head-sill<.3)return;
  if(m.buildingLod||w<.75){
    glazing(m,l,r,sill,head,0,bars,2,clear,I);return
  }
  const [wall,floor]=tones[show]||[0xb9b0a2,0xa8896a];
  m.uaveMetrics?.push({kind:'room',wall:e.index,x:m.x,z:m.z,l,r,floor:sill,depth,show});
  room(m,l,r,sill,head,0,-depth,{wall,floor,ceiling:0xd9d2c4});
  face(m,l+.2,r-.2,head-.2,head-.1,0xfff0cf,MILK_GLASS,-depth+.06);
  displays[show](m,l,r,sill,head,-depth,seed);
  for(let k=0;k<=bars;k++){
    const x=l+w*k/bars,t=k&&k<bars?.03:.045;
    face(m,Math.max(l,x-t),Math.min(r,x+t),sill,head,frame,GLOSS,-.05)
  }
  for(const [y,t] of [[sill+.05,.05],...(head-sill>2.3&&transom?[[head-transom,.035]]:[]),[head-.045,.045]])face(m,l,r,y-t,y+t,frame,GLOSS,-.045);
  if(text)sign(m,text,(l+r)/2,sill+1.5,-.035,w*.7,.3,ivory,{face:'sans',track:60})
}
