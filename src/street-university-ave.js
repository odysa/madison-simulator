/** University Avenue Corridor Realism Pass:
 * Authentic stepped building massing, masonry articulation, and recognizable
 * UW–Madison student storefronts from Charter/Park St and East Campus Mall
 * through Lake St, Hawthorne Ct, Frances St, Gilman St, and Bassett/Gorham.
 * Uses only existing Batch material tiles for 100% WebGPU + WebGL 2 parity. */
import {university1401} from './street-university-1401.js';
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,shelf,threshold} from './landmark-corridor-kit.js';
import {leafDoor} from './landmark-kit.js';
import {streetFrontages} from './building-reveals.js';
import {academicDoors} from './directory-doors.js';
import {rises} from './district-roofs.js';
import {upperFloors} from './district-rises.js';
import {finishes,paint} from './street-finishes.js';
import {
  STREET_BRICK as B,CUT_STONE as S,ENAMEL,GLASS,IRON_SASH as I,PAINTED_SASH as W,
  BRONZE,OAK,MILK_GLASS,PANELS as P,SIDING as SI,GRANITE
} from './landmark-surfaces.js';

const WALL_TILES={brick:B,fieldstone:9,stone:S,concrete:S,panel:P,stucco:SI,clapboard:SI,shingle:SI};
const ink=0x222528,charcoal=0x31353a,cream=0xf5eee0,limestone=0xd5c9b0,stone=0xc6b89c,
  granite=0x6f6b64,oak=0x825738,warmGlow=0xffe4ad,amberGlow=0xffcf7a,brass=0xc89a52;
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

const finWall=(id,tile,tint)=>{
  const seen=finishes.get(id);
  return seen?[WALL_TILES[seen.wall],paint(id,seen.wall,seen.color)]:[tile,tint]
};
const spanGrade=(level,l,r)=>Math.max(level(l),level((l+r)/2),level(r));
const recordClearance=(m,entry)=>{if(m.uaveMetrics)m.uaveMetrics.push(entry)};

function soffitGlow(m,l,r,head,back,tint=warmGlow){
  if(m.buildingLod===2||r-l<.6)return;
  m.panel((l+r)/2,head-.065,m.buildingLod?back+.015:back+.06,Math.max(.3,r-l-.24),.085,tint,MILK_GLASS)
}
export function flatCanopy(m,l,r,gMax,signBot,depth,tint,accent,meta){
  if(r-l<.9)return null;
  const thick=.20,bottom=Math.max(gMax+2.72,Math.min(signBot-.08-thick,gMax+2.82)),top=bottom+thick;
  if(top>signBot-.05)return null;
  if(m.buildingLod<2){
    m.box((l+r)/2,(bottom+top)/2,depth/2+.02,r-l,thick,depth,tint,ENAMEL);
    if(accent)face(m,l+.02,r-.02,bottom+.025,top-.025,accent,ENAMEL,depth+.032);
    if(!m.buildingLod){
      const n=Math.max(1,Math.min(4,Math.round((r-l)/2.5)));
      for(let i=0;i<n;i++){
        const u=l+(r-l)*(i+.5)/n;
        shelf(m,u-.11,u+.11,bottom-.008,depth*.34,depth*.66,warmGlow,false,MILK_GLASS)
      }
    }
  }
  recordClearance(m,{kind:'canopy',l,r,gMax,bottom,top,signBot,...meta});
  return {bottom,top}
}
export function slopedAwning(m,l,r,gMax,signBot,depth,c1,c2,meta){
  if(r-l<1.1)return null;
  const hem=.18,rise=.34,bottom=Math.max(gMax+2.70,Math.min(signBot-.09-hem-rise,gMax+2.76)),
    low=bottom+hem,high=low+rise;
  if(high>signBot-.05)return null;
  const lod=m.buildingLod;
  if(lod<2){
    const n=c2&&c2!==c1?Math.max(4,Math.min(16,Math.round((r-l)/.34))):1;
    for(let i=0;i<n;i++){
      const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,co=i%2&&c2?c2:c1;
      m.quad([a,low,depth],[b,low,depth],[b,high,.04],[a,high,.04],co,ENAMEL);
      face(m,a,b,bottom,low,shade(co,.92),ENAMEL,depth)
    }
    if(!lod){
      m.tri([l,low,.04],[l,low,depth],[l,high,.04],shade(c1,.82),ENAMEL);
      m.tri([r,low,depth],[r,low,.04],[r,high,.04],shade(c1,.82),ENAMEL);
      m.quad([l,bottom,.04],[l,bottom,depth],[l,low,depth],[l,low,.04],shade(c1,.76),ENAMEL);
      m.quad([r,bottom,depth],[r,bottom,.04],[r,low,.04],[r,low,depth],shade(c1,.76),ENAMEL);
      shelf(m,l,r,bottom+.015,.04,depth,shade(c1,.48),false,ENAMEL)
    }
  }
  recordClearance(m,{kind:'awning',l,r,gMax,bottom,top:high,signBot,...meta});
  return {bottom,top:high}
}
export function mixedText(m,text,cx,cy,z,maxW,h,tint){
  if(m.buildingLod===2||!text)return;
  const clean=text.toUpperCase().replace(/[^A-Z0-9' ]/g,'').trim();
  if(!clean)return;
  if(!/\d/.test(clean)){lettering(m,clean,cx,cy,z,maxW,h,tint);return}
  const tokens=clean.match(/[0-9]+|[ ]+|[^0-9 ]+/g)||[];
  const widths=tokens.map(t=>/^[ ]+$/.test(t)?t.length*h*.42:/\d/.test(t)?t.length*h*.78:t.length*h*.66);
  const rawW=widths.reduce((a,b)=>a+b,0),scale=rawW>maxW?maxW/rawW:1,effH=h*scale;
  let x=cx-(rawW*scale)/2;
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i],w=widths[i]*scale;
    if(/\d/.test(t))address(m,t,x+w/2,cy,z,effH,tint);
    else if(!/^[ ]+$/.test(t))lettering(m,t,x+w/2,cy,z,w*.96,effH,tint);
    x+=w
  }
}
function fasciaSign(m,l,r,bot,top,bg,inkColor,text,sub,frameColor,glow=false,meta={}){
  const w=r-l,h=top-bot,cx=(l+r)/2,cy=(bot+top)/2;
  if(w<1.2||h<.42)return;
  belt(m,l,r,bot,top,.15,frameColor??ink,ENAMEL);
  if(m.buildingLod<2){
    m.panel(cx,cy,.162,w-.16,h-.16,bg,glow?MILK_GLASS:ENAMEL);
    if(text){
      mixedText(m,text,cx,sub?cy+h*.14:cy,.184,(w-.36)*.92,Math.min(sub?h*.36:h*.50,.36),inkColor);
      if(sub)mixedText(m,sub,cx,cy-h*.24,.184,(w-.48)*.86,Math.min(h*.19,.145),shade(inkColor,.92))
    }
  }
  recordClearance(m,{kind:'sign',l,r,signBot:bot,signTop:top,text,...meta})
}
function parapetCrown(m,l,r,top,rise,tile,tint,capTint=limestone){
  if(r-l<2.4)return;
  const w=r-l;
  face(m,l,r,top-.02,top+rise,tint,tile,.02);
  face(m,l,r,top-.02,top+rise,shade(tint,.8),tile,-.34);
  if(m.buildingLod<2){
    belt(m,l-.06,r+.06,top+rise-.12,top+rise+.10,.14,capTint,S,-.38);
    const sh=Math.min(.9,w*.18);
    for(const [a,b] of [[l-sh,l],[r,r+sh]]){
      face(m,a,b,top-.02,top+rise*.55,tint,tile,.02);
      belt(m,a-.04,b+.04,top+rise*.55-.10,top+rise*.55+.08,.12,capTint,S,-.32)
    }
  }
}
function wallPlanter(m,x,g,w=1.35){
  if(m.buildingLod)return;
  m.box(x,g+.26,.25,w,.52,.38,stone,S);
  m.box(x,g+.54,.25,w+.06,.06,.44,limestone,S);
  m.box(x,g+.58,.25,w-.16,.06,.24,0x3f5e38,ENAMEL)
}
function wallBench(m,x,g,w=1.45,wood=oak){
  if(m.buildingLod)return;
  m.box(x,g+.43,.28,w,.055,.36,wood,OAK);
  m.box(x,g+.72,.12,w,.26,.045,wood,OAK);
  for(const s of [-1,1]){
    const u=x+s*(w/2-.14);
    m.box(u,g+.21,.15,.05,.42,.05,ink,ENAMEL);
    m.box(u,g+.21,.42,.05,.42,.05,ink,ENAMEL)
  }
}

function drawRetailStrip(m,e,top,level,foot,cfg){
  const L=e.len,near=!m.buildingLod,lod=m.buildingLod,back=near?-.38:0;
  const [wallTile,wallTint]=cfg.wall,pierW=cfg.pierW??.42,pierTint=cfg.pierTint??wallTint;
  const bays=cfg.bays,count=bays.length,bayW=(L-pierW*(count+1))/count;
  for(let i=0;i<=count;i++){
    const px=pierW/2+i*(bayW+pierW);
    blade(m,px,pierW,foot,top,.12,pierTint,wallTile);
    if(near)blade(m,px,pierW+.05,foot,level(px)+.56,.15,granite,GRANITE)
  }
  for(let i=0;i<count;i++){
    const shop=bays[i],l=pierW+i*(bayW+pierW),r=l+bayW,cx=(l+r)/2;
    const gMax=spanGrade(level,l,r),gMid=level(cx);
    const signTop=Math.min(top-.06,Math.max(gMax+3.98,top-.12));
    const signBot=signTop-Math.min(.84,Math.max(.60,signTop-(gMax+3.18)));
    const head=Math.min(signBot-.10,Math.max(gMax+2.70,signBot-.36)),sill=gMid+.52;
    face(m,l,r,head,top,wallTint,wallTile);
    const hasDoor=shop.door!==false&&bayW>=2.9,doorW=bayW>=4.6?1.924:1.36;
    const doorSide=shop.doorAt??(i%2===0?'left':'right');
    const doorX=doorSide==='mid'?cx:doorSide==='left'?l+doorW/2+.22:r-doorW/2-.22;
    const dl=doorX-doorW/2,dr=doorX+doorW/2;
    const drawPane=(a,b)=>{
      if(b-a<.32)return;
      face(m,a,b,foot,sill,shop.base??shade(wallTint,.65),shop.baseTile??S,.02);
      if(near)belt(m,a,b,sill-.07,sill+.01,.08,limestone,S);
      recess(m,a,b,sill,head,-back,ink,ENAMEL);
      glazing(m,a,b,sill,head,back,Math.max(1,Math.round((b-a)/1.28)),1,0xc8d4d6,I);
      soffitGlow(m,a,b,head,back,shop.glow??warmGlow);
      const ty=gMid+2.34;
      if(near&&ty<head-.20)belt(m,a,b,ty-.035,ty+.035,back+.06,ink,ENAMEL,back)
    };
    if(hasDoor){
      const dBack=near?-.50:0,gDoor=level(doorX);
      entrance(m,shop.name||'',doorX,gDoor,dBack);
      face(m,dl,dr,foot,gDoor+.01,stone,S);
      recess(m,dl,dr,gDoor,head,-dBack,ink,ENAMEL);
      if(near)threshold(m,level,dl,dr,dBack,.30,gDoor);
      if(doorW>=1.9)doors(m,doorX,gDoor,dBack,1,shop.doorColor??ink,0xe6ebe6);
      else{
        face(m,dl+.04,dr-.04,gDoor,gDoor+2.30,shop.doorColor??ink,ENAMEL,dBack+.04);
        glazing(m,dl+.16,dr-.16,gDoor+.30,gDoor+2.14,dBack+.06,1,1,0xe2e8e4,GLASS);
        if(near)m.box(doorX+.32,gDoor+1.05,dBack+.11,.04,.46,.05,brass,BRONZE)
      }
      if(head>gDoor+2.36){
        glazing(m,dl,dr,gDoor+2.34,head,dBack+.04,2,1,0xd8e2e0,I);
        soffitGlow(m,dl,dr,head,dBack,shop.glow??warmGlow)
      }
      if(near&&shop.num)address(m,shop.num,doorX,gDoor+2.24,dBack+.09,.13,cream);
      if(dl-l<.36)face(m,l,dl,foot,head,ink,ENAMEL);else drawPane(l,dl-.04);
      if(r-dr<.36)face(m,dr,r,foot,head,ink,ENAMEL);else drawPane(dr+.04,r);
      for(const x of [dl,dr])blade(m,x,.08,foot,head,.06,ink,ENAMEL,dBack)
    }else drawPane(l,r);
    const meta={building:cfg.id,wall:e.index,shop:shop.name||''};
    if(shop.awning)slopedAwning(m,l+.04,r-.04,gMax,signBot,1.02,shop.awning[0],shop.awning[1],meta);
    else if(shop.canopy!==false)flatCanopy(m,l+.04,r-.04,gMax,signBot,.98,shop.canopy?.[0]??ink,shop.canopy?.[1]??brass,meta);
    fasciaSign(m,l+.04,r-.04,signBot,signTop,shop.signBg??ink,shop.ink??cream,shop.name||'',shop.sub||'',ink,false,meta);
    if(near&&shop.lamps)signLamps(m,l+.25,r-.25,signTop+.07);
    if(lod<2&&shop.blade){
      const bx=shop.blade.at==='right'?r+pierW*.48:l-pierW*.48;
      bladeSign(m,bx,signTop+.44,shop.blade.bg??shop.signBg??ink,shop.blade.ink??shop.ink??cream,shop.blade.text,false)
    }
    if(near&&shop.planter&&bayW>4.4){const px=doorSide==='left'?r-.95:l+.95;wallPlanter(m,px,level(px),1.25)}
    else if(near&&shop.bench&&bayW>4.8){const px=doorSide==='left'?r-1.15:l+1.15;wallBench(m,px,level(px),1.40)}
  }
}

const L_='left',R_='right',M_='mid';
const strip=(id,wall,pierW,bays,pierTint)=>((m,e,top,level,foot)=>drawRetailStrip(m,e,top,level,foot,{id,wall,pierW,pierTint,bays}));
// Compact shop tuple: [name,sub,signBg,c0,c1,flags?,opt?]
// flags bitmask: 1=awning, 2=doorLeft, 4=doorRight, 8=noDoor, 16=noLamps, 32=planter, 64=bench, 128=amberGlow
const S1=(name,sub,signBg,c0,c1,f=0,o={})=>({name,sub,signBg,ink:o.i??cream,
  canopy:f&1?null:[c0,c1],awning:f&1?[c0,c1]:null,
  doorAt:f&2?L_:f&4?R_:M_,door:!(f&8),num:o.n,lamps:!(f&16),planter:!!(f&32),bench:!!(f&64),
  glow:f&128?amberGlow:void 0,doorColor:o.dc,base:o.bs,baseTile:o.bt,
  blade:o.bl?{text:o.bl[0],bg:o.bl[1]??signBg,ink:o.bl[2]??o.i??cream,at:o.bl[3]}:null});
const crowns=(edges,frac,rise,wall,cap=limestone)=>(m,b,plan)=>{
  for(const idx of edges){
    const e=plan.walls.find(x=>!x.ring&&x.index===idx);
    if(!e)continue;
    m.at(e.x,b[3],e.z,e.angle);
    parapetCrown(m,e.len*frac,e.len*(1-frac),b[4],rise,wall[0],wall[1],cap)
  }
};
function block(m,b,w,lod,{h,wall,base,upper,beltColor=limestone,beltTile,beltD=.18,walls,crown,plant,extra,z0}){
  const gH=h??b[4],gW=base??wall,gBase={h:gH,wall:gW,...(upper?{belt:beltColor,beltDepth:beltD,...(beltTile?{beltTile}:{})}:{}),...z0};
  const zones=[[gBase,...(upper?[upper]:[])]];
  const map=new Map();
  for(const [idx,draw] of walls){
    const z=typeof draw==='function'?{...gBase,draw}:{...gBase,...draw};
    map.set(idx,zones.push([z,...(upper?[upper]:[])])-1)
  }
  streetBuilding(m,b,w,lod,{pick:e=>e.ring?0:map.get(e.index)??0,zones,crown,plant,extra})
}
const cornice=(tint,d)=>({type:'cornice',tint,d});
const coping=(tint,h,d)=>({type:'coping',tint,h,d,tile:S});

/* 1–8, 11–16, 18: Compact University Ave commercial & student storefront blocks */
function varsityApartments(m,b,w,lod){
  const id=b[0],dark=[B,0x6a5544];
  block(m,b,w,lod,{h:5.20,base:dark,beltD:.22,plant:0x8a7c6c,crown:cornice(limestone,.52),
    upper:{wall:[B,0xa68968],n:3,sash:W,sill:limestone,lintel:0xc9b99a,bays:[bay(3.3,1.55,1.55,.85,{c:2,r:2}),bay(3.7,2.15,1.55,.85,{c:3,r:2})],belt:limestone,beltDepth:.14},
    walls:[
      [11,strip(id,dark,.36,[S1('VARSITY COFFEE','ROASTERS',0x233e34,0x234a3c,cream,1,{i:0xf6e2b4,n:'668',bl:['COFFEE']})])],
      [7,strip(id,dark,.36,[S1('CAMPUS NOODLES','RAMEN  DUMPLINGS',0x7c2026,0x2a2626,0xc83a32,0,{n:'654'})])],
      [12,strip(id,dark,.48,[
        S1('THE VARSITY','APARTMENTS',0x1d3449,0x1d3449,brass,48,{n:'640'}),
        S1('ASSOCIATED BANK','CAMPUS BRANCH',0x194238,0x194238,limestone,18),
        S1('VARSITY COFFEE','ESPRESSO  PASTRY',0x36241d,0x2e4c3f,cream,85,{i:0xf5dba0})
      ])]
    ]})
}
function univ650(m,b,w,lod){
  const id=b[0],mw=finWall(id,S,0xc9b898);
  block(m,b,w,lod,{h:5.18,wall:mw,beltD:.20,crown:cornice(0xded4be,.46),
    upper:{wall:mw,n:2,sash:W,sill:0xe2d8c2,lintel:0xe2d8c2,bays:[bay(3.4,1.65,1.6,.75,{c:2,r:2})]},
    walls:[[2,strip(id,mw,.42,[
      S1('KUNG FU TEA','BUBBLE TEA',0x232426,0x232426,0xc9312a,2,{n:'652',bl:['TEA',0x9c2222,cream]}),
      S1('CAMPUS BOOKS','TEXTBOOKS  PRINT',0x1f4538,0x1f4c3d,cream,5,{i:0xf4d898,n:'648'})
    ])]],extra:crowns([2],.22,.72,mw)})
}
function univ636Liquid(m,b,w,lod){
  const id=b[0],mw=finWall(id,B,0xb79a75);
  const c=(n,s,bg,ac)=>strip(id,mw,.34,[S1(n,s,bg,ink,ac)]);
  block(m,b,w,lod,{wall:mw,z0:{bays:[bay(4.4,2.1,1.6,.9,{c:2})]},crown:coping(limestone,.34,.14),
    walls:[
      [9,c('LIQUID MADISON','LIVE MUSIC  EVENTS',0x181c28,0x3a84c6)],
      [6,c('624 UNIVERSITY','ENTERTAINMENT',0x1e2028,0xd49a3c)],
      [5,c('HAWTHORNE MARKET','SNACKS  DRINKS',0x22463a,limestone)],
      [4,{bays:[bay(4.6,2.2,1.7,.95,{c:2,r:1})]}]
    ],extra:crowns([9,6,5],.15,.55,mw)})
}
function estacionInka(m,b,w,lod){
  const id=b[0],mw=finWall(id,P,0x8a5048);
  const west=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod;
    face(m,0,L,foot,top,mw[1],mw[0]);
    if(m.buildingLod<2)for(let x=2.6;x<L-2.2;x+=4.2){
      const sill=Math.max(level(x)+.85,.6),head=Math.min(top-.9,sill+1.65);
      if(head>sill+.7){glazing(m,x-1.1,x+1.1,sill,head,.03,2,1,0xc6cfd0,I);if(near)belt(m,x-1.18,x+1.18,sill-.08,sill,.09,limestone,S)}
    }
  };
  block(m,b,w,lod,{wall:mw,crown:coping(limestone,.28,.14),
    walls:[
      [0,strip(id,mw,.40,[
        S1('ESTACION INKA','PERUVIAN ROTISSERIE',0x73201e,0x2a2220,0xd69a3c,66,{i:0xf8e8c8,n:'616',bl:['INKA']}),
        S1('POLLO A LA BRASA','LOMO SALTADO',0x2b2422,0x2a2220,0xd69a3c,40,{i:0xf5d68a})
      ])],
      [1,west]
    ],extra:crowns([0],.18,.62,mw)})
}
function univ612(m,b,w,lod){
  const id=b[0],bw=[S,0xd4cab6];
  block(m,b,w,lod,{h:4.30,base:bw,crown:cornice(limestone,.46),
    upper:{wall:[B,0x8c4a3b],n:2,sash:W,sill:limestone,lintel:0xd8c8a8,bays:[bay(3.2,1.5,1.65,.75,{c:2,r:2})]},
    walls:[[0,strip(id,bw,.40,[
      S1('SUSHI EXPRESS','JAPANESE BISTRO',0x232426,0x232426,0xc8322c,2,{i:0xf7efe0,n:'614',bl:['SUSHI',0xa42222,cream]}),
      S1('CAMPUS TEA HOUSE','BENTO  BOBA',0x6e2a3c,0x782c42,cream,5,{n:'612'})
    ])]]})
}
function a8China(m,b,w,lod){
  const id=b[0],mw=finWall(id,SI,0xdab9b0);
  block(m,b,w,lod,{wall:mw,crown:coping(limestone,.24,.12),
    walls:[[0,strip(id,mw,.32,[S1('A8 CHINA','CHINESE CUISINE',0x8e1e24,0x2a1f1f,0xc92c28,2,{i:0xfbe496,n:'608',bl:['CHINA']})])]],
    extra:crowns([0],.16,.58,mw)})
}
function univ604(m,b,w,lod){
  const id=b[0],bw=[B,0x44322b];
  block(m,b,w,lod,{h:4.30,base:bw,beltColor:0xc5b293,crown:cornice(0xb8966a,.50),
    upper:{wall:[B,0x764f3e],n:2,sash:W,sill:0xc5b293,lintel:0xc5b293,bays:[bay(3.5,1.8,1.65,.75,{c:2,r:2})]},
    walls:[[0,strip(id,bw,.40,[
      S1('HAIR FORUM','CAMPUS SALON',0x241e1b,0x241e1b,brass,2,{n:'606'}),
      S1('RAMEN STATION','NOODLES  BAO',0x1f2b36,0x23384a,cream,5,{i:0xf4d484,n:'604',bl:['RAMEN',0x1f2b36,0xf4d484,R_]})
    ])]]})
}
function wandosBar(m,b,w,lod){
  const id=b[0],mw=finWall(id,B,0x775745),bw=[B,0x49352b],pg=0x164a32,py=0xf2cf6e;
  const wb=(t,s,f,n)=>strip(id,bw,.26,[S1(t,s,pg,f&1?pg:0x1c2b23,f&1?cream:py,128|f,{i:py,n,dc:pg})]);
  block(m,b,w,lod,{h:4.30,base:bw,crown:cornice(limestone,.48),
    upper:{wall:mw,n:2,sash:W,sill:limestone,lintel:limestone,bays:[bay(2.6,1.25,1.65,.75,{c:2,r:2})]},
    walls:[
      [14,wb("WANDO'S",'602 UNIV',8)],
      [11,wb("WANDO'S",'BAR  GRILL',0,'602')],
      [7,wb("WANDO'S BAR",'THREE FLOORS',1)],
      [3,wb('FREE BACON','FISHBOWLS',9)]
    ],
    extra(m,b,plan,lod){
      if(lod===2)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===11);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      const sx=.28,y0=4.85,y1=8.65,mid=(y0+y1)/2,h=y1-y0,d=.88,w=.20;
      for(const y of [y0+.3,y1-.3])m.box(sx,y,.46,.07,.07,.92,ink,ENAMEL);
      m.box(sx,mid,.54,w,h,d,pg,ENAMEL);
      const {x:ox,y:oy,z:oz,cos,sin}=m,ang=Math.atan2(sin,cos),[px,,pz]=m.point(sx,0,.54);
      for(const s of [-1,1]){
        m.at(px,oy,pz,ang-s*Math.PI/2);
        m.panel(0,mid,w/2+.008,d-.10,h-.10,pg,ENAMEL);
        m.panel(0,y1-.14,w/2+.014,d-.10,.08,py,MILK_GLASS);
        m.panel(0,y0+.14,w/2+.014,d-.10,.08,py,MILK_GLASS);
        [...'WANDOS'].forEach((ch,i)=>lettering(m,ch,0,y1-.55-i*.52,w/2+.02,.46,.38,py))
      }
      Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
    }})
}

/* 9. FLUNO CENTER — 601 University Ave (OSM 103242254) */
function flunoCenter(m,b,w,lod){
  const id=b[0],base=b[3],rise=rises[id],eaveH=rise?.[0]??b[4],near=!lod;
  const brickBase=0xa66b52,brickUpper=0xc48f6c,frieze=0xd8cab0,groundH=4.45,friezeTop=groundH+.68,back=near?-.36:0;
  m.buildingLod=lod;
  m.at().flat(b[6],base+eaveH,0x857f76,10,4.2);
  if(near){
    course(m,b[6][0],base+eaveH-.04,base+eaveH+.28,.86,frieze,ENAMEL,0x7d4c34);
    course(m,b[6][0],base+groundH,base+friezeTop,.22,frieze,S)
  }
  const ring=b[6][0];
  for(let i=0;i<ring.length/2;i++){
    const wall=facade(m,b,w,i),L=wall.len,{level,foot}=wall;
    if(L<.05)continue;
    if(!near){
      face(m,0,L,foot,groundH,brickBase,7);
      face(m,0,L,groundH,friezeTop,frieze,S);
      face(m,0,L,friezeTop,eaveH,brickUpper,7);
      if(lod===1&&i===10){
        glazing(m,.6,L-.6,friezeTop+.65,Math.min(eaveH-.55,friezeTop+2.65),.03,24,2,0x8da6bc,I);
        glazing(m,.6,L-.6,.85,3.25,.03,24,2,0xb4c4cc,I)
      }
      continue
    }
    face(m,0,L,groundH,friezeTop,frieze,S);
    if(L>=3.2){
      const span=Math.max(1,Math.round(L/5.6)),u=L/span,wy0=friezeTop+.65,wy1=Math.min(eaveH-.55,friezeTop+2.65);
      face(m,0,L,friezeTop,wy0,brickUpper,7);
      face(m,0,L,wy1,eaveH,brickUpper,7);
      let cursor=0;
      for(let k=0;k<span;k++){
        const wl=k*u+.55,wr=(k+1)*u-.55;
        if(wr-wl<1.1)continue;
        face(m,cursor,wl,wy0,wy1,brickUpper,7);
        recess(m,wl,wr,wy0,wy1,.18,frieze,S);
        glazing(m,wl,wr,wy0,wy1,-.18,Math.max(2,Math.round((wr-wl)/1.1)),2,0x8da6bc,I);
        belt(m,wl-.05,wr+.05,wy0-.08,wy0,.09,frieze,S);
        cursor=wr
      }
      face(m,cursor,L,wy0,wy1,brickUpper,7)
    }else face(m,0,L,friezeTop,eaveH,brickUpper,7);
    if(i===10){
      const n=8,dx=L/n;
      for(let k=0;k<=n;k++){
        const pw=k===0||k===n?1.0:1.10;
        blade(m,k===0?pw/2:k===n?L-pw/2:k*dx,pw,foot,groundH,.18,brickBase,7)
      }
      for(let k=0;k<n;k++){
        const l=k*dx+.55,r=(k+1)*dx-.55,cx=(l+r)/2,g=level(cx),sill=g+.78,head=g+3.08;
        face(m,l,r,head,groundH,brickBase,7);
        if(k===3){
          const gMax=spanGrade(level,l,r);
          face(m,l,r,foot,g+.02,frieze,S);
          entrance(m,'Fluno Center',cx,g,back);
          recess(m,l,r,g,head,-back,0x3d3630,ENAMEL);
          threshold(m,level,l,r,back,.40,g);
          doors(m,cx,g,back,1,0x3d3630,0xe8ece6);
          glazing(m,l,cx-1.05,g+.5,head,back,1,1,0xd0dce0,I);
          glazing(m,cx+1.05,r,g+.5,head,back,1,1,0xd0dce0,I);
          soffitGlow(m,l,r,head,back,warmGlow);
          wallPlanter(m,l-1.2,level(l-1.2),1.4);
          flatCanopy(m,l-.25,r+.25,gMax,3.62,1.25,0x3b3530,brass,{building:id,wall:i,shop:'Fluno Center'});
          fasciaSign(m,l-.20,r+.20,3.64,4.34,0x332d28,0xf4ebd6,'FLUNO CENTER','601 UNIVERSITY AVE',0x544a40,false,{building:id,wall:i})
        }else{
          face(m,l,r,foot,sill,frieze,S,.03);
          recess(m,l,r,sill,head,-back,0x463d36,ENAMEL);
          glazing(m,l,r,sill,head,back,4,2,0xb4c4cc,I);
          soffitGlow(m,l,r,head,back,k===6?amberGlow:warmGlow);
          belt(m,l-.06,r+.06,sill-.09,sill,.10,frieze,S);
          if(k===6){
            flatCanopy(m,l+.1,r-.1,spanGrade(level,l,r),3.62,.95,0x2e2926,brass,{building:id,wall:i,shop:"Smitty's Study Pub"});
            fasciaSign(m,l+.1,r-.1,3.64,4.30,0x2a2420,0xf2d488,"SMITTY'S STUDY PUB",'FLUNO DINING',0x4c423a,false,{building:id,wall:i})
          }
        }
      }
    }else if(i===14||i===15||i===16){
      const l=.55,r=L-.55,g=level(L/2),sill=g+.75,head=Math.min(groundH-.65,g+3.05);
      if(r-l>1.8&&head>sill+.5){
        face(m,0,l,foot,groundH,brickBase,7);
        face(m,r,L,foot,groundH,brickBase,7);
        face(m,l,r,foot,sill,frieze,S,.03);
        face(m,l,r,head,groundH,brickBase,7);
        recess(m,l,r,sill,head,.28,0x423a34,ENAMEL);
        glazing(m,l,r,sill,head,-.28,3,2,0xbfd0d8,I);
        soffitGlow(m,l,r,head,-.28,warmGlow)
      }else face(m,0,L,foot,groundH,brickBase,7)
    }else{
      face(m,0,L,foot,groundH,brickBase,7);
      if(near&&L>=4.0&&i!==17){
        const span=Math.max(1,Math.round(L/6.2)),u=L/span;
        for(let k=0;k<span;k++){
          const wl=k*u+.75,wr=(k+1)*u-.75,g=level((wl+wr)/2);
          if(wr-wl>=1.2&&groundH-g>=2.0)glazing(m,wl,wr,g+.85,Math.min(groundH-.55,g+2.85),.03,3,2,0xaab8c0,I)
        }
      }
    }
  }
  if(rise)upperFloors(m,b,rise,lod);
  if(!lod){
    const {front}=streetFrontages(b[6][0],w,academicDoors[id]);
    if(front){
      const [cx,cz,ang,len,t]=front,y=w.altitude(cx,cz),width=Math.min(3.28,2*Math.min(t,len-t)-1.1),height=2.82;
      m.at(cx,y-.07,cz,ang);
      m.box(0,height*.5,.087,width+.55,height+.47,.23,0xb7a484,S);
      leafDoor(m,0,0,.215,width,height,width<2.6?2:3,0x323733);
      m.box(0,height+.27,.48,width+.94,.219,1.42,0xddd0b8,S);
      m.panel(0,height+.316,1.201,width+.969,.14,0x826a55,ENAMEL);
      m.panel(0,height+.204,1.202,width+.934,.044,0x514a3d);
      m.box(0,.1145-.187*.5,.36,width+.94,.187,.81,0xbfb3a0,S)
    }
  }
  m.at()
}

/* 10. LAKE STREET RAMP PAVILION (OSM 1175818241) */
function lakeRampPavilion(m,b,w,lod){
  const h=b[4],near=!lod,bronze=0x33302c;
  m.at().flat(b[6],b[3]+h,0x7c7872,10,3);
  course(m,b[6][0],b[3]+h-.24,b[3]+h+.12,.22,limestone,S);
  for(let i=0;i<b[6][0].length/2;i++){
    const wall=facade(m,b,w,i),L=wall.len,g=wall.level(L/2);
    face(m,0,L,wall.foot,g+.58,granite,GRANITE);
    for(const x of [.26,L-.26])blade(m,x,.52,wall.foot,h,.08,limestone,S);
    if(lod<2){
      face(m,.52,L-.52,h-.55,h,limestone,S);
      recess(m,.52,L-.52,g+.58,h-.55,near?.22:0,bronze,ENAMEL);
      glazing(m,.52,L-.52,g+.58,h-.55,near?-.22:.02,2,2,0xaac0ca,I);
      soffitGlow(m,.52,L-.52,h-.55,near?-.22:0,warmGlow)
    }else face(m,.52,L-.52,g+.58,h,limestone,S)
  }
  m.at()
}

function vintageSpirits(m,b,w,lod){
  const id=b[0],mw=finWall(id,SI,0x55657e),pn=0x1e2c42,pg=0xf2cf78,pw=0x5c3b28;
  const nb=(n,s,door,num='',bl)=>strip(id,mw,.38,[S1(n,s,pn,0x1c222b,pg,128|(door?64:8),{i:pg,n:num,dc:pw,bs:pw,bt:OAK,bl})]);
  block(m,b,w,lod,{wall:mw,crown:coping(cream,.30,.14),
    walls:[
      [6,nb('VINTAGE SPIRITS','AND GRILL',true,'529',['VINTAGE'])],
      [4,nb('VINTAGE BREWING','CRAFT BEER  BURGERS',true,'',['GRILL',pn,pg,R_])],
      [2,nb('529 UNIVERSITY','PATIO  TAPROOM',false)],
      [7,{bays:[bay(4.4,2.1,1.6,.95,{c:2,r:1,glass:0xbcc6cc})]}],
      [5,nb('VINTAGE','EST 1927',false)]
    ],extra:crowns([6,4],.16,.66,mw,cream)})
}
function eleanorBlock(m,b,w,lod){
  const id=b[0],bw=[B,0x52362d];
  block(m,b,w,lod,{h:4.35,base:bw,beltD:.20,crown:cornice(0xddd1ba,.54),
    upper:{wall:[B,0x88493b],n:2,sash:W,sill:limestone,lintel:0xd8cab0,bays:[bay(3.6,2.1,1.65,.75,{c:3,r:2}),bay(2.9,1.25,1.65,.75,{c:2,r:2})]},
    walls:[
      [11,strip(id,bw,.46,[
        S1('POKE IT UP','POKE BOWLS  SUSHI',0x165258,0x18666e,cream,3,{n:'540',bl:['POKE']}),
        S1("BILL'S KEY SHOP",'LOCKSMITH  EST 1948',0x1f3554,0x1f3554,0xf4d47c,0,{i:0xf4d47c,n:'536'}),
        S1('ELEANOR ESPRESSO','COFFEE  BAKERY',0x38251e,0x4c2d22,cream,69,{i:0xf5e2be,n:'548'})
      ])],
      [0,strip(id,bw,.52,[
        S1('THE ELEANOR','RESIDENCES',0x2b2523,0x2b2523,brass,48,{i:0xf0d8a8}),
        S1('UNIVERSITY TAILOR','ALTERATIONS',0x223b32,0x223b32,limestone,18),
        S1('CAMPUS CLEANERS','DRY CLEANING',0x2b3648,0x2b3648,limestone,20),
        S1('FRANCES ST CAFE','BREAKFAST',0x6e2a26,0x7e2f2a,cream,17)
      ])]
    ]})
}
function univ528Prow(m,b,w,lod){
  const id=b[0],mw=finWall(id,SI,0xe8e5dc);
  block(m,b,w,lod,{h:3.95,wall:mw,beltColor:charcoal,beltTile:ENAMEL,beltD:.16,crown:cornice(0x383c40,.42),
    upper:{wall:mw,n:1,sash:I,sill:charcoal,bays:[bay(2.8,1.35,1.25,.55,{c:2,r:1})]},
    walls:[
      [2,strip(id,mw,.32,[S1('GILMAN CORNER CAFE','COFFEE  SANDWICHES',0x1f493c,0x1f493c,brass,0,{n:'528',bl:['CAFE',0x1f493c,0xf2d488]})],0x3c4044)],
      [3,strip(id,mw,.36,[
        S1('UNIVERSITY BARBER','WALK INS WELCOME',0x242830,0x1f4c3d,cream,3,{n:'526'}),
        S1('CAMPUS ROASTERY','ESPRESSO',0x3b261e,0x2c2420,brass,4,{i:0xf5dba2})
      ],0x3c4044)]
    ]})
}
function univ522(m,b,w,lod){
  const id=b[0],mw=finWall(id,B,0xb79a75);
  block(m,b,w,lod,{h:4.20,wall:mw,crown:cornice(limestone,.44),
    upper:{wall:mw,n:1,sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.35,1.65,.85,{c:2,r:2})]},
    walls:[
      [4,strip(id,mw,.36,[S1('UNIVERSITY NOODLE','HOT POT  DUMPLINGS',0x7c2026,0x2a2424,0xc83a30,0,{i:0xf8ebd0,n:'522',bl:['NOODLE',0x7c2026,cream]})])],
      [1,strip(id,mw,.36,[S1('GILMAN PRINT','COPY  DESIGN',0x223852,0x223852,limestone,16)])]
    ]})
}
function gilmanPlaza(m,b,w,lod){
  const id=b[0],mw=finWall(id,B,0xb79a75);
  const ch=(n,s,bg,num)=>strip(id,mw,.32,[S1(n,s,bg,ink,brass,0,{n:num})]);
  block(m,b,w,lod,{h:4.45,wall:mw,beltD:.20,crown:cornice(limestone,.48),
    upper:{wall:mw,n:2,sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,2.15,1.65,.78,{c:3,r:2})]},
    walls:[
      [6,ch('GILMAN PLAZA','520 UNIV AVE',0x223648,'520')],
      [5,ch('MUSE STYLING','SALON',0x2e282d)],
      [3,ch('CAMPUS GRIND','ESPRESSO',0x3c2720)],
      [2,strip(id,mw,.46,[
        S1('GILMAN PLAZA','520 UNIVERSITY AVE',0x223648,0x223648,brass,48,{i:0xf5e8c8,n:'520'}),
        S1('MUSE STYLING','HAIR  STUDIO',0x2d282c,0x2d282c,brass,18,{i:0xf2d698}),
        S1('PLAZA MARKET','DELI  COFFEE',0x214a3b,0x214a3b,cream,21)
      ])]
    ]})
}
function chebaHut(m,b,w,lod){
  const id=b[0],bw=[B,0x48382e],hg=0x1b5236,hy=0xf2c64c;
  const end=(t,s,n,f=0)=>strip(id,bw,.36,[S1(t,s,hg,hg,cream,129|f,{i:hy,n,dc:hg,bl:['SUBS']})]);
  block(m,b,w,lod,{h:4.20,base:bw,crown:cornice(limestone,.44),
    upper:{wall:[B,0x8f4e3c],n:1,sash:W,sill:limestone,lintel:limestone,bays:[bay(3.1,1.45,1.55,.78,{c:2,r:2})]},
    walls:[
      [0,strip(id,bw,.48,[
        S1('CHEBA HUT','TOASTED SUBS',hg,hg,cream,195,{i:hy,n:'453'}),
        S1('TOASTED SUBS','FULL BAR  CRAFT BEER',0x243a2e,hg,hy,136),
        S1('GILMAN SUB SHOP','LATE NIGHT',hg,hg,cream,133,{i:hy})
      ])],
      [3,end('CHEBA HUT','TOASTED SUBS','453')],
      [1,end('CHEBA HUT','453 W GILMAN','',8)]
    ]})
}

/* 17. THE JAMES — 432 W Gorham / Univ Ave (OSM 422842901) */
function jamesSpanFrames(m,b,plan){
  const e=plan.walls.find(x=>x.index===7&&!x.ring);
  if(!e||m.buildingLod===2)return;
  m.at(e.x,b[3]+b[4],e.z,e.angle);
  for(const x of [6.2,16.1,28.6]){
    for(const u of [-2.3,2.3])for(const d of [.75,-3.1])m.box(x+u,-.35,d,.17,4.6,.17,ink,ENAMEL);
    for(const y of [-2.55,1.92]){
      for(const d of [.75,-3.1])m.box(x,y,d,4.77,.19,.19,ink,ENAMEL);
      for(const u of [-2.3,2.3])m.box(x+u,y,-1.17,.17,.17,3.7,ink,ENAMEL)
    }
    m.box(x,-2.62,.3,4.6,.12,1.1,ink,ENAMEL)
  }
}
function theJames(m,b,w,lod){
  const id=b[0],podiumH=5.20,black=0x232527,pw=[P,black];
  const cb=(n,s)=>strip(id,pw,.45,[S1(n,s,0x1c1e22,0x2e3236,brass)],0x2b2f33);
  const southUpper=[
    {h:6.4,wall:[P,0x3a3e42],strip:pw,bays:[bay(4.2,2.7),bay(2.6,1.1,1.7,.7,{c:1})],belt:black,beltDepth:.3},
    {wall:[B,0xa65a3e],strip:[P,0x33373b],pier:.16,margin:.4,bays:[bay(3.5,2.6,2,.55,{c:3}),bay(2.05,.95,1.6,.7,{c:1})],belt:black,beltDepth:.24},
    {h:6.2,wall:[P,0x55595d],strip:pw,bays:[bay(3.5,2.6,2,.55,{c:3}),bay(2.05,.95,1.6,.7,{c:1})]}
  ];
  const northUpper=[
    {h:6.4,wall:[P,0x3a3e42],strip:pw,bays:[bay(4.2,2.7),bay(2.6,1.1,1.7,.7,{c:1})]},
    {wall:[P,0xa9adae],strip:[P,0x5a5f64],bays:[bay(3.6,2.1),bay(2.3,.95,1.55,.86,{c:1}),{p:4,w:2.6,h:2.25,y:.1,c:2,balcony:{d:1.5,w:3.4,tint:0x9da2a4,rail:'glass'}}]}
  ];
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?3:e.index===7?0:(e.index===5||e.index===4)?1:e.index===2?2:(e.nz>.55||e.nz>.2&&Math.abs(e.nx)>.5?4:3),
    zones:[
      [{h:podiumH,wall:pw,draw:strip(id,pw,.55,[
        S1('THE JAMES','432 RESIDENCES',0x1b1d20,0x2e3236,brass,48,{i:0xf2d99a,n:'432'}),
        S1('GORHAM COFFEE','ESPRESSO BAR',0x1f3c34,0x2e3236,0xc9b48a,2),
        S1('CAMPUS FITNESS','STUDIO  WELLNESS',0x222a38,0x2e3236,0x7da4c4,4),
        S1('UNIVERSITY MARKET','GRAB AND GO',0x2a2422,0x2e3236,brass,0,{i:0xf6e6c2})
      ],0x2b2f33),belt:black,beltDepth:.5},...southUpper],
      [{h:podiumH,wall:pw,draw:cb('THE JAMES','UNIVERSITY AVE'),belt:black,beltDepth:.5},...southUpper],
      [{h:podiumH,wall:pw,draw:cb('GORHAM RETAIL','432 W GORHAM'),belt:black,beltDepth:.5},...southUpper],
      [{h:podiumH,type:'shop',wall:pw,unit:7.4,band:1.1,shops:[{sign:black},{sign:black}]},...northUpper],
      [{h:podiumH,type:'shop',wall:pw,unit:7.4,band:1.1,shops:[{sign:black},{sign:black},{sign:black}],belt:black,beltDepth:.5},...southUpper]
    ],
    crown:{type:'eave',tint:black,d:.7},plant:0x46494c,extra:jamesSpanFrames
  })
}

/* 18. THE CROSSING — 1127 University Ave (OSM 159531184) */
function theCrossing(m,b,w,lod){
  const id=b[0],sb=[S,0xd4c8b0];
  const entry=strip(id,sb,.48,[S1('THE CROSSING','1127 UNIVERSITY AVE',0x2b3e4c,0x2b3e4c,limestone,48,{n:'1127'})],limestone);
  block(m,b,w,lod,{h:3.90,base:sb,beltD:.20,z0:{n:1,bays:[bay(4.0,2.1,2.0,.75,{c:2,r:2,glass:0xbcc8ce})]},crown:cornice(limestone,.46),
    upper:{wall:[B,0x945943],n:2,sash:W,sill:limestone,lintel:limestone,bays:[bay(3.6,1.65,1.85,.72,{c:2,r:2,arch:limestone}),bay(2.8,1.15,1.75,.78,{c:1,r:2})]},
    walls:[[3,entry],[7,entry]]})
}

/* 19. ST. FRANCIS HOUSE — 1001 University Ave (OSM 153640715) */
function stFrancisHouse(m,b,w,lod){
  const id=b[0],brick=[B,0x854336],trim=0xd8ccb4,h=b[4];
  const drawChapelFront=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,g=level(L/2),cx=L/2;
    for(const x of [.30,L-.30])blade(m,x,.55,foot,top,.18,trim,S);
    if(e.index===6){
      const back=near?-.36:0;
      face(m,0,cx-.90,foot,top,brick[1],B);
      face(m,cx+.90,L,foot,top,brick[1],B);
      face(m,cx-.90,cx+.90,g+2.50,top,brick[1],B);
      face(m,0,cx-.90,foot,g+.62,trim,S,.03);
      face(m,cx+.90,L,foot,g+.62,trim,S,.03);
      entrance(m,'St. Francis House',cx,g,back);
      recess(m,cx-.90,cx+.90,g,g+2.50,-back,trim,S);
      doors(m,cx,g,back,1,0x4c2d20,0xe6e4da);
      if(m.buildingLod<2){
        glazing(m,cx-.85,cx+.85,g+3.95,top-1.25,.04,2,3,0xb6c8d2,W);
        belt(m,cx-.95,cx+.95,g+3.82,g+3.95,.12,trim,S);
        fasciaSign(m,cx-1.95,cx+1.95,g+2.76,g+3.46,0x2e2926,cream,'ST FRANCIS HOUSE','1001 UNIV AVE',trim,false,{building:id,wall:e.index})
      }
    }else{
      const n=3,span=(L-1.8)/n,wy0=g+1.25,wy1=top-1.45;
      face(m,0,L,foot,g+.62,trim,S,.03);
      face(m,0,L,g+.62,wy0,brick[1],B);
      face(m,0,L,wy1,top,brick[1],B);
      let cursor=0;
      for(let i=0;i<n;i++){
        const x=.9+span*(i+.5),wl=x-.68,wr=x+.68;
        face(m,cursor,wl,wy0,wy1,brick[1],B);
        recess(m,wl,wr,wy0,wy1,near?.18:0,trim,S);
        glazing(m,wl,wr,wy0,wy1,near?-.18:.03,2,3,0xc0d0d8,W);
        soffitGlow(m,wl,wr,wy1,near?-.18:0,amberGlow);
        if(near)belt(m,wl-.08,wr+.08,wy0-.11,wy0,.12,trim,S);
        cursor=wr
      }
      face(m,cursor,L,wy0,wy1,brick[1],B)
    }
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&(e.index===6||e.index===0)?1:0,
    zones:[
      [{h,wall:brick,n:2,sash:W,sill:trim,bays:[bay(3.4,1.35,1.8,.85,{c:2,r:2,arch:trim})]}],
      [{h,wall:brick,draw:drawChapelFront}]
    ],
    crown:{type:'coping',tint:trim,h:.34,d:.14,tile:S},
    extra(m,b,plan,lod){
      if(lod===2)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===6);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      const w=e.len,c=w/2,rise=2.25;
      m.tri([0,h,.04],[w,h,.04],[c,h+rise,.04],brick[1],B);
      m.tri([w,h,-.35],[0,h,-.35],[c,h+rise,-.35],shade(brick[1],.8),B);
      for(const s of [-1,1])m.tube([c+s*(w/2+.08),h-.04,-.12],[c,h+rise+.10,-.12],.18,.18,trim,5,S)
    }
  })
}

const streetWrap=fn=>(m,b,w,lod)=>{
  const start=m.tile.length;
  fn(m,b,w,lod);
  if(lod===1)(m.street||=[]).push([start,m.tile.length])
};

export const universityAveModels=new Map([
  [153063317,university1401],[102376944,varsityApartments],[1428213579,univ650],[102376950,univ636Liquid],
  [875584141,estacionInka],[875584140,univ612],[875584139,a8China],
  [875584138,univ604],[875584137,wandosBar],[103242254,flunoCenter],
  [1175818241,lakeRampPavilion],[102744374,vintageSpirits],[102291502,eleanorBlock],
  [682541526,univ528Prow],[682541525,univ522],[102381301,gilmanPlaza],
  [102381303,chebaHut],[422842901,theJames],[159531184,theCrossing],[153640715,stFrancisHouse]
].map(([id,fn])=>[id,streetWrap(fn)]));

export const UNIVERSITY_AVE_IDS=[...universityAveModels.keys(),153063316];
