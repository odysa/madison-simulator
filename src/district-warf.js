// UW 487, WARF Office Building (610 Walnut Street).
// Mid-century 14-storey precast concrete tower with chamfered corner piers,
// 7-bay finned west & south facades, two ~9 m recessed northeast corners open
// at walking height, cantilevered paired-row upper crown, rooftop enclosures,
// and north entrance stairs connecting to Walnut Street walks. See tests/warf.md.
import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,GLASS,IRON_SASH,LOUVRES,PAVING,STAIR,capitals} from './landmark-surfaces.js';
import {face,shelf,blade,glazing,doors} from './landmark-corridor-kit.js';
import {elevations,soffit} from './district-kit.js';
import {
  baseY,plazaY,crownY,roofY,parapetY,shaftY,pentY,
  diagNW,diagSE,diagLen,sA,sB,sD,sE,ptA,ptB,ptD,ptE,nwCorner,seCorner,
  northStair,eastStair,flagpoles,centerPlanter,warfFootprint
} from './warf-site.js';

const stone=0xd6cfc2,stoneDark=0xc2bab0,stonePlinth=0xb7afa2;
const bronze=0x39332d,railMetal=0xb8bcb9,darkRoof=0x3b3d3e,gravel=0xa7a398;
const glassDark=0x5d574e,glassCrown=0x524c44,soil=0x5e4a38,shrub=0x4f613b;
const footY=3.8; // Stays >=3.0 m so drone-roof quarter-metre range fits comfortably.

// Paired upper window row bands inside the 2-storey cantilevered crown (50.6..60.48 m).
const r1Lo=51.85,r1Hi=53.95,r2Lo=55.15,r2Hi=57.25;

// Finned 31.5 m west (edge 0) and south (edge 16) facades: 7 bays at 4.50 m spacing,
// deep precast vertical fins below the crown, and 2 paired rows of punched upper windows.
function finnedWall(m,a,lod,south){
  const bays=7,pitch=a/bays;
  const finW=.60,finD=.58;
  if(lod===2){
    glazing(m,0,a,footY,crownY,0,bays*2,12,glassDark);
    face(m,0,a,crownY,parapetY,stone,CUT_STONE,0);
    return
  }
  if(lod===1){
    glazing(m,0,a,footY,crownY,0,bays*2,12,glassDark);
    face(m,0,a,crownY,parapetY,stone,CUT_STONE,.08);
    glazing(m,0,a,r1Lo,r1Hi,.10,bays,1,glassCrown);
    glazing(m,0,a,r2Lo,r2Hi,.10,bays,1,glassCrown);
    return
  }
  // LOD 0: deeply recessed curtain wall per bay + 8 vertical precast fins + paired upper rows.
  for(let i=0;i<bays;i++){
    const l=i*pitch+finW*.5,r=(i+1)*pitch-finW*.5;
    const isSouthEntry=south&&i===4;
    if(isSouthEntry){
      // Preserve south directory entrance right at Bay 4 center (u=20.25, door at 20.20).
      glazing(m,l,r,plazaY+3.3,crownY,-finD,2,11,glassDark);
      face(m,l,r,plazaY+2.95,plazaY+3.32,bronze,ENAMEL,-finD+.04);
      // Recessed glazed vestibule sides, glazed transom and double doors with GLASS near (-2114.20, 100.19).
      const cx=(l+r)*.5;
      glazing(m,l,cx-1.0,plazaY,plazaY+2.95,-finD,1,1,glassDark,GLASS);
      glazing(m,cx+1.0,r,plazaY,plazaY+2.95,-finD,1,1,glassDark,GLASS);
      glazing(m,cx-1.0,cx+1.0,plazaY+2.33,plazaY+2.95,-finD,2,1,glassDark,GLASS);
      doors(m,cx,plazaY,-finD,1,bronze,0x9ea5a4);
      shelf(m,l,r,plazaY-.01,-finD,.12,stonePlinth,true,PAVING);
      shelf(m,l,r,plazaY+2.95,-finD,.22,bronze,false,ENAMEL);
      face(m,l,r,plazaY+2.95,plazaY+3.22,bronze,ENAMEL,.22);
      shelf(m,l,r,plazaY+3.22,-finD,.22,bronze,true,ENAMEL);
      capitals(m,'WARF',cx,plazaY+3.08,.24,1.25,.14,0xf0eadc);
    }else{
      face(m,l,r,footY,plazaY+.18,stonePlinth,CUT_STONE,-finD);
      shelf(m,l,r,plazaY+.18,-finD,.06,stonePlinth,true,CUT_STONE);
      glazing(m,l,r,plazaY+.18,crownY,-finD,2,12,glassDark);
    }
    // Lower soffit under the cantilevered crown inside each bay.
    shelf(m,l,r,crownY,-finD,.06,stoneDark,false,CUT_STONE);
  }
  // 8 vertical precast concrete fins (including both end piers of the 7-bay grid).
  for(let i=0;i<=bays;i++){
    const x=i*pitch;
    const w=i===0||i===bays?finW*.5:finW;
    const cx=i===0?w*.5:i===bays?a-w*.5:x;
    blade(m,cx,w,footY,crownY,.06,stone,CUT_STONE,-finD);
  }
  // Paired upper window rows (Floors 13 & 14) framed in solid pale precast concrete.
  face(m,0,a,crownY,r1Lo,stone,CUT_STONE,.06);
  face(m,0,a,r1Hi,r2Lo,stone,CUT_STONE,.06);
  face(m,0,a,r2Hi,parapetY,stone,CUT_STONE,.06);
  for(let i=0;i<bays;i++){
    const bl=i*pitch,br=(i+1)*pitch;
    const wl=bl+.62,wr=br-.62;
    for(const [y0,y1] of [[r1Lo,r1Hi],[r2Lo,r2Hi]]){
      face(m,bl,wl,y0,y1,stone,CUT_STONE,.06);
      face(m,wr,br,y0,y1,stone,CUT_STONE,.06);
      glazing(m,wl,wr,y0,y1,-.10,2,1,glassCrown);
      shelf(m,wl,wr,y0,-.10,.06,stoneDark,true,CUT_STONE);
      shelf(m,wl,wr,y1,-.10,.06,shade(stone,.76),false,CUT_STONE);
    }
  }
}

// North (edge 6, 7.1 m) and East (edge 10, 7.2 m) end walls: recessed 4-pane dark
// bronze curtain wall below the crown, continuous paired upper window ribbons above.
function endWall(m,a,lod){
  if(lod){
    glazing(m,0,a,footY,crownY,0,4,12,glassDark);
    face(m,0,a,crownY,parapetY,stone,CUT_STONE,lod===1?.08:0);
    if(lod===1){
      glazing(m,0,a,r1Lo,r1Hi,.10,4,1,glassCrown);
      glazing(m,0,a,r2Lo,r2Hi,.10,4,1,glassCrown);
    }
    return
  }
  face(m,0,a,footY,plazaY+.18,stonePlinth,CUT_STONE,0);
  const d=.48;
  glazing(m,0,a,plazaY+.18,crownY,-d,4,12,glassDark);
  shelf(m,0,a,crownY,-d,.08,stoneDark,false,CUT_STONE);
  face(m,0,a,crownY,r1Lo,stone,CUT_STONE,.08);
  glazing(m,0,a,r1Lo,r1Hi,.04,4,1,glassCrown);
  face(m,0,a,r1Hi,r2Lo,stone,CUT_STONE,.08);
  glazing(m,0,a,r2Lo,r2Hi,.04,4,1,glassCrown);
  face(m,0,a,r2Hi,parapetY,stone,CUT_STONE,.08);
}

// Corner chamfer piers (NW, SE, SW): massive solid pale precast shafts below floor 13,
// flaring slightly into the glazed paired-row upper corner crown.
function cornerPier(m,a,lod,wide){
  if(lod){
    face(m,0,a,footY,parapetY,stone,CUT_STONE,0);
    return
  }
  const cf=.08;
  face(m,0,a,footY,crownY,stone,CUT_STONE,0);
  if(wide){
    // Subtle tapered corbel underside where the 2-storey corner crown overhangs the pier.
    m.quad([0,crownY-.65,0],[a,crownY-.65,0],[a,crownY,cf],[0,crownY,cf],stoneDark,CUT_STONE);
  }
  face(m,0,a,crownY,r1Lo,stone,CUT_STONE,cf);
  if(wide){
    glazing(m,0,a,r1Lo,r1Hi,cf-.03,Math.max(1,Math.round(a/1.4)),1,glassCrown);
    face(m,0,a,r1Hi,r2Lo,stone,CUT_STONE,cf);
    glazing(m,0,a,r2Lo,r2Hi,cf-.03,Math.max(1,Math.round(a/1.4)),1,glassCrown);
  }else{
    face(m,0,a,r1Lo,r2Hi,stone,CUT_STONE,cf);
  }
  face(m,0,a,r2Hi,parapetY,stone,CUT_STONE,cf);
}

// Northeast diagonal cantilevered 2-storey crown (Edge 7, 38.19 m) bridging cleanly
// across both ~9 m recessed corners, with subtle pilaster projections at the 3 piers.
function diagonalCrown(m,a,lod){
  if(lod){
    face(m,0,a,crownY,parapetY,stone,CUT_STONE,lod===1?.08:0);
    if(lod===1){
      glazing(m,0,a,r1Lo,r1Hi,.10,18,1,glassCrown);
      glazing(m,0,a,r2Lo,r2Hi,.10,18,1,glassCrown);
    }
    return
  }
  const cf=.08;
  face(m,0,a,crownY,r1Lo,stone,CUT_STONE,cf);
  glazing(m,0,a,r1Lo,r1Hi,cf-.04,18,1,glassCrown);
  face(m,0,a,r1Hi,r2Lo,stone,CUT_STONE,cf);
  glazing(m,0,a,r2Lo,r2Hi,cf-.04,18,1,glassCrown);
  face(m,0,a,r2Hi,parapetY,stone,CUT_STONE,cf);
  // Subtle vertical pilaster projections over SE Pier 1, Center Pier 2, and NW Pier 3
  // (matching the notched crown silhouette visible in the 2026 orthophoto & UW photo).
  // Remember Edge 7 local u runs from SE (v7, u=0) to NW (v6, u=diagLen).
  const piers=[[0,diagLen-sE],[diagLen-sD,diagLen-sB],[diagLen-sA,diagLen]];
  for(const [l,r] of piers){
    const w=r-l,cx=(l+r)*.5;
    for(const [y0,y1] of [[crownY,r1Lo],[r1Hi,r2Lo],[r2Hi,parapetY]]){
      blade(m,cx,w,y0,y1,.16,stone,CUT_STONE,cf);
    }
  }
}

// Lower 12-storey recessed northeast facade: three massive chamfered precast piers
// framing two ~9 m x 9 m 90-degree recessed corners open at walking height.
function recessedNortheast(m,lod){
  // Three diagonal pier outer faces along Edge 7 (local u from SE v7 -> NW v6).
  const dx=diagNW[0]-diagSE[0],dz=diagNW[1]-diagSE[1];
  m.at(diagSE[0],0,diagSE[1],Math.atan2(dz,dx));
  const piers=[[0,diagLen-sE],[diagLen-sD,diagLen-sB],[diagLen-sA,diagLen]];
  for(let k=0;k<piers.length;k++){
    const [l,r]=piers[k];
    face(m,l,r,footY,crownY,stone,CUT_STONE,0);
    if(!lod){
      // Corbel transition up to the slightly projecting crown.
      m.quad([l,crownY-.65,0],[r,crownY-.65,0],[r,crownY,.16],[l,crownY,.16],stoneDark,CUT_STONE);
      // Center Pier 2 vertical architectural reveal groove (visible in UW photo).
      if(k===1){
        const mid=(l+r)*.5;
        face(m,mid-.14,mid+.14,footY,parapetY,stoneDark,CUT_STONE,.02);
      }
    }
  }
  m.at();

  // Four perpendicular ~9 m curtain walls forming the two 90-degree recessed corners.
  // Each segment is traversed CCW (right-to-left from outside so local +z points into plaza).
  const legs=[
    [ptB,nwCorner,true],   // NW recess, north-facing E-W wall (north lobby entrance)
    [nwCorner,ptA,false],  // NW recess, east-facing N-S wall
    [ptE,seCorner,false],  // SE recess, north-facing E-W wall
    [seCorner,ptD,true],   // SE recess, east-facing N-S wall (east plaza entrance)
  ];
  for(const [p0,p1,hasDoor] of legs){
    const lx=p1[0]-p0[0],lz=p1[1]-p0[1],len=Math.hypot(lx,lz);
    m.at(p0[0],0,p0[1],Math.atan2(lz,lx));
    if(lod){
      glazing(m,0,len,footY,crownY,0,4,12,glassDark);
      m.at();
      continue
    }
    const pierReturn=.65;
    // Solid precast pier return strip where each leg meets its outer pier, plus dark glazing.
    face(m,0,len,footY,plazaY+.14,stonePlinth,CUT_STONE,0);
    if(false){
    }else{
      // Narrow concrete end trim + 4-pane dark bronze 12-storey curtain wall.
      face(m,0,pierReturn,plazaY+.14,crownY,stoneDark,CUT_STONE,0);
      face(m,len-pierReturn,len,plazaY+.14,crownY,stoneDark,CUT_STONE,0);
      const gl=pierReturn,gr=len-pierReturn;
      if(hasDoor){
        // Sheltered recessed ground-floor lobby glazing, transom & double glass doors.
        glazing(m,gl,gr,plazaY+3.35,crownY,0,4,11,glassDark);
        face(m,gl,gr,plazaY+3.0,plazaY+3.35,bronze,ENAMEL,.04);
        const cx=(gl+gr)*.5;
        glazing(m,gl,cx-1.05,plazaY,plazaY+3.0,0,1,1,glassDark,GLASS);
        glazing(m,cx+1.05,gr,plazaY,plazaY+3.0,0,1,1,glassDark,GLASS);
        glazing(m,cx-1.05,cx+1.05,plazaY+2.33,plazaY+3.0,0,2,1,glassDark,GLASS);
        doors(m,cx,plazaY,0,1,bronze,0xa4abab);
        if(p0===ptB){
          // Main north entrance nameplate above doors.
          m.box(cx,plazaY+3.55,.07,3.1,.46,.08,0x272624,ENAMEL);
          capitals(m,'WARF BUILDING',cx,plazaY+3.55,.12,2.7,.17,0xf3ede0);
        }
      }else{
        glazing(m,gl,gr,plazaY+.14,crownY,0,4,12,glassDark);
      }
      // Slender dark bronze vertical mullions across the 4 bays of the recessed wall.
      for(let j=1;j<4;j++){
        const u=gl+(gr-gl)*j/4;
        face(m,u-.06,u+.06,plazaY+3.35,crownY,bronze,ENAMEL,.04);
      }
    }
    m.at();
  }

  // Dramatic triangular overhanging soffits at y=crownY (50.6 m) above BOTH ~9 m recessed corners.
  soffit(m,[...ptA,...ptB,...nwCorner],crownY,stoneDark,CUT_STONE);
  soffit(m,[...ptD,...ptE,...seCorner],crownY,stoneDark,CUT_STONE);
}

// Rooftop gravel deck (53.5 m above datum = 58.88 m), perimeter parapet (60.48 m),
// central mechanical penthouse (63.08 m), twin NW/SE square shaft enclosures (61.38 m),
// and west HVAC chiller unit (59.78 m).
function rooftop(m,p,lod){
  m.flat([p],roofY,gravel,10,4.5);
  // Inner parapet wall and top coping rim at LOD 0 so roof edge reads cleanly from aerial/drone views.
  if(!lod){
    const rimW=.48;
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const x=p[i],z=p[i+1],X=p[j],Z=p[j+1],a=Math.hypot(X-x,Z-z);
      if(a<.05)continue;
      m.at(x,0,z,Math.atan2(Z-z,X-x));
      // Inner face facing inward (-z) and coping top.
      m.quad([a,roofY,-rimW],[0,roofY,-rimW],[0,parapetY,-rimW],[a,parapetY,-rimW],stoneDark,CUT_STONE,a/3,.5);
      shelf(m,0,a,parapetY,-rimW,.08,stone,true,CUT_STONE);
    }
    m.at();
  }
  // 1. Central rectangular mechanical / elevator penthouse (57.7 m above datum = 63.08 m).
  const px=-2120.2,pz=82.8,pw=6.0,pd=11.8,ph=pentY-roofY;
  m.box(px,roofY+ph*.5,pz,pw,ph,pd,stone,CUT_STONE,3.4,true);
  if(!lod){
    m.quad([px-pw*.49,pentY+.01,pz+pd*.49],[px+pw*.49,pentY+.01,pz+pd*.49],
      [px+pw*.49,pentY+.01,pz-pd*.49],[px-pw*.49,pentY+.01,pz-pd*.49],darkRoof,10,2,4);
    // Mechanical louvre panels on east and west sides of the central penthouse.
    for(const s of [-1,1]){
      const x=px+s*(pw*.5+.02);
      m.quad(
        [x,roofY+.8,pz+(s>0?3.6:-3.6)],[x,roofY+.8,pz+(s>0?-3.6:3.6)],
        [x,pentY-.6,pz+(s>0?-3.6:3.6)],[x,pentY-.6,pz+(s>0?3.6:-3.6)],
        0x6e6d68,LOUVRES,3,2
      );
    }
  }
  // 2. Twin NW & SE square rooftop shaft enclosures (56.0 m above datum = 61.38 m).
  if(!lod){
    const sh=shaftY-roofY;
    for(const [sx,sz] of [[-2124.2,72.2],[-2110.5,85.8]]){
      const r=1.7;
      m.box(sx,roofY+sh*.44,sz,r*2,sh*.88,r*2,stoneDark,ENAMEL,2.2,true);
      // Low pyramidal metal hood matching the 2026 orthophoto.
      const eave=roofY+sh*.88,peak=[sx,shaftY,sz];
      const c0=[sx-r,eave,sz-r],c1=[sx+r,eave,sz-r],c2=[sx+r,eave,sz+r],c3=[sx-r,eave,sz+r];
      m.tri(c0,c3,peak,0xc8cac6,ENAMEL);
      m.tri(c3,c2,peak,0xbec1bd,ENAMEL);
      m.tri(c2,c1,peak,0xb2b5b1,ENAMEL);
      m.tri(c1,c0,peak,0xc2c5c1,ENAMEL);
    }
  }
  // 3. West rooftop HVAC fan/condenser rack (54.4 m above datum = 59.78 m).
  if(!lod){
    m.box(-2132.5,roofY+.45,89.0,2.1,.9,6.4,0x8c8d89,LOUVRES,2.5,true);
  }
}

// North entrance stairs, east plaza steps, retaining walls, planters and 3 flagpoles.
function plazaApproach(m,lod){
  if(lod===2)return;
  const stairStone=0xc5bdb0,riserStone=0xa8a093;
  // --- North Entrance Stairs (x0..x1, zToe..zTop, ascending south) ---
  {
    const {x0,x1,zToe,zTop,toeY,topY,count,rails}=northStair;
    const w=x1-x0,run=zTop-zToe;
    if(lod){
      m.quad([x0,topY,zTop],[x1,topY,zTop],[x1,toeY,zToe],[x0,toeY,zToe],stairStone,STAIR);
    }else{
      const stepZ=run/count,rise=(topY-toeY)/count;
      // Top landing bridge slab (zTop..zTop+0.55) at plazaY to meet graded upper plaza seamlessly.
      m.quad([x0,topY,zTop+.55],[x1,topY,zTop+.55],[x1,topY,zTop],[x0,topY,zTop],stairStone,PAVING,w/2,.4);
      for(let i=0;i<count;i++){
        const z0=zToe+i*stepZ,z1=z0+stepZ;
        const yLo=toeY+i*rise,yHi=yLo+rise;
        // Riser facing north (-z) and horizontal tread.
        m.quad([x1,i?yLo:yLo-.16,z0],[x0,i?yLo:yLo-.16,z0],[x0,yHi,z0],[x1,yHi,z0],riserStone,STAIR,w/1.4,1);
        m.quad([x0,yHi,z1],[x1,yHi,z1],[x1,yHi,z0],[x0,yHi,z0],stairStone,STAIR,w/1.4,1);
      }
      // Three metal handrails (left, center, right).
      for(const rx of rails){
        m.tube([rx,toeY+.92,zToe+.12],[rx,topY+.92,zTop-.05],.028,.028,railMetal,4,ENAMEL);
        for(let k=0;k<=2;k++){
          const f=k*.5,pz=zToe+.12+f*(run-.17),py=toeY+f*(topY-toeY);
          m.tube([rx,py,pz],[rx,py+.92,pz],.024,.024,railMetal,4,ENAMEL);
        }
      }
    }
  }
  // --- East Plaza Steps (z0..z1, xTop..xToe, descending east, strictly north of service ramp) ---
  {
    const {z0,z1,xTop,xToe,topY,toeY,count,rails}=eastStair;
    const w=z1-z0,run=xToe-xTop;
    if(lod){
      m.quad([xToe,toeY,z1],[xToe,toeY,z0],[xTop,topY,z0],[xTop,topY,z1],stairStone,STAIR);
    }else{
      const stepX=run/count,rise=(topY-toeY)/count;
      m.quad([xTop,topY,z1],[xTop,topY,z0],[xTop-.55,topY,z0],[xTop-.55,topY,z1],stairStone,PAVING,w/2,.4);
      for(let i=0;i<count;i++){
        const x1=xToe-i*stepX,x0=x1-stepX;
        const yLo=toeY+i*rise,yHi=yLo+rise;
        // Riser facing east (+x) and horizontal tread.
        m.quad([x1,i?yLo:yLo-.16,z0],[x1,i?yLo:yLo-.16,z1],[x1,yHi,z1],[x1,yHi,z0],riserStone,STAIR,w/1.4,1);
        m.quad([x1,yHi,z1],[x1,yHi,z0],[x0,yHi,z0],[x0,yHi,z1],stairStone,STAIR,w/1.4,1);
      }
      for(const rz of rails){
        m.tube([xToe-.12,toeY+.92,rz],[xTop+.05,topY+.92,rz],.028,.028,railMetal,4,ENAMEL);
        for(let k=0;k<=2;k++){
          const f=k*.5,px=xToe-.12-f*(run-.17),py=toeY+f*(topY-toeY);
          m.tube([px,py,rz],[px,py+.92,rz],.024,.024,railMetal,4,ENAMEL);
        }
      }
    }
  }
  if(lod)return;

  // Concrete retaining walls & raised planter curbs framing the upper NE plaza drop.
  const planter=(x0,x1,z0,z1,lo=3.9,hi=plazaY+.68)=>{
    const cx=(x0+x1)*.5,cz=(z0+z1)*.5,w=x1-x0,d=z1-z0;
    m.box(cx,(lo+hi)*.5,cz,w,hi-lo,d,stonePlinth,CUT_STONE,2.2,true);
    // Dark soil top and low evergreen shrub hedge inside the planter rim.
    m.quad([x0+.14,hi+.01,z1-.14],[x1-.14,hi+.01,z1-.14],
      [x1-.14,hi+.01,z0+.14],[x0+.14,hi+.01,z0+.14],soil,10,2,1);
    m.box(cx,hi+.26,cz,Math.max(.3,w-.45),.48,Math.max(.3,d-.45),shrub,10,1.6,true);
  };
  // North edge planters west and east of north stairs.
  planter(-2120.4,-2111.5,63.0,64.1);
  planter(-2120.9,-2119.9,60.6,63.5);
  planter(-2100.5,-2095.1,63.0,64.1);
  // East edge planters north and south of east stairs (stopping cleanly at z=90.3).
  planter(-2096.2,-2095.1,64.1,74.5);
  planter(-2096.2,-2095.1,84.5,90.3);
  // Center plaza square planter outside Center Pier 2.
  const [cpx,cpz,cpr]=centerPlanter;
  planter(cpx-cpr,cpx+cpr,cpz-cpr,cpz+cpr,plazaY-.2,plazaY+.72);

  // Three brushed-aluminum flagpoles on the NE plaza corner (visible in 2026 ortho & Panoramax).
  for(const [fx,fz] of flagpoles){
    m.box(fx,plazaY+.18,fz,.44,.38,.44,stonePlinth,CUT_STONE,1,true);
    m.tube([fx,plazaY+.36,fz],[fx,plazaY+9.6,fz],.065,.038,0xd0d4d2,5,ENAMEL);
  }
}

export function warfTower(m,b,w,lod){
  const start=m.tile.length,p=b[6][0];
  elevations(m,p,0,(a,i)=>{
    if(i===0)return finnedWall(m,a,lod,false);       // West 31.5 m finned wall
    if(i===16)return finnedWall(m,a,lod,true);       // South 31.5 m finned wall + directory entrance
    if(i===6||i===10)return endWall(m,a,lod);        // North 7.1 m & East 7.2 m end walls
    if(i===7)return diagonalCrown(m,a,lod);          // NE diagonal cantilevered 2-storey crown
    // Chamfered corner piers (SW chamfer i=17, NW i=1..5, SE i=8..9 & 11..15).
    cornerPier(m,a,lod,i===17||i===3||i===13||i===2||i===14);
  });
  recessedNortheast(m,lod);
  rooftop(m,p,lod);
  plazaApproach(m,lod);
  if(lod===1)(m.street||=[]).push([start,m.tile.length]);
  m.at()
}
