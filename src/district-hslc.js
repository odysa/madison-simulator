// Health Sciences Learning Center (UW 397, 750 Highland Ave).
// Warm precast limestone wings, recessed east entrance & glazed atrium,
// named curved sandstone wall, curved window band joining the Highland
// Avenue skywalk (#317), and curved north library facade.
import {shade} from './mesh.js';
import {capitals,CUT_STONE,ENAMEL,IRON_SASH,LOUVRES,PAINTED_SASH} from './landmark-surfaces.js';
import {elevations,plantRoom} from './district-kit.js';
import {belt,canopy,crest,doors,face,glazing,recess,shelf} from './landmark-corridor-kit.js';
import {
  lowRoof,lowParapet,northRoof,northParapet,stairTop,
  mainRoof,mainParapet,atriumRoof,atriumParapet,pentRoof,
  bendSouth,bendNorth,bendCrown,bendUnderside,neLowRing,westLowRing,
  mainRing,atriumSpine,northRing,stairRing,penthouseRing
} from './hslc-site.js';

function span(m,a,b,fn){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.01)return;
  m.at(a[0],0,a[1],Math.atan2(dz,dx));
  fn(len);
  m.at()
}

const stone=0xd2be9e,sand=0xcab08c,plinth=0xa79882,joint=0xa49278;
const enamel=0xc1c5c7,cap=0xdadad8,steel=0x6a7173,darkFrame=0x3b4043,silver=0xc8ccce;
const membrane=0x6e6c67,lightMembrane=0x9c9890,coping=0xd8d1c4;
const ribbonTint=[.65,.78,.89],atriumTint=[.56,.71,.84],lobbyTint=[.78,.89,.96];
const skywalkTint=[.736,.916,1.036];
const foot=-.45;

// Warm precast limestone spandrel with optional subtle horizontal panel reveal.
function stoneBand(m,l,r,b,t,z=0,tint=stone){
  face(m,l,r,b,t,tint,CUT_STONE,z);
  if(!m.buildingLod&&t-b>1.35&&r-l>2.5){
    const mid=(b+t)*.5;
    face(m,l,r,mid-.025,mid+.025,joint,CUT_STONE,z+.012)
  }
}

// Horizontal ribbon window strip with pale aluminum mullions (recessed at LOD 0).
function ribbonStrip(m,l,r,b,t,pitch=2.15,tint=ribbonTint,sash=PAINTED_SASH,z=0){
  const w=r-l;
  if(w<.12||t-b<.1)return;
  const cols=Math.max(1,Math.round(w/pitch));
  if(m.buildingLod){
    glazing(m,l,r,b,t,z,cols,1,tint,sash);
    return
  }
  const d=.16;
  recess(m,l,r,b,t,d,stone,CUT_STONE,z);
  glazing(m,l,r,b,t,z-d,cols,2,tint,sash);
  face(m,l,r,b-.045,b+.02,silver,ENAMEL,z+.018);
  face(m,l,r,t-.04,t+.02,darkFrame,ENAMEL,z-.02)
}

// Standard 3-storey upper warm precast limestone + continuous ribbon window facade
// spanning y = lowRoof (10.60) to mainParapet (24.60).
function upperRibbons(m,l,r,yLo=lowRoof,yHi=mainRoof,parapet=mainParapet,z=0){
  if(m.buildingLod){
    const cols=Math.max(1,Math.round((r-l)/3.8));
    m.panel((l+r)*.5,(yLo+yHi)*.5,z,r-l,yHi-yLo,0xebdec8,134,cols,3);
    return
  }
  const bands=[[11.20,13.55],[16.10,18.45],[21.00,23.35]];
  let cur=yLo;
  for(const [wb,wt] of bands){
    if(wt<=yLo||wb>=yHi)continue;
    const b=Math.max(wb,yLo),t=Math.min(wt,yHi);
    if(b>cur)stoneBand(m,l,r,cur,b,z);
    ribbonStrip(m,l,r,b,t,2.25,ribbonTint,PAINTED_SASH,z);
    cur=t
  }
  if(cur<yHi)stoneBand(m,l,r,cur,yHi,z);
  if(parapet>yHi)face(m,l,r,yHi,parapet,coping,CUT_STONE,z+.025)
}

// Sleek dark reflective horizontal-striped curtain wall (East Atrium & North Library).
function stripedCurtain(m,l,r,b,t,z=0,pitch=2.05,bandPitch=1.85){
  const w=r-l,h=t-b;
  if(w<.08||h<.08)return;
  const cols=Math.max(1,Math.round(w/pitch));
  const rows=Math.max(1,Math.round(h/bandPitch));
  glazing(m,l,r,b,t,z,cols,rows,atriumTint,IRON_SASH);
  if(m.buildingLod)return;
  for(let j=1;j<rows;j++){
    const y=b+h*j/rows;
    face(m,l,r,y-.055,y+.055,silver,ENAMEL,z+.024)
  }
  face(m,l,r,t-.12,t+.02,cap,ENAMEL,z+.03)
}

// Ground-floor warm limestone base with glazed lobby/ribbon openings.
function groundGlazed(m,a,groundY,topY=lowRoof,solidEnds=1.4){
  if(m.buildingLod){
    const cols=Math.max(1,Math.round(a/3.8));
    m.panel(a*.5,(foot+topY)*.5,0,a,topY-foot,0xebdec8,134,cols,1);
    return
  }
  const sill=Math.max(groundY+.32,5.35);
  const head=Math.min(topY-.85,9.55);
  face(m,0,a,foot,sill,plinth,CUT_STONE);
  if(head-sill<1.1||a<solidEnds*2+1.8){
    stoneBand(m,0,a,sill,topY);
    return
  }
  stoneBand(m,0,solidEnds,sill,head);
  stoneBand(m,a-solidEnds,a,sill,head);
  ribbonStrip(m,solidEnds,a-solidEnds,sill,head,2.1,lobbyTint,PAINTED_SASH);
  stoneBand(m,0,a,head,topY)
}

// Recessed east ground entrance (edge 23) under cantilevered canopy + glazed atrium above.
function eastEntrance(m,a,groundY){
  const lod=m.buildingLod;
  const doorU=4.93,vestL=.95,vestR=7.25,depth=1.25;
  const canBot=8.45,canTop=8.82;
  if(lod){
    face(m,0,a,foot,canTop,stone,CUT_STONE);
    glazing(m,vestL,vestR,groundY,canBot,.02,4,2,lobbyTint,PAINTED_SASH);
    if(lod===1)canopy(m,.4,a-.1,8.64,-depth,1.8,silver,darkFrame,.34);
    stripedCurtain(m,0,a,canTop,mainRoof,0,2.05,1.85);
    face(m,0,a,mainRoof,mainParapet,cap,ENAMEL);
    return
  }
  // Flanking limestone vestibule piers and deep return cheeks.
  face(m,0,vestL,foot,canTop,stone,CUT_STONE);
  face(m,vestR,a,foot,canTop,stone,CUT_STONE);
  recess(m,vestL,vestR,foot,canBot,depth,stone,CUT_STONE,0);
  // Vestibule paved floor slab at grade so no gap appears under the doors.
  shelf(m,vestL,vestR,groundY+.02,-depth,.55,0xb8b0a2,true,10);
  // Back glazed vestibule wall with two pairs of aluminum-framed doors + sidelights + transom.
  const doorH=2.33,transBot=groundY+doorH+.08;
  glazing(m,vestL,doorU-2.0,groundY,transBot,-depth,1,1,lobbyTint,PAINTED_SASH);
  glazing(m,doorU+2.0,vestR,groundY,transBot,-depth,1,1,lobbyTint,PAINTED_SASH);
  glazing(m,vestL,vestR,transBot,canBot,-depth,4,1,lobbyTint,PAINTED_SASH);
  doors(m,doorU,groundY+.02,-depth,2,darkFrame,0xdbecef);
  // Clean horizontal cantilevered metal entrance canopy with warm soffit lights.
  canopy(m,.3,a-.05,(canBot+canTop)*.5,-depth,1.85,silver,darkFrame,canTop-canBot);
  // Recessed dark horizontal-striped glazed east atrium wall rising above the canopy.
  stripedCurtain(m,0,a,canTop,mainRoof,-.18,2.0,1.85);
  face(m,0,a,mainRoof,mainParapet,cap,ENAMEL,-.12)
}

// Secondary SE walk doorway on stepped-back edge 25 (len 8.30 m).
function seWalkEdge(m,a,groundY){
  const lod=m.buildingLod;
  const doorU=3.85,d=.55,head=groundY+3.05;
  if(lod){
    groundGlazed(m,a,groundY,lowRoof,.8);
    upperRibbons(m,0,a);
    return
  }
  face(m,0,a,foot,groundY+.02,plinth,CUT_STONE);
  stoneBand(m,0,1.5,groundY+.02,lowRoof);
  stoneBand(m,6.2,a,groundY+.02,lowRoof);
  recess(m,1.5,6.2,groundY+.02,head,d,stone,CUT_STONE,0);
  shelf(m,1.5,6.2,groundY+.02,-d,.45,0xb8b0a2,true,10);
  glazing(m,1.5,doorU-1.95,groundY+.02,head,-d,1,1,lobbyTint,PAINTED_SASH);
  glazing(m,doorU+1.95,6.2,groundY+.02,head,-d,1,1,lobbyTint,PAINTED_SASH);
  glazing(m,doorU-1.95,doorU+1.95,groundY+2.4,head,-d,2,1,lobbyTint,PAINTED_SASH);
  doors(m,doorU,groundY+.02,-d,2,darkFrame,0xdbecef);
  canopy(m,1.3,6.4,head+.14,-d,1.15,silver,darkFrame,.24);
  stoneBand(m,1.5,6.2,head+.24,lowRoof);
  upperRibbons(m,0,a)
}

// East wall facing Highland Ave (edge 27, len 26.30 m):
// Solid warm limestone mass with signature vertical stair glass slot at south end,
// stack of small horizontal accent windows in the center, and wrapped corner ribbons at north end.
function eastHighlandWall(m,a,groundY){
  const lod=m.buildingLod;
  const slotL=3.65,slotR=5.35,wrapX=17.4;
  if(lod){
    face(m,0,wrapX,foot,mainRoof,stone,CUT_STONE);
    glazing(m,slotL,slotR,6.2,23.5,.03,1,6,atriumTint,PAINTED_SASH);
    upperRibbons(m,wrapX,a,foot,mainRoof,mainParapet);
    return
  }
  // Base plinth across the full east wall.
  const baseH=Math.max(groundY+.45,5.65);
  face(m,0,a,foot,baseH,plinth,CUT_STONE);
  // South corner solid limestone pier (0..slotL).
  stoneBand(m,0,slotL,baseH,mainRoof);
  // Tall narrow vertical glazing slot (slotL..slotR).
  stoneBand(m,slotL,slotR,baseH,6.15);
  ribbonStrip(m,slotL,slotR,6.15,23.55,1.8,atriumTint,PAINTED_SASH);
  stoneBand(m,slotL,slotR,23.55,mainRoof);
  // Broad solid precast limestone center wall (slotR..wrapX) with horizontal floor joints
  // and vertical stack of small recessed horizontal accent slits (matching Nov 2025 pano).
  if(lod){
    stoneBand(m,slotR,wrapX,baseH,mainRoof)
  }else{
    const slits=[[11.8,12.7],[16.7,17.6],[21.6,22.5]];
    const sl=10.6,sr=12.5;
    let cur=baseH;
    for(const [b,t] of slits){
      stoneBand(m,slotR,wrapX,cur,b);
      stoneBand(m,slotR,sl,b,t);
      ribbonStrip(m,sl,sr,b,t,1.9,atriumTint,PAINTED_SASH);
      stoneBand(m,sr,wrapX,b,t);
      cur=t
    }
    stoneBand(m,slotR,wrapX,cur,mainRoof);
    for(const y of [9.55,14.45,19.35])face(m,0,wrapX,y-.045,y+.045,joint,CUT_STONE,.018)
  }
  // North corner bay (wrapX..a): wrapped ground lobby glazing + 3 upper ribbon window bands.
  ribbonStrip(m,wrapX,a-.65,baseH,9.55,2.2,lobbyTint,PAINTED_SASH);
  stoneBand(m,a-.65,a,baseH,9.55);
  stoneBand(m,wrapX,a,9.55,lowRoof);
  upperRibbons(m,wrapX,a,lowRoof,mainRoof,mainParapet);
  face(m,0,wrapX,mainRoof,mainParapet,coping,CUT_STONE,lod?0:.025)
}

// North-facing South Wing facade into the east entrance court (edge 24, len 32.72 m, UW ref photo).
function courtSouthWing(m,a,groundY){
  const lod=m.buildingLod;
  const sill=Math.max(groundY+.35,5.15);
  if(lod){
    glazing(m,0,a,foot,lowRoof,0,10,1,lobbyTint,PAINTED_SASH);
    upperRibbons(m,0,a);
    return
  }
  face(m,0,a,foot,sill,plinth,CUT_STONE);
  // Ground-floor wide lobby windows separated by warm limestone structural piers.
  const piers=[0,1.1,10.2,11.35,20.8,21.95,a-1.15,a];
  for(let i=0;i<piers.length;i+=2){
    stoneBand(m,piers[i],piers[i+1],sill,9.55);
    if(i+2<piers.length)ribbonStrip(m,piers[i+1],piers[i+2],sill,9.55,2.15,lobbyTint,PAINTED_SASH)
  }
  stoneBand(m,0,a,9.55,lowRoof);
  upperRibbons(m,0,a)
}

// North drop-off entrance (edge 13, len 3.60 m) under cantilevered canopy + glazed stair tower above.
function northEntrance(m,a,groundY){
  const lod=m.buildingLod;
  const canBot=7.95,canTop=8.32,d=.85;
  if(lod){
    glazing(m,.2,a-.2,groundY,canBot,.02,2,1,lobbyTint,PAINTED_SASH);
    face(m,0,a,foot,groundY,plinth,CUT_STONE);
    if(lod===1)canopy(m,-2.8,a+2.8,8.14,-d,2.1,silver,darkFrame,.36);
    stripedCurtain(m,0,a,canTop,stairTop,0,1.8,1.85);
    return
  }
  face(m,0,a,foot,groundY+.02,plinth,CUT_STONE);
  recess(m,.18,a-.18,groundY+.02,canBot,d,sand,CUT_STONE,0);
  shelf(m,.18,a-.18,groundY+.02,-d,.55,0xb8b0a2,true,10);
  stoneBand(m,0,.18,groundY+.02,canBot,0,sand);
  stoneBand(m,a-.18,a,groundY+.02,canBot,0,sand);
  glazing(m,.18,a-.18,groundY+2.4,canBot,-d,2,1,lobbyTint,PAINTED_SASH);
  doors(m,a*.5,groundY+.02,-d,1,darkFrame,0xdbecef);
  // Stacked two-line dark sign bar over the north entrance doors (matching Oct 2025 pano).
  face(m,.28,a-.28,groundY+2.42,groundY+3.02,0x2c2f32,ENAMEL,-d+.04);
  capitals(m,'HEALTH SCIENCES',a*.5,groundY+2.84,-d+.075,a-1.0,.15,0xf1ece0);
  capitals(m,'LEARNING CENTER',a*.5,groundY+2.60,-d+.075,a-1.0,.15,0xf1ece0);
  // Broad cantilevered silver entrance canopy + flanking low sandstone planters.
  canopy(m,-3.0,a+3.0,(canBot+canTop)*.5,-d,2.2,silver,darkFrame,canTop-canBot);
  for(const side of [-1,1]){
    const px=side<0?-2.2:a+2.2;
    m.box(px,groundY+.48,.65,2.4,.96,1.15,sand,CUT_STONE,1.8,true);
    m.box(px,groundY+1.0,.65,2.52,.1,1.25,coping,CUT_STONE,1.8,true)
  }
  // Projecting glazed vertical stair/elevator bay above the canopy.
  stripedCurtain(m,0,a,canTop,stairTop,0,1.75,1.85);
  for(const x of [.05,a-.05])face(m,x-.05,x+.05,canTop,stairTop,silver,ENAMEL,.04)
}

// Curved window band sweeping smoothly from HSLC's east atrium into the Highland skywalk (#317).
function curvedSkywalk(m,lod){
  const steps=lod===0?8:lod===1?4:3;
  m.at();
  const S=[],N=[];
  for(let k=0;k<=steps;k++){
    const t=k/steps;
    const sp=bendSouth(t),np=bendNorth(t);
    S.push([sp[0],sp[1],bendCrown(true,t),bendUnderside(true,t)]);
    N.push([np[0],np[1],bendCrown(false,t),bendUnderside(false,t)])
  }
  for(let k=0;k<steps;k++){
    const sA=S[k],sB=S[k+1],nA=N[k],nB=N[k+1];
    // Curved dark roof deck & underside soffit (matching highland-skywalk.js heights & colors).
    m.quad(
      [sA[0],sA[2]+.038,sA[1]],[sB[0],sB[2]+.038,sB[1]],
      [nB[0],nB[2]+.038,nB[1]],[nA[0],nA[2]+.038,nA[1]],
      0x615f5c,10,2,1.08
    );
    if(lod<2)m.quad(
      [nA[0],nA[3],nA[1]],[nB[0],nB[3],nB[1]],
      [sB[0],sB[3],sB[1]],[sA[0],sA[3],sA[1]],
      0xafa998,ENAMEL,2,1
    );
    // South (outward toward entrance court) and North (above NE low roof) curved elevations.
    for(const [A,B,south] of [[sA,sB,true],[nB,nA,false]]){
      const len=Math.hypot(B[0]-A[0],B[1]-A[1]);
      const cols=Math.max(1,Math.round(len/1.725));
      const nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len;
      const strip=(lo,hi,color,tile=ENAMEL,c=1,r=1,out=0)=>{
        const ox=nx*out,oz=nz*out;
        m.quad(
          [A[0]+ox,A[2]+lo,A[1]+oz],[B[0]+ox,B[2]+lo,B[1]+oz],
          [B[0]+ox,B[2]+hi,B[1]+oz],[A[0]+ox,A[2]+hi,A[1]+oz],
          color,tile,c,r
        )
      };
      if(lod===2){
        strip(-4.26,.181,skywalkTint,PAINTED_SASH,cols,3);
        continue
      }
      // Lower silver enamel fascia, 3-row dark glazed window band, upper pale cap.
      strip(-4.26,-3.118,enamel,ENAMEL);
      strip(-3.118,-.585,skywalkTint,PAINTED_SASH,cols,3);
      strip(-.585,.181,cap,ENAMEL);
      if(!lod){
        for(const h of [-4.22,-3.735,-3.144,.14])strip(h-.024,h+.024,steel,ENAMEL,1,1,.024);
        // Vertical expansion strip at each curved segment station.
        if(k>0&&south){
          const mx=A[0]+nx*.036,mz=A[1]+nz*.036;
          const dx=(B[0]-A[0])/len*.075,dz=(B[1]-A[1])/len*.075;
          m.quad([mx-dx,A[2]-3.12,mz-dz],[mx+dx,A[2]-3.12,mz+dz],
            [mx+dx,A[2]-.57,mz+dz],[mx-dx,A[2]-.57,mz-dz],cap,ENAMEL)
        }
      }
    }
  }
}

// Named wall on the north/north-east side (edges 15 east, 16, 17, 18, 19, 20)
// beneath and north of the curved skywalk bend.
function namedWallEdge(m,a,edge,groundY,lod){
  const top=edge===16||edge===15?lowRoof:10.12;
  const par=edge===16||edge===15?lowParapet:10.12;
  if(lod){
    face(m,0,a,foot,top,sand,CUT_STONE);
    return
  }
  const baseH=Math.max(groundY+.35,4.15);
  face(m,0,a,foot,baseH,plinth,CUT_STONE);
  face(m,0,a,baseH,top,sand,CUT_STONE);
  if(par>top)face(m,0,a,top,par,coping,CUT_STONE,.025);
  for(const y of [6.05,8.05])face(m,0,a,y-.022,y+.022,joint,CUT_STONE,.012);
  if(edge===17&&!lod){
    // Curved sandstone wall facing the east entrance court & Highland Ave (Nov 2025 pano):
    // raised dark metal lettering + recessed service door near the right corner.
    capitals(m,'HEALTH SCIENCES LEARNING CENTER',4.35,7.92,.048,7.9,.31,0x23221f);
    capitals(m,'EBLING LIBRARY',4.35,7.28,.048,4.0,.25,0x23221f);
    const dx=9.25;
    face(m,dx-.62,dx+.62,groundY,groundY+2.38,0x857865,ENAMEL,.024);
    face(m,dx-.52,dx+.52,groundY+.04,groundY+2.28,0xb8a68a,ENAMEL,.038)
  }
  if(edge===16&&!lod){
    // North-east Highland Ave wall (north of the skywalk abutment at u=0..4.8 m):
    // UW crest + School of Medicine and Public Health lettering (Nov 2025 pano).
    crest(m,12.0,7.55,.042,.68);
    capitals(m,'SCHOOL OF MEDICINE',15.65,7.92,.048,5.1,.28,0x23221f);
    capitals(m,'AND PUBLIC HEALTH',15.65,7.38,.048,4.7,.27,0x23221f)
  }
}

export function hslc(m,b,w,lod){
  const p=b[6][0];
  // 1. Perimeter walls from footing up to each wing's eaves height.
  elevations(m,p,0,(a,edge)=>{
    const mid=m.point(a*.5,0,0),groundY=w.altitude(mid[0],mid[2]);
    // Recessed east ground entrance & glazed east atrium (edges 21, 22, 23).
    if(edge===23)return eastEntrance(m,a,groundY);
    if(edge===21||edge===22){
      groundGlazed(m,a,groundY,8.82,.35);
      stripedCurtain(m,0,a,8.82,mainRoof,0,1.95,1.85);
      face(m,0,a,mainRoof,mainParapet,cap,ENAMEL);
      return
    }
    // North-facing South Wing wall into the entrance court (edge 24).
    if(edge===24)return courtSouthWing(m,a,groundY);
    // Stepped-back east wing with secondary SE walk entrance (edge 25).
    if(edge===25)return seWalkEdge(m,a,groundY);
    // Setback return (edge 26) and main east Highland Ave wall (edge 27).
    if(edge===26){
      groundGlazed(m,a,groundY,lowRoof,.5);
      upperRibbons(m,0,a);
      return
    }
    if(edge===27)return eastHighlandWall(m,a,groundY);
    // South & SW main wing elevations (edges 28..35).
    if(edge>=28&&edge<=35){
      if(lod){
        upperRibbons(m,0,a,foot,mainRoof,mainParapet);
        return
      }
      groundGlazed(m,a,groundY,lowRoof,a>10?1.35:.6);
      upperRibbons(m,0,a);
      return
    }
    // Low west annex & hospital bridge stub (edges 0..3, 36..42).
    if(edge<=3||edge>=36){
      groundGlazed(m,a,groundY,lowRoof,a>8?1.2:.6);
      if(!lod)face(m,0,a,lowRoof,lowParapet,coping,CUT_STONE,.02);
      return
    }
    // West-north curved upper wing (edges 4..7, rising to mainRoof 24.35 m).
    if(edge>=4&&edge<=7){
      const baseTop=9.75;
      face(m,0,a,foot,baseTop,sand,CUT_STONE);
      if(!lod)face(m,0,a,baseTop-.18,baseTop+.02,coping,CUT_STONE,.04);
      stripedCurtain(m,0,a,baseTop,mainRoof,0,2.2,1.95);
      if(!lod)face(m,0,a,mainRoof,mainParapet,cap,ENAMEL);
      return
    }
    // Edge 8 straddles the step at (-2493.209, -92.503): east half (0..7.66) is northRoof (19.80),
    // west half (7.66..14.68) is mainRoof (24.35).
    if(edge===8){
      const split=7.66,baseTop=9.75;
      face(m,0,a,foot,baseTop,sand,CUT_STONE);
      if(!lod)face(m,0,a,baseTop-.18,baseTop+.02,coping,CUT_STONE,.04);
      stripedCurtain(m,0,split,baseTop,northRoof,0,2.15,1.9);
      stripedCurtain(m,split,a,baseTop,mainRoof,0,2.15,1.9);
      if(!lod){
        face(m,0,split,northRoof,northParapet,cap,ENAMEL);
        face(m,split,a,mainRoof,mainParapet,cap,ENAMEL)
      }
      return
    }
    // Curved north library facade (edges 9..11): warm sandstone lower base + dark curved curtain glass.
    if(edge>=9&&edge<=11){
      const baseTop=9.75;
      face(m,0,a,foot,baseTop,sand,CUT_STONE);
      if(!lod)face(m,0,a,baseTop-.18,baseTop+.02,coping,CUT_STONE,.04);
      stripedCurtain(m,0,a,baseTop,northRoof,0,2.15,1.9);
      if(!lod)face(m,0,a,northRoof,northParapet,cap,ENAMEL);
      return
    }
    // Projecting north drop-off entrance & glazed stair/elevator tower (edges 12..14).
    if(edge===13)return northEntrance(m,a,groundY);
    if(edge===12||edge===14){
      face(m,0,a,foot,8.32,sand,CUT_STONE);
      stripedCurtain(m,0,a,8.32,stairTop,0,1.6,1.85);
      if(!lod)face(m,0,a,stairTop,stairTop+.16,cap,ENAMEL);
      return
    }
    // Edge 15 (len 38.40 m): east 22.7 m is the low NE sandstone named wing (10.60 m),
    // west 15.7 m is the north library wall rising to 19.80 m.
    if(edge===15){
      const split=22.72;
      namedWallEdge(m,split,15,groundY,lod);
      face(m,split,a,foot,9.75,sand,CUT_STONE);
      if(!lod)face(m,split,a,9.57,9.77,coping,CUT_STONE,.04);
      stripedCurtain(m,split,a,9.75,northRoof,0,2.15,1.9);
      if(!lod)face(m,split,a,northRoof,northParapet,cap,ENAMEL);
      return
    }
    // Named sandstone wall along Highland Ave & under the curved skywalk bend (edges 16..20).
    namedWallEdge(m,a,edge,groundY,lod)
  });

  // 2. Interior step walls between roof levels (single outward-facing spans, zero coplanar doubles).
  // East return of the curved north library wing rising above the low NE sandstone roof (faces +X).
  span(m,[-2432.597,-70.5],[-2432.873,-98.056],a=>{
    stripedCurtain(m,0,a,lowRoof-.1,northRoof,0,2.2,1.9);
    if(!lod)face(m,0,a,northRoof,northParapet,cap,ENAMEL)
  });
  // West step walls where the 24.35 m main wing rises above the 10.60 m west annex (faces -X / -Z).
  const westStep=[[-2508.3,-39.5],[-2509.731,-39.515],[-2509.92,-59.42],[-2505.666,-59.46],[-2519.895,-72.626]];
  for(let i=0;i<westStep.length-1;i++){
    span(m,westStep[i+1],westStep[i],a=>upperRibbons(m,0,a,lowRoof-.1,mainRoof,mainParapet))
  }
  // North step wall where the 24.35 m main wing rises above the 19.80 m curved north library wing (faces -Z).
  span(m,[-2436.95,-70.894],[-2492.4,-70.351],a=>{
    stripedCurtain(m,0,a,northRoof-.1,mainRoof,0,2.4,1.9);
    if(!lod)face(m,0,a,mainRoof,mainParapet,cap,ENAMEL)
  });
  // East step walls where the 24.35 m west-north wing steps down to the 19.80 m north library wing (faces +X).
  span(m,[-2492.4,-70.351],[-2493.4,-75.5],a=>{
    stripedCurtain(m,0,a,northRoof-.1,mainRoof,0,2.4,1.9);
    if(!lod)face(m,0,a,mainRoof,mainParapet,cap,ENAMEL)
  });
  span(m,[-2493.4,-75.5],[-2493.209,-92.503],a=>{
    stripedCurtain(m,0,a,northRoof-.1,mainRoof,0,2.4,1.9);
    if(!lod)face(m,0,a,mainRoof,mainParapet,cap,ENAMEL)
  });
  // Short east step wall linking the flush east atrium wall (-2436.95,-68.2) to (-2436.95,-70.894) (faces +X).
  span(m,[-2436.95,-68.2],[-2436.95,-70.894],a=>{
    stripedCurtain(m,0,a,lowRoof-.1,mainRoof,0,2.0,1.9);
    if(!lod)face(m,0,a,mainRoof,mainParapet,cap,ENAMEL)
  });
  // Raised central atrium clerestory spine (enclosed cleanly down to northRoof 19.80 m).
  if(lod<2)elevations(m,atriumSpine,0,a=>{
    stripedCurtain(m,0,a,northRoof-.1,atriumRoof,0,2.2,1.9);
    if(!lod)face(m,0,a,atriumRoof,atriumParapet,cap,ENAMEL)
  });

  // 3. Flat roofs at each stepped plateau (all vertices within 2024 USGS 3DEP returns).
  m.flat([neLowRing(lod?4:6)],lowRoof,lightMembrane,10,4.5);
  m.flat([westLowRing],lowRoof,lightMembrane,10,4.5);
  m.flat([northRing],northRoof,membrane,10,4.5);
  m.flat([stairRing],stairTop,membrane,10,3.2);
  m.flat([mainRing],mainRoof,membrane,10,4.6);
  m.flat([atriumSpine],atriumRoof,lightMembrane,10,3.6);

  // 4. Curved glazed window band turning seamlessly into the Highland Avenue skywalk (#317).
  curvedSkywalk(m,lod);

  // 5. Central rooftop mechanical penthouse screen (24.35..29.68 m).
  plantRoom(m,penthouseRing,mainRoof,pentRoof,lod,0xb8b5ae);
  m.at()
}
