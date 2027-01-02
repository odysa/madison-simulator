/** The stores around Hilldale that stand on their own: Target and the
 * McDonald's across University Avenue from it, and the Whole Foods Market at
 * Madison Yards. All three follow street level photographs, see
 * tests/hilldale-references.md. */
import {shade} from './mesh.js';
import {streetBuilding,entrance} from './street-kit.js';
import {face,belt,glazing,recess,doors,shelf,threshold} from './landmark-corridor-kit.js';
import {sign} from './hilldale-signs.js';
import {bullseye,goldenArches,heart,leaf} from './hilldale-marks.js';
import {shopWindow} from './hilldale-windows.js';
import {STREET_BRICK as B,CUT_STONE as S,ENAMEL,IRON_SASH as I,MILK_GLASS,LOUVRES,OAK,PANELS as P,SIDING} from './landmark-surfaces.js';
import {flagSheet,US_FLAG_TILE,BREEZE_ANGLE} from './flag-cloth.js';

const clear=0xccd7d9,cream=0xe3dbc8,ivory=0xf6f1e6,limestone=0xd0c6b2,red=0xc4202d,dark=0x26282b;
const grade=(level,L)=>Math.max(level(0),level(L/2),level(L));
const named=(m,e,text,signBot,signTop)=>m.uaveMetrics?.push({kind:'sign',wall:e.index,signBot,signTop,text});

/* ---- Target ---------------------------------------------------------------
 * The store is a floor above the avenue, with parking under it. Walls are
 * numbered as in the survey. 1 to 9 face the avenue from west to east, and
 * 14 and 16 face Hilldale Way. On each of them u runs to the right. */
export function target(m,b,w,lod){
  const base=[B,0x7d4a39],boards=[SIDING,0x8a4f41],stucco=[ENAMEL,0xcdb890],stone=[S,0xc2ac88],floor=4.9,steel=0xa3a7a8;
  const seam=(m,L,y,top)=>{
    if(!m.buildingLod)for(let i=1,n=Math.round(L/3.6);i<n;i++)face(m,L*i/n-.02,L*i/n+.02,y,top,0xa8956f,ENAMEL,.012);
    if(!m.buildingLod)face(m,0,L,(y+top)/2-.02,(y+top)/2+.02,0xa8956f,ENAMEL,.012)
  };
  const eave=(m,L,top)=>belt(m,0,L,top-.34,top+.06,.2,steel,ENAMEL);
  const plain=(m,e,top,level,foot)=>{
    face(m,0,e.len,foot,floor,base[1],base[0]);face(m,0,e.len,floor,top,stucco[1],stucco[0]);
    belt(m,0,e.len,floor-.1,floor+.1,.06,shade(base[1],.8),S);eave(m,e.len,top);
    seam(m,e.len,floor+.1,top-.35)
  };
  // Openings of the parking level between brick piers, from l to r.
  const openings=(m,l,r,level,foot,n=Math.max(1,Math.round((r-l)/4)),vents=false)=>{
    const d=m.buildingLod?0:-.8,W=(r-l)/n;
    for(let i=0;i<n;i++){
      const a=l+W*i+.35,c=l+W*(i+1)-.35,g=Math.max(level(a),level(c)),sill=g+.95,head=Math.min(floor-(vents?1.75:.55),g+3.4);
      face(m,a-.35,a,foot,floor,base[1],base[0]);face(m,c,c+.35,foot,floor,base[1],base[0]);
      if(head<sill+.5){face(m,a,c,foot,floor,base[1],base[0]);continue}
      face(m,a,c,foot,sill,base[1],base[0]);face(m,a,c,head,floor,base[1],base[0]);
      recess(m,a,c,sill,head,-d,base[1],B);face(m,a,c,sill,head,0x211f1e,0,d);
      if(vents)face(m,a,c,head+.12,floor-.16,0x9a9890,LOUVRES,.03)
    }
  };
  // Wall 1: panels over a brick base, and a tall fin with a mark on each side.
  const fin=(m,e,top,level,foot)=>{
    plain(m,e,top,level,foot);
    const x=16,H=top+2.6;
    m.box(x,(foot+H)/2,1.15,.75,H-foot,2.5,stone[1],stone[0]);
    if(m.buildingLod===2)return;
    const {x:X,y,z,cos,sin}=m,a=Math.atan2(sin,cos);
    for(const s of [-1,1]){
      const [px,,pz]=m.point(x+s*.39,0,1.15);
      m.at(px,y,pz,a-s*Math.PI/2);
      face(m,-1.24,1.24,foot+.5,H-.02,0xe9e4d8,ENAMEL,.006);
      bullseye(m,0,H-2.1,.03,1.9,red);
      Object.assign(m,{x:X,y,z,cos,sin})
    }
  };
  // Wall 3: a box of milky glass in dark bars over brick.
  const lantern=(m,e,top,level,foot)=>{
    const L=e.len,y=floor-.3,n=Math.max(1,Math.round(L/1.75));
    face(m,0,L,foot,y,base[1],base[0]);face(m,0,L,y,top-.3,0xdfe6e3,MILK_GLASS);
    belt(m,0,L,top-.34,top+.1,.16,0x7d8385,ENAMEL);
    if(m.buildingLod===2)return;
    for(let i=0;i<=n;i++)face(m,Math.max(0,L*i/n-.05),Math.min(L,L*i/n+.05),y,top-.3,0x4a5052,ENAMEL,.05);
    for(const v of [y+.05,y+(top-y)*.5])face(m,0,L,v-.05,v+.05,0x4a5052,ENAMEL,.05)
  };
  const shaded=(m,e,top,level,foot)=>{plain(m,e,top,level,foot);if(!m.buildingLod)openings(m,e.len*.55,e.len-1,level,foot)};
  // Wall 7: long red boards with a ribbon window, over the way in to parking.
  const ribbon=(m,e,top,level,foot)=>{
    const L=e.len,y=floor+2.15,h=y+2.05,l=15.5,r=L-.9,near=!m.buildingLod,d=near?-.18:0,A=18.2,Z=27.6;
    face(m,0,L,floor,y,boards[1],boards[0]);face(m,0,L,h,top,boards[1],boards[0]);
    face(m,0,l,y,h,boards[1],boards[0]);face(m,r,L,y,h,boards[1],boards[0]);
    recess(m,l,r,y,h,-d,steel,ENAMEL);glazing(m,l,r,y,h,d,Math.round((r-l)/1.7),2,clear,I);
    belt(m,l-.2,r+.2,y-.16,y,.07,cream,S);belt(m,l-.2,r+.2,h,h+.16,.07,cream,S);
    belt(m,0,L,floor-.14,floor+.26,.14,cream,S);eave(m,L,top);
    openings(m,0,A-.4,level,foot,4);
    const g=Math.max(level(A),level(Z)),D=near?-7:-.02;
    face(m,A-.4,A,foot,floor,base[1],base[0]);face(m,Z,Z+.5,foot,floor,base[1],base[0]);
    face(m,A,Z,foot,Math.min(level(A),level(Z))+.02,0x8f8c86,S);
    if(near){
      // The ramp goes in under a concrete slab.
      const H=floor-.25,G=Math.min(level(A),level(Z))+.02;
      m.quad([A,G,0],[A,G,D],[A,H,D],[A,H,0],0x77736b,S);m.quad([Z,G,D],[Z,G,0],[Z,H,0],[Z,H,D],0xa39d90,S);
      m.quad([A,G,0],[Z,G,0],[Z,G,D],[A,G,D],0x6b6964,S+.25);m.quad([A,H,D],[Z,H,D],[Z,H,0],[A,H,0],0x55524d,S);
      face(m,A,Z,G,H,0x2a2826,ENAMEL,D);
      m.uaveMetrics?.push({kind:'room',wall:e.index,x:m.x,z:m.z,l:A,r:Z,floor:G,depth:-D});
      for(const u of [A+2.4,Z-2.4])m.panel(u,H-.05,-2.6,1.4,.07,0xfff0cf,MILK_GLASS)
    }else face(m,A,Z,foot,floor,0x2a2826,ENAMEL);
    // A pale panel set in brick beside it.
    face(m,Z+.5,L,foot,floor,base[1],base[0]);
    const s=level(L-4)+.75;
    if(s+1<floor-.5)face(m,Z+2,L-.9,s,Math.min(s+2.7,floor-.4),0xd9cba9,ENAMEL,.04);
    if(m.buildingLod===2)return;
    const c=(A+Z)/2-.9;
    m.box(c,floor+.55,.14,3.6,.66,.2,red,ENAMEL);sign(m,'Parking',c,floor+.55,.26,2.4,.42,ivory,{face:'bold'});
    named(m,e,'Parking',floor+.22,floor+.88);
    heart(m,3.9,top-1.75,.05,.72,red);sign(m,'CVSpharmacy',7.5,top-1.8,.05,6.2,.82,0xe8323c,{face:'bold',tile:MILK_GLASS});
    named(m,e,'CVSpharmacy',top-2.3,top-1.2);
    if(!near)return;
    // A red board that hangs beside the way in.
    const {x:X,y:Y,z,cos,sin}=m,a=Math.atan2(sin,cos);
    m.box(A-.35,floor-1.3,.72,.16,2.2,.95,red,ENAMEL);
    for(const k of [-1,1]){
      const [px,,pz]=m.point(A-.35+k*.085,0,.72);
      m.at(px,Y,pz,a-k*Math.PI/2);
      bullseye(m,0,floor-.65,.012,.62,ivory);
      m.tube([0,floor-1.32,.008],[0,floor-1.32,.012],.27,.27,ivory,12,ENAMEL,0,true);
      sign(m,'P',0,floor-1.32,.02,.4,.34,red,{face:'bold'});
      m.tri([-.2,floor-2,.012],[.16,floor-2.2,.012],[.16,floor-1.8,.012],ivory,ENAMEL);
      Object.assign(m,{x:X,y:Y,z,cos,sin})
    }
  };
  // Wall 9 and the pavilion on wall 14: two storeys of glass under a wide flat
  // roof.
  const roof=(m,l,r,top,out)=>{
    m.box((l+r)/2,top-.12,out/2-.2,r-l,.5,out+.4,steel,ENAMEL,0,true);
    shelf(m,l,r,top-.38,0,out,0x8d8270,false,ENAMEL)
  };
  const corner=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,y=floor+.35,h=top-.4,n=Math.round(L/1.75);
    openings(m,0,L,level,foot,Math.max(1,Math.round(L/4.8)),true);
    belt(m,0,L,floor-.1,y,.16,cream,S);
    glazing(m,0,L,y,h,0,n,3,clear,I);
    if(near)for(let i=0;i<=n;i++)face(m,Math.max(0,L*i/n-.04),Math.min(L,L*i/n+.04),y,h,0xc4c8c9,ENAMEL,.05);
    roof(m,-.4,L+.4,top,2.1)
  };
  const tower=(m,e,top,level,foot)=>face(m,0,e.len,foot,top,stone[1],stone[0]);
  const way=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,l=8,r=25,g=level((l+r)/2),sill=g+1.5,n=12;
    face(m,0,l,foot,top,base[1],base[0]);face(m,r,L,foot,top,base[1],base[0]);
    face(m,l,r,foot,sill,base[1],base[0]);
    glazing(m,l,r,sill,top-.4,0,n,6,clear,I);
    belt(m,0,L,floor-.1,floor+.2,.1,cream,S);eave(m,l,top);
    if(near)for(let i=0;i<=n;i++)face(m,l+(r-l)*i/n-.035,l+(r-l)*i/n+.035,sill,top-.4,0xc4c8c9,ENAMEL,.05);
    if(m.buildingLod<2){
      // A low brick wall in front.
      m.box((l+r)/2+1,g+.35,2.2,r-l+3,1.9,.5,base[1],base[0])
    }
    roof(m,l-2.2,r+2.2,top+.1,2.6);
    glazing(m,r+1.2,L-1,floor+2.2,floor+4.2,.02,Math.max(1,Math.round((L-r)/1.9)),2,clear,I)
  };
  // Wall 16: the mark and the name over the doors.
  const doorway=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,c=L-4.6,g=level(c),H=Math.min(floor-.6,g+3.6),l=c-3.9,r=c+3.9,d=near?-1.2:0;
    face(m,0,L,floor+1.5,top,stucco[1],stucco[0]);seam(m,L,floor+1.5,top-.35);eave(m,L,top);
    face(m,0,L,floor,floor+1.5,base[1],base[0]);
    face(m,0,l,foot,floor,base[1],base[0]);face(m,r,L,foot,floor,base[1],base[0]);face(m,l,r,H,floor,base[1],base[0]);
    belt(m,l-.3,r+.3,H,H+.3,.3,cream,S);
    face(m,l,r,foot,g+.02,limestone,S);
    recess(m,l,r,g+.02,H,-d,cream,S);
    for(const [a,z] of [[l,c-1.92],[c+1.92,r]])glazing(m,a,z,g+.02,H,d,2,2,clear,I);
    glazing(m,c-1.92,c+1.92,g+2.35,H,d,4,1,clear,I);
    doors(m,c,g+.02,d,2,0x8d9294,0xe6ebe6);entrance(m,'Target',c,g,d);
    if(near){
      threshold(m,level,l,r,d,.3,g+.02);
      for(const x of [l+.5,r-.5])m.cyl(x,(g+H)/2,-.35,.2,H-g,0xe9e5da,8,.2,ENAMEL,false)
    }
    if(m.buildingLod===2)return;
    bullseye(m,c,top-2.9,.1,2.7,red,{deep:.09});sign(m,'target',c,top-5,.1,4.6,1.15,red,{face:'bold',deep:.09});
    named(m,e,'target',top-5.7,top-1.5)
  };
  const wall=draw=>[{wall:base,draw}];
  const pick={1:1,2:2,3:2,4:2,5:3,7:4,8:5,9:5,10:5,11:6,12:6,13:6,14:7,16:8};
  streetBuilding(m,b,w,lod,{
    zones:[wall(plain),wall(fin),wall(lantern),wall(shaded),wall(ribbon),wall(corner),wall(tower),wall(way),wall(doorway)],
    pick:e=>e.ring?0:pick[e.index]??0,
    crown:{type:'none'},roof:0xb5b2ab,
    extra(m,b,plan,lod){
      // The tower over the corner of the avenue and Hilldale Way.
      const e=plan.walls.find(e=>!e.ring&&e.index===11),h=b[4];
      m.at(e.x,b[3],e.z,e.angle);
      const W=7.6,D=7.6,c=W/2-1.75,H=h+3.9;
      m.box(c,(H+h-.4)/2,-D/2+.02,W,H-h+.4,D,stone[1],stone[0]);
      m.box(c,H+.06,-D/2+.02,W+.16,.14,D+.16,0xa48a5c,ENAMEL);
      if(lod===2)return;
      // Left of the middle, clear of the roof beside it.
      bullseye(m,c-.9,H-1.75,.1,2.6,red);sign(m,'target',c-.9,H-3.6,.1,3.5,.9,red,{face:'bold'})
    }
  })
}

/* ---- McDonald's -----------------------------------------------------------
 * A low tan box with a flat dark edge. A gray pier higher than the roof has
 * the arches, and a flat white canopy hangs on rods over the windows. */
export function mcdonalds(m,b,w,lod){
  const tan=[ENAMEL,0xa89472],gray=[ENAMEL,0x6f6d69],edge=0x77787a,trim=0xe9e9e5,H=b[4];
  const top3=(m,l,r,top)=>{
    belt(m,l,r,top-.16,top+.14,.08,edge,ENAMEL);
    if(!m.buildingLod)face(m,l,r,top-1.42,top-1.4,0x8d7c60,ENAMEL,.01)
  };
  const pier=(m,l,r,top,foot,mark=true)=>{
    const t=top+.75;
    m.box((l+r)/2,(foot+t)/2,0,r-l,t-foot,.5,gray[1],gray[0]);m.box((l+r)/2,t+.05,0,r-l+.1,.1,.6,edge,ENAMEL);
    if(mark)goldenArches(m,(l+r)/2,top-.25,.28,1.35,0xffc222,{deep:.06,tile:MILK_GLASS})
  };
  const canopy=(m,e,l,r,g,top)=>{
    const y=g+2.72;
    if(m.buildingLod===2||r-l<1)return;
    m.box((l+r)/2,y+.13,.75,r-l,.26,1.5,trim,ENAMEL);
    m.uaveMetrics?.push({kind:'canopy',l,r,gMax:g,bottom:y,top:y+.26,signBot:y+.5,wall:e.index,shop:"McDonald's"});
    if(!m.buildingLod)for(let i=0,n=Math.max(2,Math.round((r-l)/1.7));i<n;i++){
      const x=l+(r-l)*(i+.5)/n;m.tube([x,y+.26,1.25],[x,Math.min(top-.35,y+1.3),.02],.025,.025,0x8a8c8d,4,ENAMEL)
    }
  };
  const windows=(m,e,l,r,level,foot,top,seed=0)=>{
    const g=Math.max(level(l),level(r)),sill=g+.5,head=g+2.55,n=Math.max(1,Math.round((r-l)/2.6)),W=(r-l)/n;
    face(m,l,r,head,top,tan[1],tan[0]);face(m,l,r,foot,sill,tan[1],tan[0]);
    for(let i=0;i<n;i++){
      const a=l+W*i+.35,c=l+W*(i+1)-.35;
      face(m,l+W*i,a,sill,head,tan[1],tan[0]);face(m,c,l+W*(i+1),sill,head,tan[1],tan[0]);
      shopWindow(m,e,a,c,sill,head,{show:'cafe',seed:seed+i,frame:dark,cols:1,transom:0})
    }
  };
  // The dining room on the south and on the near end of the east side.
  const south=(m,e,top,level,foot)=>{
    const L=e.len,g=grade(level,L);
    if(L<1)return face(m,0,L,foot,top,tan[1],tan[0]);
    if(L>5){
      windows(m,e,3.3,L,level,foot,top);top3(m,0,L,top);canopy(m,e,3.25,L+.6,g,top);
      face(m,0,3.3,foot,top,tan[1],tan[0]);pier(m,.1,3.2,top,foot)
    }else{windows(m,e,0,L,level,foot,top,3);top3(m,0,L,top);if(e.mx>-4464)canopy(m,e,0,L,g,top)}
  };
  const east=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,c=6.6,g=level(c),d=near?-.5:0;
    windows(m,e,0,5.2,level,foot,top,1);canopy(m,e,0,5,g,top);
    face(m,5.2,c-.97,foot,top,tan[1],tan[0]);face(m,c-.97,c+.97,g+2.6,top,tan[1],tan[0]);
    face(m,c-.97,c+.97,foot,g+.01,limestone,S);recess(m,c-.97,c+.97,g+.01,g+2.6,-d,0x55534f,ENAMEL);
    if(near)threshold(m,level,c-.97,c+.97,d,.3,g+.01);
    doors(m,c,g+.01,d,1,dark,0xe6ebe6);glazing(m,c-.97,c+.97,g+2.33,g+2.6,d+.01,1,1,clear,I);
    entrance(m,"McDonald's",c,g,d);
    face(m,c+.97,10.4,foot,top,tan[1],tan[0]);pier(m,c+1.3,10.3,top,foot);
    windows(m,e,10.4,18.2,level,foot,top,2);face(m,18.2,L,foot,top,tan[1],tan[0]);
    top3(m,0,L,top);
    if(near)for(const x of [22,28])face(m,x-.5,x+.5,level(x),level(x)+2.1,0x6c6860,ENAMEL,.02);
    named(m,e,"McDonald's",top-1,top+.5)
  };
  // Cars collect their orders on the west side.
  const west=(m,e,top,level,foot)=>{
    const L=e.len;
    face(m,0,L,foot,top,tan[1],tan[0]);top3(m,0,L,top);
    if(L<7||m.buildingLod===2)return;
    const x=L/2,g=level(x);
    recess(m,x-.8,x+.8,g+.9,g+2.1,.12,dark,ENAMEL);glazing(m,x-.8,x+.8,g+.9,g+2.1,m.buildingLod?0.01:-.12,2,1,clear,I);
    m.box(x,g+2.75,.4,2.6,.2,.9,trim,ENAMEL)
  };
  const wall=draw=>[{wall:tan,draw}];
  streetBuilding(m,b,w,lod,{
    zones:[wall(west),wall(south),wall(east)],
    pick:e=>e.index===13?2:e.nz>.8&&e.mz>138?1:0,crown:{type:'none'},roof:0xbab6ad,
    extra(m,b,plan,lod,w){
      // The sign stands by the avenue, with a flag beside it.
      const at=(x,z)=>m.at(x,Math.max(w.altitude(x,z),w.floor?.(x,z)??-Infinity),z);
      at(-4478.5,159);
      m.box(0,2.6,0,.42,5.2,.42,0x8c8a85,ENAMEL);
      m.box(0,6.3,0,3.5,2.9,.5,0xc8202b,ENAMEL);
      if(lod<2)for(const a of [0,Math.PI]){
        m.at(-4478.5,m.y,159,a);
        goldenArches(m,0,6.68,.26,1.5,0xffc222,{tile:MILK_GLASS});
        sign(m,"McDonald's",0,5.36,.26,2.9,.46,0xffffff,{face:'bold',tile:MILK_GLASS})
      }
      at(-4469,151);
      if(lod)return;
      m.cyl(0,5,0,.06,10,0xc9cccd,7,.035,ENAMEL);
      m.oval(0,10.02,0,.07,.07,.07,0xbc9863,6,3);
      flagSheet(m,{
        x:0,y:9.85,z:0,width:2.35,height:1.26,poleR:.042,
        flyDir:[Math.cos(BREEZE_ANGLE),Math.sin(BREEZE_ANGLE)],cols:16,rows:8,tile:US_FLAG_TILE
      })
    }
  })
}

/* ---- Whole Foods Market ---------------------------------------------------
 * The south front on Madison Yards Way, west to east: cream stone in red
 * brown cladding, a long window wall under the name, the doors, and the way
 * down to the parking. */
export function wholeFoods(m,b,w,lod){
  const clad=0x6d4237,stone=0xdccba8,metal=0x5a3a31,teal=0x8fb5b8,floor=4.5;
  const cladding=(m,l,r,y,h)=>{
    face(m,l,r,y,h,clad,ENAMEL);
    if(!m.buildingLod)for(let v=y+.45;v<h;v+=.45)face(m,l,r,v-.018,v+.018,shade(clad,.72),ENAMEL,.008)
  };
  const panel=(m,l,r,y,h)=>{
    m.box((l+r)/2,(y+h)/2,.06,r-l,h-y,.16,stone,S,2.4);
  };
  // A window wall: teal glass behind brown louvres above, shop below.
  const glass=(m,e,l,r,level,foot,top,seed)=>{
    const n=Math.max(1,Math.round((r-l)/3.1)),g=Math.max(level(l),level(r)),near=!m.buildingLod,h=floor+2.15;
    face(m,l,r,foot,g+.3,0x8a8478,S);
    for(let i=0;i<n;i++){
      const a=l+(r-l)*i/n,c=l+(r-l)*(i+1)/n;
      shopWindow(m,e,a,c,g+.3,floor-.5,{show:i%4===2?'frosted':'produce',seed:seed+i,frame:0x3a2f2b,cols:2})
    }
    face(m,l,r,floor-.5,floor,metal,ENAMEL);
    glazing(m,l,r,floor,h,near?-.1:0,n*2,1,teal,I);
    if(near)for(let k=0;k<5;k++)m.box((l+r)/2,floor+.35+k*.4,.1,r-l,.06,.16,metal,ENAMEL);
    cladding(m,l,r,h,top);
    if(m.buildingLod<2){
      m.box((l+r)/2,floor-.1,.8,r-l+.4,.16,1.6,metal,ENAMEL);
      m.uaveMetrics?.push({kind:'canopy',l,r,gMax:g,bottom:floor-.18,top:floor-.02,signBot:h,wall:e.index,shop:'Whole Foods Market'})
    }
  };
  const front=(m,e,top,level,foot)=>{
    const L=e.len,near=!m.buildingLod,g=level(54),d=near?-.9:0;
    // West end.
    cladding(m,0,14,foot,top);
    for(const [l,r,h] of [[.2,3.4,top+.1],[5,8.2,top-1.6],[10.4,13.6,top+.1]])panel(m,l,r,foot,h);
    for(const x of [4.2,9.3]){const y=level(x)+.9;glazing(m,x-.45,x+.45,y,y+2.2,.02,1,2,clear,I);glazing(m,x-.45,x+.45,floor+.8,floor+2.6,.02,1,2,clear,I)}
    glass(m,e,14,46,level,foot,top,0);
    if(m.buildingLod<2){
      const y=(floor+2.15+top)/2;
      const [width]=sign(m,'WHOLE FOODS MARKET',30,y-.1,.16,25,1.35,0xfdfbf4,{face:'serif',track:20,deep:.1,tile:MILK_GLASS});
      leaf(m,30-width*.305,y+.9,.16,.5,0xfdfbf4);
      named(m,e,'WHOLE FOODS MARKET',y-.95,y+.95)
    }
    // The doors, two storeys high.
    panel(m,46,50,foot,top+.1);panel(m,58,61.4,foot,top+.1);
    const l=50,r=58,c=54,H=floor+.5;
    face(m,l,r,foot,g+.02,limestone,S);recess(m,l,r,g+.02,H,-d,metal,ENAMEL);
    if(near)threshold(m,level,l,r,d,.4,g+.02);
    for(const [a,z] of [[l,c-1.93],[c+1.93,r]])glazing(m,a,z,g+.02,H,d,1,2,clear,I);
    doors(m,c,g+.02,d,2,0xa9adad,0xe6ebe6);glazing(m,c-1.93,c+1.93,g+2.35,H,d,2,1,clear,I);
    if(near)sign(m,'4710',c,g+2.75,d+.03,1.2,.34,ivory);
    entrance(m,'Whole Foods Market',c,g,d);
    glazing(m,l,r,H+.3,top-1,near?-.1:0,4,2,teal,I);face(m,l,r,H,H+.3,metal,ENAMEL,.05);cladding(m,l,r,top-1,top);
    cladding(m,61.4,63.6,foot,top);panel(m,63.6,67,foot,top-1.2);cladding(m,63.6,67,top-1.2,top);cladding(m,67,68.4,foot,top);
    // The ramp: dark behind louvres, with yellow posts.
    const A=68.4,Z=86.6,G=Math.min(level(A),level(Z))+.02,R=Math.min(floor+.4,G+4.6),D=near?-6:-.02;
    cladding(m,A,Z,R,top);face(m,A,Z,foot,G,0x8f8c86,S);face(m,A,Z,G,R,0x262423,ENAMEL,D);
    if(near){
      m.quad([A,G,0],[A,G,D],[A,R,D],[A,R,0],0x8a857a,S);m.quad([Z,G,D],[Z,G,0],[Z,R,0],[Z,R,D],0xa39d90,S);
      m.quad([A,G,0],[Z,G,0],[Z,G,D],[A,G,D],0x6b6964,S+.25);m.quad([A,R,D],[Z,R,D],[Z,R,0],[A,R,0],0x55524d,S);
      m.uaveMetrics?.push({kind:'room',wall:e.index,x:m.x,z:m.z,l:A,r:Z,floor:G,depth:-D});
      face(m,A,Z,R-1,R,0x77706a,LOUVRES,-.1);
      for(const x of [A+.4,(A+Z)/2,Z-.4])m.cyl(x,level(x,.5)+.5,.45,.09,1,0xe2b62c,7,.09,ENAMEL)
    }
    panel(m,86.6,L,foot,top+1.3);
    belt(m,0,86.6,top-.1,top+.08,.1,metal,ENAMEL);
    if(!near)return;
    for(const x of [14.2,46.2,49.8,58.2])m.box(x,level(x)+2.5,.2,.14,.44,.2,0x1f2021,ENAMEL);
    // Tables outside the window wall, and flowers and pumpkins by the doors.
    for(let i=0;i<5;i++){
      const x=18+i*5,y=level(x,1.9);
      m.cyl(x,y+.72,1.9,.36,.04,dark,9,.36,ENAMEL);m.cyl(x,y+.36,1.9,.03,.72,dark,5,.03,ENAMEL,false);
      for(const s of [-1,1]){m.box(x+s*.72,y+.45,1.9,.4,.04,.4,dark,ENAMEL);m.box(x+s*.91,y+.68,1.9,.03,.44,.4,dark,ENAMEL);m.box(x+s*.72,y+.22,1.9,.3,.42,.3,0x3a3c3e,ENAMEL,0,true)}
    }
    for(const [x,tint] of [[47,0xd9722a],[49,0xe3b53a],[59,0x8a4a9a],[60.6,0xd9722a]]){
      const y=level(x,.7);
      m.box(x,y+.22,.75,1.3,.44,.6,0x9a7246,OAK);
      for(let j=0;j<4;j++)m.oval(x+(j-1.5)*.3,y+.56,.75,.17,.15,.2,j%2?shade(tint,.86):tint,6,3,0)
    }
  };
  // The other sides take turns between stone and cladding.
  const side=(m,e,top,level,foot)=>{
    const L=e.len,n=Math.round(L/7.5);
    for(let i=0;i<n;i++){
      const l=L*i/n,r=L*(i+1)/n;
      if(i%3===1){face(m,l,r,foot,top,stone,S);continue}
      cladding(m,l,r,foot,top);
      if(i%3===0)glazing(m,l+1,r-1,floor+.9,floor+2.6,.02,3,1,teal,I)
    }
    belt(m,0,L,top-.1,top+.08,.1,metal,ENAMEL)
  };
  const wall=draw=>[{wall:[ENAMEL,clad],draw}];
  streetBuilding(m,b,w,lod,{zones:[wall(side),wall(front)],pick:e=>e.index===0?1:0,crown:{type:'none'},roof:0xb9b6ae,plant:null})
}
