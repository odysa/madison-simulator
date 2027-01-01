import {CUT_STONE,ENAMEL,PAINTED_SASH,GLASS_BLOCK,IRON_SASH,OAK,BRONZE,MILK_GLASS,GLASS,LOUVRES} from './landmark-surfaces.js';
import {SEAM_ROOF} from './building-masonry.js';
import {hipRoof,leafDoor} from './landmark-kit.js';
import {elevations,blade,curtain,lobbyDoor} from './district-kit.js';
import {kronEntries,kronPositions} from './district-ground.js';

// Kronshage Residence Halls (1938-39), Holt Center and Slichter Hall.
// Collegiate Georgian warm brick & Madison sandstone rubble wings framing
// intimate lakeside courtyards, twin pedimented stone-and-glass-block stair
// entries, pitched weathered slate hip roofs with dormers and stone chimneys.
const stone=0xf2e1c6,lintel=0xd8c8a8,metal=0x4a423a,cream=0xf0e2ca;
const slate=0x76808b,copper=0x5e8f7b,cedar=0xb47f4a,plinth=0xcbbba0;
const brickWarm=0xde9e8a,brickRose=0xe3ab96,brickSand=0xe6c8ab;

// The wall shader recognizes one extra sixteenth for the narrow
// buff-and-charcoal stone beds visible on Kronshage and Slichter.
// Keep the quarter-step modifier on physically inset windows.
export function lakeStone(m,start){
  for(let i=start;i<m.tile.length;i++){
    const t=m.tile[i];
    if(t===9||t>=136&&t<140)m.tile[i]=t+.0625
  }
}

// Per-house authentic warm masonry variation (Georgian clay brick + sandstone).
function houseBrick(id){
  if(id===37970664||id===37862320)return brickRose;
  if(id===38060694||id===38060693)return brickSand;
  return brickWarm
}

// Georgian pedimented stone-and-oak house entrance with glass-block stair light.
function entrance(m,t,y,h,lod){
  const width=3.34;
  // Projecting dressed limestone portal surround
  m.panel(t,(h+y)*.5,.022,width+.28,h-y+.55,stone,9);
  if(!lod){
    // Granite steps + warm oak glazed double doors
    m.box(t,y+.06,.28,2.76,.14,.58,lintel,CUT_STONE);
    m.box(t,y-.06,.48,3.02,.12,.38,plinth,CUT_STONE);
    leafDoor(m,t,y+.10,.068,1.92,2.28,2,0x6e4a2e);
    for(const s of [-1,1]){
      blade(m,t+s*1.46,y-.35,y+2.72,.40,.24,lintel,CUT_STONE);
      m.panel(t+s*.88,y+3.88,.11,.14,h-y-3.2,lintel,CUT_STONE);
      // Wrought-iron carriage lantern flanking the entry
      m.box(t+s*1.46,y+2.05,.32,.16,.24,.16,metal,BRONZE);
      m.panel(t+s*1.46,y+2.05,.41,.11,.16,0xffe0a4,MILK_GLASS)
    }
    // Cantilevered dark bronze canopy with warm timber soffit
    m.box(t,y+2.68,.64,width+.56,.26,1.82,metal,ENAMEL);
    m.box(t,y+2.54,.62,width+.42,.08,1.68,cedar,OAK)
  }else{
    m.panel(t,y+1.24,.095,1.98,2.30,0x776854,IRON_SASH,2,1)
  }
  m.panel(t,(h+y+2.94)/2,.052,1.52,Math.max(.6,h-y-2.94),0xc2bab0,GLASS_BLOCK,8,13);
  // Moulded Georgian limestone crown cap above stair tower
  m.panel(t,h+.08,.11,2.25,.22,lintel,CUT_STONE);
  if(!lod)m.tri([t-1.18,h+.19,.11],[t+1.18,h+.19,.11],[t,h+.72,.11],lintel,CUT_STONE)
}

// Extract the main wing oriented box for a Kronshage house (4-pt or 8-pt with link).
function houseRoofBox(id,p){
  if(p.length===8){
    // 4-vertex rectangle: edge 0->1 vs edge 1->2
    const dx0=p[2]-p[0],dz0=p[3]-p[1],l0=Math.hypot(dx0,dz0);
    const dx1=p[4]-p[2],dz1=p[5]-p[3],l1=Math.hypot(dx1,dz1);
    const cx=(p[0]+p[2]+p[4]+p[6])*.25,cz=(p[1]+p[3]+p[5]+p[7])*.25;
    if(l0>=l1)return {cx,cz,w:l0,d:l1,a:Math.atan2(dz0,dx0)};
    return {cx,cz,w:l1,d:l0,a:Math.atan2(dz1,dx1)}
  }
  // Conover (37902549): main wing x=[-1213.9..-1179.8], z=[-129.8..-118.7]
  if(id===37902549)return {cx:-1196.85,cz:-124.25,w:34.1,d:11.1,a:0};
  // Showerman (38060695): main wing x=[-1159.8..-1125.4], z=[-130.7..-118.6] + west link
  return {cx:-1142.6,cz:-124.65,w:34.4,d:12.1,a:0,link:{cx:-1168.3,cz:-124.2,w:17.0,d:13.2}}
}

// Pitched weathered slate dormer on Kronshage house roofs.
function slateDormer(m,x,z,side,h,lod){
  if(lod===2)return;
  const w=2.15,hw=w*.5,over=.24,d=2.4,rise=.98,R=h+rise,low=h-.12;
  const s=side; // +1 faces +z, -1 faces -z
  const f=z+s*over,bk=z-s*d;
  if(s>0){
    m.tri([x-hw,h,z],[x+hw,h,z],[x,R,z],cream,CUT_STONE);
    m.quad([x-hw,h-.95,z],[x+hw,h-.95,z],[x+hw,h,z],[x-hw,h,z],cream,CUT_STONE);
    m.quad([x-hw*.48,h-.85,z+.05],[x+hw*.48,h-.85,z+.05],[x+hw*.48,h-.06,z+.05],[x-hw*.48,h-.06,z+.05],0xd8d0c2,PAINTED_SASH,2,1);
    m.quad([x-(hw+over),low,f],[x,R,f],[x,R,bk],[x-(hw+over),low,bk],slate,13,1,1);
    m.quad([x+(hw+over),low,bk],[x,R,bk],[x,R,f],[x+(hw+over),low,f],slate,13,1,1)
  }else{
    m.tri([x+hw,h,z],[x-hw,h,z],[x,R,z],cream,CUT_STONE);
    m.quad([x+hw,h-.95,z],[x-hw,h-.95,z],[x-hw,h,z],[x+hw,h,z],cream,CUT_STONE);
    m.quad([x+hw*.48,h-.85,z-.05],[x-hw*.48,h-.85,z-.05],[x-hw*.48,h-.06,z-.05],[x+hw*.48,h-.06,z-.05],0xd8d0c2,PAINTED_SASH,2,1);
    m.quad([x+(hw+over),low,f],[x,R,f],[x,R,bk],[x+(hw+over),low,bk],slate,13,1,1);
    m.quad([x-(hw+over),low,bk],[x,R,bk],[x,R,f],[x-(hw+over),low,f],slate,13,1,1)
  }
}

export function kronshage(m,b,w,lod){
  const [id,,,y,h,,rings]=b,start=m.tile.length;
  const height=id===38060694?11.2:h,crown=height-2.85;
  const brick=houseBrick(id),levels=id===38060694?4:3;
  m.flat(rings,y+height,0x7d7a72,10);
  elevations(m,rings[0],y,(a,i)=>{
    const [x,,z]=m.point(a/2,0,.05),low=Math.min(-1.97,w.altitude(x,z)-y-1.355);
    const n=Math.max(1,Math.round(a/3.18));
    if(a<4.057){
      m.panel(a/2,(height+low)/2,0,a,height-low,stone,9);
      return
    }
    const entry=i===kronEntries[id]?.[0];
    if(lod===2){
      m.panel(a/2,(low+.75)/2,0,a,.75-low,stone,9);
      m.panel(a/2,(height+.75)/2,0,a,height-.75,brick,129,n,levels);
      return
    }
    // Warm Madison sandstone rubble plinth below floor 1 (retains lakeStone rubble finish)
    m.panel(a/2,(low+.75)/2,0,a,.75-low,stone,9);
    m.panel(a/2,.78,.05,a,.16,lintel,CUT_STONE);
    // Georgian upper attic storey above belt course
    m.panel(a/2,(height+crown)/2,0,a,height-crown,brick,129,n,1);
    if(entry){
      const [first,second]=kronPositions(id,a);
      const room=(l,r,cols)=>{
        if(r-l<.5)return;
        m.panel((l+r)/2,(crown+.75)/2,0,r-l,crown-.75,brick,129,Math.max(1,cols),levels-1)
      };
      room(0,first-1.752,Math.round((first-1.752)/3.30));
      room(first+1.752,second-1.752,Math.round((second-first-3.504)/3.45));
      room(second+1.752,a,Math.round((a-second-1.752)/3.30));
      for(const t of [first,second]){
        const [ex,,ez]=m.point(t,0,.288);
        const base=w.altitude(ex,ez)-y;
        m.panel(t,crown/2,0,3.504,crown,stone,9);
        entrance(m,t,base,crown-.55,lod)
      }
    }else{
      m.panel(a/2,(crown+.75)/2,0,a,crown-.75,brick,129,n,levels-1)
    }
    // Dressed limestone belt course, cornice & corner quoins
    m.panel(a/2,crown,.14,a,.22,lintel,CUT_STONE);
    m.panel(a/2,height-.10,.13,a,.24,cream,CUT_STONE);
    if(!lod){
      m.panel(a/2,crown-.13,.065,a,.08,0x6a5f50);
      for(let j=0;j<n;j++){
        const u=(j+.5)*a/n;
        m.panel(u,height-.40,.048,a/n*.58,.15,lintel,CUT_STONE)
      }
      // Corner dressed limestone quoins
      for(const qx of [.28,a-.28])blade(m,qx,.78,height-.22,.52,.09,lintel,CUT_STONE)
    }
  });
  lakeStone(m,start);

  // Pitched weathered slate hip roof, copper ridge, Georgian dormers & brick chimneys
  const box=houseRoofBox(id,rings[0]);
  m.at(box.cx,y+height,box.cz,box.a);
  const over=.52,W=box.w+over*2,D=box.d+over*2,rise=2.45;
  const drop=over*rise*2/box.d;
  hipRoof(m,0,-drop,0,W,D,rise+drop,slate,13,.88);
  if(!lod){
    const eaveY=-drop;
    m.quad([-W*.5,eaveY-.14,D*.5],[W*.5,eaveY-.14,D*.5],[W*.5,eaveY+.02,D*.5],[-W*.5,eaveY+.02,D*.5],cream);
    m.quad([W*.5,eaveY-.14,-D*.5],[-W*.5,eaveY-.14,-D*.5],[-W*.5,eaveY+.02,-D*.5],[W*.5,eaveY+.02,-D*.5],cream);
    m.quad([-W*.5,eaveY-.14,-D*.5],[-W*.5,eaveY-.14,D*.5],[-W*.5,eaveY+.02,D*.5],[-W*.5,eaveY+.02,-D*.5],cream);
    m.quad([W*.5,eaveY-.14,D*.5],[W*.5,eaveY-.14,-D*.5],[W*.5,eaveY+.02,-D*.5],[W*.5,eaveY+.02,D*.5],cream);
    const ridgeLen=Math.max(2,W-D*.88);
    m.box(0,rise+.04,0,ridgeLen,.14,.20,copper,SEAM_ROOF);
    // 3 Georgian dormers on each long slope
    for(const dx of [-box.w*.28,0,box.w*.28]){
      slateDormer(m,dx,box.d*.5-.6,1,.95,lod);
      slateDormer(m,dx,-box.d*.5+.6,-1,.95,lod)
    }
    // Twin Georgian brick-and-limestone chimneys straddling the ridge
    for(const sx of [-box.w*.26,box.w*.26]){
      m.box(sx,rise-.2,0,1.05,2.4,.85,brick,7,2.1,true);
      m.box(sx,rise+1.04,0,1.22,.14,1.02,lintel,CUT_STONE)
    }
  }
  m.at();
  // Showerman west link wing pitched hip cap
  if(box.link){
    const L=box.link;
    hipRoof(m,L.cx,y+height-.12,L.cz,L.w+.6,L.d+.6,2.15,slate,13,.82)
  }
}

// Holt Center (38226215): central Kronshage commons pavilion with sandstone
// rubble walls, floor-to-ceiling lounge glass, cedar canopy soffit and copper
// standing-seam clerestory monitor overlooking the lakeside quadrangle.
export function holtCenter(m,b,w,lod){
  const [,,,y,h,,rings]=b,start=m.tile.length;
  m.flat(rings,y+h-.04,0x7c7870,10,4.2);
  elevations(m,rings[0],y,(a,edge)=>{
    const [x0,,z0]=m.point(0,0,0),[xm,,zm]=m.point(a*.5,0,0),[x1,,z1]=m.point(a,0,0);
    const low=Math.min(w.altitude(x0,z0),w.altitude(xm,zm),w.altitude(x1,z1),y)-y-1.1;
    if(lod){
      m.panel(a*.5,(h+low)*.5,0,a,h-low,stone,137,Math.max(1,Math.round(a/3.5)),1);
      return
    }
    m.panel(a*.5,(low+.68)*.5,0,a,.68-low,stone,9);
    m.panel(a*.5,.70,.045,a,.14,lintel,CUT_STONE);
    if(a>10){
      // Broad lounge curtainwall framed by warm Madison sandstone piers
      const cols=Math.max(3,Math.round(a/3.2));
      m.panel(a*.5,h-.32,.04,a,.68,stone,9);
      curtain(m,.9,a-.9,.74,h-.62,cols*2,2,lod,-.06,[1.02,1.08,1.10]);
      for(let j=0;j<=cols;j++){
        const u=.45+(a-.9)*j/cols;
        if(!lod)blade(m,u,.68,h-.32,j===0||j===cols?.88:.42,.20,stone,CUT_STONE);
        else m.panel(u,(h+.68)*.5,.05,j===0||j===cols?.88:.42,h-.68,stone,CUT_STONE)
      }
      if(edge===13||edge===8){
        lobbyDoor(m,a*.5,.08,-.04,2,lod,'',1.02)
      }
      if(!lod){
        m.box(a*.5,h+.08,.48,a+.4,.22,1.15,metal,ENAMEL);
        m.quad([-.2,h-.03,0],[a+.2,h-.03,0],[a+.2,h-.03,1.04],[-.2,h-.03,1.04],cedar,OAK)
      }
    }else{
      m.panel(a*.5,(h+.68)*.5,0,a,h-.68,stone,9)
    }
    m.panel(a*.5,h+.24,.04,a,.46,lintel,CUT_STONE)
  });
  lakeStone(m,start);
  // Raised oxidized-copper standing-seam clerestory monitor crowning the central hall
  if(lod<2){
    m.at(0,y+h,0,0);
    const mx=-1176.2,mz=-82.8,mw=17.4,md=16.8,mh=1.85;
    m.box(mx,mh*.5,mz,mw,mh,md,0x9fb0b8,IRON_SASH,4,true);
    m.box(mx,.16,mz,mw+.3,.32,md+.3,lintel,CUT_STONE);
    hipRoof(m,mx,mh-.06,mz,mw+1.2,md+1.2,2.25,copper,SEAM_ROOF,.82);
    // North dining link gable monitor toward Showerman
    hipRoof(m,-1169.8,.15,-106.5,11.8,14.5,1.85,copper,SEAM_ROOF,.80);
    m.at()
  }
}

// Slichter has a tall central stair light facing Babcock Drive. Only
// this projecting section rises above the roof of the bedroom wings.
export function slichter(m,b,w,lod){
  const [,,,y,,,[p]]=b,i=7*2,start=m.tile.length;
  const x=p[i],z=p[i+1],dx=p[i-2]-x,dz=p[i-1]-z;
  const d=Math.hypot(dx,dz),u=d*.5,h=15.595;
  const g=w.altitude(x+dx*.5,z+dz*.5)-y;
  m.at(x,y,z,Math.atan2(dz,dx));
  m.panel(u,(h-2.271)/2,0,d,h+2.271,stone,9);
  for(const s of [-1,1]){
    m.panel(u+s*4.68,6.745,.071,2.916,12.832,0xf3e4ca,136,1,4);
    blade(m,u+s*2.247,g-.136,13.614,.438,.224,lintel,CUT_STONE)
  }
  m.panel(u,8.003,.056,3.616,9.844,0xb1acad,PAINTED_SASH,3,3);
  for(let i of [-1,1])m.panel(u+i*.663,8.003,.184,.173,9.844,lintel,CUT_STONE);
  for(let i of [3.194,6.446,9.695,12.934])m.panel(u,i,.223,3.997,.277,lintel,CUT_STONE);
  m.panel(u,13.473,.091,d,.326,lintel,CUT_STONE);
  m.box(u,14.344,-1.197,d,2.417,2.287,stone,9,3.07,true);
  m.box(u,14.135,-7.935,d+.484,1.292,11.184,stone,9,3.08,true);
  m.box(u,h-.16,-1.144,d+.196,.312,2.516,0xcdbfa8,CUT_STONE);
  if(lod<2)hipRoof(m,u,h-.04,-1.144,d+.4,2.8,.85,copper,SEAM_ROOF,.82);
  leafDoor(m,u,g,.055,2.183,2.647,2,metal);
  if(!lod){
    m.box(u,g+2.839,.86,5.226,.237,2.045,metal,ENAMEL);
    m.box(u,g+2.709,.804,4.947,.119,2.036,cedar,OAK)
  }
  lakeStone(m,start);
  m.at()
}
