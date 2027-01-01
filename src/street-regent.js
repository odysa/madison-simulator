/** The south side of the 1400 block of Regent Street, from Tallard Apartments
 * at Madison Street past a row of one-storey shops to Sconnie Bar. Every front is drawn by hand from the photographs that are listed in
 * tests/street-references.md. Local x runs from left to right as seen from
 * the street, which on this side is from east to west. */
import {shade} from './mesh.js';
import {address,entrance,lettering} from './street-kit.js';
import {belt,blade,face,glazing,recess,shelf} from './landmark-corridor-kit.js';
import {BRONZE,CUT_STONE,ENAMEL,IRON_SASH,LOUVRES,MILK_GLASS,OAK,PAINTED_SASH,PANELS,SIDING,STREET_BRICK} from './landmark-surfaces.js';

const white=0xe4e2da,cream=0xe9e1c6,ink=0x25272a,maroon=0x5e1c27,cloth=0x773340;
const stone=0xb5ad9d,steel=0xaeb1b0,yellow=0xe8c33f,blue=0x24408c,pine=0x24463b;

/** A wall from l to r with openings. Each opening is listed from left to
 * right as {l,r,y,h} and is glazed, or filled by its own draw function. */
export function wall(m,l,r,y,h,skin,holes=[]){
  const [tile,tint]=skin,near=m.buildingLod===0;
  let x=l;
  for(const o of holes){
    face(m,x,o.l,y,h,tint,tile);
    face(m,o.l,o.r,y,o.y,o.under??tint,o.under===undefined?tile:ENAMEL);
    face(m,o.l,o.r,o.h,h,tint,tile);
    const d=near?o.d??.14:0;
    if(d)recess(m,o.l,o.r,o.y,o.h,d,o.trim??tint,o.trim===undefined?tile:ENAMEL);
    if(o.draw)o.draw(-d);
    else glazing(m,o.l,o.r,o.y,o.h,-d,o.c??1,o.n??1,o.glass??0xc3ced1,o.sash??IRON_SASH);
    if(near&&o.trim!==undefined)casing(m,o,o.trim);
    if(near&&o.sill)belt(m,o.l-.1,o.r+.1,o.y-.1,o.y,.09,o.sill);
    x=o.r
  }
  face(m,x,r,y,h,tint,tile)
}
function casing(m,o,tint,w=.09){
  for(const x of [o.l-w/2,o.r+w/2])blade(m,x,w,o.y-w,o.h+w,.045,tint,ENAMEL);
  belt(m,o.l,o.r,o.h,o.h+w,.045,tint,ENAMEL);
  belt(m,o.l,o.r,o.y-w,o.y,.06,tint,ENAMEL)
}
/** One door leaf. Glass fills the upper part from the given fraction. */
export function leaf(m,l,r,g,h,d,tint,glass=.45,c=1,n=1){
  face(m,l,r,g-.05,h,tint,ENAMEL,d);
  if(m.buildingLod===2)return;
  if(glass<1)glazing(m,l+.15,r-.15,g+(h-g)*glass,h-.16,d+.02,c,n,0xb4bfc0,c>1?PAINTED_SASH:IRON_SASH);
  if(!m.buildingLod)m.box(r-.12,g+1.02,d+.06,.05,.2,.07,0xb9a36b,BRONZE)
}
/** A canvas awning with sloping ends that wraps the front corners. */
function hipped(m,l,r,low,eave,ridge,d,top,skirt){
  const a=l+d*.8,b=r-d*.8;
  m.quad([l,eave,d],[r,eave,d],[b,ridge,.05],[a,ridge,.05],top,ENAMEL);
  face(m,l,r,low,eave,skirt,ENAMEL,d);
  m.tri([l,eave,.0],[l,eave,d],[a,ridge,.05],shade(top,.93),ENAMEL);
  m.tri([r,eave,d],[r,eave,.0],[b,ridge,.05],shade(top,.93),ENAMEL);
  m.quad([l,low,0],[l,low,d],[l,eave,d],[l,eave,0],skirt,ENAMEL);
  m.quad([r,low,d],[r,low,0],[r,eave,0],[r,eave,d],skirt,ENAMEL);
  if(!m.buildingLod)shelf(m,l,r,low+.02,0,d,shade(skirt,.5),false,ENAMEL)
}
/** Draw on an end of an awning. The callback gets a local frame that faces
 * outward, with its origin below the middle of that end. */
function onEnd(m,x,z,side,draw){
  const from=[m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
  m.at(...m.point(x,0,z),from[3]-side*Math.PI/2);
  draw();
  m.at(...from)
}
/** A shed awning on a wall. The stripes run down the slope. */
function shed(m,l,r,low,high,d,tint,stripe){
  const n=stripe&&m.buildingLod<2?Math.max(3,Math.round((r-l)/.24)):1,hem=.2;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,co=i%2?stripe:tint;
    m.quad([a,low,d],[b,low,d],[b,high,.04],[a,high,.04],co,ENAMEL);
    face(m,a,b,low-hem,low,shade(co,.9),ENAMEL,d)
  }
  if(m.buildingLod===2)return;
  m.tri([l,low,.04],[l,low,d],[l,high,.04],shade(tint,.85),ENAMEL);
  m.tri([r,low,d],[r,low,.04],[r,high,.04],shade(tint,.85),ENAMEL)
}
/** A sign cabinet with a frame around a lit face. */
export function cabinet(m,x,y,w,h,tint,frame,d=.16){
  m.box(x,y,d/2,w,h,d,frame,ENAMEL);
  m.panel(x,y,d+.012,w-.14,h-.14,tint,ENAMEL)
}
export function disc(m,x,y,z,r,tint,flat=1){
  for(let i=0;i<8;i++){
    const p=k=>[x+Math.cos(k*Math.PI/4)*r,y+Math.sin(k*Math.PI/4)*r*flat,z];
    m.tri([x,y,z],p(i),p(i+1),tint)
  }
}
/** A plain one-storey shop: masonry all round, one drawn street front. */
function shop(h,skin,draw,{front=1,crown,...rest}={}){
  const base={h,wall:skin};
  return {
    zones:[[base],[{...base,draw}]],pick:e=>e.index===front?1:0,
    crown:crown??{type:'coping',h:.2,d:.07,tint:stone,tile:CUT_STONE},roof:0x8d8a85,...rest
  }
}

/** Hong Kong Station: a maroon front under a wrapping maroon awning. */
function hongKong(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),paint=[ENAMEL,maroon],gold=0xeec243;
  const c=L/2,door=[c-.55,c+.55],head=g+2.2,sill=g+.62;
  const poster=(l,r)=>d=>{
    glazing(m,l,r,sill,head,d,2,1,0xaeb9ba);
    if(m.buildingLod===2)return;
    // Warm illuminated interior valance strip so the restaurant glows at night.
    m.panel((l+r)/2,head-.14,d+.016,r-l-.16,.18,0xffe2a6,MILK_GLASS);
    // Photographs of the dishes line the lower half of both windows.
    const w=r-l-.62;
    m.panel(l+.12+w/2,sill+.42,d+.02,w,.66,0xa32c28,ENAMEL);
    m.panel(r-.24,sill+.52,d+.02,.36,.92,yellow,ENAMEL);
    if(near)for(let i=0;i<6;i++)
      disc(m,l+.12+w*((i%3)+.5)/3,sill+.27+.32*(i>2),d+.03,.135,[0xe9dcc0,0xd99a4a,0xc8b06a,0xdfd3b2][i%4],.8)
  };
  wall(m,0,L,foot,top,paint,[
    {l:.32,r:door[0]-.2,y:sill,h:head,d:.1,draw:null},
    {l:door[0],r:door[1],y:g,h:head,d:.5},
    {l:door[1]+.2,r:L-.32,y:sill,h:head,d:.1}
  ].map((o,i)=>({...o,draw:i===1?d=>{
    leaf(m,...door,g,head,d,0x2a1c1d,.35);
    if(near){
      // Brass kickplate and warm vestibule ceiling downlight.
      face(m,door[0]+.06,door[1]-.06,g+.02,g+.22,0xc4a254,BRONZE,d+.024);
      shelf(m,c-.22,c+.22,head-.015,d+.08,d+.42,0xffe7b8,false,MILK_GLASS)
    }
  }:poster(o.l,o.r)})));
  entrance(m,'Hong Kong Station',c,g,near?-.5:0);
  if(near){
    for(const [l,r] of [[.32,door[0]-.2],[door[1]+.2,L-.32]])
      for(const y of [g+.12,g+.5])belt(m,l,r,y,y+.05,.035,shade(maroon,1.25),ENAMEL);
    // Framed red-and-gold menu plaque beside the recessed entrance.
    cabinet(m,door[0]-.1,.5*(sill+head)+.1,.16,.56,0xf7e7c0,gold,.05)
  }
  parapet(m,0,L,2.9,3.62);
  const d=1.35,low=g+2.12,eave=g+2.82;
  hipped(m,.05,L-.05,low,eave,3.32,d,cloth,maroon);
  if(m.buildingLod<2){
    // Vibrant gold accent pinstripes framing the maroon fascia.
    face(m,.08,L-.08,eave-.055,eave-.012,gold,ENAMEL,d+.014);
    face(m,.08,L-.08,low+.012,low+.055,gold,ENAMEL,d+.014);
    // Traditional red-and-gold seal plaques on both ends of the awning.
    for(const [x,side] of [[.05,-1],[L-.05,1]]){
      onEnd(m,x,d/2,side,()=>{
        const mid=(low+eave)/2;
        m.panel(0,mid,.014,d-.16,eave-low-.14,gold,ENAMEL);
        m.panel(0,mid,.02,d-.24,eave-low-.22,0x9e1b22,ENAMEL);
        if(near)for(let k=-1;k<=1;k++){
          const cx=k*.32;
          m.panel(cx,mid,.028,.22,.22,gold,MILK_GLASS);
          m.panel(cx,mid,.034,.14,.14,0x9e1b22,ENAMEL);
          m.panel(cx,mid,.04,.07,.07,gold,MILK_GLASS)
        }
      })
    }
  }
  if(near){
    // Recessed warm soffit downlights under the awning + pair of red lanterns.
    for(const u of [L*.22,c,L*.78])
      shelf(m,u-.14,u+.14,low+.01,d*.32,d*.62,0xffe4ad,false,MILK_GLASS);
    for(const u of [.55,L-.55]){
      m.tube([u,low+.02,d-.25],[u,low-.16,d-.25],.014,.014,gold,4,BRONZE);
      m.oval(u,low-.32,d-.25,.14,.18,.14,0xd63428,8,5,MILK_GLASS);
      m.cyl(u,low-.16,d-.25,.08,.045,gold,8,.08,BRONZE);
      m.cyl(u,low-.49,d-.25,.07,.045,gold,8,.07,BRONZE);
      m.tube([u,low-.51,d-.25],[u,low-.64,d-.25],.02,.008,0xc42420,4,ENAMEL)
    }
  }
  lettering(m,'Hong Kong Station',c,g+2.6,d+.024,L*.76,.26,white);
  lettering(m,'Chinese BBQ',c,g+2.3,d+.024,L*.46,.2,yellow)
}
/** The white ribbed metal above both awnings, with its flashing. */
function parapet(m,l,r,y,h){
  const back=-.22;
  face(m,l,r,y,h,white,PANELS,.03,.55);
  if(m.buildingLod===2)return;
  m.box((l+r)/2,h+.03,back/2+.02,r-l+.04,.07,.34,0xc9c9c4,ENAMEL);
  m.quad([r,3,back],[l,3,back],[l,h,back],[r,h,back],shade(white,.8),ENAMEL);
  for(const [x,s] of [[l,-1],[r,1]]){
    const a=s<0?back:.03,b=s<0?.03:back;
    m.quad([x,3,a],[x,3,b],[x,h,b],[x,h,a],shade(white,.86),ENAMEL)
  }
}

/** The brick shop: tall plain parapet, blue metal frames, white slats. */
const darkBrick=[STREET_BRICK,0x7c5b4a];
function brickShop(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),blueFrame=0x33415f;
  const l=.38,r=L-.38,split=1.72,sill=g+.72,head=g+2.42,high=g+3;
  wall(m,0,L,foot,top,darkBrick,[
    {l,r:split-.06,y:g,h:high,d:.85,draw(d){
      leaf(m,l+.12,split-.18,g,g+2.2,d,0x2b2f38,.2);
      face(m,l,l+.12,g,high,blueFrame,ENAMEL,d);face(m,split-.18,split-.06,g,high,blueFrame,ENAMEL,d);
      glazing(m,l,split-.06,g+2.2,high,d,1,1,0xaebbc0);
      entrance(m,'',(l+split)/2,g,d)
    }},
    {l:split,r,y:sill,h:high,d:.08,under:white,draw(d){
      glazing(m,split,r,sill,head,d,2,1,0xb9c6ca);
      glazing(m,split,r,head+.08,high,d,4,1,0xb9c6ca);
      face(m,split,r,head,head+.08,blueFrame,ENAMEL,d+.03)
    }}
  ]);
  if(m.buildingLod===2)return;
  face(m,split,r,g+.06,sill-.05,white,SIDING,.02,.9);
  for(const x of [l,split,r])blade(m,x,.09,g,high,.05,blueFrame,ENAMEL);
  belt(m,l,r,high,high+.1,.07,blueFrame,ENAMEL);
  belt(m,split,r,sill-.05,sill+.03,.08,blueFrame,ENAMEL);
  // Pale tiles set in pairs at both ends of the parapet.
  for(const x of [.32,L-.32])for(const y of [3.52,3.96])m.panel(x,y,.012,.17,.17,0xd3cbb8,CUT_STONE);
  if(near)for(let i=0;i<3;i++){
    const x=L*(i+.5)/3,y=top+.12;
    m.tube([x,y,-.1],[x,y+.38,.18],.022,.022,steel,5);
    m.tube([x,y+.38,.18],[x,y+.34,.72],.022,.022,steel,5);
    m.cyl(x,y+.23,.76,.12,.17,steel,8,.05)
  }
}

/** Kosharie: tan wood front. The name is on the end of the awning that faces
 * oncoming traffic. The long front panel was blank in both 2025 photographs. */
function kosharie(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),wood=0x8d7a66,c=L/2;
  const head=g+2.16,mid=g+1.72,sill=g+.5;
  const slats=(l,r)=>d=>{
    glazing(m,l,r,sill,mid,d,2,1,0xb1b8b4);
    face(m,l,r,mid,head,shade(wood,1.18),PANELS,d+.02,.6);
    face(m,l,r,mid-.05,mid+.03,shade(wood,.8),ENAMEL,d+.03)
  };
  wall(m,0,L,foot,top,[ENAMEL,wood],[
    {l:.3,r:c-.75,y:sill,h:head,d:.12,draw:slats(.3,c-.75)},
    {l:c-.5,r:c+.5,y:g,h:head,d:.45,draw:d=>leaf(m,c-.5,c+.5,g,head,d,0x4a3a30,.12)},
    {l:c+.75,r:L-.3,y:sill,h:head,d:.12,draw:slats(c+.75,L-.3)}
  ]);
  entrance(m,'Kosharie',c,g,near?-.45:0);
  parapet(m,0,L,3.1,3.94);
  const d=1.45,low=g+2.18,eave=g+2.95,y=(low+eave)/2,H=eave-low;
  hipped(m,.05,L-.05,low,eave,3.5,d,cloth,maroon);
  if(m.buildingLod===2)return;
  const board=(w)=>{
    m.panel(0,y,.015,w-.12,H-.12,0xe9e8e1,ENAMEL);
    m.panel(0,eave-.13,.022,w-.12,.13,0xe6c987,ENAMEL)
  };
  onEnd(m,c,d,0,()=>board(L-.1));
  onEnd(m,L-.05,d/2,1,()=>board(d));
  onEnd(m,.05,d/2,-1,()=>{
    m.panel(0,y,.015,d-.1,H-.1,0xe9e8e1,ENAMEL);
    m.panel(.05,y,.022,d-.22,H-.1,blue,ENAMEL);
    lettering(m,'Kosharie',.05,y+.05,.032,d-.32,.25,0xf5f3ea)
  });
  if(!near)return;
  // The rooster on the east corner of the parapet.
  const x=.32,b=3.98,red=0x8a2c22;
  m.cyl(x,b+.1,-.08,.02,.2,ink,5);
  m.oval(x,b+.32,-.08,.2,.14,.1,red,8,5);
  m.oval(x-.17,b+.5,-.08,.07,.15,.06,0xb7532b,7,4);
  m.oval(x-.2,b+.67,-.08,.075,.065,.055,red,7,4);
  m.tri([x+.12,b+.34,-.07],[x+.36,b+.5,-.07],[x+.2,b+.68,-.07],0x2f3a33);
  m.tri([x+.36,b+.5,-.09],[x+.12,b+.34,-.09],[x+.2,b+.68,-.09],0x2f3a33)
}

/** The gray shop: painted masonry whose parapet steps up to the middle. */
const grayPaint=[STREET_BRICK,0xb4b6b8];
function grayShop(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),l=2,r=4.35,head=g+2.25,a=l+.55,b=r-.5;
  wall(m,0,L,foot,top,grayPaint,[{l,r,y:g,h:g+3,d:.16,trim:steel,draw(d){
    glazing(m,l,r,g+.12,head,d,3,1,0xaab4b5);
    face(m,l,r,g,g+.12,steel,ENAMEL,d+.01);
    face(m,l,r,head,g+2.42,steel,ENAMEL,d+.03);
    face(m,l,r,g+2.42,g+3,shade(steel,.55),ENAMEL,d);
    if(m.buildingLod<2)m.box((l+r)/2,g+2.71,.02,r-l-.5,.5,.34,0x9da09f,LOUVRES)
  }}]);
  entrance(m,'',(l+r)/2,g,near?-.16:0);
  // Courses climb from both ends to a flat crown over the door.
  const steps=near?6:3,rise=.62,run=1.7;
  for(let i=0;i<steps;i++){
    const x=.25+run*i/steps,y=top+rise*i/steps,h=top+rise*(i+1)/steps,R=L-x*.92;
    m.box((x+R)/2,(y+h)/2,-.12,R-x,h-y+.004,.24,grayPaint[1],STREET_BRICK,3);
    if(near)m.box((x+R)/2,h+.01,-.12,R-x+.03,.035,.28,0xcfd0cf,ENAMEL)
  }
}

/** The tan-brick corner: a paned window and a white door in dark surrounds. */
const tanBrick=[STREET_BRICK,0x937456],lintel=0x35332f;
function tanFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L*.75);
  wall(m,0,L,foot,top,tanBrick,[
    {l:.95,r:3.25,y:g+.72,h:g+2.55,c:4,n:4,sash:PAINTED_SASH,glass:0xd9dfdf,sill:lintel},
    {l:4.35,r:5.4,y:g+.12,h:g+2.3,trim:lintel,d:.12,draw:d=>leaf(m,4.35,5.4,g+.12,g+2.3,d,0xd9d9d4,.45,3,3)}
  ]);
  entrance(m,'',4.88,g+.12,near?-.12:0);
  if(m.buildingLod===2)return;
  face(m,4.2,5.55,g+2.3,g+2.72,lintel,ENAMEL,.05);
  if(near)m.box(4.88,(foot+g+.1)/2,.2,1.5,g+.1-foot,.4,stone,CUT_STONE)
}
/** Its two side walls have tall windows with black heads and sills. */
function tanSide(m,e,top,level,foot){
  const L=e.len,n=e.index===2?2:1,holes=[];
  for(let i=0;i<n;i++){
    const x=L*(i+.5)/n;
    holes.push({l:x-.42,r:x+.42,y:.85,h:2.3,c:1,n:2,sash:PAINTED_SASH})
  }
  wall(m,0,L,foot,top,tanBrick,holes);
  if(m.buildingLod===2)return;
  for(const o of holes){
    face(m,o.l-.12,o.r+.12,2.3,2.72,lintel,ENAMEL,.03);
    belt(m,o.l-.12,o.r+.12,.72,.85,.07,lintel,ENAMEL)
  }
  belt(m,0,L,.36,.43,.02,lintel,ENAMEL)
}

/** Tallard Apartments: a two-storey brick block with its gable to the street
 * and a low wing under an awning on the east side. */
const tallardBrick=[STREET_BRICK,0x7a5243],shutter=0x2c4a3c,awningBlack=0x2b2d2e;
const tallardEave=5.42;
function shutters(m,x,y,h,w=.84){
  if(!m.buildingLod)for(const s of [-1,1])m.box(x+s*(w/2+.27),(y+h)/2,.03,.34,h-y+.12,.06,shutter,PANELS)
}
function upstairs(m,L,xs){
  const near=!m.buildingLod,y=3.95,h=5.2;
  wall(m,0,L,3.5,tallardEave,tallardBrick,xs.map(x=>({l:x-.42,r:x+.42,y,h,c:1,n:2,sash:PAINTED_SASH,glass:0xd2d9da,trim:near?white:undefined})));
  for(const x of xs)shutters(m,x,y,h)
}
function tallardFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2)+.42;
  wall(m,0,L,foot,3.5,tallardBrick,[
    {l:.42,r:1.4,y:g,h:g+2.12,d:.2,trim:pine,draw:d=>leaf(m,.42,1.4,g,g+2.12,d,pine,.62)},
    {l:2.2,r:3.75,y:g+.46,h:g+2.12,c:2,n:1,trim:0xc8c0ae,sill:stone},
    {l:4.75,r:6.45,y:g+.46,h:g+2.12,c:2,n:1,trim:0xc8c0ae,sill:stone},
    {l:7.75,r:8.7,y:g,h:g+2.12,d:.3,trim:ink,draw:d=>leaf(m,7.75,8.7,g,g+2.12,d,0x2d3230,.3)}
  ]);
  upstairs(m,L,[2.5,6.1]);
  entrance(m,'',.91,g,near?-.2:0);entrance(m,'',8.22,g,near?-.3:0);
  shed(m,7.3,L+.02,2.62,3.5,1.1,awningBlack,0x8d918f);
  if(m.buildingLod===2)return;
  face(m,0,L,foot,g-.02,stone,CUT_STONE,.05);
  for(const x of [.91,8.22]){
    m.box(x,(foot+g)/2,.3,1.35,g-foot,.6,stone,CUT_STONE);
    if(near)m.box(x,(foot+g-.2)/2,.75,1.35,g-.2-foot,.3,shade(stone,.94),CUT_STONE)
  }
  // Two lit cabinets side by side over the ground floor windows.
  const y=3.1,h=.72;
  cabinet(m,1.9,y,3.3,h,cream,0x8c8b80);cabinet(m,5.25,y,3.3,h,0xeadb9a,0x8c8b80);
  disc(m,.88,y,.185,.3,ink,.92);
  lettering(m,'Tallard',.88,y,.195,.46,.1,cream);
  lettering(m,"Madison's",2.35,y+.14,.18,1.5,.16,ink);
  lettering(m,'Apartment Store',2.35,y-.12,.18,2.1,.15,ink);
  lettering(m,'Apartments and Parking',5.25,y+.12,.18,2.95,.17,ink);
  lettering(m,'Downtown and Campus',5.25,y-.16,.18,2.2,.12,0x5b5441)
}
/** The Madison Street side. Its left end is the corner with Regent Street. */
function tallardWest(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(1)+.42;
  wall(m,0,L,foot,3.5,tallardBrick,[
    ...[3.6,7,10.4].map(x=>({l:x-.6,r:x+.6,y:g+.5,h:g+2.05,c:2,n:1,trim:near?white:undefined,sill:stone}))
  ]);
  upstairs(m,L,[3.6,7,10.4]);
  shed(m,-.02,1.9,2.62,3.5,1.1,awningBlack,0x8d918f);
  if(m.buildingLod===2)return;
  face(m,0,L,foot,g-.02,stone,CUT_STONE,.05);
  tallardSign(m,1.2)
}
function tallardSign(m,x){
  cabinet(m,x,4.5,1.25,1.5,cream,0x8c8b80,.2);
  disc(m,x,4.78,.225,.5,ink,.72);
  lettering(m,'Tallard',x,4.85,.235,.72,.15,cream);
  lettering(m,'Apartments',x,4.66,.235,.8,.11,cream);
  lettering(m,'Shop our website',x,4.26,.225,1.02,.11,pine)
}
function tallardRoof(m,b,plan,lod){
  // The ridge runs back from the street over the middle of the block.
  const o=.72,x0=-891-o,x1=-881.7+o,z0=1032.2-o,z1=1049.55+o,c=(x0+x1)/2;
  const y=b[3]+tallardEave,r=b[3]+b[4],drop=(r-y)*o/(4.65),e=y-drop,t=.2,brown=0x3c2d25,shingle=0x5a4a40;
  m.at();
  const len=(z1-z0)/3;
  m.quad([x0,e+t,z0],[x0,e+t,z1],[c,r+t,z1],[c,r+t,z0],shingle,13,len,1.7);
  m.quad([x1,e+t,z1],[x1,e+t,z0],[c,r+t,z0],[c,r+t,z1],shingle,13,len,1.7);
  // Fascias, then the soffits that show from the sidewalk.
  m.quad([x0,e,z0],[x0,e,z1],[x0,e+t,z1],[x0,e+t,z0],brown,ENAMEL);
  m.quad([x1,e,z1],[x1,e,z0],[x1,e+t,z0],[x1,e+t,z1],brown,ENAMEL);
  for(const [z,s] of [[z0,1],[z1,-1]]){
    const q=(a,b)=>s>0?m.quad([b,b===c?r:e,z],[a,a===c?r:e,z],[a,(a===c?r:e)+t,z],[b,(b===c?r:e)+t,z],brown,ENAMEL)
      :m.quad([a,a===c?r:e,z],[b,b===c?r:e,z],[b,(b===c?r:e)+t,z],[a,(a===c?r:e)+t,z],brown,ENAMEL);
    q(x0,c);q(c,x1);
    // Boarded gable above the brick.
    const w=z+s*(o+.02),l=-890.95,R=-881.75;
    if(s>0)m.tri([R,y,w],[l,y,w],[c,r-.02,w],brown,SIDING,3,1);
    else m.tri([l,y,w],[R,y,w],[c,r-.02,w],brown,SIDING,3,1)
  }
  // The short stair bay at the back stands clear of the main roof.
  m.flat([[-885.5,1049,-885.5,1051.2,-887.4,1051.2,-887.4,1049]],y,shingle,10,4);
  if(lod===2)return;
  // The second sign hangs above the wing. A wall that touches a lower block
  // has no elevation of its own, so the sign is added here.
  const east=plan.walls.find(e=>e.index===2&&!e.ring);
  m.at(east.x,b[3],east.z,east.angle);
  tallardSign(m,east.len-1.5);
  m.at();
  m.quad([x0,e,z1],[x0,e,z0],[c,r,z0],[c,r,z1],shade(brown,.8),SIDING,len,1.5);
  m.quad([x1,e,z0],[x1,e,z1],[c,r,z1],[c,r,z0],shade(brown,.8),SIDING,len,1.5);
  m.box(c+.5,r+.25,1042,.95,1.5,.95,tallardBrick[1],STREET_BRICK,3);
  m.box(c+.5,r+1.03,1042,1.08,.1,1.08,stone,CUT_STONE)
}
const tallardMain={
  eave:tallardEave,covered:true,crown:{type:'none'},extra:tallardRoof,
  zones:[
    [{h:tallardEave,wall:tallardBrick}],
    [{h:tallardEave,wall:tallardBrick,draw:tallardFront}],
    [{h:tallardEave,wall:tallardBrick,draw:tallardWest}]
  ],
  pick:e=>e.index===1?1:e.index===0?2:0
};
function wingFront(m,e,top,level,foot){
  const L=e.len,g=level(L/2),near=!m.buildingLod;
  wall(m,0,L,foot,top,tallardBrick,[
    {l:.25,r:.95,y:g+.8,h:g+2.1,c:1,n:2,sash:PAINTED_SASH,trim:white},
    {l:1.35,r:2.2,y:g+.12,h:g+2.15,d:.12,draw:d=>leaf(m,1.35,2.2,g+.12,g+2.15,d,0x2f3a34,.4)}
  ]);
  entrance(m,'',1.78,g+.12,near?-.12:0);
  shed(m,0,L,2.42,3.3,1.3,awningBlack,0x8d918f)
}

/** Sconnie Bar: dark clinker brick with red window frames. The long front
 * faces north, and three more walls turn the corner towards the west. */
const clinker=[STREET_BRICK,0x6f503f],barRed=0x7a2028,duct=0x202325;
const redSash=(x,w,y=5.15,h=6.6)=>({l:x-w/2,r:x+w/2,y,h,c:1,n:2,sash:PAINTED_SASH,glass:0xcfd8da,trim:barRed});
function sconnieFront(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2),l=2.65,r=11.45,sill=g+.38,head=g+3.05;
  const mid=g+1.24,n=10,w=(r-l)/n;
  wall(m,0,L,foot,3.9,clinker,[
    {l:.75,r:1.85,y:g+.1,h:g+2.5,d:.7,draw(d){
      leaf(m,.75,1.85,g+.1,g+2.2,d,0x2a2425,.35);face(m,.75,1.85,g+2.2,g+2.5,barRed,ENAMEL,d);
      entrance(m,'Sconnie Bar',1.3,g+.1,d)
    }},
    {l,r,y:sill,h:head,d:.1,under:stone,draw(d){
      face(m,l,r,sill,mid,barRed,ENAMEL,d);
      glazing(m,l,r,mid,head,d,n,1,0xaab6ba)
    }}
  ]);
  wall(m,0,L,3.9,top,clinker,[1.5,4,6.6,9.1,11].map((x,i)=>redSash(x,i===4?.72:.78)));
  if(m.buildingLod<2){
    // Red posts and rails, with the painted letters in the lower lights.
    for(let i=0;i<=n;i++)blade(m,l+w*i,.09,sill,head,near?.03:.05,barRed,ENAMEL,-.1);
    for(const y of [sill,mid,head-.55])belt(m,l,r,y,y+.07,near?.02:.05,barRed,ENAMEL,-.1);
    for(const [i,k] of [...'GO BIG RED'].entries())
      if(k!==' ')lettering(m,k,l+w*(i+.5),(sill+mid)/2+.03,near?-.07:.03,.62,.62,0xeceae2);
    cabinet(m,6.1,4.42,5.1,.86,0x393d3f,0xb9bab6,.2);
    lettering(m,'Sconnie',5.05,4.42,.23,2.8,.52,0xc23a35);
    lettering(m,'Bar',7.55,4.42,.23,1.4,.52,0xf0eee6);
    // Brick gable over the corner door.
    m.tri([.5,2.85,.06],[2.1,2.85,.06],[1.3,3.65,.06],shade(clinker[1],1.15),STREET_BRICK,.6,.3);
  }
  shed(m,l-.15,r+.15,2.98,3.72,1.15,0x33373a);
  if(near)for(let i=0;i<8;i++){
    const x=l+.4+(r-l-.8)*i/7;
    m.tube([x,3.92,.02],[x,3.96,.42],.018,.018,ink,4);
    m.cyl(x,3.88,.45,.1,.12,0xd5d5d0,7,.04)
  }
}
function sconnieCorner(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(1.7);
  wall(m,0,L,foot,3.9,clinker,[{l:1.15,r:2.3,y:g+.12,h:g+2.65,d:.3,trim:barRed,draw(d){
    leaf(m,1.15,2.3,g+.12,g+2.15,d,0x33363a,1.2);face(m,1.15,2.3,g+2.15,g+2.65,0x4a5458,IRON_SASH,d);
    if(near)address(m,'1423',1.72,g+1.45,d+.03,.13,0xd9d4c2)
  }}]);
  entrance(m,'',1.72,g+.12,near?-.3:0);
  wall(m,0,L,3.9,top,clinker,[redSash(1.72,1.15,5.1,6.65)]);
  if(m.buildingLod===2)return;
  m.box(4.35,5.4,.17,.42,6.3,.34,duct,ENAMEL);m.box(4.86,5.1,.12,.3,6.6,.24,duct,ENAMEL);
  m.cyl(4.35,8.62,.17,.2,.16,steel,8)
}
function sconnieMiddle(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod,g=level(L/2);
  wall(m,0,L,foot,3.9,clinker,[
    {l:.75,r:1.75,y:g+.1,h:g+2.3,d:.2,trim:barRed,draw:d=>leaf(m,.75,1.75,g+.1,g+2.3,d,0x2d2426,.6)}
  ]);
  entrance(m,'',1.25,g+.1,near?-.2:0);
  wall(m,0,L,3.9,top,clinker,[.85,1.95,3.05].map(x=>redSash(x,.92,5,6.4)))
}
function sconnieWest(m,e,top,level,foot){
  const L=e.len,near=!m.buildingLod;
  wall(m,0,L,foot,3.9,clinker);
  wall(m,0,L,3.9,top,clinker,[4.6,5.75].map(x=>redSash(x,.98,4.9,6.3)));
  if(m.buildingLod===2)return;
  for(const [x,w] of [[.6,.5],[1.2,.55],[1.85,.5]])m.box(x,5.9,.2,w,4.9,.4,duct,ENAMEL);
  // Kitchen fans stand on the roof above the ducts.
  for(const x of [.6,2]){
    m.box(x,top+.35,-.55,.7,.5,.7,duct,ENAMEL);
    m.cyl(x,top+.85,-.55,.42,.5,steel,near?14:8,.5);
    m.cyl(x,top+1.17,-.55,.5,.14,shade(steel,1.08),near?14:8,.5)
  }
}
/** The east wall over the parking lot is painted tan and carries two signs. */
const tanPaint=[STREET_BRICK,0x9c8568];
function sconnieEast(m,e,top,level,foot){
  const L=e.len,y=4.7;
  wall(m,0,L,foot,3.9,tanPaint,[{l:L-3.4,r:L-1.9,y:1.6,h:2.7,c:2,n:1,trim:barRed}]);
  wall(m,0,L,3.9,top,tanPaint,[4.6,L-2.1].map(x=>redSash(x,.9)));
  if(m.buildingLod===2)return;
  for(const x of [L-7.6,L-4]){
    cabinet(m,x,y,1.8,1.8,duct,0xc9c9c4,.18);
    m.oval(x,y+.2,.2,.68,.52,.02,0xc23a35,12,4);
    lettering(m,'Sconnie',x,y+.06,.235,1.5,.32,0xf0eee6);
    lettering(m,'Bar',x,y-.5,.215,.62,.26,0xf0eee6)
  }
}
/** The rooftop board faces east. From the street you see its steel back. */
function billboard(m,b,plan,lod){
  const e=plan.walls.find(e=>e.index===2&&!e.ring),top=b[4],L=13.6,x=e.len/2+.1,z=-1.7,low=top+.55,h=4.1;
  m.at(e.x,b[3],e.z,e.angle);
  const y=low+h/2,rust=0x8a5233;
  m.box(x,y,z,L,h,.16,0x26292b,ENAMEL);
  m.panel(x,y,z+.09,L-.24,h-.24,0xb9bbb6,ENAMEL);
  m.panel(x-L*.22,y,z+.1,L*.52,h-.24,0x3f7d5b,ENAMEL);
  if(lod===2)return;
  for(const k of [0,1,2,3])m.box(x,low+.3+k*(h-.6)/3,z-.2,L,.13,.13,rust,ENAMEL);
  for(let i=0;i<7;i++){
    const u=x-L/2+.3+(L-.6)*i/6;
    m.box(u,(top+low+h)/2,z-.32,.13,low+h-top,.13,rust,ENAMEL);
    if(!lod)m.tube([u,top+.05,z-2],[u,low+h*.55,z-.35],.05,.05,rust,4)
  }
  if(!lod)m.box(x,low-.05,z+.55,L,.07,.8,0x777b7b,ENAMEL)
}
const plainBar={h:8.06,wall:clinker};
const sconnie={
  zones:[[plainBar],...[sconnieFront,sconnieCorner,sconnieMiddle,sconnieWest].map(draw=>[{...plainBar,draw}]),
    [{h:8.06,wall:tanPaint,draw:sconnieEast}]],
  pick:e=>({1:1,0:2,7:3,6:4,2:5})[e.index]??0,
  crown:{type:'coping',h:.12,d:.05,tint:0x4a4038},roof:0x77736d,plant:null,extra:billboard
};

export const regentShops=new Map([
  [676067427,{masses:()=>[
    [[-890.8,1032.2,-881.7,1032.4,-881.75,1049.55,-885.5,1049.6,-885.5,1051.2,-887.4,1051.2,-887.4,1049.5,-889.8,1049.5,-889.7,1045,-891.1,1045],6.78,tallardMain],
    [[-881.7,1033.2,-879.2,1033.3,-879.3,1039.7,-880.2,1039.6,-880.4,1049.7,-881.75,1049.55],3.1,shop(3.1,tallardBrick,wingFront)]
  ]}],
  [676067425,shop(3.24,[STREET_BRICK,0xa69d8c],hongKong)],
  [676067421,shop(4.43,darkBrick,brickShop,{front:3})],
  [676067426,shop(3.57,[STREET_BRICK,0xa69d8c],kosharie)],
  [676067422,shop(3.29,grayPaint,grayShop,{crown:{type:'coping',h:.1,d:.03,tint:0xc3c4c3}})],
  [676067430,{
    ...shop(3.95,tanBrick,tanFront),
    zones:[[{h:3.95,wall:tanBrick}],[{h:3.95,wall:tanBrick,draw:tanFront}],[{h:3.95,wall:tanBrick,draw:tanSide}]],
    pick:e=>e.index===1?1:e.index===2||e.index===3?2:0
  }],
  [369451920,sconnie]
]);
