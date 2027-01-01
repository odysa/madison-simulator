import {shade} from './mesh.js';
import {
  BRONZE,CUT_STONE,ENAMEL,GLASS,IRON_SASH,LETTERS,LOUVRES,MILK_GLASS,OAK,PAVING,TERRACOTTA,
  capitals,
} from './landmark-surfaces.js';
import {blade,curtain,elevations,lobbyDoor} from './district-kit.js';

// Nicholas Recreation Center ("The Nick", 797 W. Dayton St., OSM way 1000383053).
// Rebuilt 2020 recreation facility between W. Dayton St. (north), N. Lake St. (east),
// East Campus Mall (west) and LaBahn Arena / Kohl Center (south).
// Alternating double/triple-height transparent athletic curtain walls, warm zinc-grey
// ribbed metal panels, precast concrete plinth & piers, terracotta accent reveals,
// continuous champagne-bronze horizontal fascia bands turning all 14 corners, recessed
// Dayton & Lake main entrances with cantilevered canopies, and stepped rooftop
// gymnasium clerestory + acoustic mechanical louver screens.
export const nickId=1000383053;

// Palette — modern UW-Madison Southeast Campus material register.
const precast=0xcfc3ae,plinthDark=0xb3a691,coping=0xd8cebc;
const zinc=0x6c7076,zincDark=0x44484e,zincRib=0x7f848a,mullion=0x33373c;
const terra=0xb86246,terraDark=0x7c3f2c;
const champagne=0xc9b696,champagneHi=0xd8c8ac,bronzeSoffit=0x6f604d;
const woodSoffit=0xa67347,canopyGlow=0xffe8be,roofMembrane=0xb4b1a9;
const glassTint=[0.96,1.07,1.14],lobbyGlass=[1.04,1.12,1.16];

// Absolute elevation datums (m, lake datum). Footing extends below the lowest
// Lake St. grade (2.01 m at NE corner) while NW Dayton grade sits at ~5.75 m.
const Y_FLOOR=0.6;
const Y_PODIUM=6.15;      // Lake-level lower plinth top / Dayton concourse base
const Y_BAND1_LO=10.10;   // Concourse champagne-bronze fascia band #1
const Y_BAND1_HI=10.72;
const Y_BAND2_LO=16.20;   // Mid-tower champagne-bronze fascia band #2
const Y_BAND2_HI=16.86;
const Y_CROWN_LO=21.66;   // Roofline crown fascia band #3
const Y_CROWN_HI=22.42;
const Y_ROOF=22.12;       // Main roof deck
export const nickHeights={
  podium:Y_PODIUM,
  band1:[Y_BAND1_LO,Y_BAND1_HI],
  band2:[Y_BAND2_LO,Y_BAND2_HI],
  crown:[Y_CROWN_LO,Y_CROWN_HI],
  roof:Y_ROOF,
  gymClerestory:25.85,
  mechScreen:26.55,
  aquaticMonitor:24.65,
};

// Mitered outward offset polygon for continuous horizontal fascia bands & eaves
// turning every convex and concave corner cleanly with zero gaps.
function offsetRing(p,out){
  const n=p.length,u=[];
  for(let i=0;i<n;i+=2){
    const prev=(i-2+n)%n,next=(i+2)%n;
    const x=p[i],z=p[i+1];
    // Incoming edge (next -> i) and outgoing edge (i -> prev) match elevations() order.
    const d1x=x-p[next],d1z=z-p[next+1],l1=Math.hypot(d1x,d1z)||1;
    const d2x=p[prev]-x,d2z=p[prev+1]-z,l2=Math.hypot(d2x,d2z)||1;
    const n1x=-d1z/l1,n1z=d1x/l1,n2x=-d2z/l2,n2z=d2x/l2;
    const denom=Math.max(0.55,1+n1x*n2x+n1z*n2z);
    const scale=out/denom;
    u.push(x+(n1x+n2x)*scale,z+(n1z+n2z)*scale);
  }
  return u;
}

// Continuous 3D horizontal metallic fascia band around the entire perimeter.
function fasciaBand(m,p,lo,hi,out,lod,tint=champagne,soffitCol=bronzeSoffit,capCol=champagneHi){
  const u=offsetRing(p,out),n=p.length;
  for(let i=0,j=n-2;i<n;j=i,i+=2){
    const ax=p[i],az=p[i+1],bx=p[j],bz=p[j+1];
    const Ax=u[i],Az=u[i+1],Bx=u[j],Bz=u[j+1];
    const len=Math.hypot(bx-ax,bz-az);
    if(len<0.02)continue;
    const faceCol=shade(tint,0.97+0.015*((i/2)%3));
    // Outer vertical metallic face
    m.quad([Ax,lo,Az],[Bx,lo,Bz],[Bx,hi,Bz],[Ax,hi,Az],faceCol,BRONZE,len/3.2,1);
    if(lod<2){
      // Top ledge (+Y normal)
      m.quad([Ax,hi,Az],[Bx,hi,Bz],[bx,hi,bz],[ax,hi,az],capCol,BRONZE,len/3.2,1);
      // Underside soffit (-Y normal)
      m.quad([ax,lo,az],[bx,lo,bz],[Bx,lo,Bz],[Ax,lo,Az],soffitCol,ENAMEL,len/3.2,1);
    }
    if(!lod){
      // Crisp lower bronze drip reveal line along the band edge
      m.quad([Ax,lo-0.06,Az],[Bx,lo-0.06,Bz],[Bx,lo,Bz],[Ax,lo,Az],mullion,ENAMEL);
    }
  }
}

// Opaque warm zinc-grey ribbed metal cladding with cassette shadow joints & subtle vertical ribs.
function ribbedZinc(m,l,r,b,t,lod,z=0,tint=zinc){
  const w=r-l,h=t-b;
  if(w<0.05||h<0.05)return;
  if(lod===2){
    m.panel((l+r)*0.5,(b+t)*0.5,z,w,h,tint,ENAMEL);
    return;
  }
  // Recessed dark backing plane
  m.panel((l+r)*0.5,(b+t)*0.5,z,w,h,zincDark,ENAMEL);
  const unit=lod?2.4:1.35;
  const cols=Math.max(1,Math.round(w/unit)),dw=w/cols;
  for(let i=0;i<cols;i++){
    const cx=l+(i+0.5)*dw;
    const tone=shade(tint,0.94+0.018*((i*7+Math.floor(b))%6));
    m.panel(cx,(b+t)*0.5,z+0.032,dw-0.036,h-0.03,tone,ENAMEL);
    if(!lod&&i>0&&i%2===0){
      // Standing-seam vertical rib catching grazing sunlight
      m.panel(l+i*dw,(b+t)*0.5,z+0.062,0.052,h-0.04,zincRib,ENAMEL);
    }
  }
  if(!lod&&h>3.2){
    // Horizontal panel joint seam mid-height
    m.panel((l+r)*0.5,(b+t)*0.5,z+0.042,w,0.038,zincDark,ENAMEL);
  }
}

// Textured precast architectural concrete panel with joint coursing.
function precastPanel(m,l,r,b,t,lod,z=0,tint=precast){
  const w=r-l,h=t-b;
  if(w<0.05||h<0.05)return;
  m.panel((l+r)*0.5,(b+t)*0.5,z,w,h,tint,CUT_STONE,w/3.4,h/2.8);
  if(lod)return;
  const cols=Math.max(1,Math.round(w/3.1));
  for(let i=1;i<cols;i++){
    m.panel(l+w*i/cols,(b+t)*0.5,z+0.022,0.028,h,plinthDark,CUT_STONE);
  }
  if(h>3.4){
    const rows=Math.max(1,Math.round(h/2.6));
    for(let j=1;j<rows;j++){
      m.panel((l+r)*0.5,b+h*j/rows,z+0.022,w,0.028,plinthDark,CUT_STONE);
    }
  }
}

// Warm terracotta architectural accent pier / reveal strip.
function terracottaAccent(m,l,r,b,t,lod,z=0){
  const w=r-l,h=t-b;
  if(w<0.05||h<0.05)return;
  m.panel((l+r)*0.5,(b+t)*0.5,z+0.035,w,h,terra,TERRACOTTA,w/2.2,h/1.8);
  if(!lod){
    // Recessed shadow reveals at left/right edges & subtle horizontal louver grooves
    m.panel(l+0.03,(b+t)*0.5,z+0.05,0.055,h,terraDark,TERRACOTTA);
    m.panel(r-0.03,(b+t)*0.5,z+0.05,0.055,h,terraDark,TERRACOTTA);
    const courses=Math.max(2,Math.round(h/1.15));
    for(let j=1;j<courses;j++){
      m.panel((l+r)*0.5,b+h*j/courses,z+0.052,w-0.06,0.024,terraDark,TERRACOTTA);
    }
  }
}

// Tall athletic glass curtain-wall bay. Each tier stays <= 5.5 m tall so
// registerGlazing + ClusterLight illuminate the interior warmly at night
// on both WebGPU and WebGL 2. Optional projecting champagne-bronze fins.
function athleticGlass(m,l,r,b,t,lod,opts={}){
  const {z=0,fins=false,tint=glassTint,rows=2,bayUnit=1.95}=opts;
  const w=r-l,h=t-b;
  if(w<0.1||h<0.1)return;
  const cols=Math.max(1,Math.round(w/bayUnit));
  curtain(m,l,r,b,t,cols,rows,lod,z,tint);
  if(lod===2)return;
  // Crisp perimeter aluminum frame
  m.panel((l+r)*0.5,b+0.06,z+0.055,w,0.12,mullion,ENAMEL);
  m.panel((l+r)*0.5,t-0.06,z+0.055,w,0.12,mullion,ENAMEL);
  m.panel(l+0.05,(b+t)*0.5,z+0.055,0.10,h,mullion,ENAMEL);
  m.panel(r-0.05,(b+t)*0.5,z+0.055,0.10,h,mullion,ENAMEL);
  if(!lod){
    // Horizontal spandrel transom beam at floor-slab midpoint
    if(h>4.2){
      const mid=b+h*0.48;
      m.panel((l+r)*0.5,mid,z+0.068,w,0.22,zincDark,ENAMEL);
      m.panel((l+r)*0.5,mid+0.09,z+0.088,w,0.06,champagne,BRONZE);
    }
    if(fins&&cols>=3){
      const step=w/cols;
      for(let i=1;i<cols;i+=2){
        blade(m,l+i*step,b+0.08,t-0.08,0.09,0.26,champagne,BRONZE,z+0.04);
      }
    }
  }
}

// Recessed main entrance vestibule with side return walls, oak soffit, glowing
// canopy downlights, glass doors, cantilevered champagne-bronze canopy & signage.
function recessedEntry(m,l,r,gradeY,headY,depth,canopyOut,lod,opts={}){
  const {sign='',subSign='',doors=4,sillBase=Y_FLOOR}=opts;
  const w=r-l,cx=(l+r)*0.5,z=-depth;
  const h=headY-gradeY;
  // Buried foundation / threshold apron below local grade
  m.panel(cx,(gradeY+sillBase)*0.5,0,w,gradeY-sillBase,plinthDark,CUT_STONE,w/3.2,1);
  // Paved entry threshold floor inside recess
  m.quad([l,gradeY+0.02,z],[r,gradeY+0.02,z],[r,gradeY+0.02,0.15],[l,gradeY+0.02,0.15],0xc6beb0,PAVING,w/1.4,1);
  // Warm oak soffit inside recess (-Y normal)
  m.quad([l,headY,0],[r,headY,0],[r,headY,z],[l,headY,z],woodSoffit,OAK,w/2,1);
  // Left & right terracotta/bronze splayed return cheeks inside the recess
  m.quad([l,gradeY,0],[l,gradeY,z],[l,headY,z],[l,headY,0],terra,TERRACOTTA,depth/1.6,h/1.8);
  m.quad([r,gradeY,z],[r,gradeY,0],[r,headY,0],[r,headY,z],terra,TERRACOTTA,depth/1.6,h/1.8);
  // Back vestibule wall: glazed lobby doors centered with floor-to-ceiling sidelights
  const doorW=Math.min(w-1.4,doors*1.04);
  const dL=cx-doorW*0.5,dR=cx+doorW*0.5;
  const doorTop=gradeY+2.54;
  lobbyDoor(m,cx,gradeY+0.02,z+0.03,doors,lod,'',doorW/doors);
  if(dL-l>0.25)athleticGlass(m,l+0.06,dL-0.04,gradeY+0.04,headY-0.06,lod,{z:z+0.02,tint:lobbyGlass,rows:2,bayUnit:1.45});
  if(r-dR>0.25)athleticGlass(m,dR+0.04,r-0.06,gradeY+0.04,headY-0.06,lod,{z:z+0.02,tint:lobbyGlass,rows:2,bayUnit:1.45});
  // Clerestory transom glass above doors
  if(headY-doorTop>0.35){
    athleticGlass(m,dL-0.04,dR+0.04,doorTop+0.08,headY-0.06,lod,{z:z+0.02,tint:lobbyGlass,rows:1,bayUnit:1.3});
  }
  // Glowing vestibule interior accent transom strip for inviting night entrance
  if(lod<2){
    m.panel(cx,headY-0.16,z+0.09,w-0.25,0.18,canopyGlow,MILK_GLASS);
  }
  // Cantilevered champagne-bronze entrance canopy
  if(canopyOut>0.1){
    const cH=0.38,cY=headY-cH*0.5+0.06;
    const cW=w+0.55;
    m.box(cx,cY,canopyOut*0.5,cW,cH,canopyOut,champagne,BRONZE,0,false);
    if(lod<2){
      // Warm oak soffit underside of cantilevered canopy
      m.quad([cx-cW*0.48,cY-cH*0.5-0.008,0.02],[cx+cW*0.48,cY-cH*0.5-0.008,0.02],
        [cx+cW*0.48,cY-cH*0.5-0.008,canopyOut-0.08],[cx-cW*0.48,cY-cH*0.5-0.008,canopyOut-0.08],
        woodSoffit,OAK,cW/2,1);
      // Recessed warm canopy downlights (glow warmly at night)
      const count=Math.max(3,Math.min(7,Math.round(cW/1.8)));
      for(let k=0;k<count;k++){
        const lx=cx-cW*0.42+(cW*0.84)*(k+0.5)/count;
        m.quad([lx-0.16,cY-cH*0.5-0.015,canopyOut*0.45],[lx+0.16,cY-cH*0.5-0.015,canopyOut*0.45],
          [lx+0.16,cY-cH*0.5-0.015,canopyOut*0.62],[lx-0.16,cY-cH*0.5-0.015,canopyOut*0.62],
          canopyGlow,MILK_GLASS);
      }
      // Crisp dark fascia reveal on canopy front
      m.panel(cx,cY,canopyOut+0.012,cW+0.02,cH*0.72,mullion,ENAMEL);
      if(sign){
        const signH=Math.min(0.25,cH*0.62);
        const signW=Math.min(cW*0.88,sign.length*signH*1.02);
        capitals(m,sign,cx,cY-0.01,canopyOut+0.026,signW,signH,0x1d1f22);
        capitals(m,sign,cx,cY+0.006,canopyOut+0.036,signW,signH,0xf6f2e8);
      }
      if(!lod&&subSign){
        const subW=Math.min(w*0.56,subSign.length*0.32);
        m.panel(cx,headY+0.36,0.38,subW+0.7,0.46,0x272a2f,ENAMEL);
        capitals(m,subSign,cx,headY+0.35,0.402,subW,0.28,0x181a1d);
        capitals(m,subSign,cx,headY+0.37,0.414,subW,0.28,0xf8f5eb);
      }
      // Twin diagonal steel tie-rods suspending canopy from fascia above
      if(!lod&&canopyOut>1.1){
        for(const s of [-1,1]){
          const rx=cx+s*cW*0.34;
          m.tube([rx,cY+cH*0.45,canopyOut*0.76],[rx,headY+1.45,0.04],0.032,0.032,mullion,5,ENAMEL);
        }
      }
    }
  }else if(lod<2&&sign){
    // Signage directly on the fascia band above a flush recessed plaza entry
    const signW=Math.min(w*0.82,sign.length*0.30);
    capitals(m,sign,cx,headY+0.34,0.385,signW,0.29,0x252421);
    capitals(m,sign,cx,headY+0.36,0.40,signW,0.29,0xf7f3e6);
  }
}

// Lower Lake-grade plinth bay: precast concrete with recessed natatorium / fitness glazing.
function lowerPlinth(m,l,r,lod,glazed=true,sill=2.75){
  const w=r-l;
  if(w<0.1)return;
  if(!glazed||w<3.5){
    precastPanel(m,l,r,Y_FLOOR,Y_PODIUM,lod);
    return;
  }
  precastPanel(m,l,r,Y_FLOOR,sill,lod);
  precastPanel(m,l,l+0.85,sill,Y_PODIUM,lod);
  precastPanel(m,r-0.85,r,sill,Y_PODIUM,lod);
  precastPanel(m,l+0.85,r-0.85,Y_PODIUM-0.65,Y_PODIUM,lod);
  athleticGlass(m,l+0.85,r-0.85,sill,Y_PODIUM-0.65,lod,{z:-0.12,rows:1,bayUnit:2.1});
  if(!lod){
    // Deep precast sill & lintel reveals
    m.quad([l+0.85,sill,0.02],[r-0.85,sill,0.02],[r-0.85,sill,-0.12],[l+0.85,sill,-0.12],coping,CUT_STONE);
    m.quad([l+0.85,Y_PODIUM-0.65,-0.12],[r-0.85,Y_PODIUM-0.65,-0.12],[r-0.85,Y_PODIUM-0.65,0.02],[l+0.85,Y_PODIUM-0.65,0.02],plinthDark,CUT_STONE);
  }
}

// Helper: compose a segmented horizontal elevation from a list of bay descriptors
// [{end, kind: 'glass'|'zinc'|'precast'|'terra'|'louver', fins, glassRows}]
function renderTier(m,a,b,t,segments,lod){
  let start=0;
  for(const seg of segments){
    const end=Math.min(a,seg.end??a);
    if(end-start>0.06){
      if(seg.kind==='glass'){
        athleticGlass(m,start,end,b,t,lod,{fins:!!seg.fins,rows:seg.rows??2,bayUnit:seg.bayUnit??1.95});
      }else if(seg.kind==='zinc'){
        ribbedZinc(m,start,end,b,t,lod);
      }else if(seg.kind==='precast'){
        precastPanel(m,start,end,b,t,lod);
      }else if(seg.kind==='terra'){
        terracottaAccent(m,start,end,b,t,lod);
      }else if(seg.kind==='louver'){
        m.panel((start+end)*0.5,(b+t)*0.5,0,end-start,t-b,0x64686d,LOUVRES);
        if(!lod){
          m.panel((start+end)*0.5,b+0.07,0.04,end-start,0.14,mullion,ENAMEL);
          m.panel((start+end)*0.5,t-0.07,0.04,end-start,0.14,mullion,ENAMEL);
        }
      }
    }
    start=end;
  }
}

// Stepped rooftop volumes: West Gymnasium Clerestory, Central Mechanical Screen,
// and East Aquatic Center Daylight Monitor. All kept comfortably inside the 14-vertex outline.
function steppedRoof(m,p,lod){
  // Main membrane roof deck inside perimeter parapet
  m.flat([p],Y_ROOF,roofMembrane,10,4.5);

  // 1. West Gymnasium Clerestory Volume (x: 80.5..124.5, z: 691.5..741.5, top 25.85 m)
  const gymBase=Y_ROOF,gymTop=nickHeights.gymClerestory;
  const gymH=gymTop-gymBase;
  const gymRing=[80.5,691.5,124.5,691.5,124.5,741.5,80.5,741.5];
  if(lod===2){
    elevations(m,gymRing,gymBase,a=>m.panel(a*0.5,gymH*0.5,0,a,gymH,zinc,ENAMEL));
    m.flat([gymRing],gymTop,0xc5c2ba,10,4.2);
  }else{
    elevations(m,gymRing,gymBase,(a,i)=>{
      // Lower zinc curb + continuous clerestory glazing + warm glow band
      m.panel(a*0.5,0.48,0,a,0.96,zincDark,ENAMEL);
      if(i===0||i===2||i===3){
        // North (Dayton), South (LaBahn), and West (East Campus Mall) clerestory glass
        athleticGlass(m,1.4,a-1.4,0.96,gymH-0.52,lod,{rows:1,bayUnit:2.35});
        ribbedZinc(m,0,1.4,0.96,gymH-0.52,lod);
        ribbedZinc(m,a-1.4,a,0.96,gymH-0.52,lod);
        if(!lod)m.panel(a*0.5,gymH-0.66,0.03,a-2.8,0.24,canopyGlow,MILK_GLASS);
      }else{
        ribbedZinc(m,0,a,0.96,gymH-0.52,lod);
      }
      m.panel(a*0.5,gymH-0.26,0.04,a,0.52,champagne,BRONZE);
    });
    fasciaBand(m,gymRing,gymTop-0.38,gymTop+0.04,0.55,lod,champagne,bronzeSoffit,champagneHi);
    m.flat([gymRing],gymTop+0.04,0xc5c2ba,10,4.4);
  }

  // 2. Central-East Rooftop Mechanical Penthouse & Acoustic Louver Screen (x: 128..184, z: 696.5..742.5, top 26.55 m)
  const mechBase=Y_ROOF,mechTop=nickHeights.mechScreen;
  const mechH=mechTop-mechBase;
  const mechRing=[128.0,696.5,184.0,696.5,184.0,742.5,128.0,742.5];
  if(lod===2){
    elevations(m,mechRing,mechBase,a=>m.panel(a*0.5,mechH*0.5,0,a,mechH,0x8c8f92,ENAMEL));
    m.flat([mechRing],mechTop,0xb7b5ae,10,4.6);
  }else{
    elevations(m,mechRing,mechBase,a=>{
      // Lower solid zinc base + tall horizontal acoustic louver screen + top bronze coping
      m.panel(a*0.5,0.54,0,a,1.08,zincDark,ENAMEL);
      m.panel(a*0.5,1.08+(mechH-1.50)*0.5,0,a,mechH-1.50,0x888d93,LOUVRES);
      m.panel(a*0.5,mechH-0.21,0.05,a,0.42,champagne,BRONZE);
      if(!lod){
        const posts=Math.max(2,Math.round(a/4.5));
        for(let k=0;k<=posts;k++){
          m.panel(a*k/posts,mechH*0.5,0.055,0.16,mechH,mullion,ENAMEL);
        }
      }
    });
    fasciaBand(m,mechRing,mechTop-0.30,mechTop+0.04,0.36,lod,champagne,bronzeSoffit,champagneHi);
    m.flat([mechRing],mechTop+0.04,0xb9b7b0,10,4.5);
    if(!lod){
      // Twin recessed rooftop AHU penthouses rising slightly inside screen
      m.at(146,mechTop+0.04,718,0);
      m.box(0,0.45,0,12.5,0.90,8.2,0x999b9e,ENAMEL,0,true);
      m.box(19,0.38,0,10.5,0.76,7.6,0x999b9e,ENAMEL,0,true);
      m.at();
    }
  }

  // 3. East Natatorium / Aquatic Center Daylight Monitor (x: 186.5..199.5, z: 696.5..745.5, top 24.65 m)
  const aqBase=Y_ROOF,aqTop=nickHeights.aquaticMonitor;
  const aqH=aqTop-aqBase;
  const aqRing=[186.5,696.5,199.5,696.5,199.5,745.5,186.5,745.5];
  if(lod<2){
    elevations(m,aqRing,aqBase,(a,i)=>{
      m.panel(a*0.5,0.34,0,a,0.68,zincDark,ENAMEL);
      if(i===1||i===3||i===0){
        athleticGlass(m,0.8,a-0.8,0.68,aqH-0.34,lod,{rows:1,bayUnit:2.2});
        ribbedZinc(m,0,0.8,0.68,aqH-0.34,lod);
        ribbedZinc(m,a-0.8,a,0.68,aqH-0.34,lod);
        if(!lod)m.panel(a*0.5,aqH-0.46,0.03,a-1.6,0.18,canopyGlow,MILK_GLASS);
      }else{
        ribbedZinc(m,0,a,0.68,aqH-0.34,lod);
      }
      m.panel(a*0.5,aqH-0.17,0.04,a,0.34,champagne,BRONZE);
    });
    fasciaBand(m,aqRing,aqTop-0.26,aqTop+0.04,0.36,lod,champagne,bronzeSoffit,champagneHi);
    m.flat([aqRing],aqTop+0.04,0xc7c4bc,10,4.0);
  }
}

export function nick(m,b,w,lod){
  const p=b[6][0];
  const B1=Y_BAND1_LO,T1=Y_BAND1_HI;
  const B2=Y_BAND2_LO,T2=Y_BAND2_HI;
  const B3=Y_CROWN_LO;

  // Build every exterior elevation along the 14-edge OSM footprint in world Y.
  elevations(m,p,0,(a,i)=>{
    if(i===8){
      // Edge 8: NW Dayton Street Main Entrance (x=89.3 -> 77.1, z=685.7, len 12.2 m).
      // Directly ahead of the Dayton St. badminton destination stop (doors x=83.2, z=682).
      // Deep recessed glass vestibule + cantilevered canopy + NICHOLAS RECREATION CENTER signage.
      const gradeY=5.74;
      precastPanel(m,0,1.3,Y_FLOOR,B1,lod);
      precastPanel(m,a-1.3,a,Y_FLOOR,B1,lod);
      recessedEntry(m,1.3,a-1.3,gradeY,B1-0.22,1.25,1.72,lod,{
        sign:'NICHOLAS RECREATION CENTER',
        subSign:'THE NICK',
        doors:4,
      });
      // Bold NW corner double-height glass curtain wall wrapping onto East Campus Mall
      renderTier(m,a,T1,B2,[
        {end:1.4,kind:'terra'},
        {end:a,kind:'glass',fins:true,rows:2,bayUnit:1.85},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:1.4,kind:'zinc'},
        {end:a,kind:'glass',fins:true,rows:2,bayUnit:1.85},
      ],lod);
    }else if(i===9){
      // Edge 9: East-facing return cheek of the NW Dayton St. entry recess (len 3.2 m).
      precastPanel(m,0,a,Y_FLOOR,5.65,lod);
      terracottaAccent(m,0,a,5.65,B1,lod);
      terracottaAccent(m,0,a,T1,B2,lod);
      ribbedZinc(m,0,a,T2,B3,lod);
    }else if(i===10){
      // Edge 10: W. Dayton St. west-central facade (x=129.9 z=685.9 -> x=89.3 z=688.9, len 40.7 m).
      // Ground slopes up from 4.65 m (u=0) to 5.70 m (u=40.7). Keep outward projection flush
      // along the entry plaza so mature street trees at (95, 686) and (104, 686) stay clear.
      precastPanel(m,0,12.5,Y_FLOOR,B1,lod);
      // Mid-span storefront fitness glazing
      precastPanel(m,12.5,27.5,Y_FLOOR,5.55,lod);
      athleticGlass(m,12.5,27.5,5.55,B1,lod,{rows:2,bayUnit:1.9});
      // West recessed Dayton entry lobby continuing into the NW corner recess (u=27.5..39.2)
      recessedEntry(m,27.5,39.2,5.55,B1-0.18,1.2,0,lod,{
        sign:'THE NICK',
        doors:4,
      });
      precastPanel(m,39.2,a,Y_FLOOR,B1,lod);
      // Alternating Levels 2-3 & 4-5 bays: solid precast/zinc -> tall athletic glass -> terracotta frame
      renderTier(m,a,T1,B2,[
        {end:10.8,kind:'zinc'},
        {end:12.6,kind:'terra'},
        {end:28.8,kind:'glass',fins:true,rows:2,bayUnit:1.9},
        {end:30.4,kind:'precast'},
        {end:a,kind:'glass',fins:false,rows:2,bayUnit:1.95},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:10.8,kind:'precast'},
        {end:12.6,kind:'terra'},
        {end:28.8,kind:'glass',fins:true,rows:2,bayUnit:1.9},
        {end:30.4,kind:'zinc'},
        {end:a,kind:'glass',fins:false,rows:2,bayUnit:1.95},
      ],lod);
    }else if(i===11){
      // Edge 11: W. Dayton St. long east-central to NE Dayton/Lake corner (len 73.42 m).
      // u=0 is NE corner (203.0, 692.7, alt=2.01 m); u=73.42 is mid-north (129.9, 685.9, alt=4.65 m).
      // Lower plinth (Y_FLOOR..Y_PODIUM) exposes ground-level natatorium/fitness glazing toward Lake St.
      lowerPlinth(m,0,18.5,lod,true,2.55);
      lowerPlinth(m,18.5,32.5,lod,false);
      lowerPlinth(m,32.5,56.5,lod,true,3.35);
      lowerPlinth(m,56.5,a,lod,false);
      // Level 1 concourse (Y_PODIUM..B1): corner lantern glass, solid core, wide fitness glass, precast pier
      renderTier(m,a,Y_PODIUM,B1,[
        {end:18.5,kind:'glass',fins:false,rows:2,bayUnit:1.85},
        {end:20.2,kind:'terra'},
        {end:32.5,kind:'precast'},
        {end:56.5,kind:'glass',fins:false,rows:2,bayUnit:2.0},
        {end:58.2,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
      // Level 2-3 (T1..B2): bold alternating triple-height glass bays & ribbed zinc + terracotta volumes
      renderTier(m,a,T1,B2,[
        {end:18.5,kind:'glass',fins:true,rows:2,bayUnit:1.85},
        {end:20.5,kind:'terra'},
        {end:32.5,kind:'zinc'},
        {end:56.5,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:58.5,kind:'terra'},
        {end:a,kind:'zinc'},
      ],lod);
      // Level 4-5 (T2..B3): running track & upper courts — glass corner & mid-span with precast/zinc anchors
      renderTier(m,a,T2,B3,[
        {end:18.5,kind:'glass',fins:true,rows:2,bayUnit:1.85},
        {end:20.5,kind:'precast'},
        {end:32.5,kind:'zinc'},
        {end:56.5,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:58.5,kind:'precast'},
        {end:a,kind:'zinc'},
      ],lod);
      // Bold THE NICK corner signage on dark plaque over champagne-bronze fascia band #1
      if(lod<2){
        m.panel(9.2,(B1+T1)*0.5,0.382,4.9,0.52,0x272a2f,ENAMEL);
        capitals(m,'THE NICK',9.2,(B1+T1)*0.5-0.01,0.402,4.2,0.34,0x181a1d);
        capitals(m,'THE NICK',9.2,(B1+T1)*0.5+0.01,0.415,4.2,0.34,0xf8f5eb);
      }
    }else if(i===12){
      // Edge 12: N. Lake Street east facade (SE 202.1,750.4 u=0 -> NE 203.0,692.7 u=57.71).
      // Recessed NE Lake St. Entrance with cantilevered canopy at u=45.5..55.8 (alt ~2.1 m),
      // wide central aquatic/fitness curtain wall, solid zinc/terracotta piers, corner glass lantern.
      lowerPlinth(m,0,13.5,lod,false);
      lowerPlinth(m,13.5,37.0,lod,true,2.95);
      lowerPlinth(m,37.0,45.5,lod,false);
      recessedEntry(m,45.5,55.8,2.10,Y_PODIUM-0.12,1.35,1.65,lod,{
        sign:'NICHOLAS RECREATION CENTER',
        doors:4,
      });
      precastPanel(m,55.8,a,Y_FLOOR,Y_PODIUM,lod);
      // Level 1 concourse (Y_PODIUM..B1)
      renderTier(m,a,Y_PODIUM,B1,[
        {end:12.0,kind:'precast'},
        {end:13.8,kind:'terra'},
        {end:37.0,kind:'glass',fins:false,rows:2,bayUnit:1.95},
        {end:38.8,kind:'terra'},
        {end:44.5,kind:'precast'},
        {end:a,kind:'glass',fins:false,rows:2,bayUnit:1.9},
      ],lod);
      // Level 2-3 (T1..B2)
      renderTier(m,a,T1,B2,[
        {end:12.0,kind:'zinc'},
        {end:13.8,kind:'terra'},
        {end:37.0,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:38.8,kind:'terra'},
        {end:44.5,kind:'zinc'},
        {end:a,kind:'glass',fins:true,rows:2,bayUnit:1.85},
      ],lod);
      // Level 4-5 (T2..B3)
      renderTier(m,a,T2,B3,[
        {end:12.0,kind:'precast'},
        {end:13.8,kind:'terra'},
        {end:37.0,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:38.8,kind:'precast'},
        {end:44.5,kind:'zinc'},
        {end:a,kind:'glass',fins:true,rows:2,bayUnit:1.85},
      ],lod);
      if(lod<2){
        m.panel(51.0,(B1+T1)*0.5,0.382,4.9,0.52,0x272a2f,ENAMEL);
        capitals(m,'THE NICK',51.0,(B1+T1)*0.5-0.01,0.402,4.2,0.34,0x181a1d);
        capitals(m,'THE NICK',51.0,(B1+T1)*0.5+0.01,0.415,4.2,0.34,0xf8f5eb);
      }
    }else if(i===13){
      // Edge 13: South facade facing Kohl Center & LaBahn Arena (len 93.03 m).
      // Alternating solid precast/zinc athletic masses, intake louvers, terracotta reveals,
      // and two wide double-height glazed court/track bays glowing toward the Kohl plaza.
      lowerPlinth(m,0,21.0,lod,false);
      lowerPlinth(m,21.0,45.0,lod,true,3.6);
      lowerPlinth(m,45.0,65.0,lod,false);
      lowerPlinth(m,65.0,82.0,lod,true,3.3);
      lowerPlinth(m,82.0,a,lod,false);
      renderTier(m,a,Y_PODIUM,B1,[
        {end:19.0,kind:'precast'},
        {end:21.0,kind:'terra'},
        {end:45.0,kind:'glass',fins:false,rows:2,bayUnit:2.1},
        {end:47.0,kind:'terra'},
        {end:56.0,kind:'louver'},
        {end:65.0,kind:'precast'},
        {end:82.0,kind:'glass',fins:false,rows:2,bayUnit:2.0},
        {end:83.8,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
      renderTier(m,a,T1,B2,[
        {end:19.0,kind:'zinc'},
        {end:21.0,kind:'terra'},
        {end:45.0,kind:'glass',fins:true,rows:2,bayUnit:2.1},
        {end:47.0,kind:'terra'},
        {end:65.0,kind:'zinc'},
        {end:82.0,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:83.8,kind:'terra'},
        {end:a,kind:'zinc'},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:19.0,kind:'precast'},
        {end:21.0,kind:'terra'},
        {end:45.0,kind:'glass',fins:true,rows:2,bayUnit:2.1},
        {end:47.0,kind:'precast'},
        {end:65.0,kind:'zinc'},
        {end:82.0,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:83.8,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
    }else if(i===1){
      // Edge 1: SW facade toward LaBahn Arena & East Campus Mall (len 28.70 m).
      lowerPlinth(m,0,10.5,lod,false);
      lowerPlinth(m,10.5,22.5,lod,true,4.2);
      lowerPlinth(m,22.5,a,lod,false);
      renderTier(m,a,Y_PODIUM,B1,[
        {end:9.0,kind:'precast'},
        {end:10.6,kind:'terra'},
        {end:22.5,kind:'glass',fins:false,rows:2,bayUnit:2.0},
        {end:24.1,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
      renderTier(m,a,T1,B2,[
        {end:9.0,kind:'zinc'},
        {end:10.6,kind:'terra'},
        {end:22.5,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:24.1,kind:'terra'},
        {end:a,kind:'zinc'},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:9.0,kind:'precast'},
        {end:10.6,kind:'terra'},
        {end:22.5,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:24.1,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
    }else if(i===3){
      // Edge 3: East Campus Mall west face, south wing (len 27.72 m).
      lowerPlinth(m,0,9.5,lod,false);
      lowerPlinth(m,9.5,21.5,lod,true,4.2);
      lowerPlinth(m,21.5,a,lod,false);
      renderTier(m,a,Y_PODIUM,B1,[
        {end:8.0,kind:'precast'},
        {end:9.6,kind:'terra'},
        {end:21.5,kind:'glass',fins:false,rows:2,bayUnit:2.0},
        {end:23.0,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
      renderTier(m,a,T1,B2,[
        {end:8.0,kind:'zinc'},
        {end:9.6,kind:'terra'},
        {end:21.5,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:23.0,kind:'terra'},
        {end:a,kind:'zinc'},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:8.0,kind:'precast'},
        {end:9.6,kind:'terra'},
        {end:21.5,kind:'glass',fins:true,rows:2,bayUnit:2.0},
        {end:23.0,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
    }else if(i===7){
      // Edge 7: East Campus Mall west face, NW wing turning from Dayton St. (len 21.80 m).
      precastPanel(m,0,a,Y_FLOOR,5.85,lod);
      renderTier(m,a,5.85,B1,[
        {end:11.5,kind:'glass',fins:false,rows:2,bayUnit:1.95},
        {end:13.2,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
      renderTier(m,a,T1,B2,[
        {end:11.5,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:13.2,kind:'terra'},
        {end:a,kind:'zinc'},
      ],lod);
      renderTier(m,a,T2,B3,[
        {end:11.5,kind:'glass',fins:true,rows:2,bayUnit:1.95},
        {end:13.2,kind:'terra'},
        {end:a,kind:'precast'},
      ],lod);
    }else if(i===5){
      // Edge 5: West projecting stair/fitness tower along East Campus Mall (len 7.70 m).
      precastPanel(m,0,a,Y_FLOOR,5.35,lod);
      athleticGlass(m,0.9,a-0.9,5.35,B1,lod,{rows:2,bayUnit:1.95});
      terracottaAccent(m,0,0.9,5.35,B1,lod);
      terracottaAccent(m,a-0.9,a,5.35,B1,lod);
      athleticGlass(m,0.9,a-0.9,T1,B2,lod,{fins:true,rows:2,bayUnit:1.95});
      ribbedZinc(m,0,0.9,T1,B2,lod);
      ribbedZinc(m,a-0.9,a,T1,B2,lod);
      athleticGlass(m,0.9,a-0.9,T2,B3,lod,{fins:true,rows:2,bayUnit:1.95});
      ribbedZinc(m,0,0.9,T2,B3,lod);
      ribbedZinc(m,a-0.9,a,T2,B3,lod);
    }else{
      // Short step returns & SW chamfer (edges 0, 2, 4, 6)
      precastPanel(m,0,a,Y_FLOOR,B1,lod);
      if(i===0||i===4){
        terracottaAccent(m,0,a,T1,B2,lod);
        ribbedZinc(m,0,a,T2,B3,lod);
      }else{
        ribbedZinc(m,0,a,T1,B2,lod);
        precastPanel(m,0,a,T2,B3,lod);
      }
    }
  });

  // Continuous horizontal champagne/bronze-silver fascia bands turning all 14 corners cleanly.
  fasciaBand(m,p,B1,T1,0.36,lod,champagne,bronzeSoffit,champagneHi);
  fasciaBand(m,p,B2,T2,0.42,lod,champagne,bronzeSoffit,champagneHi);
  fasciaBand(m,p,B3,Y_CROWN_HI,0.58,lod,champagne,woodSoffit,coping);

  // Stepped roof with gymnasium clerestory, acoustic mechanical louver screen & aquatic monitor.
  steppedRoof(m,p,lod);
  m.at();
}
