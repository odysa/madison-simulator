/** Pres House Apartments (439 East Campus Mall) and adjacent Pres House
 * Chapel (731 State St), UW–Madison.
 *
 * Outlines and roof heights follow the surveyed footprints and 2017 Dane
 * County LiDAR returns. Facade massing, two-tone brick, arched limestone
 * arcade, curved balconies, canted bay windows, carved pier tracery, and
 * chapel Gothic Revival details follow:
 * - http://www.bwzarchitects.com/pres-house.html (Architect of Record)
 * - Panoramax 2026-04-19 street panoramas (see tests/street-references.md)
 * - Wikimedia Commons: University Presbyterian Church and Student Center
 *
 * Worker-safe and deterministic: no DOM access or Math.random(). */
import {shade} from './mesh.js';
import {
  capitals,ENAMEL,CUT_STONE,IRON_SASH,OAK,LOUVRES,
  MILK_GLASS,LEADED,STREET_BRICK,FAR_BRICK,
} from './landmark-surfaces.js';
import {facade,face,shelf,blade,belt,recess,glazing,doors,threshold} from './landmark-corridor-kit.js';
import {address,entrance,railing} from './street-kit.js';
import {hipRoof} from './landmark-kit.js';
import {polishPresHouseChapel} from './state-600-block.js';

// Shared palette calibrated to the campus masonry and enamel shaders.
const limestone=0xf4ebd6; // rusticated ashlar base (tile 9)
const cutStone=0xe4d7bc;  // smooth dressed limestone trim, archivolts, cornices
const stoneDark=0xd2c3a4; // shaded soffits & pier caps
const taupe=0xb69d7c;     // primary warm taupe-tan brick piers (West/South)
const taupeDeep=0xa68d6d; // deeper brownish-taupe brick (North/East walls)
const creamBrick=0xe0d1b1;// contrasting pale cream-buff window bands & bay windows
const metal=0x2a2d31;     // dark bronze / charcoal window frames, fascia, gutters
const railInk=0x282b2e;   // dark charcoal vertical-picket metal railings
const glassRes=0xa3b7c4;  // dark tinted residential glazing
const glassShop=0x9bb0bd; // ground-floor storefront glazing
const goldInk=0xdcb55c;   // brass/gold "PRES HOUSE" lettering
const creamInk=0xf2ead6;  // "439" address numerals
const lampGlow=0xffebc4;  // warm recessed soffit downlights & sconces
const slate=0x4d5358;     // steeply pitched dark slate/charcoal shingle roof
const deckGray=0x8c877d;  // flat roof & 7th-floor terrace deck

// Pres House Apartments vertical datum (metres above base b[3] = 4.82 m).
const FLOOR1=4.55;
const STORY=3.00;
const EAVE=FLOOR1+5*STORY; // 19.55 m (top of Floor 6)
const FLOOR7_TOP=22.70;
const RIDGE=24.90;
const GABLE_PEAK=25.40;

// Building-aligned E–W axis derived from the surveyed North wall (face 4).
const BLDG_ANGLE=Math.atan2(283.7-282.9,141.4-93.3);
const BLDG_CX=115.6;
const BLDG_CZ=294.9;

function saveFrame(m){
  return [m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
}
function restoreFrame(m,f){
  m.at(f[0],f[1],f[2],f[3]);
}

/** Outward-facing quad between two horizontal wall points at the same height. */
function quadWall(m,ax,az,bx,bz,y0,y1,tint,tile=0,rep=3.0){
  const len=Math.hypot(bx-ax,bz-az);
  if(len<.005||y1-y0<.005)return;
  m.quad([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],tint,tile,len/rep,(y1-y0)/rep);
}

/** Wall face pierced by left-to-right non-overlapping rectangular holes [hl, hr, hy0, hy1]. */
function piercedWall(m,l,r,foot,top,holes,tint,tile,d=0){
  let cur=l;
  for(const [rawL,rawR,rawY0,rawY1] of holes){
    const hl=Math.max(cur,rawL),hr=Math.min(r,rawR);
    if(hr-hl<.004)continue;
    const hy0=Math.max(foot,rawY0),hy1=Math.min(top,rawY1);
    if(hl-cur>.004)face(m,cur,hl,foot,top,tint,tile,d);
    if(hy0-foot>.004)face(m,hl,hr,foot,hy0,tint,tile,d);
    if(top-hy1>.004)face(m,hl,hr,hy1,top,tint,tile,d);
    cur=hr;
  }
  if(r-cur>.004)face(m,cur,r,foot,top,tint,tile,d);
}

/** Left/right jambs and bottom sill reveal (omits flat top soffit for arched heads). */
function openRecess(m,l,r,y0,y1,depth,tint,tile=CUT_STONE,d=0){
  if(m.buildingLod||depth<.001)return;
  const occ=shade(tint,.704);
  m.quad([l,y0,d],[l,y0,d-depth],[l,y1,d-depth],[l,y1,d],occ,tile,depth/3,(y1-y0)/3);
  m.quad([r,y0,d-depth],[r,y0,d],[r,y1,d],[r,y1,d-depth],occ,tile,depth/3,(y1-y0)/3);
  shelf(m,l,r,y0,d-depth,d,shade(tint,.89),true,tile);
}

/** Semi-circular smooth limestone archivolt + recessed spandrels over an opening. */
function archOpening(m,cx,spring,topY,r,width,d,spandrelTint,spandrelTile,trimTint,segs,backDepth){
  const outer=r+.22,l=cx-width/2,rr=cx+width/2;
  // Side spandrel piers above spring height up to arch crown + topY.
  for(let i=0;i<segs;i++){
    const a=Math.PI-i*Math.PI/segs;
    const b=Math.PI-(i+1)*Math.PI/segs;
    const xa=cx+Math.cos(a)*r,ya=spring+Math.sin(a)*r;
    const xb=cx+Math.cos(b)*r,yb=spring+Math.sin(b)*r;
    const Xa=cx+Math.cos(a)*outer,Ya=spring+Math.sin(a)*outer;
    const Xb=cx+Math.cos(b)*outer,Yb=spring+Math.sin(b)*outer;
    // Spandrel fill from outer archivolt straight up to topY (skip degenerate top quads).
    if(topY-Ya>.005&&topY-Yb>.005){
      m.quad([Xa,Ya,d],[Xb,Yb,d],[Xb,topY,d],[Xa,topY,d],spandrelTint,spandrelTile,
        Math.hypot(Xb-Xa,Yb-Ya)/3,(topY-Math.min(Ya,Yb))/3);
    }else if(topY-Ya>.005){
      m.tri([Xa,Ya,d],[Xb,Yb,d],[Xa,topY,d],spandrelTint,spandrelTile);
    }else if(topY-Yb>.005){
      m.tri([Xa,Ya,d],[Xb,Yb,d],[Xb,topY,d],spandrelTint,spandrelTile);
    }
    // Projecting smooth dressed limestone archivolt ring.
    const ao=d+(m.buildingLod===0?.09:.04);
    m.quad([xa,ya,ao],[xb,yb,ao],[Xb,Yb,ao],[Xa,Ya,ao],
      i%2?trimTint:shade(trimTint,.95),CUT_STONE,1,1);
    if(m.buildingLod===0){
      // Intrados (underside reveal) of the arch back to backDepth.
      m.quad([xa,ya,backDepth],[xb,yb,backDepth],[xb,yb,ao],[xa,ya,ao],
        shade(trimTint,.72),CUT_STONE,1,Math.abs(ao-backDepth));
    }
  }
  // Spandrel corner triangles/rectangles left and right of outer radius.
  if(cx-outer>l+.01){
    face(m,l,cx-outer,spring,topY,spandrelTint,spandrelTile,d);
  }
  if(rr>cx+outer+.01){
    face(m,cx+outer,rr,spring,topY,spandrelTint,spandrelTile,d);
  }
}

/** Pointed Gothic arch spandrel & archivolt (used on Chapel & pier medallion). */
function pointedArch(m,cx,spring,topY,halfW,rise,d,spandrelTint,spandrelTile,trimTint,segs,backDepth,thick=.22){
  const apex=spring+rise;
  const pt=(side,t,off=0)=>{
    const k=Math.sin(t*Math.PI*.5);
    const x=cx+side*(halfW+off)*(1-t*t);
    const y=spring+(rise+off)*k;
    return [x,y];
  };
  const stepCount=Math.max(3,Math.floor(segs/2));
  const ao=d+(m.buildingLod===0?.09:.04);
  for(const side of [-1,1]){
    for(let i=0;i<stepCount;i++){
      const t0=i/stepCount,t1=(i+1)/stepCount;
      const [ix0,iy0]=pt(side,t0,0),[ix1,iy1]=pt(side,t1,0);
      const [ox0,oy0]=pt(side,t0,thick),[ox1,oy1]=pt(side,t1,thick);
      const a0=side<0?[ix0,iy0]:[ix1,iy1],b0=side<0?[ix1,iy1]:[ix0,iy0];
      const A0=side<0?[ox0,oy0]:[ox1,oy1],B0=side<0?[ox1,oy1]:[ox0,oy0];
      m.quad([a0[0],a0[1],ao],[b0[0],b0[1],ao],[B0[0],B0[1],ao],[A0[0],A0[1],ao],
        i%2?trimTint:shade(trimTint,.94),CUT_STONE,1,1);
      if(spandrelTile!=null&&(topY-A0[1]>.005||topY-B0[1]>.005)){
        if(topY-A0[1]>.005&&topY-B0[1]>.005){
          m.quad([A0[0],A0[1],d],[B0[0],B0[1],d],[B0[0],topY,d],[A0[0],topY,d],
            spandrelTint,spandrelTile,Math.max(.02,Math.abs(B0[0]-A0[0]))/3,(topY-Math.min(A0[1],B0[1]))/3);
        }else if(topY-A0[1]>.005){
          m.tri([A0[0],A0[1],d],[B0[0],B0[1],d],[A0[0],topY,d],spandrelTint,spandrelTile);
        }else{
          m.tri([A0[0],A0[1],d],[B0[0],B0[1],d],[B0[0],topY,d],spandrelTint,spandrelTile);
        }
      }
      if(m.buildingLod===0&&backDepth<ao){
        m.quad([a0[0],a0[1],backDepth],[b0[0],b0[1],backDepth],[b0[0],b0[1],ao],[a0[0],a0[1],ao],
          shade(trimTint,.7),CUT_STONE,1,ao-backDepth);
      }
    }
  }
  if(spandrelTile!=null&&apex+thick<topY-.01){
    face(m,cx-halfW-thick,cx+halfW+thick,apex+thick,topY,spandrelTint,spandrelTile,d);
  }
}

/** Flush/recessed warm soffit downlight. */
function downlight(m,x,y,z,r=.11){
  if(m.buildingLod!==0)return;
  m.cyl(x,y-.012,z,r,.024,lampGlow,8,r,MILK_GLASS);
}

/** Gothic Revival carved stone medallion relief (SE corner pier). */
function gothicMedallion(m,cx,cy,d){
  if(m.buildingLod!==0)return;
  const w=.84,h=1.28;
  // Recessed dark limestone backing inside a molded frame.
  m.panel(cx,cy,d+.016,w,h,stoneDark,CUT_STONE);
  m.panel(cx,cy,d+.03,w-.12,h-.12,0x8d826e,CUT_STONE);
  // Three narrow Gothic lancets below.
  for(const s of [-1,0,1]){
    m.panel(cx+s*.2,cy-.22,d+.045,.13,.52,cutStone,CUT_STONE);
  }
  // Three small quatrefoil rosettes above.
  for(const [dx,dy] of [[-.18,.22],[.18,.22],[0,.4]]){
    m.oval(cx+dx,cy+dy,d+.045,.095,.095,.02,cutStone,8,3,CUT_STONE);
  }
  // Molded pointed border framing the panel.
  pointedArch(m,cx,cy-.05,cy+h*.52,w*.48,.58,d+.02,null,null,cutStone,8,d,0.06);
}

/** True non-occluded vertical window column inside a pale cream-buff brick strip. */
function brickWindowBand(m,l,r,y0,y1,floors,cols=2,baseTint=creamBrick,sillTint=cutStone,wwOverride=0){
  const lod=m.buildingLod,H=(y1-y0)/floors,cx=(l+r)/2,w=r-l;
  if(lod===2){
    m.quad([l,y0,.02],[r,y0,.02],[r,y1,.02],[l,y1,.02],baseTint,FAR_BRICK,1,floors);
    return;
  }
  const ww=wwOverride||Math.min(w-.36,cols===1?1.08:1.68);
  const wl=cx-ww/2,wr=cx+ww/2;
  const near=lod===0,back=near?-.14:.025;
  // Side strips of cream brick run unbroken from y0 to y1.
  face(m,l,wl,y0,y1,baseTint,STREET_BRICK,0);
  face(m,wr,r,y0,y1,baseTint,STREET_BRICK,0);
  let done=y0;
  for(let k=0;k<floors;k++){
    const sy=y0+k*H,wy0=sy+.58,wy1=sy+H-.52;
    face(m,wl,wr,done,wy0,baseTint,STREET_BRICK,0);
    done=wy1;
    glazing(m,wl,wr,wy0,wy1,back,cols,1,glassRes,IRON_SASH);
    if(near){
      recess(m,wl,wr,wy0,wy1,-back,baseTint,STREET_BRICK,0);
      belt(m,wl-.1,wr+.1,wy0-.12,wy0-.01,.065,sillTint,CUT_STONE,0);
      face(m,wl-.03,wr+.03,wy1,wy1+.09,stoneDark,CUT_STONE,.025);
    }else{
      face(m,wl-.06,wr+.06,wy0-.1,wy0-.01,sillTint,CUT_STONE,.045);
    }
  }
  face(m,wl,wr,done,y1,baseTint,STREET_BRICK,0);
}

/** 3-sided chamfered (canted) projecting bay window clad in pale cream-buff brick. */
function cantedBay(m,cx,y0,y1,floors,frontW=1.72,depth=0.74,flankX=0.58){
  const lod=m.buildingLod,H=(y1-y0)/floors;
  const halfF=frontW/2,totalHalf=halfF+flankX;
  const lx=cx-totalHalf,lfx=cx-halfF,rfx=cx+halfF,rx=cx+totalHalf;
  // Floor soffit & top cap.
  m.quad([lx,y0,0],[rx,y0,0],[rfx,y0,depth],[lfx,y0,depth],stoneDark,CUT_STONE,2,1);
  m.quad([lx,y0,0],[lfx,y0,depth],[rfx,y0,depth],[rx,y0,0],stoneDark,CUT_STONE,2,1);
  m.quad([lfx,y1,depth],[rfx,y1,depth],[rx,y1,0],[lx,y1,0],cutStone,CUT_STONE,2,1);
  // Projecting stone sill/cornice bands at bottom and top of bay stack.
  if(lod<2){
    const d0=depth+.07;
    quadWall(m,lx,0,lfx,d0,y0-.14,y0+.04,cutStone,CUT_STONE);
    quadWall(m,lfx,d0,rfx,d0,y0-.14,y0+.04,cutStone,CUT_STONE);
    quadWall(m,rfx,d0,rx,0,y0-.14,y0+.04,cutStone,CUT_STONE);
    quadWall(m,lx,0,lfx,d0,y1-.06,y1+.14,cutStone,CUT_STONE);
    quadWall(m,lfx,d0,rfx,d0,y1-.06,y1+.14,cutStone,CUT_STONE);
    quadWall(m,rfx,d0,rx,0,y1-.06,y1+.14,cutStone,CUT_STONE);
  }
  if(lod===2){
    quadWall(m,lx,0,lfx,depth,y0,y1,creamBrick,FAR_BRICK);
    quadWall(m,lfx,depth,rfx,depth,y0,y1,creamBrick,FAR_BRICK);
    quadWall(m,rfx,depth,rx,0,y0,y1,creamBrick,FAR_BRICK);
    return;
  }
  // Spandrel bands + multi-pane windows across each floor.
  let done=y0;
  for(let k=0;k<floors;k++){
    const sy=y0+k*H,wy0=sy+.52,wy1=sy+H-.48;
    // Cream-brick spandrels on all 3 faces.
    quadWall(m,lx,0,lfx,depth,done,wy0,creamBrick,STREET_BRICK);
    quadWall(m,lfx,depth,rfx,depth,done,wy0,creamBrick,STREET_BRICK);
    quadWall(m,rfx,depth,rx,0,done,wy0,creamBrick,STREET_BRICK);
    // Corner mullions / narrow brick pilasters at angles.
    const gL=[lx+.12,depth*.2],gLF=[lfx-.08,depth*.88],gRF=[rfx+.08,depth*.88],gR=[rx-.12,depth*.2];
    quadWall(m,lx,0,gL[0],gL[1],wy0,wy1,creamBrick,STREET_BRICK);
    quadWall(m,gLF[0],gLF[1],lfx,depth,wy0,wy1,creamBrick,STREET_BRICK);
    quadWall(m,rfx,depth,gRF[0],gRF[1],wy0,wy1,creamBrick,STREET_BRICK);
    quadWall(m,gR[0],gR[1],rx,0,wy0,wy1,creamBrick,STREET_BRICK);
    // Angled side panes.
    m.quad([gL[0],wy0,gL[1]],[gLF[0],wy0,gLF[1]],[gLF[0],wy1,gLF[1]],[gL[0],wy1,gL[1]],glassRes,IRON_SASH,1,1);
    m.quad([gRF[0],wy0,gRF[1]],[gR[0],wy0,gR[1]],[gR[0],wy1,gR[1]],[gRF[0],wy1,gRF[1]],glassRes,IRON_SASH,1,1);
    // Wide paired front window pane.
    glazing(m,lfx+.14,rfx-.14,wy0,wy1,depth+.01,2,1,glassRes,IRON_SASH);
    quadWall(m,lfx,depth,lfx+.14,depth,wy0,wy1,creamBrick,STREET_BRICK);
    quadWall(m,rfx-.14,depth,rfx,depth,wy0,wy1,creamBrick,STREET_BRICK);
    if(lod===0){
      quadWall(m,lfx+.06,depth+.04,rfx-.06,depth+.04,wy0-.08,wy0+.01,cutStone,CUT_STONE);
    }
    done=wy1;
  }
  quadWall(m,lx,0,lfx,depth,done,y1,creamBrick,STREET_BRICK);
  quadWall(m,lfx,depth,rfx,depth,done,y1,creamBrick,STREET_BRICK);
  quadWall(m,rfx,depth,rx,0,done,y1,creamBrick,STREET_BRICK);
}

/** Segmented curved/bowed projecting balcony slab with dark metal picket railing. */
function curvedBalcony(m,cx,y,halfW,baseD,bulge,segs){
  const lod=m.buildingLod,n=lod===2?Math.min(4,segs):lod===1?Math.min(6,segs):segs;
  const pts=[];
  for(let i=0;i<=n;i++){
    const f=-1+2*i/n;
    const x=cx+f*halfW;
    const z=baseD+bulge*(1-f*f);
    pts.push([x,z]);
  }
  const thick=.22;
  // Top deck (+Y), underside soffit (-Y), and rounded smooth limestone slab rim.
  for(let i=0;i<n;i++){
    const [ax,az]=pts[i],[bx,bz]=pts[i+1];
    m.quad([ax,y,az],[bx,y,bz],[bx,y,0],[ax,y,0],stoneDark,CUT_STONE,1,1);
    m.quad([ax,y-thick,0],[bx,y-thick,0],[bx,y-thick,bz],[ax,y-thick,az],stoneDark,CUT_STONE,1,1);
    quadWall(m,ax,az,bx,bz,y-thick,y+.02,cutStone,CUT_STONE);
    // Railing along curved front.
    const rLen=Math.hypot(bx-ax,bz-az);
    const tile=lod===2?ENAMEL:-50; // PICKETS=-50
    const rh=1.06;
    m.quad([ax,y+.02,az-.04],[bx,y+.02,bz-.04],[bx,y+.02+rh,bz-.04],[ax,y+.02+rh,az-.04],
      railInk,tile,lod===2?1:Math.max(2,Math.round(rLen/.125)),1);
    if(lod===0){
      m.tube([ax,y+.02+rh,az-.04],[bx,y+.02+rh,bz-.04],.03,.03,railInk,4,ENAMEL);
    }
  }
  // End return railings.
  if(lod<2){
    for(const [ex,ez] of [pts[0],pts[n]]){
      if(ez>.08){
        const side=ex<cx?-1:1;
        const a=side<0?[ex,0]:[ex,ez-.04],b=side<0?[ex,ez-.04]:[ex,0];
        quadWall(m,a[0],a[1],b[0],b[1],y-thick,y+.02,cutStone,CUT_STONE);
        m.quad([a[0],y+.02,a[1]],[b[0],y+.02,b[1]],[b[0],y+.02+1.06,b[1]],[a[0],y+.02+1.06,a[1]],
          railInk,-50,Math.max(2,Math.round(ez/.125)),1);
      }
    }
  }
}

/** Rectangular projecting balcony slab with dark metal picket railing. */
function rectBalcony(m,l,r,y,d,back=0){
  const lod=m.buildingLod,w=r-l,thick=.20;
  m.quad([l,y,d],[r,y,d],[r,y,back],[l,y,back],stoneDark,CUT_STONE,w/2,1);
  m.quad([l,y-thick,back],[r,y-thick,back],[r,y-thick,d],[l,y-thick,d],stoneDark,CUT_STONE,w/2,1);
  face(m,l,r,y-thick,y+.02,cutStone,CUT_STONE,d);
  if(lod<2&&d-back>.08){
    m.quad([l,y-thick,back],[l,y-thick,d],[l,y+.02,d],[l,y+.02,back],cutStone,CUT_STONE);
    m.quad([r,y-thick,d],[r,y-thick,back],[r,y+.02,back],[r,y+.02,d],cutStone,CUT_STONE);
  }
  railing(m,l+.04,r-.04,y+.02,d-.05,back,'picket',railInk);
}

/** Pitched triangular brick gable dormer with sloped limestone coping and dark slate roof. */
function crossGable(m,cx,eaveY,peakY,width,backDepth,d,brickTint=taupe,hasWindow=true,archWin=false){
  const lod=m.buildingLod,half=width/2,l=cx-half,r=cx+half;
  // Triangular brick gable face (when windowless or simple LOD).
  if(lod===2||!hasWindow){
    m.tri([l,eaveY,d],[r,eaveY,d],[cx,peakY,d],brickTint,lod===2?FAR_BRICK:STREET_BRICK,width/3,(peakY-eaveY)/3);
  }else if(archWin){
    // Split triangle cleanly around the tall 2-story arched central window.
    const wr=1.85,spring=eaveY-.85;
    // Left and right flanking cheek panels up to gable slope.
    const slopeAt=x=>eaveY+(peakY-eaveY)*(1-Math.abs(x-cx)/half);
    const yl=slopeAt(cx-wr-.22),yr=slopeAt(cx+wr+.22);
    // Outer left/right triangles.
    m.tri([l,eaveY,d],[cx-wr-.22,eaveY,d],[cx-wr-.22,yl,d],brickTint,STREET_BRICK);
    m.tri([cx+wr+.22,eaveY,d],[r,eaveY,d],[cx+wr+.22,yr,d],brickTint,STREET_BRICK);
    // Center crown triangle above archivolt.
    const crownBase=spring+wr+.22;
    if(crownBase<peakY-.05){
      const cw=half*(peakY-crownBase)/(peakY-eaveY);
      m.tri([cx-cw,crownBase,d],[cx+cw,crownBase,d],[cx,peakY,d],brickTint,STREET_BRICK);
    }
    archOpening(m,cx,spring,crownBase,wr,2*(wr+.22),d,brickTint,STREET_BRICK,cutStone,lod===0?14:6,d-.28);
    // Recessed glass lunette inside the arch head (CCW outward +Z winding).
    const n=lod===0?14:6;
    const gZ=d-.22;
    for(let i=0;i<n;i++){
      const a=Math.PI-i*Math.PI/n,b=Math.PI-(i+1)*Math.PI/n;
      m.tri([cx,spring,gZ],[cx+Math.cos(b)*wr,spring+Math.sin(b)*wr,gZ],
        [cx+Math.cos(a)*wr,spring+Math.sin(a)*wr,gZ],glassRes,IRON_SASH);
    }
    if(lod===0){
      // Mullion spokes inside lunette.
      for(let i=1;i<4;i++){
        const a=i*Math.PI/4;
        m.tube([cx,spring,gZ+.03],[cx+Math.cos(a)*wr,spring+Math.sin(a)*wr,gZ+.03],.03,.03,metal,4,ENAMEL);
      }
    }
  }else{
    // South dormer triangular pediment with glazed transom.
    const gw=Math.min(1.6,width*.32),gy1=eaveY+(peakY-eaveY)*.58;
    m.tri([l,eaveY,d],[cx-gw,eaveY,d],[cx-gw,gy1,d],creamBrick,STREET_BRICK);
    m.tri([cx+gw,eaveY,d],[r,eaveY,d],[cx+gw,gy1,d],creamBrick,STREET_BRICK);
    m.tri([cx-gw,gy1,d],[cx+gw,gy1,d],[cx,peakY,d],creamBrick,STREET_BRICK);
    glazing(m,cx-gw,cx+gw,eaveY,gy1,d-.06,2,1,glassRes,IRON_SASH);
  }
  // Sloped smooth limestone parapet coping along gable edges.
  for(const s of [-1,1]){
    const ex=s<0?l-.16:r+.16;
    const ey=eaveY-.12;
    m.tube([ex,ey,d+.06],[cx,peakY+.14,d+.06],.17,.17,cutStone,4,CUT_STONE);
    // Dark slate gable roof slopes running back into main roof.
    const p0=[ex,ey,d+.15],p1=[cx,peakY+.08,d+.15],p2=[cx,peakY+.08,d-backDepth],p3=[ex,ey,d-backDepth];
    if(s<0)m.quad(p0,p1,p2,p3,slate,13,2,backDepth/2.5);
    else m.quad(p3,p2,p1,p0,slate,13,2,backDepth/2.5);
  }
}

/** Hero West Facade (face 0, 14.10 m, u=0 North → u=14.10 South, facing East Campus Mall). */
function westHero(m,wall,lod){
  const {len,foot,level}=wall,near=lod===0;
  // Ground floor: 3-bay semi-circular limestone arcade.
  const arches=[[2.70,1.85],[7.05,1.85],[11.40,1.85]]; // center u, radius
  const spring=2.15,back=near?-.55:lod===1?-.14:-.10;
  let last=0;
  for(let idx=0;idx<arches.length;idx++){
    const [cu,r]=arches[idx],al=cu-r,ar=cu+r;
    const g=level(cu);
    // Rusticated square pier left of arch.
    face(m,last,al,foot,FLOOR1,limestone,9,0);
    if(near){
      // Molded smooth pier cap at arch springline.
      belt(m,last-.04,al+.04,spring-.14,spring+.04,.09,cutStone,CUT_STONE,0);
    }
    last=ar;
    // Continuous recessed backing wall behind each arched opening at every LOD.
    face(m,al-.04,ar+.04,foot,FLOOR1,metal,ENAMEL,back);
    const isEntry=idx===2;
    if(isEntry){
      // Register main entrance 439 E Campus Mall for street-doors & directory checks.
      entrance(m,'Pres House Apartments',cu,g,0);
      // Base plinth below threshold.
      face(m,al,ar,foot,g-.02,stoneDark,CUT_STONE,back+.01);
      if(lod<2){
        openRecess(m,al,ar,g-.02,spring,-back,limestone,CUT_STONE,0);
        glazing(m,al+.05,cu-.96,g,2.62,back+.03,1,1,glassShop,IRON_SASH);
        glazing(m,cu+.96,ar-.05,g,2.62,back+.03,1,1,glassShop,IRON_SASH);
        doors(m,cu,g,back+.01,1,metal);
        // Glazed transom directly above both door leaves.
        glazing(m,cu-.96,cu+.96,g+2.33,2.62,back+.03,2,1,glassShop,IRON_SASH);
        // Glazed fanlight transom above sign band up past the arch crown.
        glazing(m,al,ar,3.12,spring+r+.04,back+.03,3,1,glassShop,IRON_SASH);
        // Dark bronze curved transom fascia with gold "PRES HOUSE" lettering.
        m.box(cu,2.87,.02,2*r-.04,.52,.18,metal,ENAMEL);
        capitals(m,'PRES HOUSE',cu,2.88,.125,2.78,.28,goldInk);
        // Cream address numerals "439" above in the arch.
        address(m,'439',cu,3.48,.075,.34,creamInk);
        if(near){
          threshold(m,level,al+.05,ar-.05,back,1.15,g);
          downlight(m,cu-.75,2.61,back*.5,.09);
          downlight(m,cu+.75,2.61,back*.5,.09);
        }
      }else{
        glazing(m,al,ar,g,spring+r+.04,back+.04,2,2,glassShop,IRON_SASH);
        face(m,al,ar,2.61,3.13,metal,ENAMEL,.02);
      }
    }else{
      // Left & Center storefront arches: full-height dark-framed glazing over low limestone sill.
      const sill=g+.45;
      face(m,al,ar,foot,sill,limestone,9,0);
      if(near){
        shelf(m,al,ar,sill,back,.03,cutStone,true,CUT_STONE);
        openRecess(m,al,ar,sill,spring,-back,limestone,CUT_STONE,0);
      }
      glazing(m,al,ar,sill,spring+r+.04,back+.03,2,2,glassShop,IRON_SASH);
    }
    archOpening(m,cu,spring,FLOOR1,r,2*r+.28,0,limestone,9,cutStone,lod===0?14:lod===1?6:5,back);
  }
  face(m,last,len,foot,FLOOR1,limestone,9,0);
  if(near)belt(m,last-.04,len+.04,spring-.14,spring+.04,.09,cutStone,CUT_STONE,0);

  // Molded limestone belt cornice separating Floor 1 and Floor 2.
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.22,cutStone,CUT_STONE,0);

  // Floors 2–5: primary taupe-tan brick backing with outer corner piers.
  const f6y=FLOOR1+4*STORY; // 16.55 m
  if(lod===2){
    face(m,0,len,FLOOR1,EAVE,taupe,FAR_BRICK,0);
  }else{
    face(m,0,1.75,FLOOR1,f6y,taupe,STREET_BRICK,0);
    face(m,12.35,len,FLOOR1,f6y,taupe,STREET_BRICK,0);
    face(m,0,1.45,f6y,EAVE,taupe,STREET_BRICK,0);
    face(m,12.65,len,f6y,EAVE,taupe,STREET_BRICK,0);
    face(m,1.75,12.35,FLOOR1,f6y,taupe,STREET_BRICK,0);
    // Floor 2 glazing behind wide bowed terrace.
    glazing(m,2.45,11.65,FLOOR1+.12,FLOOR1+STORY-.36,.025,6,1,glassRes,IRON_SASH);
    // Floors 3–5 center balcony doors & cream spandrels.
    for(let k=1;k<4;k++){
      const sy=FLOOR1+k*STORY;
      face(m,5.15,8.95,sy,sy+STORY,creamBrick,STREET_BRICK,.015);
      glazing(m,5.65,8.45,sy+.14,sy+STORY-.38,.035,2,1,glassRes,IRON_SASH);
    }
    // Outer wing Floor 6 narrow cream window strips (non-overlapping with piers & gable pilasters).
    brickWindowBand(m,1.45,2.60,f6y,EAVE,1,1,creamBrick,cutStone,.82);
    brickWindowBand(m,11.50,12.65,f6y,EAVE,1,1,creamBrick,cutStone,.82);
  }

  // Floor 2 wide continuous curved balcony terrace.
  curvedBalcony(m,7.05,FLOOR1+.06,5.35,.52,.88,10);
  // Floors 3–5 stacked curved center balconies.
  for(let k=1;k<4;k++){
    curvedBalcony(m,7.05,FLOOR1+k*STORY+.06,2.05,.38,.96,8);
  }
  // Floors 3–5 symmetrical 3-sided canted cream-brick bay windows flanking center.
  cantedBay(m,3.20,FLOOR1+STORY,f6y,3,1.62,.74,.56);
  cantedBay(m,10.90,FLOOR1+STORY,f6y,3,1.62,.74,.56);

  // Molded cornice at EAVE (Floor 6/7).
  belt(m,0,len,EAVE-.26,EAVE+.12,.22,cutStone,CUT_STONE,0);
  // Outer terrace railings on Floor 7 flanking the tall central gable.
  railing(m,.18,2.55,EAVE+.12,.06,.06,'picket',railInk);
  railing(m,11.55,len-.18,EAVE+.12,.06,.06,'picket',railInk);

  // Floors 6–7 tall central front-facing brick gable (u = 2.60..11.50).
  const gl=2.60,gr=11.50,gc=(gl+gr)/2,gw=gr-gl,gBase=21.75;
  // Vertical cream-brick pilasters framing the central gable mass.
  face(m,gl,gl+.58,f6y,gBase,cutStone,CUT_STONE,.08);
  face(m,gr-.58,gr,f6y,gBase,cutStone,CUT_STONE,.08);
  // Close north & south side cheeks back to the 7th-floor attic wall.
  m.quad([gl,EAVE,-2.8],[gl,EAVE,0],[gl,gBase,0],[gl,gBase,-2.8],taupe,lod===2?FAR_BRICK:STREET_BRICK);
  m.quad([gr,EAVE,0],[gr,EAVE,-2.8],[gr,gBase,-2.8],[gr,gBase,0],taupe,lod===2?FAR_BRICK:STREET_BRICK);
  if(lod===2){
    face(m,gl+.58,gr-.58,f6y,gBase,taupe,FAR_BRICK,.02);
    crossGable(m,gc,gBase,GABLE_PEAK,gw+.2,9.8,.05,taupe,false);
    return;
  }
  // Gable face around the tall 2-story arched central window (u = 5.20..8.90, y = 17.0..20.9).
  const wl=gc-1.85,wr=gc+1.85;
  face(m,gl+.58,wl,f6y,gBase,taupe,STREET_BRICK,.02);
  face(m,wr,gr-.58,f6y,gBase,taupe,STREET_BRICK,.02);
  face(m,wl,wr,f6y,17.05,taupe,STREET_BRICK,.02);
  glazing(m,wl,wr,17.05,20.90,-.18,4,2,glassRes,IRON_SASH);
  if(near){
    recess(m,wl,wr,17.05,20.90,.20,cutStone,CUT_STONE,.02);
    belt(m,wl-.14,wr+.14,16.92,17.06,.11,cutStone,CUT_STONE,.02);
  }
  // Small flanking square attic windows on Floor 7 under the gable slopes.
  for(const sx of [3.95,10.15]){
    glazing(m,sx-.45,sx+.45,20.05,21.15,.04,1,1,glassRes,IRON_SASH);
    if(near)belt(m,sx-.52,sx+.52,19.95,20.05,.09,cutStone,CUT_STONE,.02);
  }
  crossGable(m,gc,gBase,GABLE_PEAK,gw+.2,10.2,.04,taupe,true,true);
}

/** South bay towers (faces 16 & 12): balconies on Fl 2–4, canted bays Fl 5–7, gable dormer. */
function southBayTower(m,wall,lod){
  const {len,foot,level}=wall,g=level(len/2),near=lod===0;
  // Ground floor rusticated limestone with centered dark-framed window.
  if(lod<2){
    const wy0=Math.max(g+.65,1.0),wy1=3.35;
    if(near)piercedWall(m,0,len,foot,FLOOR1,[[len*.2,len*.8,wy0,wy1]],limestone,9,0);
    else face(m,0,len,foot,FLOOR1,limestone,9,0);
    glazing(m,len*.2,len*.8,wy0,wy1,near?-.12:.03,2,1,glassShop,IRON_SASH);
    if(near){
      recess(m,len*.2,len*.8,wy0,wy1,.12,limestone,CUT_STONE,0);
      belt(m,len*.16,len*.84,Math.max(g+.53,.88),wy0,.08,cutStone,CUT_STONE,0);
    }
  }else face(m,0,len,foot,FLOOR1,limestone,9,0);
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.22,cutStone,CUT_STONE,0);

  // Floors 2–4: 3 stacked balconies with dark picket railings.
  const bTop=FLOOR1+3*STORY; // 13.55 m
  if(lod===2){
    face(m,0,len,FLOOR1,bTop,taupe,FAR_BRICK,0);
  }else{
    face(m,0,.55,FLOOR1,bTop,taupe,STREET_BRICK,0);
    face(m,len-.55,len,FLOOR1,bTop,taupe,STREET_BRICK,0);
    face(m,.55,len-.55,FLOOR1,bTop,creamBrick,STREET_BRICK,near?-.42:0);
    for(let k=0;k<3;k++){
      const sy=FLOOR1+k*STORY;
      glazing(m,len*.22,len*.78,sy+.15,sy+STORY-.42,near?-.4:.02,2,1,glassRes,IRON_SASH);
      rectBalcony(m,.32,len-.32,sy+.08,.56,near?-.42:0);
    }
  }

  // Floors 5–7: transform into 3-sided canted cream-brick bay window.
  face(m,0,len,bTop,FLOOR7_TOP,taupe,lod===2?FAR_BRICK:STREET_BRICK,0);
  cantedBay(m,len/2,bTop,FLOOR7_TOP,3,Math.min(2.15,len*.44),.72,.78);
  belt(m,0,len,EAVE-.24,EAVE+.1,.16,cutStone,CUT_STONE,0);
  // Triangular gabled dormer crowning Floor 7, tying back into main slate roof.
  crossGable(m,len/2,FLOOR7_TOP-.15,RIDGE-.05,len+.24,7.6,.04,creamBrick,true,false);
}

/** South elevation ground/upper wings (faces 18, 14, 10). */
function southWing(m,wall,lod,kind){
  const {len,foot,level}=wall,near=lod===0;
  // Ground floor rusticated limestone (pierced at LOD 0 so recessed glazing & alcove door show).
  if(lod<2){
    if(kind==='west'){
      // 3 large rectangular storefront windows with low metal safety rails.
      const n=3,step=len/n,holes=[];
      for(let i=0;i<n;i++){
        const l=i*step+.85,r=(i+1)*step-.85,g=level((l+r)/2);
        holes.push([l,r,Math.max(g+.35,.65),3.55,g]);
      }
      if(near)piercedWall(m,0,len,foot,FLOOR1,holes,limestone,9,0);
      else face(m,0,len,foot,FLOOR1,limestone,9,0);
      for(const [l,r,y0,y1,g] of holes){
        glazing(m,l,r,y0,y1,near?-.14:.03,3,2,glassShop,IRON_SASH);
        if(near){
          recess(m,l,r,y0,y1,.14,limestone,CUT_STONE,0);
          belt(m,l-.08,r+.08,y0-.1,y0,.08,cutStone,CUT_STONE,0);
          railing(m,l+.05,r-.05,g+.04,.16,.02,'picket',railInk);
        }
      }
    }else if(kind==='center'){
      const n=3,step=len/n,holes=[];
      for(let i=0;i<n;i++){
        const l=i*step+.75,r=(i+1)*step-.75,g=level((l+r)/2);
        holes.push([l,r,Math.max(g+.65,.85),3.25]);
      }
      if(near)piercedWall(m,0,len,foot,FLOOR1,holes,limestone,9,0);
      else face(m,0,len,foot,FLOOR1,limestone,9,0);
      for(let i=0;i<n;i++){
        const [l,r,y0,y1]=holes[i];
        glazing(m,l,r,y0,y1,near?-.12:.03,2,1,glassShop,IRON_SASH);
        if(near){
          recess(m,l,r,y0,y1,.12,limestone,CUT_STONE,0);
          m.cyl(i*step+.35,2.5,.09,.08,.22,lampGlow,6,.08,MILK_GLASS);
        }
      }
    }else{
      // East-South wing: recessed side alcove door near Fitch Ct + Gothic pier medallion.
      const g=level(len*.8),wy0=Math.max(g+.6,.65);
      const wins=[[1.4,4.2,wy0,3.15],[5.4,8.2,wy0,3.15]];
      const doorHole=[len-4.2,len-1.9,g,3.15];
      if(near)piercedWall(m,0,len,foot,FLOOR1,[...wins,doorHole],limestone,9,0);
      else face(m,0,len,foot,FLOOR1,limestone,9,0);
      if(near){
        face(m,doorHole[0]-.02,doorHole[1]+.02,doorHole[2]-.02,doorHole[3]+.02,metal,ENAMEL,-.55);
        recess(m,doorHole[0],doorHole[1],doorHole[2],doorHole[3],.55,limestone,CUT_STONE,0);
        doors(m,len-3.05,g,-.52,1,metal);
        glazing(m,doorHole[0]+.05,doorHole[1]-.05,g+2.33,doorHole[3]-.02,-.51,2,1,glassShop,IRON_SASH);
        gothicMedallion(m,len-.82,2.25,0);
      }
      for(const [l,r,y0,y1] of wins){
        glazing(m,l,r,y0,y1,near?-.12:.03,2,1,glassShop,IRON_SASH);
        if(near)recess(m,l,r,y0,y1,.12,limestone,CUT_STONE,0);
      }
    }
  }else face(m,0,len,foot,FLOOR1,limestone,9,0);
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.22,cutStone,CUT_STONE,0);

  // Floors 2–6: alternating taupe-tan piers and pale cream-buff vertical window bands.
  const bands=kind==='center'?3:4;
  if(lod===2){
    face(m,0,len,FLOOR1,EAVE,taupe,FAR_BRICK,0);
  }else{
    const pitch=len/bands,bw=Math.min(2.6,pitch*.6);
    let last=0;
    for(let i=0;i<bands;i++){
      const c=(i+.5)*pitch,bl=c-bw/2,br=c+bw/2;
      face(m,last,bl,FLOOR1,EAVE,taupe,STREET_BRICK,0);
      brickWindowBand(m,bl,br,FLOOR1,EAVE,5,2,creamBrick,cutStone);
      last=br;
    }
    face(m,last,len,FLOOR1,EAVE,taupe,STREET_BRICK,0);
  }
  belt(m,0,len,EAVE-.26,EAVE+.12,.22,cutStone,CUT_STONE,0);
  if(kind==='west'){
    railing(m,.18,3.6,EAVE+.12,.06,.06,'picket',railInk);
  }else if(kind==='east'){
    railing(m,len-3.8,len-.18,EAVE+.12,.06,.06,'picket',railInk);
    if(near)m.box(len-.14,EAVE*.5,.12,.14,EAVE,.14,metal,ENAMEL); // SE bronze downspout
  }
}

/** East elevation on Fitch Court (faces 5, 7, 9) with ground-floor open carport & stacked balconies. */
function eastFacade(m,wall,lod,isCenter,isSouth){
  const {len,foot}=wall,near=lod===0;
  if(isCenter){
    // Central projecting bay: open covered carport below, 5 stacked balconies above.
    face(m,0,.65,foot,FLOOR1,limestone,9,0);
    face(m,len-.65,len,foot,FLOOR1,limestone,9,0);
    face(m,.65,len-.65,3.25,FLOOR1,limestone,9,0);
    if(near){
      recess(m,.65,len-.65,foot,3.25,2.2,limestone,CUT_STONE,0);
      face(m,.65,len-.65,foot,3.25,0x2c2b29,0,-2.2);
      downlight(m,len*.3,3.22,-1.0,.11);
      downlight(m,len*.7,3.22,-1.0,.11);
    }else{
      face(m,.65,len-.65,foot,3.25,0x2d2c2a,0,.01);
    }
    belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.2,cutStone,CUT_STONE,0);
    if(lod===2){
      face(m,0,len,FLOOR1,EAVE,taupeDeep,FAR_BRICK,0);
    }else{
      face(m,0,.65,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
      face(m,len-.65,len,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
      face(m,.65,len-.65,FLOOR1,EAVE,creamBrick,STREET_BRICK,near?-.45:0);
      for(let k=0;k<5;k++){
        const sy=FLOOR1+k*STORY;
        glazing(m,len*.2,len*.8,sy+.14,sy+STORY-.42,near?-.42:.02,2,1,glassRes,IRON_SASH);
        rectBalcony(m,.4,len-.4,sy+.08,.95,near?-.45:0);
      }
    }
    belt(m,0,len,EAVE-.26,EAVE+.12,.2,cutStone,CUT_STONE,0);
    return;
  }
  // North & South East wings.
  face(m,0,len,foot,FLOOR1,limestone,9,0);
  if(near){
    // Downspout at outer NE / SE corner.
    const dx=isSouth?.14:len-.14;
    m.box(dx,EAVE*.5,.12,.14,EAVE,.14,metal,ENAMEL);
    if(isSouth)gothicMedallion(m,.92,2.25,0);
  }
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.2,cutStone,CUT_STONE,0);
  if(lod===2){
    face(m,0,len,FLOOR1,EAVE,taupeDeep,FAR_BRICK,0);
  }else{
    const bw=2.15;
    face(m,0,1.2,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
    brickWindowBand(m,1.2,1.2+bw,FLOOR1,EAVE,5,2,creamBrick,cutStone);
    face(m,1.2+bw,len-1.2-bw,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
    brickWindowBand(m,len-1.2-bw,len-1.2,FLOOR1,EAVE,5,2,creamBrick,cutStone);
    face(m,len-1.2,len,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
  }
  belt(m,0,len,EAVE-.26,EAVE+.12,.2,cutStone,CUT_STONE,0);
  if(!isSouth){
    // Open NE corner terrace railing.
    railing(m,.18,len-.18,EAVE+.12,.06,.06,'picket',railInk);
  }
}

/** North elevation facing the narrow walk beside Chapel & St. Paul's (projections <= 0.18 m). */
function northFacade(m,wall,lod){
  const {len,foot,level}=wall,near=lod===0;
  if(lod<2){
    const n=8,step=len/n,holes=[];
    for(let i=0;i<n;i++){
      const c=(i+.5)*step,g=level(c);
      holes.push([c-.85,c+.85,Math.max(g+.7,.9),2.95]);
    }
    if(near)piercedWall(m,0,len,foot,FLOOR1,holes,limestone,9,0);
    else face(m,0,len,foot,FLOOR1,limestone,9,0);
    for(const [l,r,y0,y1] of holes){
      glazing(m,l,r,y0,y1,near?-.1:.03,2,1,glassShop,IRON_SASH);
      if(near)recess(m,l,r,y0,y1,.1,limestone,CUT_STONE,0);
    }
  }else face(m,0,len,foot,FLOOR1,limestone,9,0);
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.16,cutStone,CUT_STONE,0);
  if(lod===2){
    face(m,0,len,FLOOR1,EAVE,taupeDeep,FAR_BRICK,0);
  }else{
    const n=12,pitch=len/n,bw=Math.min(2.3,pitch*.58);
    let last=0;
    for(let i=0;i<n;i++){
      const c=(i+.5)*pitch,bl=c-bw/2,br=c+bw/2;
      face(m,last,bl,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
      brickWindowBand(m,bl,br,FLOOR1,EAVE,5,2,creamBrick,cutStone);
      last=br;
    }
    face(m,last,len,FLOOR1,EAVE,taupeDeep,STREET_BRICK,0);
  }
  belt(m,0,len,EAVE-.26,EAVE+.12,.16,cutStone,CUT_STONE,0);
  // NW corner open 7th-floor roof terrace railing.
  railing(m,len-10.2,len-.18,EAVE+.12,.06,.06,'picket',railInk);
}

/** Recessed West return bays (faces 2 & 21) beside the hero front. */
function westReturn(m,wall,lod){
  const {len,foot,level}=wall,near=lod===0,g=level(len/2);
  if(lod<2){
    const wy0=Math.max(g+.65,.85),wy1=3.25;
    if(near)piercedWall(m,0,len,foot,FLOOR1,[[len*.2,len*.8,wy0,wy1]],limestone,9,0);
    else face(m,0,len,foot,FLOOR1,limestone,9,0);
    glazing(m,len*.2,len*.8,wy0,wy1,near?-.12:.03,1,1,glassShop,IRON_SASH);
    if(near)recess(m,len*.2,len*.8,wy0,wy1,.12,limestone,CUT_STONE,0);
  }else face(m,0,len,foot,FLOOR1,limestone,9,0);
  belt(m,0,len,FLOOR1-.28,FLOOR1+.08,.18,cutStone,CUT_STONE,0);
  if(lod===2){
    face(m,0,len,FLOOR1,EAVE,taupe,FAR_BRICK,0);
  }else{
    const bw=Math.min(1.9,len*.62),c=len/2;
    face(m,0,c-bw/2,FLOOR1,EAVE,taupe,STREET_BRICK,0);
    brickWindowBand(m,c-bw/2,c+bw/2,FLOOR1,EAVE,5,1,creamBrick,cutStone);
    face(m,c+bw/2,len,FLOOR1,EAVE,taupe,STREET_BRICK,0);
  }
  belt(m,0,len,EAVE-.26,EAVE+.12,.18,cutStone,CUT_STONE,0);
  railing(m,.12,len-.12,EAVE+.12,.06,.06,'picket',railInk);
}

/** Setback 7th-floor attic mass and pitched dark slate roof matching 2017 LiDAR. */
function atticAndRoof(m,base,lod){
  const W=46.8,D=20.4,hw=W/2,hd=D/2;
  m.at(BLDG_CX,base,BLDG_CZ,BLDG_ANGLE);
  // 7th-floor attic walls.
  const h7=FLOOR7_TOP-EAVE;
  m.box(0,EAVE+h7/2,0,W,h7,D,taupe,lod===2?FAR_BRICK:STREET_BRICK,3.2,true);
  if(lod<2){
    // Window bands on South, North and East attic walls.
    for(const [side,count] of [[1,10],[-1,10]]){
      const z=side*hd;
      for(let i=0;i<count;i++){
        const x=-hw+(i+.5)*W/count;
        const p=[[x-.72,EAVE+.72,z+side*.03],[x+.72,EAVE+.72,z+side*.03],
          [x+.72,FLOOR7_TOP-.72,z+side*.03],[x-.72,FLOOR7_TOP-.72,z+side*.03]];
        m.quad(...(side>0?p:[p[1],p[0],p[3],p[2]]),glassRes,IRON_SASH,2,1);
      }
    }
    // Dark-clad shed/box dormer rising above the slate slope behind the NW corner terrace.
    m.box(-hw+4.5,FLOOR7_TOP+.55,-hd+1.2,6.2,1.65,2.4,metal,ENAMEL);
    // Smooth limestone eave band around the 7th-floor attic.
    m.box(0,FLOOR7_TOP-.06,0,W+.46,.22,D+.46,cutStone,CUT_STONE,0,true);
  }
  // Steeply pitched dark slate hipped roof (ridge ~24.90 m above base).
  hipRoof(m,0,FLOOR7_TOP-.02,0,W+.6,D+.6,RIDGE-FLOOR7_TOP,slate,13,0.28);
}

export function presHouseApartments(m,b,w,lod){
  const base=b[3];
  m.buildingLod=lod;
  // Continuous flat deck at top of Floor 6 guarantees 100% roof coverage
  // at every LOD and forms the open corner roof terraces on Floor 7.
  m.at().flat(b[6],base+EAVE,deckGray,10,4.0);
  const n=b[6][0].length/2;
  for(let i=0;i<n;i++){
    const wall=facade(m,b,w,i);
    if(i===0)westHero(m,wall,lod);
    else if(i===2||i===21)westReturn(m,wall,lod);
    else if(i===4)northFacade(m,wall,lod);
    else if(i===5)eastFacade(m,wall,lod,false,false);
    else if(i===7)eastFacade(m,wall,lod,true,false);
    else if(i===9)eastFacade(m,wall,lod,false,true);
    else if(i===10)southWing(m,wall,lod,'east');
    else if(i===12||i===16)southBayTower(m,wall,lod);
    else if(i===14)southWing(m,wall,lod,'center');
    else if(i===18)southWing(m,wall,lod,'west');
    else{
      // Short return segments (1, 3, 6, 8, 11, 13, 15, 17, 19, 20, 22).
      const brickTint=(i<=6||i===8||i===19||i===20)?taupeDeep:taupe;
      face(m,0,wall.len,wall.foot,FLOOR1,limestone,9,0);
      face(m,0,wall.len,FLOOR1,EAVE,brickTint,lod===2?FAR_BRICK:STREET_BRICK,0);
      if(lod<2&&wall.len>.35){
        belt(m,0,wall.len,FLOOR1-.28,FLOOR1+.08,.16,cutStone,CUT_STONE,0);
        belt(m,0,wall.len,EAVE-.26,EAVE+.12,.16,cutStone,CUT_STONE,0);
      }
      // Projecting South bay tower side walls carry up through Floor 7.
      if(i===11||i===13||i===15||i===17){
        face(m,0,wall.len,EAVE,FLOOR7_TOP,creamBrick,lod===2?FAR_BRICK:STREET_BRICK,0);
      }
    }
  }
  atticAndRoof(m,base,lod);
  m.at();
}

// =========================================================================
// Pres House Chapel — 731 State Street (OSM 360719077)
// Collegiate Gothic Revival Wisconsin limestone, steep dark slate gables,
// leaded stained glass, half-timbered oriel, and octagonal lantern tower.
// =========================================================================
const chapelStone=0xeee6d4;
const chapelRubble=9.0625; // activates coursed random-ashlar rubble bond
const chapelTrim=0xe0d6c2;
const chapelSlate=0x494f54;
const chapelGlass=0x6b7c86;
const oakDark=0x4a3425;
const orielTimber=0x3f2d23;
const orielPanel=0xe8dfcb;

const NAVE_EAVE=10.4;
const NAVE_PEAK=15.8;
const WING_PEAK=14.8;
const TOWER_SHAFT=19.2;
const TOWER_TOP=25.4;

/** Outward-facing pointed Gothic arch leaded-glass head fan. */
function pointedGlassFan(m,cx,spring,halfW,rise,gz,segs=6,glassTint=chapelGlass,tile=LEADED){
  const pt=(side,t)=>{
    const k=Math.sin(t*Math.PI*.5);
    return [cx+side*halfW*(1-t*t),spring+rise*k,gz];
  };
  const stepCount=Math.max(3,Math.floor(segs/2));
  for(const side of [-1,1]){
    for(let i=0;i<stepCount;i++){
      const p0=pt(side,i/stepCount),p1=pt(side,(i+1)/stepCount);
      if(side<0)m.tri([cx,spring,gz],p1,p0,glassTint,tile);
      else m.tri([cx,spring,gz],p0,p1,glassTint,tile);
    }
  }
}

/** Tall Gothic lancet window with pointed stone archivolt and leaded head fan. */
function lancetWindow(m,cx,y0,y1,w,d,lod,spandrelTint=null,spandrelTile=null,spandrelTop=0){
  const r=w/2,rise=r*1.15,spring=y1-rise,thick=.12;
  if(lod===0){
    const gz=d-.1;
    glazing(m,cx-r-.02,cx+r+.02,y0-.02,spring+.02,gz,1,3,chapelGlass,LEADED);
    pointedGlassFan(m,cx,spring,r+.02,rise+.02,gz,8,chapelGlass,LEADED);
    pointedArch(m,cx,spring,spandrelTop||(y1+thick),r,rise,d,spandrelTint,spandrelTile,chapelTrim,8,gz,thick);
    openRecess(m,cx-r,cx+r,y0,spring,.1,chapelTrim,CUT_STONE,d);
    belt(m,cx-r-.08,cx+r+.08,y0-.1,y0,.08,chapelTrim,CUT_STONE,d);
  }else if(lod===1){
    const gz=d+.02;
    glazing(m,cx-r,cx+r,y0,spring,gz,1,3,chapelGlass,LEADED);
    pointedGlassFan(m,cx,spring,r,rise,gz,6,chapelGlass,LEADED);
    pointedArch(m,cx,spring,y1+thick,r,rise,d,null,null,chapelTrim,6,d,thick);
  }else{
    const gz=d+.02;
    glazing(m,cx-r,cx+r,y0,spring,gz,1,2,chapelGlass,LEADED);
    pointedGlassFan(m,cx,spring,r,rise,gz,4,chapelGlass,LEADED);
  }
}

/** Masonry wall band pierced cleanly for a row of same-height Gothic lancets. */
function chapelLancetBand(m,l,r,foot,top,lancets,wallTile,lod){
  if(lod===0&&lancets.length){
    const [,ly0,ly1,lw]=lancets[0];
    const rw=lw/2,spring=ly1-rw*1.15,archTop=ly1+.12;
    piercedWall(m,l,r,foot,spring,lancets.map(([cx,y0])=>[cx-rw,cx+rw,y0,spring]),chapelStone,wallTile,0);
    piercedWall(m,l,r,spring,archTop,lancets.map(([cx])=>[cx-rw-.12,cx+rw+.12,spring,archTop]),chapelStone,wallTile,0);
    face(m,l,r,archTop,top,chapelStone,wallTile,0);
    for(const [cx,y0,y1,w] of lancets){
      lancetWindow(m,cx,y0,y1,w,0,lod,chapelStone,wallTile,archTop);
    }
  }else{
    face(m,l,r,foot,top,chapelStone,wallTile,0);
    for(const [cx,y0,y1,w] of lancets){
      lancetWindow(m,cx,y0,y1,w,0,lod);
    }
  }
}

/** Steep stone-coped gable triangle + pitched slate roof extension. */
function chapelGable(m,cx,eaveY,peakY,width,roofDepth,d,lod){
  const half=width/2,l=cx-half,r=cx+half;
  m.tri([l,eaveY,d],[r,eaveY,d],[cx,peakY,d],chapelStone,lod===2?CUT_STONE:chapelRubble,width/3,(peakY-eaveY)/3);
  for(const s of [-1,1]){
    const ex=s<0?l-.18:r+.18,ey=eaveY-.12;
    m.tube([ex,ey,d+.08],[cx,peakY+.16,d+.08],.18,.18,chapelTrim,4,CUT_STONE);
    const p0=[ex,ey,d+.15],p1=[cx,peakY+.08,d+.15],p2=[cx,peakY+.08,d-roofDepth],p3=[ex,ey,d-roofDepth];
    if(s<0)m.quad(p0,p1,p2,p3,chapelSlate,13,3,roofDepth/3);
    else m.quad(p3,p2,p1,p0,chapelSlate,13,3,roofDepth/3);
  }
}

/** Square-to-octagonal Gothic Revival bell tower matching 2017 LiDAR p97=25.9 m. */
function bellTower(m,base,lod){
  // Straddles the NW junction of the Nave and North wing inside b[6].
  const tx=100.2,tz=263.0,s=5.4,hs=s/2;
  m.at(tx,base,tz,0.015);
  m.box(0,TOWER_SHAFT/2,0,s,TOWER_SHAFT,s,chapelStone,lod===2?CUT_STONE:chapelRubble,3.2,true);
  if(lod<2){
    // Stepped corner buttresses & string courses.
    for(const sx of [-1,1])for(const sz of [-1,1]){
      m.box(sx*(hs+.06),7.5,sz*(hs+.06),.72,15.0,.72,chapelTrim,CUT_STONE,0,true);
      m.box(sx*(hs+.04),TOWER_SHAFT-1.5,sz*(hs+.04),.54,3.8,.54,chapelTrim,CUT_STONE,0,true);
      // Corner pinnacles flanking the octagonal lantern.
      m.cyl(sx*(hs-.15),TOWER_SHAFT+1.1,sz*(hs-.15),.28,2.2,chapelTrim,4,0.04,CUT_STONE);
    }
    for(const y of [10.6,13.9,TOWER_SHAFT]){
      m.box(0,y,0,s+.36,.28,s+.36,chapelTrim,CUT_STONE,0,true);
    }
    // Paired louvered belfry lancets on all 4 faces, aligned with tower rotation.
    const old=saveFrame(m);
    for(let f=0;f<4;f++){
      const a=0.015-f*Math.PI/2;
      m.at(tx-Math.sin(a)*hs,base,tz+Math.cos(a)*hs,a);
      for(const ux of [-.82,.82]){
        m.panel(ux,16.1,.04,.95,3.2,0x464849,LOUVRES,1,2);
        pointedArch(m,ux,17.3,18.4,.48,.62,.05,null,null,chapelTrim,6,.02,.1);
      }
    }
    restoreFrame(m,old);
  }
  // Octagonal pierced stone lantern crown (19.2..25.4 m).
  const r=2.08,sides=8,lBase=TOWER_SHAFT,lTop=TOWER_TOP;
  m.cyl(0,(lBase+lTop)/2,0,r,lTop-lBase,chapelStone,sides,r,CUT_STONE);
  if(lod<2){
    m.cyl(0,lTop+.12,0,r+.14,.28,chapelTrim,sides,r+.14,CUT_STONE);
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides;
      const px=Math.cos(a)*r,pz=Math.sin(a)*r;
      // Corner piers + pinnacle finials rising to ~25.8 m.
      m.box(px,(lBase+lTop)/2,pz,.34,lTop-lBase,.34,chapelTrim,CUT_STONE);
      m.cyl(px,lTop+.45,pz,.18,.65,chapelTrim,4,.02,CUT_STONE);
      // Recessed dark arched openings between octagonal piers (CCW outward winding).
      const ma=(i+.5)*Math.PI*2/sides;
      m.quad(
        [Math.cos(ma+.18)*(r+.03),lBase+.9,Math.sin(ma+.18)*(r+.03)],
        [Math.cos(ma-.18)*(r+.03),lBase+.9,Math.sin(ma-.18)*(r+.03)],
        [Math.cos(ma-.18)*(r+.03),lTop-.95,Math.sin(ma-.18)*(r+.03)],
        [Math.cos(ma+.18)*(r+.03),lTop-.95,Math.sin(ma+.18)*(r+.03)],
        0x2e3136,ENAMEL);
    }
  }
}

export function presHouseChapel(m,b,w,lod){
  const base=b[3];
  m.buildingLod=lod;
  // Continuous inner roof cap at nave eave guarantees 0 gaps in roof-coverage.
  m.at().flat(b[6],base+NAVE_EAVE,chapelSlate,10,4.0);
  const n=b[6][0].length/2;
  for(let i=0;i<n;i++){
    const {len,foot,level}=facade(m,b,w,i);
    if(i===13){
      // Hero West nave front on East Campus Mall (8.30 m): triple pointed-arch arcade + tall nave window + gable.
      const g=level(len/2),near=lod===0;
      const wallTile=lod===2?CUT_STONE:chapelRubble;
      const spring=2.35,thick=.16;
      const bays=[0,1,2].map(k=>{
        const cx=len*(k+.5)/3,rw=k===1?1.08:.72;
        return {k,cx,rw,y0:k===1?g:g+.15};
      });
      if(near){
        piercedWall(m,0,len,foot,spring,bays.map(o=>[o.cx-o.rw,o.cx+o.rw,o.y0,spring]),chapelStone,wallTile,0);
        piercedWall(m,0,len,spring,4.15,bays.map(o=>[o.cx-o.rw-thick,o.cx+o.rw+thick,spring,4.15]),chapelStone,wallTile,0);
        for(const {k,cx,rw,y0} of bays){
          const back=-.48,rise=rw*1.2;
          if(k===1){
            m.panel(cx,(g+spring)/2,back,2*rw+.04,spring-g+.04,oakDark,OAK);
            m.panel(cx,(g+spring)/2,back+.025,.04,spring-g-.06,0x221d1a,ENAMEL);
            m.panel(cx,spring,back+.02,2*rw,.07,0x2e2118,OAK);
            pointedGlassFan(m,cx,spring,rw+.03,rise+.03,back,8,oakDark,OAK);
            openRecess(m,cx-rw,cx+rw,g,spring,.48,chapelTrim,CUT_STONE,0);
          }else{
            glazing(m,cx-rw-.02,cx+rw+.02,y0-.02,spring+.02,back,1,2,chapelGlass,LEADED);
            pointedGlassFan(m,cx,spring,rw+.02,rise+.02,back,8,chapelGlass,LEADED);
            openRecess(m,cx-rw,cx+rw,y0,spring,.48,chapelTrim,CUT_STONE,0);
          }
          pointedArch(m,cx,spring,4.15,rw,rise,0,chapelStone,wallTile,chapelTrim,8,back,thick);
        }
      }else{
        face(m,0,len,foot,4.15,chapelStone,wallTile,0);
        const gz=.02,segs=lod===1?6:4;
        for(const {k,cx,rw,y0} of bays){
          const rise=rw*1.2;
          if(k===1){
            m.panel(cx,(g+spring)/2,gz,2*rw,spring-g,oakDark,OAK);
            pointedGlassFan(m,cx,spring,rw,rise,gz,segs,oakDark,OAK);
          }else{
            glazing(m,cx-rw,cx+rw,y0,spring,gz,1,2,chapelGlass,LEADED);
            pointedGlassFan(m,cx,spring,rw,rise,gz,segs,chapelGlass,LEADED);
          }
          if(lod===1)pointedArch(m,cx,spring,4.15,rw,rise,0,null,null,chapelTrim,6,0,thick);
        }
      }
      // Carved stone tracery band + monumental pointed-arch nave window.
      if(lod<2)belt(m,0,len,4.15,4.55,.12,chapelTrim,CUT_STONE,0);
      chapelLancetBand(m,0,len,4.15,NAVE_EAVE,[[len/2,4.75,9.65,4.15]],wallTile,lod);
      if(near){
        for(const s of [-.72,0,.72])blade(m,len/2+s,.12,4.75,8.7,.06,chapelTrim,CUT_STONE,-.08);
      }
      chapelGable(m,len/2,NAVE_EAVE,NAVE_PEAK,len+.3,22.8,0,lod);
      polishPresHouseChapel(m,len,lod,13);
    }else if(i===4){
      // North State Street gable front (12.0 m). Ground drops sharply toward State St.
      const wallTile=lod===2?CUT_STONE:chapelRubble;
      chapelLancetBand(m,0,len,foot,3.5,[-2.8,0,2.8].map(s=>[len/2+s,-.3,2.35,1.25]),wallTile,lod);
      chapelLancetBand(m,0,len,3.5,NAVE_EAVE,[[len/2,4.2,9.35,3.7]],wallTile,lod);
      if(lod<2)belt(m,0,len,3.2,3.5,.14,chapelTrim,CUT_STONE,0);
      chapelGable(m,len/2,NAVE_EAVE,WING_PEAK,len+.3,20.4,0,lod);
      polishPresHouseChapel(m,len,lod,4);
    }else if(i===3){
      // West wall of North wing (15.10 m) with distinctive dark half-timbered oriel window.
      const near=lod===0,wallTile=lod===2?CUT_STONE:chapelRubble;
      chapelLancetBand(m,0,len,foot,NAVE_EAVE,[[len*.82,3.4,7.6,1.3]],wallTile,lod);
      if(lod<2){
        const ox=len*.44,ow=4.6,od=.88,oy0=3.4,oy1=7.2;
        m.box(ox,(oy0+oy1)/2,od/2,ow,oy1-oy0,od,orielPanel,ENAMEL);
        glazing(m,ox-ow*.38,ox+ow*.38,oy0+.9,oy1-.7,od+.02,4,1,chapelGlass,LEADED);
        if(near){
          for(const ux of [ox-ow/2,ox-ow*.18,ox+ow*.18,ox+ow/2]){
            m.box(ux,(oy0+oy1)/2,od+.02,.14,oy1-oy0,.08,orielTimber,OAK);
          }
          for(const uy of [oy0,oy0+.88,oy1-.68,oy1]){
            m.box(ox,uy,od+.02,ow+.08,.16,.08,orielTimber,OAK);
          }
        }
      }
    }else if(i===10){
      // South nave wall (22.80 m) facing narrow alley (projections <= 0.20 m).
      const near=lod===0,wallTile=lod===2?CUT_STONE:chapelRubble;
      chapelLancetBand(m,0,len,foot,NAVE_EAVE,[0,1,2,3,4].map(k=>[len*(k+.5)/5,3.2,8.4,1.55]),wallTile,lod);
      if(near){
        for(let k=1;k<5;k++)blade(m,len*k/5,.46,0,NAVE_EAVE,.18,chapelTrim,CUT_STONE,0);
      }
    }else if(i===5){
      // East wall of North wing (23.50 m).
      const wallTile=lod===2?CUT_STONE:chapelRubble;
      chapelLancetBand(m,0,len,foot,NAVE_EAVE,[0,1,2,3,4].map(k=>[len*(k+.5)/5,3.4,8.2,1.35]),wallTile,lod);
    }else if(i===6||i===7||i===8){
      // 3-sided polygonal East chancel apse.
      const wallTile=lod===2?CUT_STONE:chapelRubble;
      if(i===7)chapelLancetBand(m,0,len,foot,NAVE_EAVE,[[len/2,3.0,8.5,1.6]],wallTile,lod);
      else face(m,0,len,foot,NAVE_EAVE,chapelStone,wallTile,0);
    }else{
      face(m,0,len,foot,NAVE_EAVE,chapelStone,lod===2?CUT_STONE:chapelRubble,0);
    }
  }
  bellTower(m,base,lod);
  m.at();
}
