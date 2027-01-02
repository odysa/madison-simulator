/** State Street 500 Block Photorealism Overhaul (N Frances St to W Gilman St, x = 346..545).
 * Part of odysa/madverse#591 (Chunk 3): upgrades every building parcel on the 500 block
 * to the State Street Brats architectural & night-lighting quality bar using existing
 * Batch material tiles for 100% WebGPU + WebGL 2 parity and clean LOD 0-2 falloff. */
import {shade} from './mesh.js';
import {streetBuilding,entrance,lettering,address,course,bladeSign,signLamps,MIN_AWNING_CLEARANCE} from './street-kit.js';
import {facade,face,blade,belt,glazing,recess,doors,shelf,threshold} from './landmark-corridor-kit.js';
import {streetWindow} from './street-displays.js';
import {finishes,paint} from './street-finishes.js';
import {
  STREET_BRICK as B,CUT_STONE as S,GRANITE as G,ENAMEL,GLASS,
  IRON_SASH as I,PAINTED_SASH as W,BRONZE,OAK,MILK_GLASS,
  PANELS as P,SIDING as SI,DENTIL
} from './landmark-surfaces.js';

const WALL_TILES={brick:B,fieldstone:9,stone:S,concrete:S,panel:P,stucco:SI,clapboard:SI,shingle:SI};
const bay=(p,w,h=1.55,y=.86,o)=>({p,w,h,y,...o});

// Shared palette
const ink=0x212326,charcoal=0x303338,cream=0xf5eee0,ivory=0xf7f2e6,
  limestone=0xd8ccb2,warmStone=0xe3d8be,stone=0xc9bc9f,granite=0x3a3d40,
  oak=0x7c5032,darkWood=0x3e271c,brass=0xc89a50;
const warmGlow=0xffe0a0,amberGlow=0xffc66e,coolGlow=0xe8f3ff,
  neonRed=0xff3b30,neonCyan=0x48e5e8,neonGold=0xffd25a,neonPurple=0xc45cff,neonGreen=0x5ce87a;

// Preserve exact surveyed upper-wall material & tint for buildings registered in street-finishes.js.
const finWall=(id,tile,tint)=>{
  const seen=finishes.get(id);
  return seen?[WALL_TILES[seen.wall],paint(id,seen.wall,seen.color)]:[tile,tint]
};

const spanGrade=(level,l,r)=>Math.max(level(l),level((l+r)/2),level(r));

// Mixed letters + digits helper (reuses capitals + address strokes).
function mixedText(m,text,cx,cy,z,maxW,h,tint){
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

/* ============================================================================
 * SHARED BRATS-GRADE ARCHITECTURAL & NIGHT-GLOW BUILDING BLOCKS
 * ============================================================================ */

// Projecting vertical illuminated tavern / shop blade sign (Brats quality bar).
// Uses MILK_GLASS (-7) for automatic glowing night presence on both WebGPU & WebGL 2.
export function verticalBlade(m,x,y0,y1,housingTint,faceTint,inkTint,text,opts={}){
  const lod=m.buildingLod;
  const w=opts.thick??.18,d=opts.depth??.78,proj=opts.proj??.52,h=y1-y0,mid=(y0+y1)/2;
  if(h<1.0)return;
  if(lod===2){
    if(opts.far)m.box(x,mid,proj,w,h,d,housingTint,ENAMEL);
    return
  }
  const border=opts.border??null,glow=opts.glow!==false;
  // Wrought-iron top and bottom mounting arms anchored to the wall.
  for(const y of [y0+.26,y1-.26])m.box(x,y,proj-.04,.055,.055,proj*1.85,ink,ENAMEL);
  m.box(x,mid,proj,w,h,d,housingTint,ENAMEL);
  // Optional glowing neon edge tube along the outer nose of the blade.
  if(!lod&&border){
    m.box(x,mid,proj+d/2+.022,.05,h-.12,.04,border,MILK_GLASS);
    for(const y of [y0+.04,y1-.04])m.box(x,y,proj,.05,.04,d+.04,border,MILK_GLASS)
  }
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,proj);
  const chars=[...text.toUpperCase().replace(/[^A-Z0-9]/g,'')];
  const pad=.24,span=Math.max(.4,h-2*pad);
  const step=chars.length>1?span/(chars.length-1):0;
  const chH=Math.min(opts.charH??.34,chars.length>1?step*.84:.36);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    m.panel(0,mid,w/2+.008,d-.10,h-.12,faceTint,glow?MILK_GLASS:ENAMEL);
    if(!lod&&border){
      for(const sy of [y0+.08,y1-.08])m.panel(0,sy,w/2+.014,d-.10,.035,border,MILK_GLASS)
    }
    chars.forEach((ch,i)=>{
      const cy=chars.length>1?y1-pad-i*step:mid;
      if(/\d/.test(ch))address(m,ch,0,cy,w/2+.02,chH,inkTint);
      else lettering(m,ch,0,cy,w/2+.02,d-.18,chH,inkTint)
    })
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}

// Glowing neon window accent (MILK_GLASS border tubes + glowing core + optional label).
function neonWindowSign(m,cx,cy,z,w,h,tubeTint,text='',textTint=ivory,bgTint=0x16171a){
  if(m.buildingLod||w<.55||h<.24)return;
  const t=.026;
  m.panel(cx,cy,z,w,h,bgTint,ENAMEL);
  // Four glowing neon perimeter tubes.
  m.panel(cx,cy+h/2-t/2,z+.012,w,t,tubeTint,MILK_GLASS);
  m.panel(cx,cy-h/2+t/2,z+.012,w,t,tubeTint,MILK_GLASS);
  m.panel(cx-w/2+t/2,cy,z+.012,t,h,tubeTint,MILK_GLASS);
  m.panel(cx+w/2-t/2,cy,z+.012,t,h,tubeTint,MILK_GLASS);
  if(text){
    m.panel(cx,cy,z+.006,w-.08,h-.08,shade(tubeTint,.58),MILK_GLASS);
    mixedText(m,text,cx,cy,z+.02,w-.12,Math.min(h*.54,.19),textTint)
  }
}

// Warm glowing hanging lantern (Asian dining / cantina / bistro windows).
function hangingLantern(m,x,y,z,topY,tint=0xe03224,capTint=0x261d19){
  if(m.buildingLod)return;
  const r=.13,h=.26;
  if(topY>y+h/2)m.cyl(x,(topY+y+h/2)/2,z,.009,topY-(y+h/2),capTint,4,.009,ENAMEL);
  m.cyl(x,y,z,r,h,tint,8,r,MILK_GLASS);
  m.cyl(x,y+h/2+.018,z,r*.62,.036,capTint,8,r*.62,ENAMEL);
  m.cyl(x,y-h/2-.018,z,r*.62,.036,capTint,8,r*.62,ENAMEL);
  m.cyl(x,y-h/2-.07,z,.016,.09,0xe6b54a,5,.012,MILK_GLASS)
}

// Backlit / gooseneck-lit architectural fascia sign cabinet.
// Supports two high-contrast day+night modes:
//   - glow=false (default for dark signs): matte ENAMEL face + bright glowing MILK_GLASS neon top/bottom rails + bright ivory/gold lettering (ultra-crisp day & night!)
//   - glow=true (bright lightbox): bright MILK_GLASS face + dark high-contrast ink lettering!
function fasciaCabinet(m,l,r,bot,top,bg,inkTint,text,opts={}){
  const w=r-l,h=top-bot,cx=(l+r)/2,cy=(bot+top)/2;
  if(w<1.0||h<.36)return {signBottom:bot,signTop:top};
  const frame=opts.frame??ink,glow=!!opts.glow,strip=opts.strip??null,sub=opts.sub??'';
  belt(m,l,r,bot,top,.14,frame,ENAMEL);
  if(m.buildingLod<2){
    const faceMat=glow?MILK_GLASS:ENAMEL;
    m.panel(cx,cy,.152,w-.12,h-.12,bg,faceMat);
    if(strip){
      m.panel(cx,bot+.05,.162,w-.10,.042,strip,MILK_GLASS);
      m.panel(cx,top-.05,.162,w-.10,.042,strip,MILK_GLASS)
    }
    if(text){
      const lh=Math.min(sub?h*.34:h*.46,opts.maxH??.36);
      mixedText(m,text,cx,sub?cy+h*.15:cy,.175,(w-.44)*.88,lh,inkTint);
      if(sub)mixedText(m,sub,cx,cy-h*.24,.175,(w-.50)*.82,Math.min(h*.18,.14),opts.subInk??shade(inkTint,.92))
    }
  }
  const lhEff=Math.min(sub?h*.34:h*.46,opts.maxH??.36);
  return {signBottom:bot,signTop:top,textBottom:cy-lhEff*.62,textTop:cy+lhEff*.62}
}

// Striped commercial fabric awning enforcing strict >= 2.65 m pedestrian clearance
// and zero fascia sign overlap, registering every awning with m.awnings for CI audit.
function streetAwning(m,l,r,yWant,c1,c2,opts={}){
  if(r-l<1.05)return null;
  const depth=opts.depth??.88,drop=opts.drop??.36,hem=opts.hem??.18,
    grade=opts.grade??0,signBottom=opts.signBottom??null;
  const minMount=grade+MIN_AWNING_CLEARANCE+drop+hem;
  const maxMount=signBottom!=null?signBottom-.05:Infinity;
  const mount=Math.max(yWant,minMount);
  if(mount>maxMount)return null;
  if(m.awnings&&opts.id){
    const [wx,,wz]=m.point((l+r)/2,0,0);
    m.awnings.push({
      id:opts.id,name:opts.name||'',grade,
      signBottom,signTop:opts.signTop??null,beltBottom:opts.beltBottom??null,
      x:wx,z:wz,awningTop:mount,awningBottom:mount-drop-hem
    })
  }
  const at=(x,k)=>[x,mount-drop*k,.04+(depth-.04)*k];
  const striped=c2&&c2!==c1&&m.buildingLod<2;
  const n=striped?Math.max(4,Math.min(16,Math.round((r-l)/.34))):1;
  for(let i=0;i<n;i++){
    const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,col=i%2&&c2?c2:c1;
    m.quad(at(a,1),at(b,1),at(b,0),at(a,0),col,ENAMEL);
    if(!opts.text)face(m,a,b,mount-drop-hem,mount-drop,shade(col,.92),ENAMEL,depth)
  }
  if(opts.text){
    face(m,l,r,mount-drop-hem,mount-drop,c1,ENAMEL,depth);
    mixedText(m,opts.text,(l+r)/2,mount-drop-hem/2,depth+.025,(r-l)*.84,.13,opts.ink??cream)
  }
  if(!m.buildingLod){
    for(const [x,s] of [[l,1],[r,-1]]){
      const p=at(x,0),q=at(x,1),c=[x,mount-drop,.04];
      if(s>0)m.tri(c,q,p,shade(c1,.82),ENAMEL);else m.tri(q,c,p,shade(c1,.82),ENAMEL)
    }
    // Scalloped hem triangles or crisp lower trim bar.
    if(opts.scallop){
      const sc=Math.min(18,Math.max(4,Math.round((r-l)/.32)));
      for(let k=0;k<sc;k++){
        const a=l+(r-l)*k/sc,b=l+(r-l)*(k+1)/sc,col=k%2&&c2?c2:c1;
        m.tri([a,mount-drop-hem,depth+.005],[(a+b)/2,mount-drop-hem-.06,depth+.005],[b,mount-drop-hem,depth+.005],shade(col,.9),ENAMEL)
      }
    }
    // Subtle dark soffit underside.
    shelf(m,l,r,mount-drop+.01,.04,depth,shade(c1,.42),false,ENAMEL)
  }
  return {top:mount,bottom:mount-drop-hem}
}

// 3D curved/arched fabric awning (signature red upper awnings on 500-502 State St!).
function archedAwning(m,cx,yBase,w,rise,depth,tint,trimTint=cream){
  const lod=m.buildingLod;
  if(lod===2)return;
  const segs=lod?6:10,rx=w/2;
  const pt=(t,z)=>[cx+Math.cos(t)*rx,yBase+Math.sin(t)*rise,z];
  for(let i=0;i<segs;i++){
    const a=Math.PI*i/segs,b=Math.PI*(i+1)/segs;
    // Barrel canopy shell sloping slightly down toward front edge.
    const f0=[cx+Math.cos(a)*rx,yBase+Math.sin(a)*rise*.84,depth];
    const f1=[cx+Math.cos(b)*rx,yBase+Math.sin(b)*rise*.84,depth];
    m.quad(f0,f1,pt(b,.03),pt(a,.03),i%2?shade(tint,.96):tint,ENAMEL);
    // Front arched rim valance & recessed shadow tympanum.
    const in0=[cx+Math.cos(a)*(rx-.12),yBase+Math.sin(a)*(rise*.84-.12),depth];
    const in1=[cx+Math.cos(b)*(rx-.12),yBase+Math.sin(b)*(rise*.84-.12),depth];
    m.quad(in0,f0,f1,in1,shade(tint,.88),ENAMEL);
    if(!lod)m.tri([cx,yBase,depth-.04],in1,in0,shade(tint,.42),ENAMEL)
  }
  if(!lod&&trimTint){
    face(m,cx-rx,cx+rx,yBase-.09,yBase,tint,ENAMEL,depth);
    m.panel(cx,yBase-.095,depth+.008,w,.026,trimTint,ENAMEL)
  }
}

// Recessed illuminated double-door storefront entry with glowing soffit & transom.
function litEntrance(m,wall,u,head,frameColor,name,num,opts={}){
  const g=wall.level(u),near=!m.buildingLod,d=near?-(opts.depth??.44):0;
  const half=opts.half??.98,l=u-half,r=u+half;
  entrance(m,name,u,g,d);
  face(m,l,r,wall.foot,g+.02,opts.stepTint??stone,S);
  recess(m,l,r,g,head,-d,frameColor,ENAMEL);
  if(near)threshold(m,wall.level,l,r,d,.32,g);
  doors(m,u,g,d,1,frameColor,opts.doorGlass??0xf5f6ed);
  // Warm recessed entry soffit light panel (visible night glow in doorway!).
  if(near){
    shelf(m,l+.18,r-.18,head-.018,d+.04,-.06,opts.soffitGlow??warmGlow,false,MILK_GLASS)
  }
  if(head>g+2.42){
    const transBg=opts.transomBg??0x1c1e22,transInk=opts.transomInk??cream;
    face(m,l,r,g+2.36,head,transBg,ENAMEL,d+.04);
    if(opts.transomGlow&&m.buildingLod<2){
      m.panel(u,(g+2.36+head)/2,d+.052,(r-l)-.16,Math.max(.14,head-g-2.46),opts.transomGlow,MILK_GLASS)
    }
    if(opts.transomText&&m.buildingLod<2){
      mixedText(m,opts.transomText,u,(g+2.36+head)/2,d+.068,1.72,Math.min(.2,(head-g-2.38)*.5),transInk)
    }
  }
  for(const x of [l,r])blade(m,x,.085,wall.foot,head,.08,frameColor,ENAMEL,d);
  if(near&&num)address(m,num,u,g+2.26,d+.08,.12,cream)
}

// Interior window trim inside display recess: warm ceiling cove + sill + pendants/lanterns.
function bayInterior(m,l,r,sill,top,opts={}){
  const w=r-l,h=top-sill;
  if(m.buildingLod||w<.95||h<1.2)return;
  const cx=(l+r)/2,span=w-.12,coveTint=opts.cove??warmGlow;
  m.panel(cx,top-.068,-.32,span*.88,.045,coveTint,MILK_GLASS);
  belt(m,cx-span/2,cx+span/2,sill,sill+.045,-.22,opts.sillTint??oak,opts.sillTile??OAK,-.42);
  if(h>1.95&&opts.transom!==false)m.box(cx,top-.46,-.39,span,.04,.05,opts.frame??ink,ENAMEL);
  if(opts.lanterns){
    const n=Math.max(1,Math.min(3,Math.floor(span/1.15)));
    for(let i=0;i<n;i++){
      const u=cx+(i-(n-1)/2)*(span/n);
      hangingLantern(m,u,top-.68,-.26,top-.05,opts.lanternTint??0xe83a28)
    }
  }else if(opts.pendants){
    const n=Math.max(1,Math.min(3,Math.floor(span/1.25)));
    for(let i=0;i<n;i++){
      const u=cx+(i-(n-1)/2)*(span/n),ly=top-.56;
      m.cyl(u,(top+ly)/2,-.28,.008,top-ly,ink,4,.008,ENAMEL);
      m.cyl(u,ly,-.28,.105,.09,opts.shadeTint??brass,8,.04,ENAMEL);
      m.cyl(u,ly-.048,-.28,.078,.02,warmGlow,8,.078,MILK_GLASS)
    }
  }
}

// Generic reusable high-detail ground-floor retail strip renderer.
function drawRetailRow(m,e,top,level,foot,bId,cfg){
  const L=e.len,near=!m.buildingLod,lod=m.buildingLod,back=near?-.44:0;
  const wall={len:L,level,foot};
  const [wallTile,wallTint]=cfg.wall,pierW=cfg.pierW??.36,pierTint=cfg.pierTint??wallTint;
  const shops=cfg.shops,count=shops.length;
  const weights=shops.map(s=>s.weight??1),totalW=weights.reduce((a,b)=>a+b,0);
  const avail=L-pierW*(count+1);
  let cursor=0;
  const spans=[];
  for(let i=0;i<count;i++){
    const px=cursor+pierW/2;
    blade(m,px,pierW,foot,top,.13,pierTint,cfg.pierTile??wallTile);
    if(near)blade(m,px,pierW+.04,foot,level(px)+.52,.16,cfg.plinthTint??granite,G);
    const l=cursor+pierW,w=avail*weights[i]/totalW,r=l+w;
    spans.push([l,r,shops[i]]);
    cursor=r
  }
  blade(m,L-pierW/2,pierW,foot,top,.13,pierTint,cfg.pierTile??wallTile);
  if(near)blade(m,L-pierW/2,pierW+.04,foot,level(L-pierW/2)+.52,.16,cfg.plinthTint??granite,G);

  const beltH=cfg.beltH??.20,fasciaTop=top-beltH;
  for(let i=0;i<spans.length;i++){
    const [l,r,s]=spans[i],w=r-l,cx=(l+r)/2;
    const gMax=spanGrade(level,l,r),gMid=level(cx);
    const signH=s.signH??.74;
    const signBot=Math.max(gMax+2.76,fasciaTop-signH);
    const doorHead=signBot;
    const frame=s.frame??ink,sillH=s.sillH??.44;

    // Optional recessed entrance door.
    let windowSpans=[[l,r]];
    if(s.door!==false&&w>=3.2){
      const dFrac=s.doorAt??(i%2?.72:.28);
      const u=Math.max(l+1.06,Math.min(r-1.06,l+w*dFrac));
      const dl=u-.98,dr=u+.98;
      litEntrance(m,wall,u,doorHead,frame,s.name,s.num,{
        transomText:s.transomText??'',transomBg:s.transomBg??s.signBg??ink,
        transomInk:s.transomInk??s.ink??cream,transomGlow:s.transomGlow??null,
        soffitGlow:s.soffitGlow??warmGlow
      });
      windowSpans=[];
      if(dl-l>.4)windowSpans.push([l,dl]);
      if(r-dr>.4)windowSpans.push([dr,r])
    }

    // Glazed shop windows with interior trim & optional neon/lanterns.
    for(let wi=0;wi<windowSpans.length;wi++){
      const [wl,wr]=windowSpans[wi],wg=level((wl+wr)/2),sill=wg+sillH;
      face(m,wl,wr,foot,sill,s.baseTint??granite,s.baseTile??G,.04);
      if(near)belt(m,wl,wr,sill-.06,sill,.09,s.sillCap??stone,S);
      recess(m,wl,wr,sill,doorHead,-back,frame,ENAMEL);
      glazing(m,wl,wr,sill,doorHead,back,Math.max(1,Math.round((wr-wl)/1.35)),1,s.glass??0xc8d4d8,s.sash??I);
      bayInterior(m,wl,wr,sill,doorHead,{
        cove:s.cove??warmGlow,sillTint:s.interiorSill??oak,frame,
        lanterns:s.lanterns,lanternTint:s.lanternTint,pendants:s.pendants,shadeTint:s.shadeTint
      });
      if(s.customWindow)s.customWindow(m,wl,wr,sill,doorHead,wi);
      if(s.neon&&wi===0&&wr-wl>1.35){
        const nx=(wl+wr)/2,ny=doorHead-.72;
        neonWindowSign(m,nx,ny,back+.06,Math.min(1.25,(wr-wl)*.62),.38,s.neon.color,s.neon.text,s.neon.ink??ivory)
      }
    }

    // Fascia sign cabinet (dark ENAMEL + glowing neon rails by default; bright MILK_GLASS when s.glow===true).
    const cab=fasciaCabinet(m,l-.02,r+.02,signBot,fasciaTop,s.signBg??ink,s.ink??cream,s.name,{
      frame:s.signFrame??frame,glow:!!s.glow,strip:s.strip??null,sub:s.sub??'',subInk:s.subInk
    });

    // Awning strictly below sign and above MIN_AWNING_CLEARANCE.
    if(s.awning){
      const awY=signBot-.05;
      streetAwning(m,l+.04,r-.04,awY,s.awning[0],s.awning[1]??s.awning[0],{
        id:bId,name:s.name,grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
        depth:s.awDepth??.88,drop:s.awDrop??.34,hem:s.awHem??.18,scallop:!!s.scallop
      })
    }

    if(near&&s.lamps!==false&&w>2.8)signLamps(m,l+.35,r-.35,fasciaTop-.02);

    // Projecting vertical or horizontal illuminated blade sign.
    if(s.vBlade&&lod<2){
      const vb=s.vBlade;
      const bx=vb.at==='right'?r-.06:l+.06;
      const by0=Math.max(gMax+3.12,vb.y0??signBot-.05);
      const by1=vb.y1??(by0+(vb.h??2.55));
      verticalBlade(m,bx,by0,by1,vb.housing??s.signBg??ink,vb.face??s.signBg??ink,vb.ink??s.ink??cream,vb.text??s.name,{
        border:vb.border??null,glow:vb.glow!==false,far:!!vb.far,depth:vb.depth??.72,thick:vb.thick??.16
      })
    }else if(s.blade&&lod<2){
      const bl=s.blade,bx=bl.at==='right'?r-.08:l+.08;
      bladeSign(m,bx,Math.max(gMax+3.25,fasciaTop-.22),bl.bg??s.signBg??ink,bl.ink??s.ink??cream,bl.text??s.name,bl.glow!==false)
    }
  }
}

/* ============================================================================
 * 1. 500–502 STATE ST (OSM 868538168) — HERO LANDMARK AT GILMAN CORNER!
 *    Grand cream-limestone Neoclassical corner building (panoramax-west-gilman):
 *    - Tall arched 2nd-floor central corner window with carved stone voussoirs
 *    - Signature RED arched awnings over upper 2nd-floor windows
 *    - Cobalt-blue striped ground awnings + chamfered TEAMOJI / 500 STATE ST entry
 *    - Fluted limestone pilasters, corner quoins, dentil entablature & corner pediment
 *    - Projecting vertical illuminated TEAMOJI blade sign at the State/Gilman corner
 * ============================================================================ */
function gilmanCorner500(m,b,w,lod){
  const podH=4.38,h=b[4],near=!lod,back=near?-.44:0;
  const creamStone=0xe5dac0,trimStone=0xd3c5a6,deepBlue=0x1b4286,cobalt=0x2355ab,
    awningRed=0xb8262a,darkFrame=0x1c222e;

  // Helper to draw Neoclassical upper limestone zone with punched arched/headed windows + RED arched awnings.
  const drawUpperLimestone=(m,e,y1,level,foot,isCorner=false,bayCount=null)=>{
    const L=e.len,y0=podH;
    const n=isCorner?1:(bayCount??Math.max(1,Math.round(L/3.4)));
    // Punch real recessed window openings (never cover glazing with a full-width z=0 wall!).
    let lastX=0;
    for(let i=0;i<n;i++){
      const cx=L*(i+.5)/n;
      const winW=isCorner?Math.min(2.15,L-1.15):Math.min(1.65,(L/n)-.95);
      const wl=cx-winW/2,wr=cx+winW/2;
      const wy0=y0+.58,wy1=isCorner?y1-1.35:y1-1.12;
      if(wy1-wy0<.8||winW<.6)continue;
      face(m,lastX,wl,y0,y1,creamStone,S);
      face(m,wl,wr,y0,wy0,creamStone,S);
      face(m,wl,wr,wy1,y1,creamStone,S);
      lastX=wr;
      const rd=near?.22:0;
      recess(m,wl,wr,wy0,wy1,rd,trimStone,S);
      glazing(m,wl,wr,wy0,wy1,-rd,isCorner?3:2,2,0xc4d0d6,I);
      if(near){
        // Warm interior upper glow strip + stone sill & lintel.
        m.panel(cx,wy1-.12,-rd+.03,winW-.16,.07,warmGlow,MILK_GLASS);
        belt(m,wl-.14,wr+.14,wy0-.12,wy0,.14,warmStone,S);
        if(!isCorner)belt(m,wl-.16,wr+.16,wy1,wy1+.18,.12,warmStone,S)
      }
      // Tall arched lunette head on the central 2nd-floor corner window (and signature red arched awnings!).
      if(isCorner&&lod<2){
        const r=winW/2,ay=wy1-.02,segs=near?12:6;
        const pt=(a,k,dz)=>[cx+Math.cos(a)*r*k,ay+Math.sin(a)*r*k,dz];
        for(let k=0;k<segs;k++){
          const a0=Math.PI*k/segs,a1=Math.PI*(k+1)/segs;
          m.tri([cx,ay,.03],pt(a0,1,.03),pt(a1,1,.03),0x2f3e47,I);
          m.quad(pt(a0,1,.07),pt(a0,1.22,.07),pt(a1,1.22,.07),pt(a1,1,.07),k%2?warmStone:trimStone,S)
        }
        // Carved limestone keystone at apex of the corner arch.
        if(near)m.box(cx,ay+r*1.16,.11,.24,.34,.14,warmStone,S);
        // Signature RED arched awning over the hero corner arched window!
        archedAwning(m,cx,wy1-.18,winW+.32,.66,.78,awningRed,ivory)
      }else if(lod<2&&winW>.85){
        // Signature RED arched awnings over the upper 2nd-floor windows!
        archedAwning(m,cx,wy1-.12,winW+.26,.46,.68,awningRed,ivory)
      }
    }
    face(m,lastX,L,y0,y1,creamStone,S);
    // Fluted Neoclassical pilasters at ends and between bays.
    for(let i=0;i<=n;i++){
      const px=i===0?.24:i===n?L-.24:L*i/n;
      blade(m,px,.44,y0,y1,.11,trimStone,S);
      if(near){
        belt(m,px-.28,px+.28,y1-.55,y1-.36,.17,warmStone,S);
        belt(m,px-.28,px+.28,y0+.02,y0+.22,.16,warmStone,S)
      }
    }
    // Neoclassical entablature frieze & dentil band.
    if(near){
      belt(m,0,L,y1-.44,y1-.26,.14,trimStone,S);
      m.panel(L/2,y1-.54,.12,L,.22,warmStone,DENTIL,Math.max(4,Math.round(L/.48)))
    }
    // Raised corner parapet pediment crowning the chamfered Gilman corner!
    if(isCorner&&lod<2){
      const c=L/2;
      face(m,.2,L-.2,y1-.02,y1+.76,creamStone,S,.08);
      m.tri([c-1.55,y1+.74,.12],[c+1.55,y1+.74,.12],[c,y1+1.52,.12],warmStone,S);
      belt(m,.14,L-.14,y1+.68,y1+.84,.22,warmStone,S);
      if(near)mixedText(m,'500 STATE',c,y1+.38,.14,2.6,.22,deepBlue)
    }
  };

  // Edge 1 (len = 4.49 m): Chamfered State & Gilman Corner Entrance!
  const drawCornerGround=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},gMax=spanGrade(level,0,L);
    const signBot=3.48,fasciaTop=top-.20;
    for(const px of [.24,L-.24])blade(m,px,.48,foot,top,.15,creamStone,S);
    litEntrance(m,wall,L/2,signBot,darkFrame,'Teamoji','500',{
      transomText:'500 STATE ST',transomBg:deepBlue,transomInk:ivory,soffitGlow:warmGlow
    });
    for(const [l,r] of [[.48,L/2-.98],[L/2+.98,L-.48]]){
      if(r-l<.24)continue;
      const g=level((l+r)/2),sill=g+.42;
      face(m,l,r,foot,sill,trimStone,S,.04);
      recess(m,l,r,sill,signBot,-back,darkFrame,ENAMEL);
      glazing(m,l,r,sill,signBot,back,1,1,0xc6d4dc,I)
    }
    const cab=fasciaCabinet(m,.04,L-.04,signBot,fasciaTop,deepBlue,ivory,'TEAMOJI',{
      frame:darkFrame,glow:false,strip:0x58a6ff,sub:'500 STATE ST',subInk:warmGlow
    });
    streetAwning(m,.32,L-.32,signBot-.05,cobalt,ivory,{
      id:b[0],name:'Teamoji',grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
      depth:.92,drop:.34,hem:.18,scallop:true
    });
    // Hero projecting vertical illuminated TEAMOJI corner blade!
    verticalBlade(m,L-.12,3.45,6.45,darkFrame,cobalt,0x0f1c38,'TEAMOJI',{
      border:0x66b8ff,glow:true,far:true,depth:.82,thick:.18
    })
  };

  // Edge 2 (len = 4.00 m): State Street west return beside Tjikko Market (506).
  const drawStateReturn=(m,e,top,level,foot)=>{
    const L=e.len,gMax=spanGrade(level,0,L),signBot=3.48,fasciaTop=top-.20;
    for(const px of [.22,L-.22])blade(m,px,.44,foot,top,.14,creamStone,S);
    const l=.44,r=L-.44,g=level(L/2),sill=g+.42;
    face(m,l,r,foot,sill,trimStone,S,.04);
    recess(m,l,r,sill,signBot,-back,darkFrame,ENAMEL);
    glazing(m,l,r,sill,signBot,back,2,1,0xc6d4dc,I);
    bayInterior(m,l,r,sill,signBot,{cove:warmGlow,pendants:true,shadeTint:brass});
    neonWindowSign(m,L/2,signBot-.76,back+.06,1.35,.36,neonCyan,'BOBA TEA',ivory);
    const cab=fasciaCabinet(m,.04,L-.04,signBot,fasciaTop,deepBlue,ivory,'TEAMOJI',{
      frame:darkFrame,glow:false,strip:0x58a6ff
    });
    streetAwning(m,l,r,signBot-.05,cobalt,ivory,{
      id:b[0],name:'Teamoji',grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
      depth:.88,drop:.34,hem:.18,scallop:true
    })
  };

  // Edge 0 (len = 16.90 m): Grand W Gilman St limestone retail arcade (3 bays, cobalt awnings).
  const drawGilmanFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[S,creamStone],pierW:.46,pierTint:creamStone,pierTile:S,plinthTint:trimStone,beltH:.20,
      shops:[
        {name:'TEAMOJI',sub:'BUBBLE TEA',signBg:deepBlue,ink:ivory,frame:darkFrame,strip:0x58a6ff,
          awning:[cobalt,ivory],scallop:true,pendants:true,doorAt:.3,
          neon:{color:neonCyan,text:'TEA'}},
        {name:'500 STATE ST',sub:'GILMAN CAFE',signBg:deepBlue,ink:ivory,frame:darkFrame,strip:0x58a6ff,
          awning:[cobalt,ivory],scallop:true,pendants:true,doorAt:.5,
          neon:{color:neonGold,text:'CAFE'}},
        {name:'GILMAN BOOKS',signBg:0x1e2c44,ink:ivory,frame:darkFrame,strip:brass,
          awning:[cobalt,ivory],scallop:true,pendants:true,doorAt:.7,
          blade:{text:'BOOKS',bg:deepBlue,ink:ivory,at:'right'}}
      ]
    })
  };

  const upperBack={wall:[S,creamStone],sash:I,sill:warmStone,lintel:warmStone,bays:[bay(3.0,1.2,1.9,.65,{frame:trimStone})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring?0:e.index===1?1:e.index===2?2:e.index===0?3:0,
    zones:[
      [{h:podH,wall:[S,trimStone],bays:[bay(3.6,1.6,1.8,.8)]},upperBack],
      [{h:podH,wall:[S,creamStone],draw:drawCornerGround,belt:warmStone,beltDepth:.26,beltHeight:.22},
        {wall:[S,creamStone],draw:(m,e,y1,lv,ft)=>drawUpperLimestone(m,e,y1,lv,ft,true,1)}],
      [{h:podH,wall:[S,creamStone],draw:drawStateReturn,belt:warmStone,beltDepth:.26,beltHeight:.22},
        {wall:[S,creamStone],draw:(m,e,y1,lv,ft)=>drawUpperLimestone(m,e,y1,lv,ft,false,1)}],
      [{h:podH,wall:[S,creamStone],draw:drawGilmanFront,belt:warmStone,beltDepth:.26,beltHeight:.22},
        {wall:[S,creamStone],draw:(m,e,y1,lv,ft)=>drawUpperLimestone(m,e,y1,lv,ft,false,5)}],
    ],
    crown:{type:'cornice',tint:warmStone,d:.62}
  })
}

/* ============================================================================
 * 2. 508 STATE ST — THE RED SHED (OSM 425410612, finishes: tan brick)
 *    Madison's iconic dive bar: tan brick upper 2F + signature red wood/shingle
 *    pub entry skirt, glowing vertical RED SHED tavern blade & neon beer signs!
 * ============================================================================ */
function theRedShed(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0xb79a75);
  const podH=4.22,near=!lod,back=near?-.44:0;
  const shedRed=0x8f1d1f,darkRed=0x5c1417,slate=0x484d50;

  const drawFront=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},gMax=spanGrade(level,0,L);
    const signBot=3.36,fasciaTop=top-.18;
    // Framing brick piers + crimson tavern wood portal.
    for(const px of [.22,L-.22])blade(m,px,.44,foot,top,.14,uTint,uTile);
    // Signature Red Shed recessed central tavern door with red clapboard surround.
    const doorX=3.15,dl=doorX-1.02,dr=doorX+1.02;
    litEntrance(m,wall,doorX,signBot,darkRed,'The Red Shed','508',{
      transomText:'THE RED SHED',transomBg:darkRed,transomInk:amberGlow,soffitGlow:amberGlow
    });
    // Left narrow pub window + wide right tavern front window with red wood wainscot.
    for(const [l,r,isWide] of [[.44,dl,false],[dr,L-.44,true]]){
      if(r-l<.55)continue;
      const g=level((l+r)/2),sill=g+.78;
      // Signature red timber/shingle stallriser!
      face(m,l,r,foot,sill,shedRed,SI,.06);
      if(near){
        belt(m,l,r,sill-.08,sill,.12,darkWood,OAK);
        // Vertical barn-board battens on the red pub wainscot.
        for(let x=l+.35;x<r-.2;x+=.52)m.box(x,(g+sill)/2,.08,.045,sill-g,.04,darkRed,OAK)
      }
      recess(m,l,r,sill,signBot,-back,darkWood,OAK);
      glazing(m,l,r,sill,signBot,back,isWide?4:1,2,0xb4bec2,I);
      bayInterior(m,l,r,sill,signBot,{cove:amberGlow,sillTint:darkWood,frame:darkWood,pendants:true,shadeTint:shedRed});
      // Iconic glowing dive-bar neon beer signs in the wide window!
      if(isWide&&near){
        neonWindowSign(m,l+1.35,signBot-.78,back+.06,1.38,.40,neonRed,'COLD BEER',ivory);
        neonWindowSign(m,r-1.35,signBot-.78,back+.06,1.24,.38,neonCyan,'OPEN LATE',ivory)
      }
    }
    // Signature pitched red-shingled shed roof skirt over the 1F tavern front (Brats vibe!).
    const skirtY=Math.max(gMax+MIN_AWNING_CLEARANCE+.42,3.02);
    if(skirtY<signBot-.04){
      const d=.82,drop=.32;
      m.quad([.18,skirtY-drop,d],[L-.18,skirtY-drop,d],[L-.18,skirtY,.04],[.18,skirtY,.04],shedRed,13,(L-.36)/2.2,.5);
      face(m,.18,L-.18,skirtY-drop-.10,skirtY-drop,darkWood,OAK,d);
      if(near){
        // Small decorative gablet over the tavern door.
        m.tri([doorX-.95,skirtY-drop,d+.02],[doorX+.95,skirtY-drop,d+.02],[doorX,skirtY+.34,d+.02],darkWood,OAK);
        m.tri([doorX-.66,skirtY-drop+.05,d+.04],[doorX+.66,skirtY-drop+.05,d+.04],[doorX,skirtY+.16,d+.04],shedRed,SI);
        shelf(m,.18,L-.18,skirtY-drop-.08,.04,d,0x2a1814,false,OAK)
      }
    }
    // Glowing RED SHED fascia sign cabinet (dark crimson enamel + glowing red neon rails!).
    fasciaCabinet(m,.08,L-.08,signBot,fasciaTop,darkRed,ivory,'THE RED SHED',{
      frame:darkWood,glow:false,strip:neonRed,sub:'MADISON TAVERN',subInk:amberGlow
    });
    if(near)signLamps(m,.9,L-.9,fasciaTop-.02);
    // Iconic projecting vertical illuminated RED SHED tavern blade sign (clear of street trees!).
    verticalBlade(m,1.45,3.65,7.45,darkWood,shedRed,ivory,'RED SHED',{
      border:neonGold,glow:true,far:true,depth:.84,thick:.20
    })
  };

  const upper={
    wall:[uTile,uTint],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.5,1.25,1.72,.75,{c:2,r:2,frame:darkRed})]
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint],bays:[bay(3.4,1.5,1.5,.9)]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:darkWood,beltTile:OAK,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:darkRed,d:.58},
    extra(m,b,plan,lod){
      // Glowing 2nd-floor tavern neon beer sign visible from across State Street!
      if(lod)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===0);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      neonWindowSign(m,e.len*.36,5.85,.08,1.05,.32,neonRed,'BEER',ivory);
      m.at()
    }
  })
}

/* ============================================================================
 * 3. 512–514 STATE ST — B-SIDE RECORDS & ART GECKO (OSM 425410611)
 *    CRITICAL CONSTRAINTS (tests/dining-doors.mjs):
 *    - EXACTLY 3 street doors (raycast clear!)
 *    - LOD 0 triangle budget <= 2500 (streetWindow vinyl/gifts uses ~1400 tris!)
 *    - Preserves streetWindow(m, 425410611, j, ...) on j=0,1 (records) & j=2 (gifts)
 * ============================================================================ */
function bSideAndArtGecko(m,b,w,lod){
  m.buildingLod=lod;
  const h=b[4],near=!lod,back=near?-.44:0;
  const brick=0x6b3a2e,darkBrick=0x4c2922,bsideRed=0xb2222a,geckoTeal=0x1b5c58,geckoTerra=0xb84a2a;
  m.at().flat(b[6],b[3]+h,0x6e6a65,10,4);
  course(m,b[6][0],b[3]+h-.24,b[3]+h+.18,.18,limestone,S);

  const count=b[6][0].length/2;
  for(let i=0;i<count;i++){
    const wall=facade(m,b,w,i),L=wall.len;
    if(i!==3){
      face(m,0,L,wall.foot,h,brick,B);
      continue
    }
    // Edge 3 (len = 15.60 m, grade ~ -1.41 m, roof +3.52 m -> 4.93 m total frontage height!)
    const signBot=2.24,fasciaTop=h-.26,pierW=.32;
    const u=L/3;
    // Four slim masonry piers separating the 3 bays.
    for(let k=0;k<=3;k++){
      const px=k===0?pierW/2:k===3?L-pierW/2:k*u;
      blade(m,px,pierW,wall.foot,h,.11,darkBrick,B)
    }

    const units=[
      {name:'B-SIDE RECORDS',sub:'VINYL & CD',bg:0x1b1c20,ink:ivory,strip:bsideRed,aw:[bsideRed,0x1d1e22],
        doorAt:'left',neonColor:neonRed,neonText:'VINYL'},
      {name:'B-SIDE RECORDS',sub:'SINCE 1982',bg:0x1b1c20,ink:ivory,strip:bsideRed,aw:[0x1d1e22,bsideRed],
        doorAt:'right',neonColor:neonCyan,neonText:'MUSIC'},
      {name:'ART GECKO',sub:'WORLD GIFTS',bg:geckoTeal,ink:ivory,strip:0xf2b949,aw:[geckoTerra,cream],
        doorAt:'left',neonColor:neonGold,neonText:'GIFTS'}
    ];

    for(let j=0;j<3;j++){
      const l=j*u+pierW/2,r=(j+1)*u-pierW/2,cx=(l+r)/2,s=units[j];
      const g=wall.level(cx),gMax=spanGrade(wall.level,l,r);
      const sill=g+.46,entryW=1.924;
      const dl=s.doorAt==='left'?l+.10:r-.10-entryW,dr=dl+entryW,dc=(dl+dr)/2;
      // Register exact door & clear entrance geometry (no low-budget waste).
      entrance(m,s.name,dc,g,back);
      face(m,dl,dr,wall.foot,g-.02,stone,S,back+.03);
      m.panel(dc,(sill+signBot)/2,back-.02,entryW,signBot-sill,0xa8b4b4,I,2,1);
      doors(m,dc,g-.02,back+.02,1,ink);
      if(near)shelf(m,dl+.14,dr-.14,signBot-.02,back+.04,-.06,warmGlow,false,MILK_GLASS);

      // Display window beside the door — keep >= 2.4 m wide so streetWindow() populates!
      const wl=s.doorAt==='left'?dr:l,wr=s.doorAt==='left'?r:dl;
      face(m,wl,wr,wall.foot,sill,darkBrick,B);
      glazing(m,wl,wr,sill,signBot,back,Math.max(2,Math.round((wr-wl)/1.35)),1,0xcbd6d6,I);
      if(near){
        recess(m,wl,wr,sill,signBot,-back,ink,ENAMEL);
        shelf(m,l,r,signBot,back,.02,0x2a2928,false);
        // Preserve iconic B-Side Records vinyl & Art Gecko ceramic window displays!
        streetWindow(m,425410611,j,wl,wr,sill,signBot);
        // Warm top cove lightbar & slim neon sign near upper window (never clips doorway).
        m.panel((wl+wr)/2,signBot-.07,-.30,(wr-wl)*.86,.04,warmGlow,MILK_GLASS);
        if(j===1||j===2)neonWindowSign(m,(wl+wr)/2,signBot-.42,back+.06,1.08,.30,s.neonColor,s.neonText,ivory)
      }

      // Backlit fascia sign cabinet (spans full unit width; dark enamel + neon rail for crisp contrast).
      const cab=fasciaCabinet(m,l-.02,r+.02,signBot,fasciaTop,s.bg,s.ink,s.name,{
        frame:ink,glow:false,strip:s.strip,sub:s.sub,maxH:.32
      });
      // Striped awning with strict pedestrian clearance (>= gMax + 2.65 m).
      streetAwning(m,l+.04,r-.04,signBot-.05,s.aw[0],s.aw[1],{
        id:b[0],name:s.name,grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
        depth:.82,drop:.30,hem:.16
      })
    }

    // Two sleek projecting illuminated vertical/compact blades (low-poly, high impact!).
    if(lod<2){
      verticalBlade(m,.22,2.05,4.15,ink,bsideRed,ivory,'BSIDE',{border:neonGold,glow:true,depth:.66,thick:.14});
      verticalBlade(m,L-.22,2.05,4.05,ink,geckoTeal,ivory,'GECKO',{border:0xf2b949,glow:true,depth:.66,thick:.14})
    }
  }
  m.at()
}

/* ============================================================================
 * 4. 534 STATE ST — TACO BELL CANTINA (OSM 425645643, finishes: darkred brick)
 *    4F dark-red brick upper building + iconic black/purple Cantina 1F,
 *    glowing neon purple bell emblem & tall vertical CANTINA blade!
 * ============================================================================ */
function tacoBellEmblem(m,cx,cy,z,scale=1){
  const s=scale,purple=0x8e2de2,bright=0xd47eff;
  // Glowing neon-purple Bell silhouette using MILK_GLASS (-7) for night punch!
  m.panel(cx,cy,z-.006,.66*s,.66*s,0x1a1524,ENAMEL);
  m.quad([cx-.24*s,cy-.14*s,z],[cx+.24*s,cy-.14*s,z],[cx+.16*s,cy+.18*s,z],[cx-.16*s,cy+.18*s,z],purple,MILK_GLASS);
  m.quad([cx-.16*s,cy+.18*s,z],[cx+.16*s,cy+.18*s,z],[cx+.09*s,cy+.28*s,z],[cx-.09*s,cy+.28*s,z],bright,MILK_GLASS);
  m.panel(cx,cy-.17*s,z+.004,.54*s,.07*s,bright,MILK_GLASS);
  m.oval(cx,cy-.24*s,z+.008,.07*s,.07*s,.02,neonGold,8,4,MILK_GLASS)
}

function tacoBellCantina(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0x7c3f33);
  const podH=4.32,near=!lod,back=near?-.44:0;
  const cantinaBlack=0x191820,cantinaPurple=0x68249c,neonViolet=0xc766ff;

  const drawFront=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},gMax=spanGrade(level,0,L);
    const signBot=3.34,fasciaTop=top-.18;
    for(const px of [.22,L-.22])blade(m,px,.44,foot,top,.14,cantinaBlack,ENAMEL);
    const doorX=L*.5,dl=doorX-1.02,dr=doorX+1.02;
    litEntrance(m,wall,doorX,signBot,cantinaBlack,'Taco Bell Cantina','534',{
      transomText:'CANTINA',transomBg:cantinaPurple,transomInk:ivory,
      transomGlow:cantinaPurple,soffitGlow:0xe5b8ff
    });
    for(const [l,r,side] of [[.44,dl,0],[dr,L-.44,1]]){
      const g=level((l+r)/2),sill=g+.42;
      face(m,l,r,foot,sill,cantinaBlack,G,.04);
      if(near)belt(m,l,r,sill-.06,sill,.09,cantinaPurple,ENAMEL);
      recess(m,l,r,sill,signBot,-back,cantinaBlack,ENAMEL);
      glazing(m,l,r,sill,signBot,back,2,1,0xc0ccd6,I);
      bayInterior(m,l,r,sill,signBot,{cove:0xe4b8ff,sillTint:cantinaBlack,frame:cantinaBlack,pendants:true,shadeTint:cantinaPurple});
      if(near){
        neonWindowSign(m,(l+r)/2,signBot-.76,back+.06,1.35,.38,side?neonCyan:neonViolet,side?'CANTINA':'TACOS',ivory)
      }
    }
    // Bold black/purple Cantina fascia with glowing sculpted Bell emblem (single clean print!).
    const cab=fasciaCabinet(m,.04,L-.04,signBot,fasciaTop,cantinaBlack,ivory,'',{
      frame:cantinaBlack,glow:false,strip:neonViolet
    });
    if(lod<2){
      const mid=(signBot+fasciaTop)/2;
      m.panel(L/2,mid,.156,L-.52,.56,0x2a1440,ENAMEL);
      tacoBellEmblem(m,1.35,mid,.178,.82);
      mixedText(m,'TACO BELL CANTINA',L/2+.46,mid,.182,L-2.5,.34,ivory)
    }
    streetAwning(m,.46,L-.46,signBot-.05,cantinaBlack,cantinaPurple,{
      id:b[0],name:'Taco Bell Cantina',grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
      depth:.88,drop:.34,hem:.16
    });
    // Tall projecting vertical glowing purple CANTINA blade sign!
    verticalBlade(m,L-.32,3.6,7.6,cantinaBlack,cantinaPurple,ivory,'CANTINA',{
      border:neonViolet,glow:true,far:true,depth:.80,thick:.18
    })
  };

  const upper={
    wall:[uTile,uTint],sash:W,sill:limestone,lintel:limestone,
    bays:[bay(2.55,1.25,1.65,.78,{c:2,r:2})]
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint],bays:[bay(3.4,1.5,1.5,.9)]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x3b2c2a,d:.58}
  })
}

/* ============================================================================
 * 5. 505 STATE ST — CHEN'S NOODLES & DUMPLINGS (OSM 265142748)
 *    Replaces placeholder SUNROOM CAFE with real OSM CHEN'S NOODLES + warm
 *    hanging lanterns, brick relief & glowing vertical NOODLES blade!
 * ============================================================================ */
function chensNoodles(m,b,w,lod){
  const podH=4.94,near=!lod;
  const crimson=0x8c1e22,darkRed=0x581418,tanBrick=0xc2986b;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,tanBrick],pierW:.32,pierTint:0x6b3a2e,beltH:.18,
      shops:[{
        name:"CHEN'S NOODLES",sub:'DUMPLINGS',num:'505',signBg:crimson,ink:ivory,subInk:neonGold,
        frame:darkRed,strip:neonGold,awning:[crimson,cream],scallop:true,awDrop:.30,awHem:.16,
        lanterns:true,lanternTint:0xea3826,doorAt:.28,
        vBlade:{text:'NOODLES',housing:darkRed,face:crimson,ink:ivory,border:neonGold,at:'right',h:2.25,y0:3.75}
      }]
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===3?1:0,
    zones:[
      [{h:podH,wall:[B,0x6e4a38]},{wall:[B,tanBrick],sash:W,sill:limestone,bays:[bay(2.2,1.1,1.05,.35,{c:2})]}],
      [{h:podH,wall:[B,tanBrick],draw:drawFront,belt:limestone,beltDepth:.22},
        {wall:[B,tanBrick],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.2,1.15,1.05,.35,{c:2})]}]
    ],
    crown:{type:'cornice',tint:darkRed,d:.46}
  })
}

/* ============================================================================
 * 6. THE HUB MADISON (OSM 245018515) — GROUND RETAIL OVERHAUL!
 *    Preserves EXACT dining-doors.mjs coordinates:
 *      - colectivo: (355.29, 244.07) facing (0,-1)
 *      - canes:     (363.40, 245.25) facing (0,-1)
 *    and shop-windows.js galley panes + window-programs.js Colectivo interior!
 * ============================================================================ */
function hubRaisingCanesExtra(m,b){
  // 579 State St: Raising Cane's (door EXACTLY at 363.4, 245.25 facing 0,-1!).
  m.at(364.2,b[3],245.3,Math.PI);
  const w=1.6,u=w/2,near=!m.buildingLod,lod=m.buildingLod;
  entrance(m,"RAISING CANE'S",u,.02,.05);
  if(lod===2)return;
  const caneRed=0xc61d24,caneCream=0xf6efe0;
  m.box(u,1.15,.03,w-.08,2.4,.1,0x8d9092,ENAMEL);
  for(const s of [-1,1])m.panel(u+s*.36,1.17,.09,.6,2.1,0xb5c0c0,I,1,1);
  if(near)shelf(m,u-.78,u+.78,2.34,.06,.32,warmGlow,false,MILK_GLASS);
  // Signature Raising Cane's crimson-and-cream illuminated canopy & backlit sign!
  m.box(u,3.52,.66,4.2,.82,1.04,0x1f2124,ENAMEL);
  m.panel(u,3.52,1.19,4.06,.66,0xa8181f,ENAMEL);
  m.panel(u,3.88,1.20,4.16,.07,caneCream,MILK_GLASS);
  m.panel(u,3.16,1.20,4.16,.07,caneCream,MILK_GLASS);
  lettering(m,"RAISING CANE'S",u,3.54,1.22,3.7,.40,caneCream);
  if(near){
    shelf(m,u-1.9,u+1.9,3.10,.22,1.02,warmGlow,false,MILK_GLASS);
    // Glowing vertical crimson CANES blade sign projecting cleanly past the brick pier onto State St!
    verticalBlade(m,-1.95,3.55,6.85,0x1f2124,caneCream,caneRed,'CANES',{
      border:caneRed,glow:true,far:true,depth:.78,thick:.18,proj:1.52
    });
    // Neon ONE LOVE accent visible on the street-facing right window bay.
    neonWindowSign(m,2.65,2.45,1.08,1.15,.34,neonRed,'ONE LOVE',caneCream)
  }
}

function hubMadison(m,b,w,lod){
  const near=!lod,back=near?-.42:0;
  const hubTower={wall:[P,0xcab692],strip:[P,0x5f8197],bays:[bay(2.9,1.1,2.3,.4,{c:1}),bay(2.9,1.1,2.3,.4,{c:1}),bay(4.2,3,2.5,.3,{c:3})]};
  const hubBrick={h:11.8,n:3,margin:.12,wall:[B,0x4b4745],bays:[bay(1.55,1.12,2.5,.6,{c:1})]};
  const hub=(ground,...upper)=>[{h:4.7,...ground},...upper,hubTower];

  // Colectivo Coffee (583 State St, edge 1, len = 6.80 m) — curved teal/cedar café + neon!
  const drawColectivo=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},gMax=spanGrade(level,0,L);
    const doorX=L/2,dl=doorX-.962,dr=doorX+.962; // EXACT mid-entry -> (355.29, 244.07)!
    const signBot=3.62,fasciaTop=top-.20,teal=0x1c5c5c,brightTeal=0x56cfc0,cedar=0x8c5634;
    for(const px of [.22,L-.22])blade(m,px,.44,foot,top,.14,0x3d3937,B);
    // Warm cedar wood portal framing the exact Colectivo entry door.
    entrance(m,'COLECTIVO',doorX,level(doorX),back);
    face(m,dl,dr,foot,level(doorX)-.02,stone,S,back+.03);
    m.panel(doorX,(level(doorX)+signBot)/2,back-.02,1.924,signBot-level(doorX),0xa9b3b2,I,2,1);
    doors(m,doorX,level(doorX)-.03,back+.02,1,0x243434);
    if(near)shelf(m,dl+.1,dr-.1,signBot-.02,back+.04,-.06,warmGlow,false,MILK_GLASS);
    for(const [l,r,side] of [[.44,dl,0],[dr,L-.44,1]]){
      const g=level((l+r)/2),sill=g+.46;
      face(m,l,r,foot,sill,cedar,OAK,.05);
      if(near)belt(m,l,r,sill-.06,sill,.09,teal,ENAMEL);
      recess(m,l,r,sill,signBot,-back,0x222c2c,ENAMEL);
      glazing(m,l,r,sill,signBot,back,2,1,0xc6d4d6,I);
      bayInterior(m,l,r,sill,signBot,{cove:warmGlow,sillTint:cedar,frame:0x222c2c,pendants:true,shadeTint:brass});
      if(near&&side===1)neonWindowSign(m,(l+r)/2,signBot-.76,back+.06,1.24,.36,neonCyan,'COFFEE',ivory)
    }
    const cab=fasciaCabinet(m,.04,L-.04,signBot,fasciaTop,0x1a2626,brightTeal,'COLECTIVO',{
      frame:0x242829,glow:false,strip:brightTeal,sub:'COFFEE ROASTERS',subInk:cream
    });
    // Curved teal café awning over Colectivo!
    streetAwning(m,.44,L-.44,signBot-.05,teal,cream,{
      id:b[0],name:'COLECTIVO',grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
      depth:.92,drop:.34,hem:.16,scallop:true
    });
    if(near)signLamps(m,.7,L-.7,fasciaTop-.02);
    verticalBlade(m,.22,3.6,6.4,0x1d2b2b,teal,ivory,'COFFEE',{border:brightTeal,glow:true,depth:.74,thick:.16})
  };

  // Edge 19 (len = 36.71 m): So Gong Dong, Conrad's Grill, Hub Lobby & Retail!
  const drawHubCenter=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[P,0x55595e],pierW:.42,pierTint:0x42464a,pierTile:P,beltH:.18,
      shops:[
        {name:'SO GONG DONG',sub:'TOFU HOUSE',signBg:0x261e1d,ink:ivory,strip:0xe86c2c,
          awning:[0x9c2824,0x222224],lanterns:true,lanternTint:0xee6028,doorAt:.5,
          neon:{color:neonGold,text:'SOUP'}},
        {name:"CONRAD'S GRILL",sub:'LATE NIGHT',signBg:0x1b2638,ink:ivory,strip:0x4da6ff,
          awning:[0x1c3d6e,cream],pendants:true,doorAt:.5,
          neon:{color:neonCyan,text:'WRAPS'},
          vBlade:{text:'CONRADS',housing:0x1a2028,face:0x1c3d6e,ink:ivory,border:neonCyan,h:2.5,y0:3.7}},
        {name:'THE HUB MADISON',sub:'LEASING',signBg:0x2b2e33,ink:warmStone,strip:brass,
          door:false,pendants:true,glow:false},
        {name:'STATE ST POKE',signBg:0x1e4a47,ink:ivory,strip:neonGreen,
          awning:[0x1f665f,cream],pendants:true,doorAt:.5},
        {name:'BADGER SMOOTHIES',signBg:0x5e2444,ink:ivory,strip:0xf2749a,
          awning:[0x7c2954,cream],pendants:true,doorAt:.5},
        {name:'HUB MARKET',signBg:0x24262a,ink:ivory,strip:amberGlow,
          awning:[0x2a2d32,amberGlow],pendants:true,doorAt:.5}
      ]
    })
  };

  // Edge 21 (len = 10.00 m): Naf Naf Middle Eastern Grill!
  const drawNafNaf=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,0xd2c8b4],pierW:.38,pierTint:0xc4b8a0,beltH:.18,
      shops:[{
        name:'NAF NAF GRILL',sub:'PITA & SHAWARMA',signBg:0x242220,ink:0xff8a30,strip:0xff8a30,
        awning:[0xd65c1c,0x242220],pendants:true,doorAt:.5,
        neon:{color:neonGold,text:'FALAFEL'},
        vBlade:{text:'NAF NAF',housing:0x22201e,face:0xd65c1c,ink:ivory,border:neonGold,at:'right',h:2.4,y0:3.8}
      }]
    })
  };

  // Edge 23 (len = 9.10 m): European Wax Center!
  const drawWax=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[S,0xcfc3a8],pierW:.38,pierTint:0xc2b599,pierTile:S,beltH:.18,
      shops:[{
        name:'EUROPEAN WAX CENTER',signBg:0x7a1c2e,ink:ivory,strip:0xf28ba0,
        awning:[0x8c2036,cream],pendants:true,doorAt:.5,cove:coolGlow,
        blade:{text:'WAX',bg:0x7a1c2e,ink:ivory,at:'right'}
      }]
    })
  };

  streetBuilding(m,b,w,lod,{
    pick:e=>e.ring||e.z>247.2||e.mz>247.2?0:e.mx<359?1:e.mx<373.71?2:e.mx<410.39?3:e.mx<420.41?4:5,
    zones:[
      hub({type:'shop',wall:[S,0x9a8a76],unit:7.5,shops:[{sign:0x30302f},{sign:0x363433},{sign:0x2c2c2c}],belt:0x3a3430,beltTile:ENAMEL,beltDepth:.4,beltHeight:.05},
        {h:4.2,wall:[S,0xa29280],strip:[ENAMEL,0x3a3532],bays:[bay(7.5,6.2,2.7,.6,{c:5,r:2})]}),
      hub({wall:[B,0x4b4745],draw:drawColectivo},hubBrick),
      hub({wall:[B,0x4b4745],n:1,margin:.12,bays:[bay(1.5,1.2,2.5,.6,{c:1,r:2})]},hubBrick),
      hub({wall:[P,0x74787a],draw:drawHubCenter},{h:4.6,wall:[P,0x74787a],bays:[bay(6.1,4.6,3.1,.6,{c:4,r:1})]}),
      [{h:5.5,wall:[B,0xd2c8b4],draw:drawNafNaf},{h:6.8,n:2,wall:[B,0xd2c8b4],bays:[bay(3.2,2.35,2.5,.7,{c:2})]},{h:2.9,n:1,wall:[B,0xd2c8b4],bays:[bay(1.6,.75,1.6,.7,{c:1})]},hubTower],
      [{h:5.6,wall:[S,0xcfc3a8],draw:drawWax},{h:3.4,wall:[S,0xcfc3a8],bays:[bay(4.4,2.9,1.8,1,{c:3})]},hubTower]
    ],
    crown:{type:'eave',tint:0x4c4744,d:1.25},
    extra:hubRaisingCanesExtra
  })
}

/* ============================================================================
 * 7. 505 N FRANCES / 564 STATE ST — THE STATESIDER (OSM 102352930)
 *    Replaces blank green lower walls with Potbelly vintage green/wood deli
 *    + Luchador Tequila & Taco Bar colorful cantina storefront & neon!
 * ============================================================================ */
function theStatesider(m,b,w,lod){
  const podH=7.1,near=!lod,back=near?-.44:0;
  const oxblood=0x5e2429,potGreen=0x1e4738,luchRed=0x9c202a,luchTeal=0x1c7878;

  const drawStateFront=(m,e,top,level,foot)=>{
    const L=e.len,wall={len:L,level,foot},split=L*.5;
    // Ground-floor storefronts occupy foot..y=3.15 (grade is ~ -2.35, so ~5.5 m clear!),
    // with rich 2nd-story mezzanine transom windows in 3.15..7.1 instead of blank green slabs!
    const retailTop=2.45;
    drawRetailRow(m,{...e,len:L},retailTop,level,foot,b[0],{
      wall:[ENAMEL,oxblood],pierW:.42,pierTint:oxblood,pierTile:ENAMEL,beltH:.18,
      shops:[
        {name:'POTBELLY',sub:'SANDWICH WORKS',signBg:potGreen,ink:ivory,subInk:warmGlow,
          frame:0x1b3328,strip:0xd8a84e,awning:[potGreen,cream],scallop:true,
          baseTint:oak,baseTile:OAK,pendants:true,shadeTint:brass,doorAt:.32,
          neon:{color:neonRed,text:'TOASTED'},
          vBlade:{text:'POTBELLY',housing:0x1b3328,face:potGreen,ink:ivory,border:0xd8a84e,h:2.7,y0:1.55}},
        {name:'LUCHADOR',sub:'TEQUILA & TACO BAR',signBg:0x1e1820,ink:neonGold,subInk:ivory,
          frame:0x2b151a,strip:luchTeal,awning:[luchRed,0x1f1a1e],scallop:true,
          baseTint:oxblood,baseTile:B,lanterns:true,lanternTint:0xf07828,doorAt:.66,
          vBlade:{text:'LUCHADOR',housing:0x2b151a,face:luchRed,ink:ivory,border:neonGold,at:'right',h:2.9,y0:1.55,far:true}}
      ]
    });
    // Mezzanine architectural brick & punched mullioned windows between 1F retail and upper red-brick shaft!
    belt(m,0,L,retailTop-.04,retailTop+.22,.16,0x2a4a3f,ENAMEL);
    const n=6,wy0=retailTop+.95,wy1=top-1.05;
    let lastX=0;
    for(let k=0;k<n;k++){
      const wx=L*(k+.5)/n,wl=wx-1.05,wr=wx+1.05;
      face(m,lastX,wl,retailTop,top,oxblood,B);
      face(m,wl,wr,retailTop,wy0,oxblood,B);
      face(m,wl,wr,wy1,top,oxblood,B);
      lastX=wr;
      const rd=near?.18:0;
      recess(m,wl,wr,wy0,wy1,rd,0x2a4a3f,ENAMEL);
      glazing(m,wl,wr,wy0,wy1,-rd,2,2,0xadc0c6,I);
      if(near){
        belt(m,wl-.1,wr+.1,wy0-.10,wy0,.12,stone,S);
        belt(m,wl-.1,wr+.1,wy1,wy1+.12,.10,stone,S)
      }
    }
    face(m,lastX,L,retailTop,top,oxblood,B)
  };

  const upper={
    wall:[B,0xaa5c3d],floor:2.8,sill:0xa99a83,
    bays:[bay(3.6,1.35,1.3,.95,{c:1}),bay(3.3,1.35,1.3,.95,{c:1})]
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===2?1:0,
    zones:[
      [{h:podH,type:'shop',wall:[ENAMEL,oxblood],unit:5.4,band:3.6,
        shops:[{sign:0x20372f,awning:[0x24473a]}],belt:0x2a4a3f,beltTile:ENAMEL,beltDepth:.36},upper],
      [{h:podH,wall:[ENAMEL,oxblood],draw:drawStateFront,belt:0x2a4a3f,beltTile:ENAMEL,beltDepth:.36},upper]
    ],
    signs:[
      {edge:2,x:.72,y:9.4,w:5.4,h:2.5,bg:0xc93043,text:'THE STATESIDER',size:.24},
      {edge:1,x:.8,y:9.4,w:5.4,h:2.5,bg:0xc93043,text:'THE STATESIDER',size:.24}
    ]
  })
}

/* ============================================================================
 * 8. 552–558 STATE ST — WHISKEY JACK'S SALOON & JEWELERS ON STATE (1304263832)
 *    Western saloon timber/iron fascia, glowing vertical WHISKEY JACKS blade,
 *    bar neon signs + refined Jewelers on State bay!
 * ============================================================================ */
function whiskeyJacks(m,b,w,lod){
  const podH=2.45; // Grade on State St is -2.66 m -> 5.11 m clear ground floor!
  const brick=0xa9563a,saloonWood=0x4a2c1c,saloonDark=0x1e1612,jewelNavy=0x1a283e;

  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,brick],pierW:.40,pierTint:saloonWood,pierTile:OAK,plinthTint:0x382820,beltH:.22,
      shops:[
        {name:"WHISKEY JACK'S SALOON",sub:'LIVE MUSIC & GRILL',weight:1.45,
          signBg:saloonDark,ink:neonGold,subInk:cream,frame:saloonWood,strip:neonGold,
          baseTint:saloonWood,baseTile:OAK,pendants:true,shadeTint:brass,doorAt:.22,
          awning:[saloonWood,0x7c221d],scallop:true,
          neon:{color:neonRed,text:'COLD BEER'},
          vBlade:{text:'WHISKEY',housing:saloonDark,face:0x8c231c,ink:neonGold,border:neonGold,h:3.6,y0:1.65,far:true}},
        {name:'JEWELERS ON STATE',sub:'FINE JEWELRY',weight:.85,
          signBg:jewelNavy,ink:ivory,subInk:brass,frame:0x1b2028,strip:brass,
          awning:[jewelNavy,cream],pendants:true,shadeTint:brass,cove:coolGlow,doorAt:.74,
          neon:{color:neonGold,text:'JEWELRY'},
          blade:{text:'JEWELERS',bg:jewelNavy,ink:neonGold,at:'right'}}
      ]
    })
  };

  const upper={
    wall:[B,brick],sash:W,sill:0xe0d1ae,lintel:0xe0d1ae,
    bays:[bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae}),bay(3.5,1.95,1.7,.65,{frame:0xe0d1ae})]
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:podH,wall:[ENAMEL,0x28282a]},upper],
      [{h:podH,wall:[OAK,saloonWood],draw:drawFront,belt:0x8c775c,beltDepth:.24},upper]
    ],
    crown:{type:'cornice',tint:0x5e4938,d:.60},
    extra(m,b,plan,lod){
      if(lod)return;
      const e=plan.walls.find(x=>!x.ring&&x.index===0);
      if(!e)return;
      m.at(e.x,b[3],e.z,e.angle);
      // Warm 2F saloon neon accent window!
      neonWindowSign(m,e.len*.28,4.15,.08,1.25,.34,neonGold,'SALOON',ivory);
      m.at()
    }
  })
}

/* ============================================================================
 * 9. 548 STATE ST — QDOBA MEXICAN EATS (OSM 1304263833)
 * ============================================================================ */
function qdobaState(m,b,w,lod){
  const podH=2.45; // Grade is -2.13 m -> 4.58 m clear ground floor!
  const qdobaOrange=0xd95f1e,qdobaDark=0x1e2022,tanBrick=0xb68d65;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,tanBrick],pierW:.36,pierTint:0x4b382e,beltH:.18,
      shops:[{
        name:'QDOBA MEXICAN EATS',sub:'QUESO & BURRITOS',num:'548',
        signBg:qdobaDark,ink:0xff9a2e,subInk:ivory,frame:qdobaDark,strip:qdobaOrange,
        awning:[qdobaOrange,qdobaDark],pendants:true,shadeTint:qdobaOrange,doorAt:.30,
        neon:{color:neonGold,text:'TACOS'},
        vBlade:{text:'QDOBA',housing:qdobaDark,face:qdobaOrange,ink:ivory,border:neonGold,at:'right',h:2.55,y0:1.75}
      }]
    })
  };
  const upper={wall:[B,tanBrick],sash:W,sill:limestone,lintel:limestone,bays:[bay(3.0,1.4,1.55,.8,{c:2,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===3?1:0,
    zones:[
      [{h:podH,wall:[B,0x49372f]},upper],
      [{h:podH,wall:[B,0x49372f],draw:drawFront,belt:limestone,beltDepth:.20},upper]
    ],
    crown:{type:'cornice',tint:0x574336,d:.48}
  })
}

/* ============================================================================
 * 10. 545–555 STATE ST — JIMMY JOHN'S / MOCHI / STATE ST TEA (OSM 1395332551)
 * ============================================================================ */
function jimmyJohnsBlock(m,b,w,lod){
  const podH=5.02,brick=0x7d5a45,jjRed=0xc41e24,jjBlack=0x1b1a1c;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,0x55382f],pierW:.36,pierTint:0x55382f,beltH:.20,
      shops:[
        {name:'MOCHI GIFTS',signBg:0x213d34,ink:ivory,strip:0x58c49e,
          awning:[0x206855,cream],scallop:true,pendants:true,doorAt:.28,
          blade:{text:'GIFTS',bg:0x213d34,ink:ivory}},
        {name:'STATE ST TEA',signBg:0x1c4a46,ink:ivory,strip:neonCyan,
          awning:[0x1e6a5e,cream],scallop:true,lanterns:true,lanternTint:0x4ecdc4,doorAt:.50},
        {name:"JIMMY JOHN'S",sub:'FREAKY FAST SUBS',signBg:jjBlack,ink:ivory,subInk:neonRed,
          frame:jjBlack,strip:jjRed,awning:[jjRed,jjBlack],pendants:true,shadeTint:jjRed,doorAt:.72,
          neon:{color:neonRed,text:'FREE SMELLS'},
          vBlade:{text:'SUBS',housing:jjBlack,face:jjRed,ink:ivory,border:ivory,at:'right',h:2.9,y0:3.75,far:true}}
      ]
    })
  };
  const upper={wall:[B,brick],sash:W,sill:0xc3b190,lintel:0xc9b796,bays:[bay(4,2.3,1.75,.7,{c:3}),bay(2.7,1.1,1.6)]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===7?1:0,
    zones:[
      [{h:podH,wall:[B,0x55382f]},upper],
      [{h:podH,wall:[B,0x55382f],draw:drawFront,belt:0xc9b694,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x4c3a30,d:.72}
  })
}

/* ============================================================================
 * 11. 544 STATE ST — JEWISH STUDENT CENTER / 544 FRONT (425645646, brown brick)
 * ============================================================================ */
function state544(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0x775745);
  const podH=4.22,navy=0x1e3354;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[uTile,uTint],pierW:.38,pierTint:uTint,beltH:.18,
      shops:[{
        name:'544 STATE ST',sub:'STUDENT CENTER',num:'544',
        signBg:navy,ink:ivory,subInk:warmGlow,frame:0x1b2434,strip:warmStone,
        awning:[navy,cream],scallop:true,pendants:true,shadeTint:brass,doorAt:.32,
        blade:{text:'544',bg:navy,ink:ivory,at:'right'}
      }]
    })
  };
  const upper={wall:[uTile,uTint],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.35,1.6,.8,{c:2,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===4?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint],bays:[bay(3.6,1.5,1.5,.9)]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:limestone,beltDepth:.20},upper]
    ],
    crown:{type:'cornice',tint:0x4a3930,d:.52}
  })
}

/* ============================================================================
 * 12. 521 STATE ST — PRICKED PIERCING (OSM 265142742, lightgray clapboard)
 * ============================================================================ */
function prickedPiercing(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],SI,0xcfd0cc);
  const podH=5.02;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[uTile,uTint],pierW:.36,pierTint:0x232528,pierTile:ENAMEL,beltH:.18,
      shops:[{
        name:'PRICKED',sub:'PIERCING STUDIO',num:'521',
        signBg:0x18191d,ink:ivory,subInk:0xf28ba8,frame:0x15161a,strip:0xf27ea0,
        awning:[0x1c1d22,ivory],pendants:true,cove:coolGlow,doorAt:.28,
        neon:{color:0xff6ea8,text:'PIERCING'},
        vBlade:{text:'PRICKED',housing:0x18191d,face:0x24262c,ink:ivory,border:0xff6ea8,at:'right',h:2.4,y0:3.75}
      }]
    })
  };
  const upper={wall:[uTile,uTint],sash:W,sill:0x26282c,lintel:0x26282c,bays:[bay(3.2,1.3,1.65,.78,{c:2,r:2,frame:0x26282c})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===2?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:0x26282c,beltTile:ENAMEL,beltDepth:.18},upper]
    ],
    crown:{type:'cornice',tint:0x24262a,d:.50}
  })
}

/* ============================================================================
 * 13. 542 STATE ST — JUSTVEGGIEZ (OSM 425645645 & 1441901390, red brick)
 * ============================================================================ */
function justVeggiez(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0x9c4f38);
  const podH=4.22,vegGreen=0x1e6638,vegGold=0xf2c244;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[uTile,uTint],pierW:.36,pierTint:uTint,beltH:.18,
      shops:[{
        name:'JUSTVEGGIEZ',sub:'PLANT BASED CAFE',num:'542',
        signBg:vegGreen,ink:vegGold,subInk:ivory,frame:0x164226,strip:vegGold,
        awning:[vegGreen,vegGold],scallop:true,pendants:true,shadeTint:vegGold,doorAt:.28,
        neon:{color:neonGreen,text:'VEGAN'},
        vBlade:{text:'VEGGIEZ',housing:0x164226,face:vegGreen,ink:vegGold,border:neonGreen,at:'right',h:2.55,y0:3.55}
      }]
    })
  };
  const upper={wall:[uTile,uTint],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.3,1.6,.8,{c:2,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.nz>.7&&e.len>7?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:limestone,beltDepth:.20},upper]
    ],
    crown:{type:'cornice',tint:0x4b342b,d:.52}
  })
}

/* ============================================================================
 * 14. 515 STATE ST — TASTE OF SICHUAN (OSM 265142744)
 *     Preserves limestone cantilevered balconies + adds glowing Sichuan lanterns
 *     and projecting vertical crimson SICHUAN blade!
 * ============================================================================ */
function tasteOfSichuan(m,b,w,lod){
  const podH=5.82,crimson=0x961c22,darkLacquer=0x1c1a1c;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[S,0xcfcac0],pierW:.42,pierTint:0xc8c2b8,pierTile:S,beltH:.22,
      shops:[
        {name:'TASTE OF SICHUAN',sub:'AUTHENTIC CHINESE',num:'515',
          signBg:darkLacquer,ink:neonGold,subInk:ivory,frame:crimson,strip:crimson,
          awning:[crimson,darkLacquer],scallop:true,lanterns:true,lanternTint:0xee3224,doorAt:.28,
          neon:{color:neonRed,text:'SICHUAN'},
          vBlade:{text:'SICHUAN',housing:darkLacquer,face:crimson,ink:neonGold,border:neonGold,h:3.1,y0:4.6,far:true}},
        {name:'STATE ST RAMEN',sub:'NOODLE HOUSE',
          signBg:0x222428,ink:ivory,strip:0xe88a34,
          awning:[0x26282c,cream],lanterns:true,lanternTint:0xf28c28,doorAt:.72,
          blade:{text:'RAMEN',bg:0x222428,ink:neonGold,at:'right'}}
      ]
    })
  };
  const upper={wall:[S,0xdedad0],bays:[{p:6.4,w:4.6,h:2.25,y:.1,c:4,depth:.8,strip:[B,0xa4543a],
    balcony:{d:1.3,w:5.8,tint:0xd5d1c6,rail:'panel'}}]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:podH,wall:[S,0xcfcac0]},upper],
      [{h:podH,wall:[S,0xcfcac0],draw:drawFront,belt:0xd5cfc2,beltDepth:.24},upper]
    ],
    crown:{type:'coping',tint:0xcfcac0,h:.46,d:.18,tile:S}
  })
}

/* ============================================================================
 * 15. 532 STATE ST — FREEDOM SKATE SHOP (OSM 425645644, finishes: tan brick)
 *     Tan brick 2F facade + recessed colorful skate-deck window display + neon!
 * ============================================================================ */
function skateDeckRack(m,wl,wr,sill,top){
  if(m.buildingLod||wr-wl<1.5)return;
  const cx=(wl+wr)/2,span=Math.min(2.3,wr-wl-.45);
  const colors=[0xd63230,0x2a78b8,0xf0b830,0x2e8c58,0x7838a8,0xe86c28];
  const n=Math.max(3,Math.min(6,Math.floor(span/.34)));
  m.box(cx,sill+.12,-.28,span+.14,.22,.24,0x2a2c30,ENAMEL);
  for(let i=0;i<n;i++){
    const x=cx+(i-(n-1)/2)*(span/n);
    const col=colors[i%colors.length];
    m.quad([x-.095,sill+.24,-.20],[x+.095,sill+.24,-.20],[x+.095,sill+1.06,-.32],[x-.095,sill+1.06,-.32],col,ENAMEL);
    m.panel(x,sill+.65,-.24,.12,.22,i%2?ivory:ink,ENAMEL)
  }
}

function freedomSkate(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0xb79a75);
  const podH=3.55; // Grade on State St is -0.83 m -> 4.38 m clear ground floor!
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[uTile,uTint],pierW:.36,pierTint:0x2b2d30,pierTile:ENAMEL,beltH:.18,
      shops:[{
        name:'FREEDOM SKATE',sub:'DECKS & STREETWEAR',num:'532',
        signBg:0x1b1d22,ink:neonGold,subInk:ivory,frame:0x1b1d22,strip:neonCyan,
        awning:[0x22252b,0xd48a28],pendants:true,doorAt:.28,
        customWindow:skateDeckRack,
        neon:{color:neonCyan,text:'SKATE'},
        vBlade:{text:'SKATE',housing:0x1b1d22,face:0x252830,ink:neonGold,border:neonCyan,at:'right',h:2.4,y0:2.85}
      }]
    })
  };
  const upper={wall:[uTile,uTint],sash:W,sill:0x323438,lintel:0x323438,bays:[bay(2.8,1.3,1.5,.7,{c:2,r:2,frame:0x2a2c30})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===3?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint],bays:[bay(3.4,1.5,1.4,.9)]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:0x2e3034,beltTile:ENAMEL,beltDepth:.20},upper]
    ],
    crown:{type:'cornice',tint:0x2a2c30,d:.48}
  })
}

/* ============================================================================
 * 16. 511–513 STATE ST — VINTAGE / STATE ST BOOKS / PUFFIN (OSM 265142745)
 *     Aligns real OSM tenants after moving Chen's Noodles to 505 State!
 * ============================================================================ */
function state511Block(m,b,w,lod){
  const podH=4.96,brick=0x8c6a50;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,0x4d3a31],pierW:.36,pierTint:0x4d3a31,beltH:.20,
      shops:[
        {name:'STATE ST VINTAGE',signBg:0x6b222c,ink:ivory,strip:0xe6b85c,
          awning:[0x7e2834,cream],scallop:true,pendants:true,doorAt:.28,
          blade:{text:'VINTAGE',bg:0x6b222c,ink:ivory}},
        {name:'STATE ST BOOKS',signBg:0x1f3b32,ink:ivory,strip:brass,
          awning:[0x224a3d,cream],scallop:true,pendants:true,doorAt:.50},
        {name:'PUFFIN',signBg:0x1d3354,ink:ivory,strip:neonCyan,
          awning:[0x24426e,cream],scallop:true,pendants:true,doorAt:.72,
          neon:{color:neonGold,text:'OPEN'},
          blade:{text:'PUFFIN',bg:0x1d3354,ink:ivory,at:'right'}}
      ]
    })
  };
  const upper={wall:[B,brick],sash:W,sill:0xcabb9b,lintel:0xd5c6a8,bays:[bay(3.9,2.3,1.75,.7,{c:3})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===9?1:0,
    zones:[
      [{h:podH,wall:[B,0x4d3a31]},upper],
      [{h:podH,wall:[B,0x4d3a31],draw:drawFront,belt:0xcbb996,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0xc7b595,d:.52}
  })
}

/* ============================================================================
 * 17. 520 STATE ST — KNUCKLEHEADS (OSM 425410610, finishes: red brick)
 *     3F red-brick Italianate facade + bold neon-accented storefront & blade!
 * ============================================================================ */
function knuckleheads(m,b,w,lod){
  const [uTile,uTint]=finWall(b[0],B,0x9c4f38);
  const podH=4.02,khDark=0x1c1c22,khRed=0xa8202a;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[uTile,uTint],pierW:.36,pierTint:uTint,beltH:.18,
      shops:[{
        name:'KNUCKLEHEADS',sub:'TOBACCO & GIFTS',num:'520',
        signBg:khDark,ink:neonGold,subInk:ivory,frame:khDark,strip:neonRed,
        awning:[khRed,khDark],scallop:true,pendants:true,doorAt:.28,
        neon:{color:neonCyan,text:'OPEN'},
        vBlade:{text:'KNUCKLES',housing:khDark,face:khRed,ink:ivory,border:neonGold,h:3.2,y0:3.45,far:true}
      }]
    })
  };
  const upper={wall:[uTile,uTint],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.3,1.65,.78,{c:2,r:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:podH,wall:[uTile,uTint],bays:[bay(3.6,1.5,1.5,.9)]},upper],
      [{h:podH,wall:[uTile,uTint],draw:drawFront,belt:limestone,beltDepth:.22},upper]
    ],
    crown:{type:'cornice',tint:0x3e2d28,d:.58}
  })
}

/* ============================================================================
 * 18. 501–503 STATE ST — STOP & SHOP GROCERY (OSM 265142749)
 *     CRITICAL CONSTRAINTS (tests/dining-doors.mjs):
 *     - EXACTLY 2 street doors (raycast clear!)
 *     - LOD 0 triangle budget <= 1900 (streetWindow provisions uses ~1000 tris!)
 *     - Preserves streetWindow(m, 265142749, j, ...)
 * ============================================================================ */
function stopAndShop(m,b,w,lod){
  const podH=4.34,near=!lod,back=near?-.42:0;
  const tanBrick=0xb99a72,marketGreen=0x1d5238,marketRed=0x9c2426;

  const drawFront=(m,e,top,level,foot)=>{
    const L=e.len,u=L/2,pierW=.32,signBot=3.36,fasciaTop=top-.18;
    for(let k=0;k<=2;k++){
      const px=k===0?pierW/2:k===2?L-pierW/2:u;
      blade(m,px,pierW,foot,top,.10,0x8a7254,B)
    }
    const units=[
      {name:'STOP & SHOP',bg:marketGreen,ink:ivory,glow:false,strip:0xf2c244,aw:[marketGreen,cream],doorAt:'left'},
      {name:'GROCERY',bg:ivory,ink:marketRed,glow:true,strip:marketRed,aw:[marketRed,cream],doorAt:'right'}
    ];
    for(let j=0;j<2;j++){
      const l=j*u+pierW/2,r=(j+1)*u-pierW/2,cx=(l+r)/2,s=units[j];
      const g=level(cx),gMax=spanGrade(level,l,r),sill=g+.46,entryW=1.924;
      const dl=s.doorAt==='left'?l+.12:r-.12-entryW,dr=dl+entryW,dc=(dl+dr)/2;
      entrance(m,s.name,dc,g,back);
      face(m,dl,dr,foot,g-.02,stone,S,back+.03);
      m.panel(dc,(sill+signBot)/2,back-.02,entryW,signBot-sill,0xa8b4b4,I,2,1);
      doors(m,dc,g-.02,back+.02,1,0x252a28);
      if(near)shelf(m,dl+.14,dr-.14,signBot-.02,back+.04,-.06,coolGlow,false,MILK_GLASS);

      const wl=s.doorAt==='left'?dr:l,wr=s.doorAt==='left'?r:dl;
      face(m,wl,wr,foot,sill,0x6e5944,B);
      glazing(m,wl,wr,sill,signBot,back,Math.max(2,Math.round((wr-wl)/1.4)),1,0xcad8dc,I);
      if(near){
        recess(m,wl,wr,sill,signBot,-back,0x262a28,ENAMEL);
        shelf(m,l,r,signBot,back,.02,0x2b2928,false);
        // Preserve Stop & Shop provisions & cooler window displays!
        streetWindow(m,265142749,j,wl,wr,sill,signBot);
        m.panel((wl+wr)/2,signBot-.07,-.30,(wr-wl)*.86,.04,coolGlow,MILK_GLASS)
      }
      const cab=fasciaCabinet(m,l-.02,r+.02,signBot,fasciaTop,s.bg,s.ink,s.name,{
        frame:0x222624,glow:!!s.glow,strip:s.strip,maxH:.34
      });
      streetAwning(m,l+.04,r-.04,signBot-.05,s.aw[0],s.aw[1],{
        id:b[0],name:s.name,grade:gMax,signBottom:cab.signBottom,signTop:cab.signTop,beltBottom:fasciaTop,
        depth:.82,drop:.30,hem:.16
      })
    }
    if(lod<2){
      bladeSign(m,L-.18,fasciaTop-.18,marketGreen,ivory,'GROCERY',true)
    }
  };

  const upper={wall:[B,tanBrick],sash:W,sill:0xcdbb98,lintel:0xd6c6a4,bays:[bay(3.4,1.9,1.6)]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===2?1:0,
    zones:[
      [{h:podH,wall:[B,0xb79b77]},upper],
      [{h:podH,wall:[B,0xb79b77],draw:drawFront,belt:0xd5c6a5,beltDepth:.18},upper]
    ],
    crown:{type:'cornice',tint:0x6d5a45,d:.44}
  })
}

/* ============================================================================
 * 19. 506 STATE ST — TJIKKO MARKET & TEAMOJI (OSM 425410613)
 *     Updates placeholder STATE ST BAKERY / BUBBLE TEA to authentic
 *     TJIKKO MARKET & TEAMOJI (matching blue awning in panoramax-west-gilman!)
 * ============================================================================ */
function tjikkoMarket(m,b,w,lod){
  const podH=3.54; // Grade on State St is -0.91..-0.80 m -> 4.34 m clear ground floor!
  const brick=0xb67b56,cobalt=0x2355ab,deepBlue=0x1b4286,terra=0x9c3828;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,0x583c34],pierW:.34,pierTint:0x583c34,beltH:.18,
      shops:[
        {name:'TJIKKO MARKET',sub:'ASIAN GROCERY',num:'506',
          signBg:terra,ink:ivory,subInk:neonGold,frame:0x3c1b18,strip:neonGold,
          awning:[terra,cream],scallop:true,lanterns:true,lanternTint:0xe84828,doorAt:.28,
          blade:{text:'MARKET',bg:terra,ink:ivory}},
        {name:'TEAMOJI',sub:'BOBA & MOCHI',
          signBg:deepBlue,ink:ivory,subInk:neonCyan,frame:0x182644,strip:0x58a6ff,
          awning:[cobalt,ivory],scallop:true,pendants:true,doorAt:.72,
          neon:{color:neonCyan,text:'BOBA'},
          blade:{text:'BOBA',bg:deepBlue,ink:ivory,at:'right'}}
      ]
    })
  };
  const upper={wall:[B,brick],sash:W,sill:limestone,lintel:limestone,bays:[bay(2.8,1.35,1.1,.45,{c:2})]};
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===0?1:0,
    zones:[
      [{h:podH,wall:[B,0x583c34]},upper],
      [{h:podH,wall:[B,0x583c34],draw:drawFront,belt:limestone,beltDepth:.20},upper]
    ],
    crown:{type:'cornice',tint:0xcab998,d:.44}
  })
}

/* ============================================================================
 * 20. 519 STATE ST — ASIAN SWEET BAKERY / 519 STATE (OSM 265142743)
 *     Fills the south-side gap between 521 Pricked and 515 Taste of Sichuan
 *     (grade +1.95 m -> full-height 1F bakery & café storefront on State St).
 * ============================================================================ */
function state519Bakery(m,b,w,lod){
  const podH=6.28,tanBrick=0xb89e7c,bakeryRose=0x8c2a3c;
  const drawFront=(m,e,top,level,foot)=>{
    drawRetailRow(m,e,top,level,foot,b[0],{
      wall:[B,tanBrick],pierW:.36,pierTint:0x6b5642,beltH:.18,
      shops:[{
        name:'ASIAN SWEET BAKERY',sub:'PASTRIES & TEA',num:'519',
        signBg:bakeryRose,ink:ivory,subInk:warmGlow,frame:0x4a1822,strip:warmGlow,
        awning:[bakeryRose,cream],scallop:true,awDrop:.30,awHem:.16,
        pendants:true,shadeTint:brass,doorAt:.28,
        neon:{color:neonGold,text:'BAKERY'},
        blade:{text:'BAKERY',bg:bakeryRose,ink:ivory,at:'right'}
      }]
    })
  };
  streetBuilding(m,b,w,lod,{
    pick:e=>!e.ring&&e.index===1?1:0,
    zones:[
      [{h:podH,wall:[B,tanBrick],bays:[bay(3.6,1.6,1.5,.9)]}],
      [{h:podH,wall:[B,tanBrick],draw:drawFront,belt:limestone,beltDepth:.20}]
    ],
    crown:{type:'cornice',tint:0x4d3a30,d:.46}
  })
}

export const state500Models=new Map([
  [868538168,gilmanCorner500],
  [425410612,theRedShed],
  [425410611,bSideAndArtGecko],
  [425645643,tacoBellCantina],
  [265142748,chensNoodles],
  [245018515,hubMadison],
  [102352930,theStatesider],
  [1304263832,whiskeyJacks],
  [1304263833,qdobaState],
  [1395332551,jimmyJohnsBlock],
  [425645646,state544],
  [265142742,prickedPiercing],
  [265142743,state519Bakery],
  [425645645,justVeggiez],
  [1441901390,justVeggiez],
  [265142744,tasteOfSichuan],
  [425645644,freedomSkate],
  [265142745,state511Block],
  [425410610,knuckleheads],
  [265142749,stopAndShop],
  [425410613,tjikkoMarket],
]);
