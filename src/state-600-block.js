// Chunk 2 (700 & 600 Blocks, Library Mall to N Frances St, x = 60..346):
// Photorealistic Brats-grade facades, illuminated vertical blade signs,
// glowing neon window accents, scalloped awnings, wall clocks, and sculpted
// masonry for every 700 & 600 block State Street frontage.
// Uses only existing Batch tile IDs (MILK_GLASS=-7 for night glow parity on
// both WebGPU and WebGL 2) and strict LOD 0/1/2 falloff.
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps,MIN_AWNING_CLEARANCE} from './street-kit.js';
import {face,blade,belt,glazing,recess,doors,shelf,threshold} from './landmark-corridor-kit.js';
import {finishes,paint} from './street-finishes.js';
import {
  STREET_BRICK as B,CUT_STONE as S,GRANITE as G,ENAMEL,GLASS,
  IRON_SASH as I,PAINTED_SASH as W,BRONZE,OAK,MILK_GLASS,PANELS as P,
  SIDING as SI,DENTIL,LEADED
} from './landmark-surfaces.js';

const WALL_TILES={brick:B,fieldstone:9,stone:S,concrete:S,panel:P,stucco:SI,clapboard:SI,shingle:SI};
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

const cream=0xf6efe0,limestone=0xd9ccb2,stone=0xc9bba0,ink=0x212427,charcoal=0x303439;
const oak=0x7f5536,brass=0xc4964c,warmGlow=0xffe2a3,amberGlow=0xffc86b,coolGlow=0xe8f4ff;
const neonRed=0xff4230,neonBlue=0x52c8ff,neonGold=0xffcf54,neonGreen=0x46e68a,neonOrange=0xff822e;
const sbGreen=0x00704a,sbDark=0x1d2221;
const patch=(m,p,tint,tile=ENAMEL)=>{for(let i=1;i<p.length-1;i++)m.tri(p[0],p[i],p[i+1],tint,tile)};

const finWall=(id,tile,tint)=>{
  const seen=finishes.get(id);
  return seen?[WALL_TILES[seen.wall],paint(id,seen.wall,seen.color)]:[tile,tint]
};

// Glowing neon window accent (crisp colored neon lettering framed by slim
// MILK_GLASS glowing neon tubes — never obscures letters!).
export function neonWindowSign(m,x,y,z,text,color,w,h=.22,subText='',subColor=neonBlue){
  if(m.buildingLod===2)return;
  const near=!m.buildingLod;
  const padW=w+.14,boxH=subText?h*2.35:h*1.4;
  if(near)m.panel(x,y,z-.012,padW,boxH,0x14171b,ENAMEL);
  if(subText){
    const dy=h*.54;
    lettering(m,text,x,y+dy,z+.014,w*.94,h*.88,color);
    lettering(m,subText,x,y-dy,z+.014,w*.9,h*.84,subColor);
    if(near){
      m.panel(x,y+boxH*.5-.02,z+.008,padW-.06,.024,color,MILK_GLASS);
      m.panel(x,y-boxH*.5+.02,z+.008,padW-.06,.024,subColor,MILK_GLASS);
      for(const s of [-1,1])m.panel(x+s*(padW*.5-.03),y,z+.008,.024,boxH-.06,color,MILK_GLASS)
    }
  }else{
    lettering(m,text,x,y,z+.014,w*.94,h*.92,color);
    if(near){
      m.panel(x,y+boxH*.5-.02,z+.008,padW-.06,.024,color,MILK_GLASS);
      m.panel(x,y-boxH*.5+.02,z+.008,padW-.06,.024,color,MILK_GLASS);
      for(const s of [-1,1])m.panel(x+s*(padW*.5-.03),y,z+.008,.024,boxH-.06,color,MILK_GLASS)
    }
  }
}

// Double-sided projecting illuminated vertical blade sign (Brats TAVERN quality bar).
export function verticalBlade(m,x,y0,y1,frameColor,faceColor,inkColor,text,opts={}){
  const h=y1-y0,mid=(y0+y1)/2,w=opts.w??.22,d=opts.d??.78,out=opts.out??.92;
  if(m.buildingLod===2){
    m.box(x,mid,out,w,h,d,faceColor,ENAMEL);
    return
  }
  const near=!m.buildingLod;
  // Wrought-iron mounting arms.
  for(const y of [y0+.32,y1-.32]){
    m.box(x,y,out*.52,.06,.06,out+.18,ink,ENAMEL);
    if(near)m.tube([x,y-.22,.04],[x,y,out*.68],.024,.024,ink,4,ENAMEL)
  }
  // Outer bevelled steel cabinet + top/bottom caps.
  m.box(x,mid,out,w,h,d,frameColor,ENAMEL);
  if(near){
    m.box(x,y1+.05,out,w+.06,.1,d+.08,shade(frameColor,.75),ENAMEL);
    m.box(x,y0-.05,out,w+.06,.1,d+.08,shade(frameColor,.75),ENAMEL)
  }
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,out);
  const chars=[...text.replace(/\s+/g,'')];
  const topPad=opts.subTop?.length?opts.subTop.length*.26+.28:.32;
  const botPad=opts.subBot?.length?opts.subBot.length*.22+.26:.32;
  const span=Math.max(.5,h-topPad-botPad);
  const step=chars.length>1?span/(chars.length-1):0;
  const chSize=Math.min(d*.62,step*.78,.42);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    // Glowing MILK_GLASS illuminated face panel!
    m.panel(0,mid,w/2+.008,d-.12,h-.14,faceColor,MILK_GLASS);
    if(near){
      // Crisp inner border trim.
      for(const dx of [-(d-.16)/2,(d-.16)/2])m.panel(dx,mid,w/2+.013,.024,h-.2,inkColor,ENAMEL);
      for(const dy of [y0+.1,y1-.1])m.panel(0,dy,w/2+.013,d-.14,.024,inkColor,ENAMEL)
    }
    if(opts.subTop){
      opts.subTop.forEach((line,i)=>{
        const ly=y1-.22-i*.2;
        if(near)m.panel(0,ly,w/2+.014,d-.18,.17,shade(frameColor,.68),ENAMEL);
        lettering(m,line,0,ly,w/2+.022,d-.2,.11,cream)
      })
    }
    chars.forEach((ch,i)=>{
      const cy=chars.length>1?(y1-topPad-i*step):mid;
      lettering(m,ch,0,cy,w/2+.022,d-.2,chSize,inkColor)
    });
    if(opts.subBot){
      opts.subBot.forEach((line,i)=>{
        const ly=y0+.16+(opts.subBot.length-1-i)*.18;
        lettering(m,line,0,ly,w/2+.022,d-.18,.11,cream)
      })
    }
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

// Projecting double-sided round wall clock + underneath downlight (Brats iconic clock!).
function roundWallClock(m,x,y,out=.68,rimColor=0xb8211c,label='BRATS'){
  if(m.buildingLod===2){
    m.box(x,y,out,.22,1.0,1.0,rimColor,ENAMEL);
    return
  }
  const near=!m.buildingLod,r=.54,w=.22,n=near?18:12;
  // Bracket arm & top/bottom ornate finials.
  m.box(x,y,out*.45,.07,.12,out+.1,ink,ENAMEL);
  m.cyl(x,y+r+.11,out,.09,.18,rimColor,8,.04,ENAMEL);
  m.cyl(x,y-r-.14,out,.11,.24,rimColor,8,.02,ENAMEL);
  // Underneath floodlight housing with glowing MILK_GLASS lens.
  m.box(x,y-r-.46,out*.65,.05,.05,out*.85,ink,ENAMEL);
  m.box(x,y-r-.5,out,.36,.15,.22,0x222529,ENAMEL);
  m.panel(x,y-r-.58,out,.3,.14,warmGlow,MILK_GLASS);
  // Cylindrical red bezel drum (projecting perpendicular to wall).
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,out);
  m.at(px,oy,pz,angle-Math.PI/2);
  // Outer rim ring around perimeter.
  for(let i=0;i<n;i++){
    const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;
    const x0=Math.cos(a0)*r,y0=y+Math.sin(a0)*r,x1=Math.cos(a1)*r,y1=y+Math.sin(a1)*r;
    m.quad([x0,y0,-w/2],[x1,y1,-w/2],[x1,y1,w/2],[x0,y0,w/2],rimColor,ENAMEL)
  }
  // Both clock faces (east & west facing).
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    const z=w/2+.006,fr=r*.82;
    for(let i=0;i<n;i++){
      const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;
      m.quad(
        [Math.cos(a0)*fr,y+Math.sin(a0)*fr,z],[Math.cos(a0)*r,y+Math.sin(a0)*r,z],
        [Math.cos(a1)*r,y+Math.sin(a1)*r,z],[Math.cos(a1)*fr,y+Math.sin(a1)*fr,z],rimColor,ENAMEL
      );
      m.tri([0,y,z+.004],[Math.cos(a0)*fr,y+Math.sin(a0)*fr,z+.004],[Math.cos(a1)*fr,y+Math.sin(a1)*fr,z+.004],0xfaf5e8,MILK_GLASS)
    }
    // 12 hour marks & hands (set to 8:10).
    if(near){
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,mr=fr*.84;
        m.panel(Math.cos(a)*mr,y+Math.sin(a)*mr,z+.012,.025,.055,ink,ENAMEL)
      }
      // Hour & minute hands.
      m.tube([0,y,z+.015],[-.18,y+.12,z+.015],.018,.015,ink,4,ENAMEL);
      m.tube([0,y,z+.017],[.24,y+.22,z+.017],.014,.012,ink,4,ENAMEL);
      m.panel(0,y,z+.02,.05,.05,rimColor,ENAMEL)
    }
    lettering(m,label,0,y-.16,z+.016,fr*1.15,.11,rimColor)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

// Striped/scalloped fabric awning with strict clearance (>= grade + 2.65 m)
// and m.awnings audit registration.
function scallopedAwning(m,l,r,y,c1,c2,depth=.92,drop=.36,hem=.2,text='',inkColor=cream,audit=null){
  if(r-l<1.1)return null;
  const grade=audit?.grade??0;
  const minMount=grade+MIN_AWNING_CLEARANCE+drop+hem;
  const maxMount=audit?.signBottom!=null?audit.signBottom-.045:Infinity;
  const mount=Math.max(y,minMount);
  if(mount>maxMount)return null;
  if(audit&&m.awnings){
    const [wx,,wz]=m.point((l+r)/2,0,0);
    m.awnings.push({...audit,x:wx,z:wz,awningTop:mount,awningBottom:mount-drop-hem})
  }
  const at=(x,k)=>[x,mount-drop*k,.04+(depth-.04)*k];
  const n=m.buildingLod<2?Math.max(4,Math.min(18,Math.round((r-l)/.34))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=(c2&&i%2)?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!text){
      const dip=(!m.buildingLod&&i%2===0)?.035:0;
      face(m,a,b,mount-drop-hem+dip,mount-drop,shade(col,.92),ENAMEL,depth)
    }
  }
  if(text){
    face(m,l,r,mount-drop-hem,mount-drop,c1,ENAMEL,depth);
    lettering(m,text,(l+r)/2,mount-drop-hem/2,depth+.025,(r-l)*.84,.13,inkColor)
  }
  if(!m.buildingLod){
    for(const [x,s] of [[l,1],[r,-1]]){
      const p=at(x,0),q=at(x,1),c=[x,mount-drop,.04];
      if(s>0)m.tri(c,q,p,shade(c1,.82),ENAMEL);else m.tri(q,c,p,shade(c1,.82),ENAMEL)
    }
  }
  return {top:mount,bottom:mount-drop-hem}
}

// Illuminated backlit fascia sign cabinet with crisp border & gooseneck lamps.
function litFascia(m,l,r,bot,top,bg,inkColor,text,opts={}){
  const w=r-l,h=top-bot,cx=(l+r)/2,cy=(bot+top)/2;
  belt(m,l,r,bot,top,.15,opts.frame??ink,ENAMEL);
  if(m.buildingLod<2){
    m.panel(cx,cy,.162,w-.12,h-.12,bg,opts.glow?MILK_GLASS:ENAMEL);
    if(opts.accent){
      face(m,l+.05,r-.05,bot+.04,bot+.09,opts.accent,opts.glowAccent?MILK_GLASS:ENAMEL,.172);
      face(m,l+.05,r-.05,top-.09,top-.04,opts.accent,opts.glowAccent?MILK_GLASS:ENAMEL,.172)
    }
    const lh=Math.min(opts.lh??.32,(h-.16)/.617*.46);
    if(text)lettering(m,text,cx+(opts.textShift??0),cy,.182,(w-(opts.pad??.4))*.88,lh,inkColor);
    if(!m.buildingLod&&opts.lamps!==false)signLamps(m,l+.35,r-.35,top-.02);
    return {signBottom:cy-lh*.617,signTop:cy+lh*.617}
  }
  return {signBottom:bot+.1,signTop:top-.1}
}

// Recessed storefront entrance with warm glowing MILK_GLASS soffit light & transom.
function shopDoor(m,level,foot,u,top,frameColor,name,num,transomText='',transomBg=0x1e2022,transomInk=cream){
  const g=level(u),near=!m.buildingLod,d=near?-.44:0;
  const half=1.0,l=u-half,r=u+half;
  entrance(m,name,u,g,d);
  face(m,l,r,foot,g+.02,stone,S);
  recess(m,l,r,g,top,-d,frameColor,ENAMEL);
  if(near){
    threshold(m,level,l,r,d,.32,g);
    // Warm recessed soffit downlight above the door!
    shelf(m,u-.52,u+.52,top-.014,d+.08,-.06,warmGlow,false,MILK_GLASS)
  }
  doors(m,u,g,d,1,frameColor);
  if(top>g+2.42){
    face(m,l,r,g+2.36,top,transomBg,ENAMEL,d+.04);
    const ty=(g+2.36+top)/2,th=Math.min(.19,(top-g-2.36)*.48);
    if(transomText&&m.buildingLod<2)lettering(m,transomText,u,ty,d+.068,1.72,th,transomInk)
  }
  for(const x of [l,r])blade(m,x,.085,foot,top,.08,frameColor,ENAMEL,d);
  if(near&&num)address(m,num,u,g+2.28,d+.08,.12,cream)
}

// Deep recessed retail window bay with warm interior cove light, hanging
// café pendants, and optional glowing neon window sign.
function shopDisplay(m,level,foot,l,r,top,stallTint,stallTile,frameColor,opts={}){
  if(r-l<.42)return;
  const near=!m.buildingLod,back=near?-.44:0;
  const g=level((l+r)/2),sill=g+(opts.sill??.44);
  face(m,l,r,foot,sill,stallTint,stallTile,.04);
  if(near)belt(m,l,r,sill-.06,sill,.09,opts.cap??limestone,S);
  recess(m,l,r,sill,top,-back,frameColor,ENAMEL);
  const cols=Math.max(1,Math.round((r-l)/1.4));
  glazing(m,l,r,sill,top,back,cols,1,opts.glass??0xc6d3d6,I);
  if(near&&r-l>1.1&&top-sill>1.2){
    const c=(l+r)/2,span=r-l-.12;
    m.panel(c,top-.07,-.32,span*.88,.048,opts.light??warmGlow,MILK_GLASS);
    belt(m,c-span/2,c+span/2,sill,sill+.045,-.22,opts.ledge??oak,OAK,-.42);
    if(top-sill>1.95)m.box(c,top-.5,-.4,span,.04,.05,frameColor,ENAMEL);
    if(opts.pendants){
      const n=Math.max(1,Math.min(3,Math.floor(span/1.3)));
      const ly=top-.58;
      if(ly>sill+.9)for(let i=0;i<n;i++){
        const u=c+(i-(n-1)/2)*(span/n);
        m.cyl(u,(top+ly)/2,-.28,.008,top-ly,ink,4,.008,ENAMEL);
        m.cyl(u,ly,-.28,.1,.085,opts.pendantColor??brass,8,.038,ENAMEL);
        m.cyl(u,ly-.048,-.28,.076,.018,warmGlow,8,.076,MILK_GLASS)
      }
    }
    if(opts.neon&&r-l>1.55){
      const [txt,col,sub,subCol]=opts.neon;
      neonWindowSign(m,c,top-.88,-.34,txt,col,Math.min(1.15,span*.54),.2,sub,subCol)
    }
  }
}

/* ============================================================================
 * 1. STATE STREET BRATS (603 State St — OSM 886357869) — QUALITY BAR 1:1
 *    Adds: projecting round red BRATS wall clock + downlight, glowing COLD BEER
 *    neon in 2F window, illuminated TRADITIONAL WISCONSIN / TAVERN / STATE
 *    STREET BRATS vertical red blade sign, warm recessed entry soffit light,
 *    glowing ground-window cove bars, and east Frances EST 1953 crest plaque.
 * ============================================================================ */
function stateStreetBratsUpgraded(m,b,plan){
  const e=plan.front,h=b[4],L=e.len,brick=0x6d352b,timber=0x3a2620,creamW=0xe9e5da,slate=0x59645f;
  m.at(e.x,b[3],e.z,e.angle);
  const l=3.25,r=7.85,c=(l+r)/2,box=(x,y,z,w,H,d,t,k=OAK)=>m.box(x,y,z,w,H,d,t,k);
  const door=r+.62;
  // Preserve exact entrance coordinates for tests/dining-doors.mjs & street-doors.mjs!
  entrance(m,b[1],door,0,.04);
  if(m.buildingLod===2){
    const strip=(x,y,w,H,d,t)=>m.panel(x,y,d,w,H,t,ENAMEL),top=h+1.75,glass=0x2f3a3d;
    box(L/2,h/2,.15,L,h,.3,brick,B);
    m.quad([0,2.98,.98],[L,2.98,.98],[L,3.95,.3],[0,3.95,.3],slate,13,L/3,.5);
    box(L/2,2.86,.5,L,.26,.96,timber);
    strip(1.65,1.62,2.6,1.35,.34,glass);strip(11.3,1.62,3.9,1.35,.34,glass);strip(door,1.13,1,2.2,.34,0x7d2024);
    strip(L/2,5.45,L-1.2,1.6,.34,glass);strip(L/2,h-.75,L,.9,.36,creamW);strip(c,3.68,r-l,.95,1,creamW);
    m.tri([l-.25,h-.2,.62],[r+.25,h-.2,.62],[c,top,.62],creamW,ENAMEL);
    for(const k of [-1,1]){
      const x=k>0?r+.45:l-.45,p=[[x,h-.35,.95],[c,top+.12,.95],[c,top+.12,-3.4],[x,h-.35,-3.4]];
      m.quad(...(k>0?p:[p[1],p[0],p[3],p[2]]),slate,13,1.2,1.2)
    }
    box(r-.75,6.2,1.12,.24,4.2,.82,0xb3261f,ENAMEL);
    roundWallClock(m,13.68,6.05,.68,0xb8211c,'BRATS');
    return
  }
  const near=m.buildingLod===0;
  // Ground floor: timber-mullioned windows (exact IRON_SASH panes for tavern tag!),
  // warm interior cove glow bars, blind brick patio wall w/ XXXXXXX trim, and red door.
  for(const [a,z] of [[.35,2.95],[9.35,13.3]]){
    m.panel((a+z)/2,1.62,.03,z-a,1.35,0xb7c2c2,I,Math.round((z-a)/1.3),1);
    box((a+z)/2,.9,.08,z-a+.2,.12,.18,timber);
    if(near){
      // Warm soffit glow above each ground window + subtle timber mullions.
      m.panel((a+z)/2,2.24,.065,z-a-.16,.055,warmGlow,MILK_GLASS);
      box((a+z)/2,2.32,.07,z-a+.18,.09,.12,timber)
    }
  }
  box(c,1.05,.21,r-l,3.3,.42,brick,B);
  box(c,2.3,.25,r-l+.04,.72,.44,timber);
  if(near)for(let i=0;i<7;i++){
    const x=l+.36+i*(r-l-.72)/6;
    for(const s of [-1,1])patch(m,[[x-s*.2-.04,2.06,.475],[x-s*.2+.04,2.06,.475],[x+s*.2+.04,2.54,.475],[x+s*.2-.04,2.54,.475]],creamW)
  }
  // Recessed red doorway with warm illuminated entry soffit & brick arch header!
  box(door,1.13,.03,1.24,2.38,.12,0x5a1518,ENAMEL);
  box(door,1.08,.07,.94,2.16,.08,0x8b1e22,ENAMEL);
  m.panel(door,1.45,.115,.34,.98,0x9fa9a8,I,1,1);
  if(near){
    box(door-.34,1.05,.14,.05,.36,.05,brass,BRONZE);
    // Glowing warm entry soffit downlight & transom glow directly over the red door.
    m.panel(door,2.45,.12,.88,.08,warmGlow,MILK_GLASS);
    shelf(m,door-.55,door+.55,2.72,.08,.62,warmGlow,false,MILK_GLASS);
    // Signature red EST 1953 crest plaque on the east Frances side corner.
    m.box(.26,2.12,.125,.48,.66,.08,0x9a1f1d,ENAMEL);
    m.panel(.26,2.12,.17,.4,.58,0xb82420,ENAMEL);
    lettering(m,'EST',.26,2.24,.18,.32,.11,cream);
    address(m,'1953',.26,2.0,.18,.11,cream)
  }
  // Shingled pent roof skirt with twin half-timbered gablets.
  box(L/2,2.88,.45,L,.22,.9,timber);box(L/2,2.72,.8,L,.12,.06,creamW,ENAMEL);
  m.quad([0,2.98,.98],[L,2.98,.98],[L,3.95,.04],[0,3.95,.04],slate,13,L/3,.5);
  for(const x of [1.75,11.2]){
    m.tri([x-.85,3.05,1],[x+.85,3.05,1],[x,4.4,1],timber,OAK);
    m.tri([x-.5,3.2,1.02],[x+.5,3.2,1.02],[x,4.05,1.02],creamW,ENAMEL);
    for(const s of [-1,1]){
      const p=[[x+s*.95,3,1.06],[x,4.5,1.06],[x,4.5,.02],[x+s*.95,3.9,.02]];
      m.quad(...(s>0?p:[p[1],p[0],p[3],p[2]]),slate,13,.6,.4)
    }
    if(near)m.tube([x,3.2,1.03],[x,3.62,1.03],.045,.045,timber,4,OAK)
  }
  // Upper floor half-timbering, windows, and projecting central gable bay.
  const lo=h-1.2,hi=h-.3,band=(a,z,d)=>{
    m.panel((a+z)/2,(lo+hi)/2,d,z-a,hi-lo,creamW,ENAMEL);
    for(const y of [lo,hi])box((a+z)/2,y,d+.03,z-a,.17,.1,timber);
    const n=Math.max(2,Math.round((z-a)/1.5)),u=(z-a)/n;
    for(let i=0;i<=n;i++)box(a+i*u,(lo+hi)/2,d+.03,.16,hi-lo,.1,timber);
    if(near)for(let i=0;i<n;i++){const s=i%2?1:-1,x=a+(i+.5)*u;m.tube([x-s*u*.42,lo+.08,d+.05],[x+s*u*.42,hi-.08,d+.05],.05,.05,timber,4,OAK)}
  };
  const panes=(a,z,d,n)=>{const u=(z-a)/n;for(let i=0;i<n;i++)m.panel(a+(i+.5)*u,5.45,d,u-.22,1.75,0xaab6bd,I,1,1)};
  band(0,l,.04);band(r,L,.04);panes(.3,l-.1,.04,2);panes(r+1.1,L-.3,.04,4);
  box(c,(3.1+h)/2,.28,r-l,h-3.1,.56,brick,B);
  m.panel(c,3.68,.575,r-l-.3,.95,creamW,ENAMEL);
  for(const x of [l+.1,c,r-.1])box(x,3.68,.58,.17,1.05,.08,timber);
  if(near)for(const s of [-1,1])m.tube([c+s*.1,4.05,.61],[c+s*1.5,3.24,.61],.06,.06,timber,4,OAK);
  panes(l+.2,r-.2,.57,3);band(l,r,.575);
  // Central gabled slate roof.
  const top=h+1.75;
  m.tri([l-.25,h-.2,.62],[r+.25,h-.2,.62],[c,top,.62],creamW,ENAMEL);
  for(const s of [-1,1]){
    const x=s>0?r+.45:l-.45,p=[[x,h-.35,.95],[c,top+.12,.95],[c,top+.12,-3.4],[x,h-.35,-3.4]];
    m.quad(...(s>0?p:[p[1],p[0],p[3],p[2]]),slate,13,1.2,1.2);
    m.tube([x,h-.35,.9],[c,top+.1,.9],.1,.1,timber,4,OAK);
    m.tube([c,h-.1,.66],[c+s*1.25,h+.62,.66],.07,.07,timber,4,OAK)
  }
  box(c,h+.7,.64,.17,1.9,.08,timber);
  // Glowing neon window signs (COLD BEER in 2F window + STATE / STREET BRATS)!
  neonWindowSign(m,1.6,5.55,.085,'STATE',neonRed,1.15,.26);
  neonWindowSign(m,9.95,5.55,.085,'COLD',neonRed,1.05,.25,'BEER',neonBlue);
  neonWindowSign(m,12.15,5.55,.085,'STREET',neonRed,1.15,.24,'BRATS',neonGold);
  // Iconic illuminated vertical red TRADITIONAL WISCONSIN / TAVERN / STATE STREET BRATS blade sign!
  verticalBlade(m,r-.75,4.1,8.45,0x7e1814,0xd62921,0xfff6e5,'TAVERN',{
    w:.26,d:.92,out:1.12,
    subTop:['TRADITIONAL','WISCONSIN'],
    subBot:['STATE STREET','BRATS']
  });
  // Iconic projecting round red BRATS wall clock + downlight fixture!
  roundWallClock(m,13.68,6.05,.68,0xb8211c,'BRATS')
}

/* ============================================================================
 * 2. 613-617 STATE ST (OSM 886357870) — Immediately west of State Street Brats!
 *    Visible right beside Brats in merlin78-quality-bar.webp: sculpted tan stone
 *    & warm red brick 2F neighbors with scalloped crimson & forest-green awnings,
 *    glowing backlit fascias, recessed entries, neon window signs, and vertical
 *    projecting illuminated blades!
 * ============================================================================ */
function state613Block(m,b,w,lod){
  const shopH=3.92,near=!lod,signBot=3.26,signTop=shopH-.04;
  // East bay (e5, abutting Brats): warm rusticated buff-tan brick/stone (613 Med Cafe).
  const upperEast={wall:[S,0xcbb897],sash:W,sill:limestone,lintel:0xede1c7,
    bays:[bay(2.7,1.25,1.45,.55,{c:2,r:2,frame:0x3e3229})]};
  // West bay (e1, 617 State St Deli): rich warm terracotta-red brick with limestone lintels.
  const upperWest={wall:[B,0x9a4c38],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.8,1.3,1.45,.55,{c:2,r:2})]};

  const drawEastBay=(m,e,top,level,foot)=>{ // e5: len 5.70 m — 613 Mediterranean Cafe
    const L=e.len,doorX=1.22,dl=doorX-1.0,dr=doorX+1.0,g=level(L/2);
    for(const px of [.18,L-.18])blade(m,px,.36,foot,signBot,.14,0x493d35,B);
    shopDoor(m,level,foot,doorX,signBot,0x25282c,'MEDITERRANEAN CAFE','613','MED CAFE',0x18434b,cream);
    shopDisplay(m,level,foot,dr,L-.36,signBot,0x332d29,G,0x25282c,{
      pendants:true,pendantColor:brass,neon:['FALAFEL',neonGold,'OPEN',neonGreen]
    });
    const f=litFascia(m,.04,L-.04,signBot,signTop,0x194750,cream,'MEDITERRANEAN CAFE',{
      frame:0x232528,accent:0xd89f44,glowAccent:true,lh:.25
    });
    scallopedAwning(m,.22,L-.22,signBot-.05,0xb82722,0x9e1f1b,.96,.36,.2,'',cream,
      {id:b[0],name:'MEDITERRANEAN CAFE',grade:g,signBottom:f.signBottom,signTop:f.signTop,beltBottom:signTop});
    verticalBlade(m,L-.26,3.45,5.95,0x17373e,0x1e5c66,cream,'CAFE',{w:.16,d:.62,out:.76,subTop:['MED']})
  };

  const drawWestBay=(m,e,top,level,foot)=>{ // e1: len 6.00 m — 617 State St Deli
    const L=e.len,doorX=L-1.22,dl=doorX-1.0,dr=doorX+1.0,g=level(L/2);
    for(const px of [.18,L-.18])blade(m,px,.36,foot,signBot,.14,0x4a342c,B);
    shopDoor(m,level,foot,doorX,signBot,0x24332a,'STATE ST DELI','617','DELI',0x1e4a35,cream);
    shopDisplay(m,level,foot,.36,dl,signBot,0x352b26,G,0x24332a,{
      pendants:true,pendantColor:0xc74234,neon:['DELI',neonRed,'GYROS',neonGold]
    });
    const f=litFascia(m,.04,L-.04,signBot,signTop,0x1e4a35,cream,'STATE ST DELI',{
      frame:0x222624,accent:0xe2b850,glowAccent:true,lh:.28
    });
    scallopedAwning(m,.22,L-.22,signBot-.05,0x216b46,0x1a5638,.96,.36,.2,'',cream,
      {id:b[0],name:'STATE ST DELI',grade:g,signBottom:f.signBottom,signTop:f.signTop,beltBottom:signTop});
    verticalBlade(m,L-.28,3.45,5.95,0x193c2b,0x215c3e,cream,'DELI',{w:.16,d:.62,out:.76})
  };

  const drawRecess=(m,e,top,level,foot)=>{ // e2, e3, e4 central entry notch
    const L=e.len,g=level(L/2);
    face(m,0,L,foot,top,0x332f2c,G);
    if(e.index===3&&lod<2){
      glazing(m,.1,L-.1,g+.2,top-.4,.02,1,1,0xaab8bc,I);
      if(near)m.panel(L/2,top-.24,.06,L-.2,.08,warmGlow,MILK_GLASS)
    }
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===5?1:e.index===1?2:(e.index>=2&&e.index<=4)?3:0,
    zones:[
      [{h:shopH,wall:[B,0x4c3730],bays:[bay(3.6,1.5,1.5,.9)]},upperWest],
      [{h:shopH,wall:[S,0xb9a888],draw:drawEastBay,belt:limestone,beltDepth:.24},upperEast],
      [{h:shopH,wall:[B,0x4c3730],draw:drawWestBay,belt:limestone,beltDepth:.24},upperWest],
      [{h:shopH,wall:[G,0x332f2c],draw:drawRecess},upperEast],
    ],
    crown:{type:'cornice',tint:0xd7c7a6,d:.52}
  })
}

/* ============================================================================
 * 3. 623-625 STATE ST (OSM 886357871) — Espresso Royale & Badger Pizza
 * ============================================================================ */
function state623Block(m,b,w,lod){
  const shopH=4.25,signBot=3.36,signTop=shopH-.04;
  const upper={wall:[B,0xb9956b],pier:.12,sash:W,sill:limestone,lintel:0xe2d4b7,
    bays:[bay(3.6,2.1,1.65,.75,{c:3,frame:0x3c322b})]};

  const drawFront=(m,e,top,level,foot)=>{ // e1: len 12.40 m (2 twin 6.2m storefronts)
    const L=e.len,mid=L/2;
    for(const px of [.22,mid,L-.22])blade(m,px,.44,foot,signBot,.14,0x49372e,B);
    // East half (0..mid): Espresso Royale (625)
    const g1=level(mid/2),d1=1.45;
    shopDoor(m,level,foot,d1,signBot,0x1f362d,'ESPRESSO ROYALE','625','COFFEE',0x193026,0xf4d68c);
    shopDisplay(m,level,foot,d1+1.02,mid-.22,signBot,0x2f3430,G,0x1f362d,{
      pendants:true,pendantColor:brass,neon:['ESPRESSO',neonGold,'OPEN',neonGreen]
    });
    const f1=litFascia(m,.04,mid-.16,signBot,signTop,0x1d3b2f,cream,'ESPRESSO ROYALE',{
      frame:0x1b2420,accent:0xdca84a,glowAccent:true,lh:.27
    });
    scallopedAwning(m,.24,mid-.24,signBot-.05,0x1f4f3c,cream,.94,.36,.2,'',cream,
      {id:b[0],name:'ESPRESSO ROYALE',grade:g1,signBottom:f1.signBottom,signTop:f1.signTop,beltBottom:signTop});
    verticalBlade(m,.26,3.7,6.5,0x183026,0x1f5942,0xf6e6b8,'COFFEE',{w:.18,d:.68,out:.82,subTop:['ESPRESSO']});

    // West half (mid..L): Badger Pizza (623)
    const g2=level(mid+mid/2),d2=L-1.45;
    shopDoor(m,level,foot,d2,signBot,0x421d1a,'BADGER PIZZA','623','SLICES',0x6c1d19,cream);
    shopDisplay(m,level,foot,mid+.22,d2-1.02,signBot,0x3a2623,G,0x421d1a,{
      pendants:true,pendantColor:0xb83028,neon:['PIZZA',neonRed,'HOT SLICES',neonGold]
    });
    const f2=litFascia(m,mid+.16,L-.04,signBot,signTop,0x7d211d,cream,'BADGER PIZZA',{
      frame:0x2b1716,accent:0xf0b84c,glowAccent:true,lh:.27
    });
    scallopedAwning(m,mid+.24,L-.24,signBot-.05,0xa62822,cream,.94,.36,.2,'',cream,
      {id:b[0],name:'BADGER PIZZA',grade:g2,signBottom:f2.signBottom,signTop:f2.signTop,beltBottom:signTop});
    verticalBlade(m,L-.26,3.7,6.5,0x5a1613,0xb02721,cream,'PIZZA',{w:.18,d:.68,out:.82})
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:shopH,wall:[B,0x4c3a33],bays:[bay(4,1.6,1.5,.9)]},upper],
      [{h:shopH,wall:[B,0x4c3a33],draw:drawFront,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x9e805a,d:.52}
  })
}

/* ============================================================================
 * 4. 627-631 STATE ST (OSM 102378263) — Fashion Salon & Studs (FIXED to face
 *    State Street e2 instead of side alley e1!)
 * ============================================================================ */
function state627Block(m,b,w,lod){
  const shopH=4.34,signBot=3.44,signTop=shopH-.04;
  const upper={wall:[B,0xb18e67],pier:.14,sash:W,sill:limestone,lintel:0xdfd0b2,
    bays:[bay(3.6,2.1,1.65,.72,{c:3,frame:0x2b2826})]};

  const drawState=(m,e,top,level,foot)=>{ // e2: len 12.90 m (State Street front!)
    const L=e.len,mid=L/2;
    for(const px of [.22,mid,L-.22])blade(m,px,.44,foot,signBot,.14,0x3a322e,G);
    // East bay (627 Studs / Boutique)
    const g1=level(mid/2),d1=1.45;
    shopDoor(m,level,foot,d1,signBot,0x1d1e22,'STUDS','627','BOUTIQUE',0x18191d,0xf2cf7a);
    shopDisplay(m,level,foot,d1+1.02,mid-.22,signBot,0x25262b,G,0x1d1e22,{
      light:coolGlow,neon:['STUDS',neonGold]
    });
    const f1=litFascia(m,.04,mid-.16,signBot,signTop,0x1e2026,0xf4d68c,'STUDS',{
      frame:ink,accent:0xdca84a,glowAccent:true,lh:.3
    });
    scallopedAwning(m,.24,mid-.24,signBot-.05,0x242730,cream,.92,.35,.2,'',cream,
      {id:b[0],name:'STUDS',grade:g1,signBottom:f1.signBottom,signTop:f1.signTop,beltBottom:signTop});

    // West bay (631 Fashion Salon)
    const g2=level(mid+mid/2),d2=L-1.45;
    shopDoor(m,level,foot,d2,signBot,0x271f20,'FASHION SALON','631','SALON',0x241d1e,0xf5a49a);
    shopDisplay(m,level,foot,mid+.22,d2-1.02,signBot,0x2d2426,G,0x271f20,{
      pendants:true,pendantColor:0xd44b40,neon:['SALON',neonRed,'OPEN',neonGold]
    });
    const f2=litFascia(m,mid+.16,L-.04,signBot,signTop,0x261f20,0xf56e62,'FASHION SALON',{
      frame:ink,accent:0xe85a4f,glowAccent:true,lh:.27
    });
    scallopedAwning(m,mid+.24,L-.24,signBot-.05,0x2a2426,0xd6453a,.92,.35,.2,'',cream,
      {id:b[0],name:'FASHION SALON',grade:g2,signBottom:f2.signBottom,signTop:f2.signTop,beltBottom:signTop});
    verticalBlade(m,L-.28,3.8,6.7,0x211b1c,0xc43c32,cream,'SALON',{w:.18,d:.68,out:.84})
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===2?1:0,
    zones:[
      [{h:shopH,wall:[B,0x554339],bays:[bay(4.4,1.6,1.6,.85)]},upper],
      [{h:shopH,wall:[B,0x4c3a33],draw:drawState,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x9e825d,d:.52}
  })
}

/* ============================================================================
 * 5. 661 STATE ST — STARBUCKS (OSM 1304261421) — MAJOR UPGRADE!
 *    Previously tint-only from street-finishes.js! Keeps exact finWall() PANELS
 *    vertices (>=12 at every LOD) for tests/street-finishes.mjs while creating
 *    a signature modern charcoal/brick Starbucks with backlit circular siren
 *    medallion, illuminated STARBUCKS fascia, warm wood soffit & café glazing!
 * ============================================================================ */
function starbucksMedallion(m,x,y,z,r=.38){
  const n=m.buildingLod?12:20;
  const pt=(rad,a,dz)=>[x+Math.cos(a)*rad,y+Math.sin(a)*rad,z+dz];
  for(let i=0;i<n;i++){
    const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;
    // Glowing subtle white halo rim.
    m.tri([x,y,z-.005],pt(r*1.07,a0,-.005),pt(r*1.07,a1,-.005),cream,MILK_GLASS);
    // Signature Starbucks deep green disc (illuminated MILK_GLASS for crisp night readability).
    m.tri([x,y,z+.003],pt(r,a0,.003),pt(r,a1,.003),sbGreen,MILK_GLASS);
    // Inner cream ring & crown motif.
    m.quad(pt(r*.72,a0,.006),pt(r*.84,a0,.006),pt(r*.84,a1,.006),pt(r*.72,a1,.006),cream,MILK_GLASS)
  }
  // Stylized white siren crown/star emblem in center.
  m.tri([x,y+r*.52,z+.01],[x-r*.22,y+.08,z+.01],[x+r*.22,y+.08,z+.01],cream,MILK_GLASS);
  m.oval(x,y-.04,z+.012,r*.24,r*.3,.01,cream,8,3,MILK_GLASS);
  m.panel(x,y-.28,z+.012,r*.52,r*.14,cream,MILK_GLASS)
}

function starbucksBlade(m,x,y){
  if(m.buildingLod===2)return;
  const r=.4,w=.12,out=.56;
  for(const dy of [-.24,.24])m.box(x,y+dy,out*.45,.045,.045,out+.12,ink,ENAMEL);
  m.box(x,y,out,w,r*2+.1,r*2+.1,sbDark,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,out);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    starbucksMedallion(m,0,y,w/2+.015,r*.92)
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

function starbucks661(m,b,w,lod){
  const shopH=4.04,near=!lod,signBot=3.24,signTop=shopH-.04;
  // Exact street-finishes.js wall tile & paint color so tests/street-finishes.mjs passes 100%!
  const obsWall=finWall(1304261421,P,0x343638);
  const upper={wall:obsWall,pier:.16,sash:I,sill:0x4b4f52,lintel:0x222628,
    bays:[bay(3.1,2.2,1.65,.62,{c:3,glass:0xa9bab9})]};

  const drawState=(m,e,top,level,foot)=>{ // e1: len 10.30 m
    const L=e.len,doorX=2.45,dl=doorX-1.0,dr=doorX+1.0,g=level(L/2);
    for(const px of [.24,5.4,L-.24])blade(m,px,.44,foot,signBot,.14,0x3c2c26,B);
    shopDoor(m,level,foot,doorX,signBot,sbDark,'Starbucks','661','COFFEE',sbGreen,cream);
    for(const [l,r,hasNeon] of [[.46,dl,false],[dr,5.18,true],[5.62,L-.46,true]]){
      shopDisplay(m,level,foot,l,r,signBot,0x2a2d2c,G,sbDark,{
        cap:oak,ledge:oak,pendants:true,pendantColor:0x2b2d2c,
        neon:hasNeon?(l<4?['COFFEE',neonGreen]:['ESPRESSO',warmGlow]):null
      })
    }
    // Crisp dark matte charcoal Starbucks fascia with backlit green siren & glowing lettering!
    belt(m,.04,L-.04,signBot,signTop,.16,sbDark,ENAMEL);
    face(m,.04,L-.04,signBot+.04,signBot+.095,sbGreen,MILK_GLASS,.172);
    const mid=(signBot+signTop)/2+.02;
    if(lod<2){
      starbucksMedallion(m,2.1,mid,.182,.34);
      lettering(m,'STARBUCKS',6.15,mid,.184,5.9,.36,cream)
    }
    // Slim warm-oak soffit architectural canopy over the door + left bay (strict clearance >= 2.75m).
    const cTop=Math.min(signBot-.06,Math.max(g+2.92,3.12));
    if(lod<2){
      m.box(L/2,cTop-.08,.56,L-.5,.16,1.08,sbDark,ENAMEL);
      face(m,.25,L-.25,cTop-.12,cTop-.04,sbGreen,ENAMEL,1.11);
      if(near){
        shelf(m,.3,L-.3,cTop-.165,.06,1.04,oak,false,OAK);
        for(const ux of [2.45,5.4,8.0])shelf(m,ux-.24,ux+.24,cTop-.175,.38,.74,warmGlow,false,MILK_GLASS)
      }
    }
    if(near)signLamps(m,2.6,L-.6,signTop-.02);
    starbucksBlade(m,L-.32,mid)
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:shopH,wall:obsWall,bays:[bay(3.4,1.8,1.5,.9)]},upper],
      [{h:shopH,wall:obsWall,draw:drawState,belt:0x2b2e30,beltTile:ENAMEL,beltDepth:.2},upper]
    ],
    crown:{type:'coping',tint:0x232629,h:.44,d:.18}
  })
}

/* ============================================================================
 * 6. 620-626 STATE ST (OSM 415152480) — Immediately west of Target! MAJOR UPGRADE!
 *    Previously tint-only from street-finishes.js! Keeps exact finWall() CUT_STONE
 *    vertices (>=12 at every LOD) for tests/street-finishes.mjs while giving it
 *    carved limestone piers, recessed charcoal-bronze shopfront, striped forest
 *    green awning, backlit brass/green fascia, neon OPEN accent, & vertical blade!
 * ============================================================================ */
function state620Block(m,b,w,lod){
  const shopH=4.22,near=!lod,signBot=3.34,signTop=shopH-.04;
  const obsWall=finWall(415152480,S,0xcbb99a);
  const upper={wall:obsWall,pier:.16,sash:I,sill:limestone,lintel:0xe3d6bc,
    bays:[bay(2.8,1.45,1.65,.72,{c:2,r:2,frame:0x2b2d30})]};

  const drawState=(m,e,top,level,foot)=>{ // e6: len 8.70 m (facing State St beside Target!)
    const L=e.len,doorX=L*.5,dl=doorX-1.0,dr=doorX+1.0,g=level(L/2);
    for(const px of [.28,L-.28])blade(m,px,.54,foot,signTop,.18,obsWall[1],S);
    shopDoor(m,level,foot,doorX,signBot,ink,'STATE ST OUTFITTERS','622','622 STATE',0x1a382d,cream);
    for(const [l,r,neon] of [[.55,dl,['OPEN',neonGold]],[dr,L-.55,['APPAREL',neonGreen]]]){
      shopDisplay(m,level,foot,l,r,signBot,0x272a2c,G,ink,{
        cap:limestone,pendants:true,pendantColor:brass,neon
      })
    }
    const f=litFascia(m,.55,L-.55,signBot,signTop,0x1a3c2f,cream,'STATE ST OUTFITTERS',{
      frame:ink,accent:0xdca84a,glowAccent:true,lh:.29
    });
    scallopedAwning(m,.42,L-.42,signBot-.05,0x1d4d3a,cream,.92,.36,.2,'',cream,
      {id:b[0],name:'STATE ST OUTFITTERS',grade:g,signBottom:f.signBottom,signTop:f.signTop,beltBottom:signTop});
    verticalBlade(m,L-.32,4.2,7.1,0x183027,0x1d4d3a,0xf6e6b8,'STATE',{w:.18,d:.68,out:.84,subBot:['622']})
  };

  const drawReturn=(m,e,top,level,foot)=>{ // e0, e5, e7 short side returns flanking entrance
    const L=e.len,g=level(L/2);
    face(m,0,L,foot,g+.44,0x272a2c,G,.03);
    glazing(m,.12,L-.12,g+.44,signBot,near?-.28:0,1,1,0xbbc8ce,I);
    belt(m,0,L,signBot,signTop,.12,0x1a3c2f,ENAMEL)
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===6?1:(e.index===0||e.index===5||e.index===7)?2:0,
    zones:[
      [{h:shopH,wall:obsWall,bays:[bay(4.4,1.6,1.6,.9)]},upper],
      [{h:shopH,wall:obsWall,draw:drawState,belt:limestone,beltDepth:.24},upper],
      [{h:shopH,wall:obsWall,draw:drawReturn,belt:limestone,beltDepth:.2},upper]
    ],
    crown:{type:'cornice',tint:limestone,d:.56}
  })
}

/* ============================================================================
 * 7. 668 STATE ST — PAUL'S BOOK STORE & STATE ST COFFEE (OSM 415152478)
 *    Cleanly focused on State St frontage (e0, len 14.20 m, g ≈ -0.60 m)
 *    instead of putting duplicate shopfronts on the rear alley!
 * ============================================================================ */
function paulsBookStore668(m,b,w,lod){
  const shopH=3.68,signBot=2.84,signTop=shopH-.04;
  const upper={wall:[B,0xa65a44],pier:.12,sash:W,sill:limestone,lintel:0xe4d6ba,
    bays:[bay(3.3,1.8,1.55,.65,{c:3,frame:0x214438})]};

  const drawState=(m,e,top,level,foot)=>{ // e0: len 14.20 m, grade ≈ -0.60 m
    const L=e.len,mid=7.4;
    for(const px of [.22,mid,L-.22])blade(m,px,.44,foot,signBot,.14,0x214539,ENAMEL);
    // West bay (0..mid): Paul's Book Store (668 State St) — vintage forest green & mahogany!
    const g1=level(mid/2),d1=1.48;
    shopDoor(m,level,foot,d1,signBot,0x1a382e,"PAUL'S BOOK STORE",'668','USED BOOKS',0x163027,0xf5d688);
    shopDisplay(m,level,foot,d1+1.02,mid-.22,signBot,0x2d241c,OAK,0x1a382e,{
      cap:oak,ledge:oak,pendants:true,pendantColor:brass,neon:['BOOKS',neonGold,'OPEN',neonGreen]
    });
    const f1=litFascia(m,.04,mid-.16,signBot,signTop,0x18382e,0xf7e7be,"PAUL'S BOOK STORE",{
      frame:0x142620,accent:0xdca84a,glowAccent:true,lh:.27
    });
    scallopedAwning(m,.24,mid-.24,signBot-.05,0x1b4c3b,cream,.94,.35,.2,'',cream,
      {id:b[0],name:"PAUL'S BOOK STORE",grade:g1,signBottom:f1.signBottom,signTop:f1.signTop,beltBottom:signTop});
    verticalBlade(m,.28,3.2,6.0,0x142c24,0x1c5440,0xf8e2a4,'BOOKS',{w:.18,d:.68,out:.84,subTop:["PAUL'S"]});

    // East bay (mid..L): State St Coffee (664 State St)
    const g2=level(mid+(L-mid)/2),d2=L-1.48;
    shopDoor(m,level,foot,d2,signBot,0x4a1a1f,'STATE ST COFFEE','664','ESPRESSO',0x661f26,cream);
    shopDisplay(m,level,foot,mid+.22,d2-1.02,signBot,0x342422,G,0x4a1a1f,{
      pendants:true,pendantColor:brass,neon:['COFFEE',neonOrange,'CAFE',warmGlow]
    });
    const f2=litFascia(m,mid+.16,L-.04,signBot,signTop,0x6e2027,cream,'STATE ST COFFEE',{
      frame:0x2b1517,accent:0xf0b84c,glowAccent:true,lh:.27
    });
    scallopedAwning(m,mid+.24,L-.24,signBot-.05,0x8f282f,cream,.94,.35,.2,'',cream,
      {id:b[0],name:'STATE ST COFFEE',grade:g2,signBottom:f2.signBottom,signTop:f2.signTop,beltBottom:signTop});
    verticalBlade(m,L-.28,3.2,6.0,0x4f171c,0x942930,cream,'COFFEE',{w:.18,d:.68,out:.84})
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:shopH,wall:[B,0x583c32],bays:[bay(4.4,1.6,1.4,.8)]},upper],
      [{h:shopH,wall:[ENAMEL,0x214539],draw:drawState,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0xd7cbb4,d:.5}
  })
}

/* ============================================================================
 * 8. 654-658 STATE ST (OSM 415152481) — Badger Den, Dumpling Haus & Campus Scoops
 * ============================================================================ */
function state654Block(m,b,w,lod){
  const shopH=3.48,signBot=2.76,signTop=shopH-.04;
  const upper={wall:[S,0xd0be9d],sash:W,sill:0x4b3b32,lintel:0x4b3b32,
    bays:[bay(3.2,1.6,1.25,.42,{c:2,r:2})]};

  const drawState=(m,e,top,level,foot)=>{ // e9: len 19.0 m, grade ≈ -0.18 m (3 equal 6.33 m bays)
    const L=e.len,U=L/3;
    const shops=[
      {name:'BADGER DEN',num:'658',bg:0x8c1d24,aw:[0xa8222a,cream],ink:cream,neon:['BADGERS',neonRed],blade:['BADGERS',0x68141a,0xb8242c,cream]},
      {name:'DUMPLING HAUS',num:'656',bg:0x23272c,aw:[0x2a2d32,0xd89b3c],ink:0xf5d68a,neon:['DUMPLINGS',neonGold],blade:null},
      {name:'CAMPUS SCOOPS',num:'654',bg:0x1b4e5c,aw:[0x1f6b7a,cream],ink:cream,neon:['GELATO',neonBlue,'OPEN',neonGold],blade:['GELATO',0x153b45,0x206d7d,cream]}
    ];
    for(let i=0;i<=3;i++)blade(m,i===0?.18:i===3?L-.18:i*U,.36,foot,signBot,.14,0x5a4338,B);
    shops.forEach((s,i)=>{
      const l=i*U+.18,r=(i+1)*U-.18,g=level((l+r)/2),doorX=i%2?r-1.15:l+1.15;
      shopDoor(m,level,foot,doorX,signBot,0x232528,s.name,s.num,'OPEN',s.bg,s.ink);
      const [wl,wr]=i%2?[l,doorX-1.02]:[doorX+1.02,r];
      shopDisplay(m,level,foot,wl,wr,signBot,0x2c2a29,G,0x232528,{
        pendants:true,pendantColor:i===1?0xb83028:brass,neon:s.neon
      });
      const f=litFascia(m,l-.12,r+.12,signBot,signTop,s.bg,s.ink,s.name,{
        frame:ink,accent:s.ink,glowAccent:i===1,lh:.25
      });
      scallopedAwning(m,l+.06,r-.06,signBot-.05,s.aw[0],s.aw[1],.92,.34,.18,'',cream,
        {id:b[0],name:s.name,grade:g,signBottom:f.signBottom,signTop:f.signTop,beltBottom:signTop});
      if(s.blade)verticalBlade(m,i===0?.26:L-.26,3.1,5.4,s.blade[1],s.blade[2],s.blade[3],s.blade[0],{w:.16,d:.62,out:.78})
    })
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===9?1:0,
    zones:[
      [{h:shopH,wall:[B,0x66483a],bays:[bay(4.4,1.6,1.3,.7)]},upper],
      [{h:shopH,wall:[B,0x6a4b3d],draw:drawState,belt:0xd5c4a1,beltDepth:.2},upper]
    ],
    crown:{type:'cornice',tint:0x43332c,d:.5}
  })
}

/* ============================================================================
 * 9. 642 STATE ST — HAWTHORNE APARTMENTS / POPEYES (OSM 415152479)
 *    Ground grade on State St e0 (len 20.5 m) is -1.87 m -> generous 4.25 m
 *    shopfront (-1.87..2.38 m) beneath 2F/3F buff brick Hawthorne Apartments!
 * ============================================================================ */
function hawthornePopeyes642(m,b,w,lod){
  const shopH=2.45,signBot=1.56,signTop=shopH-.04;
  const upper={wall:[B,0xba9b6d],pier:.12,sash:W,sill:0xddd0b0,lintel:0xe5d9bc,
    bays:[bay(3.3,1.85,1.55,.8,{c:2,r:2})]};

  const drawState=(m,e,top,level,foot)=>{ // e0: len 20.50 m, grade ≈ -1.87 m
    const L=e.len,b1=7.8,b2=12.6;
    for(const px of [.22,b1,b2,L-.22])blade(m,px,.44,foot,signBot,.14,0x9e8c72,S);
    // West bay (0..7.8): POPEYES — iconic backlit orange & turquoise teal!
    const g1=level(b1/2),d1=2.1;
    shopDoor(m,level,foot,d1,signBot,0x25272a,'POPEYES','644','POPEYES',0x188c9a,0xfff3de);
    shopDisplay(m,level,foot,d1+1.02,b1-.22,signBot,0x2c2e31,G,0x25272a,{
      light:warmGlow,pendants:true,pendantColor:0xe87b1e,neon:['POPEYES',neonOrange,'CHICKEN',neonGold]
    });
    const f1=litFascia(m,.04,b1-.16,signBot,signTop,0xe6771a,0xfff8ec,'POPEYES',{
      frame:0x1b2426,accent:0x1eaab8,glow:true,glowAccent:true,lh:.32
    });
    scallopedAwning(m,.26,b1-.26,signBot-.05,0x1ea0ae,0x16808c,.96,.36,.2,'',cream,
      {id:b[0],name:'POPEYES',grade:g1,signBottom:f1.signBottom,signTop:f1.signTop,beltBottom:signTop});
    verticalBlade(m,.28,2.1,5.2,0x166d78,0xe8791c,0xfff9ee,'POPEYES',{w:.2,d:.72,out:.86});

    // Center bay (7.8..12.6): 642 Hawthorne Apartments stone lobby portal
    const midC=(b1+b2)/2;
    shopDoor(m,level,foot,midC,signBot,0x332b24,'HAWTHORNE APARTMENTS','642','HAWTHORNE',0x2a241f,0xf2d998);
    shopDisplay(m,level,foot,b1+.22,midC-1.02,signBot,0xa69478,S,0x332b24,{sill:.62,cap:limestone});
    shopDisplay(m,level,foot,midC+1.02,b2-.22,signBot,0xa69478,S,0x332b24,{sill:.62,cap:limestone});
    litFascia(m,b1+.16,b2-.16,signBot,signTop,0x2a2420,0xf2d998,'HAWTHORNE',{frame:0x8e7c62,lh:.26});

    // East bay (12.6..20.5): Stop & Shop Market
    const g3=level((b2+L)/2),d3=L-2.1;
    shopDoor(m,level,foot,d3,signBot,0x3c1b1d,'STOP AND SHOP','640','MARKET',0x722026,cream);
    shopDisplay(m,level,foot,b2+.22,d3-1.02,signBot,0x342926,G,0x3c1b1d,{
      light:coolGlow,neon:['OPEN',neonRed,'SNACKS',neonGold]
    });
    const f3=litFascia(m,b2+.16,L-.04,signBot,signTop,0x7c2429,cream,'STOP AND SHOP',{
      frame:ink,accent:0xf0c96d,glowAccent:true,lh:.29
    });
    scallopedAwning(m,b2+.26,L-.26,signBot-.05,0x8c282e,cream,.94,.36,.2,'',cream,
      {id:b[0],name:'STOP AND SHOP',grade:g3,signBottom:f3.signBottom,signTop:f3.signTop,beltBottom:signTop})
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:shopH,wall:[S,0xb7a485],bays:[bay(4.4,1.6,1.4,.5)]},upper],
      [{h:shopH,wall:[S,0xb7a485],draw:drawState,belt:0xd5c49e,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x8d734f,d:.48}
  })
}

/* ============================================================================
 * 10. EXTRA POLISH HOOKS FOR SPEC-BASED 700 & 600 BLOCK BUILDINGS
 *     - 670 State St — RAYGUN (415152477): <= 500 tris budget in dining-doors.mjs!
 *     - 651-657 State St — Rally House (102376949): <= 2500 tris & 12 -3 panes!
 *     - 676 State St (415152476): Lake & State corner storefront + mansard!
 *     - 711 State St — University Book Store (101606148): red backlit fascia,
 *       ribbed concrete piers, projecting vertical red BOOK STORE blades!
 *     - 723 State St — St. Paul's Catholic Center (360719081): grand bronze
 *       portal, warm mosaic uplights, bronze lanterns & stone plaque!
 * ============================================================================ */

// 670 State St — RAYGUN (415152477): ultra-lean retro pop-art fascia & neon
// (< ~120 tris for shell + fascia so total with clothes() stays <= 495 tris!).
function raygunExtra(m,b,plan,lod){
  const e=plan.front;
  if(!e||lod===2)return;
  m.at(e.x,b[3],e.z,e.angle);
  const L=e.len,near=!lod;
  // Bold retro RAYGUN illuminated backlit yellow/crimson marquee band across top!
  m.panel(L/2,3.42,.105,L-.14,.84,0x222428,ENAMEL);
  m.panel(L/2,3.42,.115,L-.28,.66,0xf6cf3e,MILK_GLASS);
  m.panel(L/2,3.02,.122,L-.14,.07,0xd92c27,ENAMEL);
  m.panel(L/2,3.82,.122,L-.14,.07,0x1d9ba8,ENAMEL);
  // Crisp retro bold RAYGUN letters.
  lettering(m,'RAYGUN',L/2,3.43,.138,L-1.2,.42,0x8f1210);
  if(near){
    // Retro neon window glow bar over the T-shirt display window (right of door).
    m.panel(L*.66,2.78,-.35,2.4,.055,warmGlow,MILK_GLASS);
    m.panel(L*.66,2.44,-.36,1.15,.08,neonBlue,MILK_GLASS);
    // Warm recessed soffit downlight over the left entrance.
    m.panel(1.08,2.82,-.22,.85,.06,warmGlow,MILK_GLASS)
  }
}

// 651-657 State St — Rally House (102376949): stays strictly <= 2500 tris!
function rallyHouseExtra(m,b,plan,lod){
  const e=plan.front;
  if(!e||lod===2)return;
  m.at(e.x,b[3],e.z,e.angle);
  const L=e.len,near=!lod;
  // Projecting vertical illuminated red RALLY HOUSE blade sign (lean ~60 tris!).
  verticalBlade(m,1.15,4.4,8.65,0x6e141a,0xd4222b,0xfff8ee,'RALLY',{
    w:.22,d:.82,out:.98,subBot:['HOUSE']
  });
  // Glowing crimson neon underline bar & warm uplight bar on main RALLY HOUSE fascia.
  m.panel(L/6,3.92,.095,L/3-.5,.055,neonRed,MILK_GLASS);
  if(near){
    // Glowing Badger-red W neon accent in the 2F window above the main bay.
    neonWindowSign(m,4.4,6.1,.075,'W',neonRed,.72,.38);
    neonWindowSign(m,13.1,6.1,.075,'BADGERS',neonRed,1.4,.24)
  }
}

// 711 State St — University Book Store (101606148): iconic red backlit fascia,
// ribbed concrete vertical piers, projecting vertical red BOOK STORE blades,
// and glowing neon window signs along BOTH State St & Library Mall frontages!
function bookstoreExtra(m,b,plan,lod){
  if(lod===2)return;
  const near=!lod,h=b[4];
  for(const e of plan.walls){
    if(e.ring||(e.index!==1&&e.index!==5))continue;
    m.at(e.x,b[3],e.z,e.angle);
    const L=e.len;
    // Ribbed architectural concrete piers along upper facade.
    const piers=Math.max(3,Math.round(L/4.2));
    for(let i=0;i<=piers;i++){
      const px=i===0?.24:i===piers?L-.24:L*i/piers;
      blade(m,px,.36,4.4,h-.2,.2,0xb4a48a,S)
    }
    // Iconic Wisconsin crimson fascia band with glowing MILK_GLASS accent stripes
    // and clear dual signage so trees never hide the University Book Store title!
    const fBot=3.74,fTop=4.44;
    belt(m,.1,L-.1,fBot,fTop,.16,0x7e141b,ENAMEL);
    face(m,.14,L-.14,fBot+.04,fBot+.095,0xe0282f,MILK_GLASS,.172);
    face(m,.14,L-.14,fTop-.095,fTop-.04,0xe0282f,MILK_GLASS,.172);
    lettering(m,'UNIVERSITY BOOK STORE',L*.27,(fBot+fTop)/2,.19,L*.44,.34,cream);
    lettering(m,e.index===5?'BADGER GEAR AND TEXTBOOKS':'UNIVERSITY BOOK STORE',
      L*.75,(fBot+fTop)/2,.19,L*.44,.34,cream);
    if(near){
      signLamps(m,1.4,L-1.4,fTop-.02);
      // Warm interior cove glow & neon window signs along the wide glass bays.
      for(let k=0;k<3;k++){
        const cx=L*(k+.5)/3;
        m.panel(cx,3.44,-.32,Math.min(5.2,L/3-1.6),.05,warmGlow,MILK_GLASS);
        if(k===1)neonWindowSign(m,cx,2.65,-.32,e.index===5?'BADGERS':'BOOKS',neonRed,1.45,.26)
      }
    }
    // Projecting vertical illuminated red BOOK STORE blades at the outer corners!
    if(e.index===5)verticalBlade(m,.42,4.6,8.8,0x6e1318,0xc8222a,cream,'BOOKS',{w:.22,d:.82,out:.98,subTop:['UW'],subBot:['STORE']});
    if(e.index===1)verticalBlade(m,L-.42,4.6,8.8,0x6e1318,0xc8222a,cream,'BOOKS',{w:.22,d:.82,out:.98,subTop:['UW'],subBot:['STORE']})
  }
}

// 723 State St — St. Paul's University Catholic Center (360719081):
// Grand gold mosaic + bronze portal doors, warm architectural lanterns & plaque.
function stPaulsExtra(m,b,plan,lod){
  const e=plan.walls.filter(w=>!w.ring&&w.len>6).sort((a,c)=>(c.nz<-.6)-(a.nz<-.6)||c.len-a.len)[0];
  if(!e||lod===2)return;
  m.at(e.x,b[3],e.z,e.angle);
  const x=e.len/2,y=12.1,r=Math.min(3.9,e.len*.33),n=28,near=!lod;
  const at=(a,k,d)=>[x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,d];
  // Original iconic gold-and-blue saint mosaic arch.
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n,c=(i+1)*Math.PI*2/n;
    m.tri([x,y,.12],at(a,.86,.12),at(c,.86,.12),i<n/2?0x2f5674:0xd8a63c,ENAMEL);
    m.quad(at(a,.86,.3),at(a,1.02,.3),at(c,1.02,.3),at(c,.86,.3),i%2?0xd8c8a8:0xc2ad89,S)
  }
  for(const s of [-1,1]){
    const X=x+s*r*.32;
    m.panel(X,y-.55,.15,r*.44,r*.95,s<0?0x3a6148:0xa8743a,ENAMEL);
    m.panel(X,y-.8,.16,r*.18,r*.72,s<0?0xb98848:0xe2d3ae,ENAMEL);
    m.oval(X,y+r*.23,.17,r*.19,r*.19,.02,0xf0c65c,14,4,MILK_GLASS);
    m.oval(X,y+r*.21,.2,r*.11,r*.13,.02,0xb78a68,10,4)
  }
  // Five glowing Romanesque gable lancets beneath the cross.
  for(let i=0;i<5;i++)m.panel(x+(i-2)*1.25,b[4]-1.75,.08,1.02,1.9,0xded2ba,19);
  m.box(x,b[4]+.95,-.3,.16,1.75,.16,0x66665e,ENAMEL);
  m.box(x,b[4]+1.2,-.3,.95,.16,.16,0x66665e,ENAMEL);
  // Grand recessed bronze portal doors + carved limestone surround + warm lanterns!
  const pw=3.6,ph=4.6;
  blade(m,x-pw/2-.22,.44,-.3,ph+.4,.28,0xd8cab0,S);
  blade(m,x+pw/2+.22,.44,-.3,ph+.4,.28,0xd8cab0,S);
  belt(m,x-pw/2-.48,x+pw/2+.48,ph,ph+.55,.32,0xd8cab0,S);
  m.panel(x,ph*.5,.05,pw,ph,0x2a231c,BRONZE);
  doors(m,x,-.04,.06,1,0x4a3826,0xd8ceb8);
  // Glowing warm arched transom & bronze inscription plaque.
  m.panel(x,3.35,.09,pw-.4,.95,0xf7deb0,MILK_GLASS);
  lettering(m,'ST PAULS CATHOLIC CENTER',x,ph+.28,.34,pw+.4,.17,0x3b2f24);
  if(near){
    // Twin bronze architectural wall lanterns flanking the portal + mosaic uplight bar.
    for(const s of [-1,1]){
      const lx=x+s*(pw/2+.22);
      m.box(lx,2.85,.34,.22,.46,.22,0x2f2822,BRONZE);
      m.panel(lx,2.85,.46,.14,.32,warmGlow,MILK_GLASS)
    }
    m.panel(x,y-r-.18,.24,r*1.5,.12,warmGlow,MILK_GLASS)
  }
}

// 676 State St (415152476): corner Lake & State storefront blade + bronze accents.
function corner676Extra(m,b,plan,lod){
  const e=plan.front;
  if(!e||lod===2)return;
  m.at(e.x,b[3],e.z,e.angle);
  verticalBlade(m,.55,4.1,7.3,0x162b24,0x1e4c3b,0xfff8e6,'LAKE',{w:.18,d:.68,out:.84,subBot:['676 ST']})
}

/* ============================================================================
 * 11. POLISH HOOKS FOR EXISTING CUSTOM MODELS (7-Eleven, Target, Pres House)
 * ============================================================================ */
export function polishSevenEleven(m,e,signBot,kind){
  if(m.buildingLod)return;
  if(kind==='state'){
    // Glowing neon window signs behind 7-Eleven's State St glazing!
    neonWindowSign(m,1.95,signBot-.72,-.34,'OPEN',neonRed,1.1,.22,'24 HRS',neonGreen);
    neonWindowSign(m,7.85,signBot-.72,-.34,'COFFEE',neonGold,1.25,.22,'SLURPEE',neonBlue);
    neonWindowSign(m,12.85,signBot-.72,-.34,'SNACKS',neonOrange,1.15,.22)
  }else if(kind==='lake'){
    neonWindowSign(m,3.2,signBot-.72,-.34,'SLURPEE',neonBlue,1.25,.22);
    neonWindowSign(m,9.2,signBot-.72,-.34,'COFFEE',neonGold,1.2,.22)
  }
}

export function polishTarget(m,L,signBot,signTop){
  if(m.buildingLod===2)return;
  // Subtle glowing red neon underline stripe along Target's dark fascia & warm interior depth!
  face(m,.06,L-.06,signBot+.04,signBot+.1,0xe51919,MILK_GLASS,.17);
  if(!m.buildingLod){
    // Warm recessed soffit glow above Target's 610 entrance + bright retail ceiling cove inside right window.
    shelf(m,1.5,3.4,signBot-.015,-.38,-.06,warmGlow,false,MILK_GLASS);
    m.panel(5.5,signBot-.16,-.32,3.6,.075,coolGlow,MILK_GLASS)
  }
}

export function polishPresHouseChapel(m,len,lod,faceIdx){
  if(lod!==0)return;
  if(faceIdx===4){
    // North State St gable front: carved stone mullion tracery + twin Gothic bronze wall lanterns + chapel sign!
    for(const s of [-.65,0,.65])blade(m,len/2+s,.11,4.2,8.4,.05,0xe0d6c2,S,-.08);
    for(const s of [-1,1]){
      const lx=len/2+s*4.35;
      m.box(lx,2.55,.16,.24,.48,.22,0x2a241e,BRONZE);
      m.panel(lx,2.55,.28,.16,.34,warmGlow,MILK_GLASS)
    }
    // Carved limestone & bronze PRES HOUSE chapel plaque facing State St.
    m.box(len/2,3.34,.14,3.2,.44,.12,0x2d2721,BRONZE);
    lettering(m,'PRES HOUSE CHAPEL',len/2,3.34,.21,2.9,.18,0xf2e4c4)
  }else if(faceIdx===13){
    // Twin Gothic bronze lanterns flanking the West oak portal on East Campus Mall.
    for(const s of [-1,1]){
      const lx=len/2+s*1.55;
      m.box(lx,2.35,.16,.22,.44,.2,0x2a241e,BRONZE);
      m.panel(lx,2.35,.27,.14,.3,warmGlow,MILK_GLASS)
    }
  }
}

/* ============================================================================
 * 12. EXPORTS — Wired cleanly into street-storefronts.js & street-specs.js
 * ============================================================================ */
export const state600BlockModels=new Map([
  [1304261421,starbucks661],
  [415152480,state620Block],
  [886357870,state613Block],
  [886357871,state623Block],
  [102378263,state627Block],
  [415152478,paulsBookStore668],
  [415152481,state654Block],
  [415152479,hawthornePopeyes642],
]);

export const state600BlockSpecs=[
  // 603 State St — State Street Brats (1:1 quality-bar hero!)
  [886357869,{
    pick:e=>!e.ring&&e.mz<245?1:0,
    zones:[[{h:3.1,wall:[B,0x6d352b]},{wall:[B,0x6d352b],bays:[bay(3.4,2,1.7,1.2,{c:2}),{p:1}]}],
      [{wall:[B,0x6d352b],bays:[{p:3}]}]],
    crown:{type:'eave',tint:0x3a2620,d:.45},
    extra:stateStreetBratsUpgraded
  }],
  // 670 State St — RAYGUN (preserves clothes() display, 1 door, strictly <= 500 tris!)
  [415152477,{
    zones:[{h:4,type:'shop',wall:[ENAMEL,0x272a2f],unit:6.5,band:1.05,
      shops:[{sign:0x23262b,sill:.42,base:0x1f2226}]}],
    crown:{type:'coping',tint:0xd92c27,h:.24,d:.1},
    extra:raygunExtra
  }],
  // 651-657 State St — Rally House (preserves 3 doors, 12 -3 panes, strictly <= 2500 tris!)
  [102376949,{
    pick:e=>!e.ring&&e.index===2?0:1,
    zones:[
      [{h:4.2,type:'shop',wall:[B,0x5f3d33],unit:9,band:.94,
        shops:[{name:'RALLY HOUSE',header:true,sign:0xc62831,awning:[0x302d2e,0xc62831],striped:true},
          {sign:0xcfb98f,awning:[0x28292a]},{sign:0xc6ae87,awning:[0x29292b]}],belt:0xc9b796},
       {wall:[B,0x86493a],sash:W,sill:0xc3b190,lintel:0xd5c4a2,bays:[bay(3.6,1.9,1.6),bay(3,1.1,1.6)]}],
      [{h:4.2,wall:[B,0x5f3d33]},
       {wall:[B,0x86493a],sash:W,bays:[bay(5.4,1.6,1.5)]}]
    ],
    crown:{type:'cornice',tint:0x5c4334,d:.68},
    extra:rallyHouseExtra
  }],
  // 676 State St — Lake & State corner with copper-green mansard + ground retail
  [415152476,{
    zones:[
      {h:3.9,type:'shop',wall:[S,0xc7b79c],unit:7.2,frontEdges:[3],
        shops:[
          {name:'LAKE ST MARKET',sign:0x1c3d32,ink:cream,awning:[0x225242,cream],striped:true,header:true,display:'cafe',lamps:true},
          {name:'STATE ST CORNER',sign:0x243448,ink:cream,awning:[0x2c425c,cream],striped:true,header:true,display:'boutique',lamps:true},
          {name:'CAMPUS CAFE',sign:0x5e2524,ink:cream,awning:[0x7d302e,cream],striped:true,header:true,display:'cafe',lamps:true}
        ],belt:0xd9ccb2,beltDepth:.22},
      {wall:[B,0x96513f],sash:W,sill:0xe0d5be,bays:[bay(2.7,1.25,1.9,.7,{frame:0xe2d8c2}),bay(2.7,1.25,1.9,.7,{frame:0xe2d8c2})]}
    ],
    mansard:{tint:0x7fae99,trim:0xe0d5be,pitch:4.4},
    extra:corner676Extra
  }],
  // 711 State St — University Book Store (ribbed concrete, glowing crimson fascias & blades!)
  [101606148,{
    zones:[
      {h:4.5,type:'shop',wall:[S,0xb9a78d],unit:8,post:2.1,band:.9,frontEdges:[1,5],
        shops:[
          {name:'UNIVERSITY BOOK STORE',header:true,sign:0x9e1b22,ink:cream,awning:[0xc22b28,cream],striped:true},
          {sign:0x9e1b22,awning:[0xc22b28,cream],striped:true}
        ]},
      {wall:[S,0xbfae94],n:2,bays:[bay(8,6.3,.95,1.5,{c:7,glass:0x6c757a})],belt:0xa99a82}
    ],
    crown:{type:'coping',tint:0xa99a84,h:.72,tile:S},
    extra:bookstoreExtra
  }],
  // 723 State St — St. Paul's University Catholic Center
  [360719081,{
    pick:e=>e.nz<-.6&&e.len>6?1:0,
    zones:[
      [{h:5.6,wall:[S,0xc6b79a],n:1,bays:[bay(4.4,1.7,3.3,.9,{c:2,r:4,arch:0xd8caad})],belt:0xd4c6a9,beltDepth:.3},
       {wall:[B,0x8d5a4b],n:4,lintel:0xcbbb9c,sill:0xcbbb9c,bays:[bay(4.6,1.25,1.9,.7)]}],
      [{h:5.6,wall:[S,0xc6b79a],n:1,bays:[bay(4.4,1.7,3.3,.9,{c:2,r:4,arch:0xd8caad})],belt:0xd4c6a9,beltDepth:.3},
       {wall:[B,0x8d5a4b]}]
    ],
    crown:{type:'coping',tint:0xcdbd9e,h:.7,d:.24,tile:S},
    extra:stPaulsExtra
  }],
];
