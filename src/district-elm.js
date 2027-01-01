import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,GLASS,IRON_SASH,OAK,LOUVRES,BRONZE,MILK_GLASS,capitals} from './landmark-surfaces.js';
import {SEAM_ROOF} from './building-masonry.js';
import {elevations,blade,curtain,lobbyDoor} from './district-kit.js';

// Elm Drive Residence Halls:
// - Leopold Residence Hall (2013, LEED Gold): warm buff brick, dark zinc
//   panel accent bays, cedar timber soffits, glazed corner floor lounges,
//   cantilevered entry canopy, rooftop greenhouse conservatory and solar PV array.
// - Mid-century Lakeshore halls (Cole, Sullivan, Bradley, Phillips, 1958-59):
//   warm Wisconsin clay brick, continuous cream limestone spandrel bands,
//   recessed aluminum ribbon windows over dark slate-teal porcelain-enamel
//   spandrels, full-height glazed end-wing stairwell lounges, cantilevered
//   entry canopies and parapet-framed roofs with brick/louver penthouses.

const limestone=0xe6d9c2,plinth=0xd2c4aa,zinc=0x484e53,bronze=0x463d35;
const cedar=0xb57f48,gravel=0x7c7870,sedum=0x657952,solar=0x26374d;

// Ground footing depth so sloping lakeside grades never expose a gap or grass bleed.
function floorDrop(m,w,a,y){
  const [x0,,z0]=m.point(0,0,0),[xm,,zm]=m.point(a*.5,0,0),[x1,,z1]=m.point(a,0,0);
  return Math.min(w.altitude(x0,z0),w.altitude(xm,zm),w.altitude(x1,z1),y)-y-1.15
}

// Raised perimeter parapet coping + recessed roof edge along each wall segment.
function parapet(m,a,h,col,cap,lod){
  m.panel(a*.5,h+.24,.03,a,.52,col,CUT_STONE);
  if(!lod){
    m.quad([0,h+.50,.03],[a,h+.50,.03],[a,h+.50,-.26],[0,h+.50,-.26],cap,ENAMEL);
    m.panel(a*.5,h+.46,.055,a,.09,cap,ENAMEL)
  }
}

// Compact rooftop stair/elevator headhouse with louver band and dark bronze coping.
function penthouse(m,cx,y,cz,w,d,h,brickCol,lod){
  if(lod)return;
  m.box(cx,y+h*.5,cz,w,h,d,brickCol,7,2.8,true);
  m.box(cx,y+h+.06,cz,w+.22,.12,d+.22,bronze,ENAMEL);
  m.panel(cx,y+h*.56,cz+d*.5+.025,w*.68,h*.36,0x575b5c,LOUVRES);
  m.panel(cx,y+h*.56,cz-d*.5-.025,w*.68,h*.36,0x575b5c,LOUVRES)
}

// Leopold Residence Hall (193571969, 4 storeys, LEED Gold).
export function leopold(m,b,w,lod){
  const [,,,y,h,,rings]=b,p=rings[0];
  const buff=0xead6b8,warmBrick=0xd9a88e,n=4,step=h/n;
  // Recessed dark ballast roof deck + sedum green-roof strip along the south/east parapet.
  m.flat(rings,y+h-.04,gravel,10,4.2);
  if(lod<2){
    m.flat([[-1173.4,-49.6,-1133.2,-49.6,-1133.2,-38.4,-1173.4,-38.4]],y+h+.03,sedum,10,3.8);
    m.flat([[-1143.6,-90.6,-1131.4,-90.6,-1131.4,-51.8,-1143.6,-51.8]],y+h+.03,0x6e7863,10,3.8)
  }
  elevations(m,p,y,(a,edge)=>{
    const low=floorDrop(m,w,a,y);
    if(lod){
      m.panel(a*.5,(h+low)*.5,0,a,h-low,buff,132,Math.max(1,Math.round(a/3.3)),n);
      if(lod===1&&a>18)m.panel(a*.5,(h+.92)*.5,.03,5.4,h-.92,zinc,ENAMEL);
      return
    }
    // Ground-level limestone plinth & dark footing below grade.
    m.panel(a*.5,(low+.92)*.5,0,a,.92-low,plinth,9);
    m.panel(a*.5,.94,.045,a,.14,limestone,CUT_STONE);
    const isSouthFront=edge===10; // 43.6m south face on Elm Drive
    const isLong=a>18;
    const isEndLounge=a>=6.5&&a<=9.0&&(edge===7||edge===11||edge===13||edge===18);
    if(isEndLounge){
      // Glazed corner floor-lounge stacks framed by dark zinc panels and limestone piers.
      const gw=a-2.2;
      m.panel(.55,(h+.92)*.5,0,1.1,h-.92,buff,8);
      m.panel(a-.55,(h+.92)*.5,0,1.1,h-.92,buff,8);
      curtain(m,1.1,a-1.1,.92,h-.25,Math.max(3,Math.round(gw/1.35)),n*2,lod,-.08,[.98,1.06,1.08]);
      for(let k=1;k<n;k++){
        m.panel(a*.5,k*step,.03,gw,.48,zinc,ENAMEL);
        if(!lod)m.box(a*.5,k*step+.26,.22,gw+.12,.08,.44,0x8c9296,ENAMEL)
      }
      m.panel(a*.5,h-.14,.05,a,.34,zinc,ENAMEL);
      if(!lod){
        m.box(a*.5,h+.08,.48,a+.36,.16,1.05,zinc,ENAMEL);
        m.quad([-.18,h,0],[a+.18,h,0],[a+.18,h,.96],[-.18,h,.96],cedar,OAK)
      }
      parapet(m,a,h,zinc,bronze,lod);
      return
    }
    if(a<4.8){
      m.panel(a*.5,(h+.92)*.5,0,a,h-.92,edge%2?zinc:buff,edge%2?ENAMEL:8);
      parapet(m,a,h,limestone,bronze,lod);
      return
    }
    if(isSouthFront){
      // Main Elm Drive elevation: central recessed glazed entry + cedar canopy,
      // flanked by buff brick & charcoal zinc rhythm bays and corner glass lounges.
      const entryX=a*.48,entryW=8.4,l0=entryX-entryW*.5,r0=entryX+entryW*.5;
      const wing=(l,r)=>{
        const w0=r-l,mid=(l+r)*.5,cols=Math.max(2,Math.round(w0/3.2));
        // Split each wing into warm buff brick + a dark zinc accent bay near center.
        const zW=Math.min(5.2,w0*.28),zL=l===0?r-zW:l,zR=zL+zW;
        const bL=l===0?l:zR,bR=l===0?zL:r,bW=bR-bL;
        m.panel((bL+bR)*.5,(h+.92)*.5,0,bW,h-.92,buff,132,Math.max(2,Math.round(bW/3.1)),n);
        m.panel((zL+zR)*.5,(h+.92)*.5,.02,zW,h-.92,zinc,ENAMEL);
        curtain(m,zL+.45,zR-.45,1.2,h-.55,3,n*2,lod,.05,[.96,1.04,1.07]);
        for(let k=1;k<n;k++){
          m.panel(mid,k*step,.045,w0,.36,limestone,CUT_STONE);
          if(!lod)m.panel((zL+zR)*.5,k*step,.075,zW-.4,.46,zinc,ENAMEL)
        }
        if(!lod){
          for(let j=1;j<cols;j++){
            const px=l+w0*j/cols;
            if(px>zL-.4&&px<zR+.4)continue;
            blade(m,px,.92,h-.18,.32,.14,warmBrick,8)
          }
        }
      };
      wing(0,l0);
      wing(r0,a);
      // Central glass lobby bay & cantilevered cedar-soffit entry canopy.
      m.panel(entryX,(h+.92)*.5,0,entryW,h-.92,zinc,ENAMEL);
      curtain(m,l0+.35,r0-.35,3.7,h-.35,5,6,lod,.04,[1.02,1.09,1.12]);
      m.panel(entryX,1.85,-.18,entryW-.5,3.7,0x2b2d2f,ENAMEL);
      lobbyDoor(m,entryX,.06,-.12,4,lod,'',1.02);
      m.box(entryX,3.92,1.15,entryW+1.8,.42,2.55,bronze,ENAMEL);
      if(!lod){
        m.box(entryX,3.69,1.12,entryW+1.6,.08,2.38,cedar,OAK);
        m.panel(entryX,3.64,1.12,entryW*.72,.16,0xffe4b0,MILK_GLASS);
        capitals(m,'LEOPOLD HALL',entryX,3.94,2.45,5.2,.18,0xf6ecd8);
        for(const s of [-1,1])blade(m,entryX+s*(entryW*.5+.18),0,h,.42,.26,limestone,CUT_STONE)
      }
      // Overhanging roof brow with warm cedar soffit.
      m.box(a*.5,h+.12,.45,a+.3,.22,1.05,bronze,ENAMEL);
      if(!lod)m.quad([0,h,0],[a,h,0],[a,h,.94],[0,h,.94],cedar,OAK);
      parapet(m,a,h,zinc,bronze,lod);
      return
    }
    // Other Leopold wings: buff brick with zinc stair accent bay & horizontal stone bands.
    const cols=Math.max(1,Math.round(a/3.2));
    m.panel(a*.5,(h+.92)*.5,0,a,h-.92,buff,132,cols,n);
    for(let k=1;k<n;k++)m.panel(a*.5,k*step,.045,a,.34,limestone,CUT_STONE);
    if(isLong){
      const zx=a*.5,zw=5.4;
      m.panel(zx,(h+.92)*.5,.025,zw,h-.92,zinc,ENAMEL);
      curtain(m,zx-zw*.4,zx+zw*.4,1.2,h-.55,3,n*2,lod,.055,[.96,1.05,1.08]);
      if(!lod){
        for(let k=1;k<n;k++)m.panel(zx,k*step,.08,zw-.3,.42,zinc,ENAMEL);
        for(let j=1;j<cols;j+=3){
          const px=a*j/cols;
          if(Math.abs(px-zx)<zw*.65)continue;
          blade(m,px,.92,h-.18,.32,.14,limestone,CUT_STONE)
        }
      }
    }
    parapet(m,a,h,limestone,bronze,lod)
  });

  // Signature Leopold LEED Gold Rooftop Greenhouse Conservatory + Solar PV Array.
  if(lod<2){
    m.at(0,y+h,0,0);
    const gx=-1157.5,gz=-44.0,gw=13.4,gd=7.6,gh=2.55,gr=1.45;
    // Knee wall & glazed conservatory walls
    m.box(gx,.38,gz,gw,.76,gd,limestone,CUT_STONE);
    const y0=.76,y1=y0+gh,ridge=y1+gr;
    const x0=gx-gw*.5,x1=gx+gw*.5,z0=gz-gd*.5,z1=gz+gd*.5;
    m.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0xc8dfe5,IRON_SASH,7,2);
    m.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0xc8dfe5,IRON_SASH,7,2);
    m.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],0xc8dfe5,IRON_SASH,4,2);
    m.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],0xc8dfe5,IRON_SASH,4,2);
    // Glazed gable ends + pitched glass conservatory roof slopes
    m.tri([x0,y1,z0],[x0,y1,z1],[x0,ridge,gz],0xd4e7ec,GLASS);
    m.tri([x1,y1,z1],[x1,y1,z0],[x1,ridge,gz],0xd4e7ec,GLASS);
    m.quad([x0,y1,z1],[x1,y1,z1],[x1,ridge,gz],[x0,ridge,gz],0xd4e7ec,IRON_SASH,7,1);
    m.quad([x1,y1,z0],[x0,y1,z0],[x0,ridge,gz],[x1,ridge,gz],0xd4e7ec,IRON_SASH,7,1);
    m.box(gx,ridge+.05,gz,gw+.18,.12,.16,0xd0d4d6,ENAMEL);
    if(!lod){
      for(let k=0;k<=6;k++){
        const u=x0+gw*k/6;
        m.box(u,(y0+y1)*.5,z1+.03,.08,gh,.08,0xd0d4d6,ENAMEL);
        m.box(u,(y0+y1)*.5,z0-.03,.08,gh,.08,0xd0d4d6,ENAMEL)
      }
    }
    // Mechanical penthouse north of the greenhouse + two tilted solar PV arrays on east wing
    penthouse(m,-1137.4,0,-52.0,7.2,6.4,2.85,zinc,lod);
    if(!lod)for(const rz of [-84,-76,-68,-60]){
      const sx=-1137.4,sw=8.8,sd=2.2;
      m.quad([sx-sw*.5,.28,rz+sd*.5],[sx+sw*.5,.28,rz+sd*.5],
        [sx+sw*.5,1.24,rz-sd*.5],[sx-sw*.5,1.24,rz-sd*.5],solar,IRON_SASH,6,2);
      if(!lod){
        m.box(sx,.68,rz-sd*.42,sw-.6,.95,.10,0x6e7378,ENAMEL);
        m.quad([sx+sw*.5,.25,rz+sd*.5],[sx-sw*.5,.25,rz+sd*.5],
          [sx-sw*.5,1.21,rz-sd*.5],[sx+sw*.5,1.21,rz-sd*.5],0x3b4046,ENAMEL)
      }
    }
    m.at()
  }
}

// Mid-century 1958-59 Elm Drive Residence Halls: Cole, Sullivan, Bradley, Phillips.
const elmPalette={
  37970663:{name:'COLE HALL',brick:0xd99b86,spandrel:0x3f545c,pent:[[-1218,-41.2,7.2,5.6]]},
  37550632:{name:'SULLIVAN HALL',brick:0xe2ad92,spandrel:0x455359,pent:[[-1269,-69.8,7.0,5.8]]},
  37862321:{name:'BRADLEY HALL',brick:0xd79882,spandrel:0x41535b,pent:[[-1337,-96.5,7.2,5.8]]},
  37862322:{name:'PHILLIPS HALL',brick:0xe1ac91,spandrel:0x44565e,pent:[[-1464,-166.5,7.2,5.8]]}
};

export function elmHall(m,b,w,lod){
  const [id,,,y,h,,rings]=b,p=rings[0];
  const cfg=elmPalette[id]||elmPalette[37970663];
  const n=3,step=h/n,brick=cfg.brick,spandrel=cfg.spandrel;
  // Recessed dark gravel roof inside dressed limestone parapet.
  m.flat(rings,y+h-.04,gravel,10,4.2);
  let didEntry=false;
  elevations(m,p,y,(a,edge)=>{
    const low=floorDrop(m,w,a,y);
    if(lod){
      m.panel(a*.5,(h+low)*.5,0,a,h-low,brick,130,Math.max(1,Math.round(a/3.8)),n);
      return
    }
    // Warm limestone foundation plinth down past grade.
    m.panel(a*.5,(low+.78)*.5,0,a,.78-low,plinth,9);
    m.panel(a*.5,.80,.042,a,.14,limestone,CUT_STONE);
    const isEnd=a>=6.0&&a<=12.5;
    if(a<4.9){
      // Short stair/recess returns in solid warm clay brick + limestone floor bands.
      m.panel(a*.5,(h+.78)*.5,0,a,h-.78,brick,7);
      for(let k=1;k<n;k++)m.panel(a*.5,k*step,.04,a,.28,limestone,CUT_STONE);
      parapet(m,a,h,limestone,bronze,lod);
      return
    }
    if(isEnd){
      // Characteristic 1958 mid-century end-wing stairwell / floor-lounge glass stack
      // flanked by solid warm brick cheek walls and horizontal stone spandrels.
      const gw=Math.min(4.2,a*.52),gl=(a-gw)*.5,gr0=gl+gw;
      m.panel(gl*.5,(h+.78)*.5,0,gl,h-.78,brick,7);
      m.panel((gr0+a)*.5,(h+.78)*.5,0,a-gr0,h-.78,brick,7);
      curtain(m,gl,gr0,.85,h-.24,Math.max(2,Math.round(gw/1.25)),n*2,lod,-.06,[.98,1.06,1.09]);
      for(let k=1;k<n;k++){
        m.panel(a*.5,k*step,.045,gw+.16,.36,spandrel,ENAMEL);
        m.panel(gl*.5,k*step,.035,gl,.24,limestone,CUT_STONE);
        m.panel((gr0+a)*.5,k*step,.035,a-gr0,.24,limestone,CUT_STONE)
      }
      if(!lod){
        for(const u of [gl,gr0])blade(m,u,.78,h-.16,.24,.18,limestone,CUT_STONE)
      }
      parapet(m,a,h,limestone,bronze,lod);
      return
    }
    // Main residential wing elevation: rhythmic brick piers framing aluminum ribbon
    // windows over dark slate-teal porcelain-enamel spandrel panels & limestone bands.
    const cols=Math.max(2,Math.round(a/4.1)),bay=a/cols;
    // Choose one prominent long south/courtyard facade per hall for the main entry canopy.
    const addEntry=!didEntry&&a>28&&(edge===11||edge===4||edge===6||edge===13);
    if(addEntry)didEntry=true;
    const entryCol=addEntry?Math.floor(cols*.5):-1;
    // Full-wall warm brick backing with ribbon glazing per storey (lean & crisp).
    for(let k=0;k<n;k++){
      const yLo=k===0?.82:k*step+.15,yHi=(k+1)*step-.15,bandH=yHi-yLo;
      const winLo=yLo+bandH*.30,winHi=yHi-.10;
      // Continuous porcelain-enamel spandrel ribbon beneath windows + glazed sash above.
      if(k===0&&addEntry){
        const el=entryCol*bay,er=(entryCol+1)*bay;
        if(el>.1){
          m.panel(el*.5,(yLo+winLo)*.5,.01,el,winLo-yLo,spandrel,ENAMEL);
          curtain(m,.25,el-.25,winLo,winHi,Math.max(2,entryCol*2),1,lod,-.03,[.97,1.04,1.07])
        }
        if(a-er>.1){
          m.panel((er+a)*.5,(yLo+winLo)*.5,.01,a-er,winLo-yLo,spandrel,ENAMEL);
          curtain(m,er+.25,a-.25,winLo,winHi,Math.max(2,(cols-entryCol-1)*2),1,lod,-.03,[.97,1.04,1.07])
        }
        // Recessed glazed main lobby entry + cantilevered limestone/bronze canopy
        const ex=(el+er)*.5,ew=Math.max(3.6,bay);
        m.panel(ex,(yLo+yHi)*.5,-.14,ew,bandH+.2,0x2b2d2e,ENAMEL);
        lobbyDoor(m,ex,.08,-.08,2,lod,'',1.02);
        m.box(ex,3.16,.96,ew+1.3,.28,2.10,limestone,CUT_STONE);
        if(!lod){
          m.panel(ex,3.16,2.02,ew+1.32,.14,bronze,ENAMEL);
          m.box(ex,3.00,.92,ew+1.1,.06,1.95,cedar,OAK);
          capitals(m,cfg.name,ex,3.17,2.05,Math.min(3.4,ew*.82),.14,0xf5ebd7)
        }
      }else{
        m.panel(a*.5,(yLo+winLo)*.5,.01,a,winLo-yLo,spandrel,ENAMEL);
        curtain(m,.3,a-.3,winLo,winHi,Math.min(cols*2,20),1,lod,-.03,[.97,1.04,1.07])
      }
      // Continuous dressed limestone floor-slab spandrel band between storeys.
      if(k>0)m.panel(a*.5,k*step,.055,a,.30,limestone,CUT_STONE)
    }
    // Projecting warm clay brick structural piers & corner piers.
    for(let j=0;j<=cols;j++){
      const u=j*bay,edgePier=j===0||j===cols;
      const pw=edgePier?.92:.58;
      if(!lod&&j%2===0||edgePier)blade(m,edgePier?(j===0?pw*.5:a-pw*.5):u,.78,h,.0+pw,.16,brick,7);
      else m.panel(u,(h+.78)*.5,.045,pw,h-.78,brick,7)
    }
    parapet(m,a,h,limestone,bronze,lod)
  });

  // Compact brick/louvered rooftop stair & mechanical penthouse.
  if(lod<2){
    for(const [px,pz,pw,pd] of cfg.pent)penthouse(m,px,y+h,pz,pw,pd,2.35,brick,lod)
  }
}
