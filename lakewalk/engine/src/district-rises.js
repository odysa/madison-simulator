import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,GLASS,IRON_SASH,LOUVRES} from './landmark-surfaces.js';
import {elevations,blade,plantRoom} from './district-kit.js';

// Research towers have narrow vertical strips of light, in contrast to
// the broader ribbon windows on the low laboratories. Break their brick
// piers out in relief, and keep the bands behind the fins continuous.
function ribs(m,a,h,levels,lod,id,red){
  const animal=id===37550805,russell=id===37516020;
  const narrow=animal||russell;
  const co=red?0xe9dcd0:0xf7e6da,tile=red?7:8;
  const count=Math.max(1,Math.round(a/(narrow?5.07:3.34)));
  const spacing=a/count,slot=Math.min(1.15,spacing*(narrow?.185:.231));
  if(lod===2)return m.panel(a/2,h/2,0,a,h,co,100+tile*4,count,levels);
  const top=h-.686,pier=spacing-slot;
  if(a<6.4){
    m.panel(a/2,h/2,0,a,h,co,tile)
  }else{
    // One continuous recess per stack of labs. The dark transom
    // carries the same module count in the long view.
    for(let i=0;i<count;i++){
      const x=spacing*i+pier/2,p=x+spacing*.5;
      m.panel(x,top/2,0,pier,top,co,tile);
      m.panel(p,top/2,lod?0:-.168,slot,top,0x8694a3,IRON_SASH,1,levels);
      if(!lod){
        const trim=narrow?0xada49a:0xc2ae96;
        blade(m,p-slot*.5-.13,0,top,.26,narrow?.38:.21,trim,CUT_STONE);
        const L=p-slot/2,R=p+slot/2;
        m.quad([L,0,0],[L,0,-.168],[L,top,-.168],[L,top,0],co,tile);
        m.quad([R,0,-.168],[R,0,0],[R,top,0],[R,top,-.168],co,tile);
        if(narrow)blade(m,x-pier*.5+.196,0,top,.391,.421,trim,CUT_STONE)
      }
    }
    m.panel(a/2,h-.343,lod?0:.041,a,.686,0xcfc5b5,CUT_STONE);
    if(!lod){
      m.panel(a/2,top+.012,.44,a,.111,0x524f49,ENAMEL);
      m.panel(a/2,.17,.039,a,.34,0x918674,ENAMEL)
    }
  }
  if(lod!==2)m.panel(a/2,h-.047,.172,a,.094,0xf1e6cf,ENAMEL)
}

// The east research wing above the single-storey Psychology labs.
function brogden(m,a,h,n,lod){
  const co=0xf0d3bc;
  if(a<8.2){
    m.panel(a/2,h/2,0,a,h,co,8);
    return
  }
  const count=Math.max(2,Math.round(a/3.093)-3),bay=a/(count+3.63);
  const width=bay*.407,step=h/n;
  let prev=0;
  for(let i=0;i<count;i++){
    const x=(i+2.316)*bay,L=x-width/2,R=x+width/2;
    m.panel((prev+L)/2,h*.5,0,L-prev,h,co,8);
    m.panel(x,h*.5,lod?0:-.135,width,h,0x98a8b8,IRON_SASH,1,n);
    for(let j=0;j<n;j++)m.panel(x,(j+.246)*step,.016,width,step*.484,0xd5dbe2,ENAMEL);
    if(!lod){
      m.quad([L,0,0],[L,0,-.135],[L,h,-.135],[L,h,0],co,8);
      m.quad([R,0,-.135],[R,0,0],[R,h,0],[R,h,-.135],co,8)
    }
    prev=R
  }
  m.panel((a+prev)/2,h*.5,0,a-prev,h,co,8);
  m.panel(a/2,h-.337,.034,a,.673,co,8);
  if(!lod)m.box(a/2,h+.081,.246,a+.47,.179,.59,0xc1b8a9,ENAMEL)
}

// Metal-clad stair shaft and deep cutouts on the new north tower.
// Preserve the broad opaque corner when moving past the glass ribs.
function chemistry(m,a,h,n,lod){
  const north=m.cos<-.97&&m.z<434;
  const east=m.sin<-.93&&m.x> -354;
  const shaft=north?Math.min(16.4,a):east?Math.min(14.87,a):0;
  const P=north?0:a-shaft,Q=P+shaft;
  const frame=0xe1dfd6;
  if(lod===2)return m.panel(a/2,h/2,0,a,h,frame,142,Math.max(1,Math.round(a/3.163)),n);
  if(shaft){
    m.panel((P+Q)*.5,h*.5,0,shaft,h,0xdadce1,10);
    if(lod!==2){
      for(let j=1;j<n;j++)m.panel((P+Q)*.5,h*j/n,.026,shaft,.104,0x858889,ENAMEL);
      const count=Math.max(1,Math.round(shaft/5));
      for(let i=0;i<count;i++){
        const x=P+(i+.5)*shaft/count;
        m.panel(x,h*.5,.033,.063,h,0x9d9f9e,ENAMEL);
        for(let j=0;j<n;j++)m.panel(x,(j+.52)*h/n,.052,.319,h/n*.697,0x83969e,GLASS)
      }
    }
  }
  const l=north?Q:0,r=east?P:a,len=r-l;
  if(len<=.06)return;
  if(len<3.02){
    m.panel((l+r)/2,h/2,.004,len,h,frame,CUT_STONE);
    return
  }
  const cols=Math.max(1,Math.round(len/4.327));
  for(let j=0;j<n;j++){
    const step=h/n;
    m.panel((l+r)/2,step*(j+.5),0,len,step,0xc0ccd2,IRON_SASH,cols*3,1);
    m.panel((l+r)/2,step*(j+.071),.046,len,step*.151,frame,CUT_STONE)
  }
  for(let j=0;j<=cols;j++){
    const w=j%4===0?.801:.364;
    const x=l+len*j/cols+(j===0?w*.5:j===cols?-w*.5:0);
    if(lod)m.panel(x,h/2,.069,w,h,frame,CUT_STONE);
    else{
      blade(m,x,0,h,w,.354,frame,CUT_STONE,.067);
      m.panel(x+w*.5-.049,h/2,.436,.093,h,0xbaa991,ENAMEL)
    }
  }
}

const wallStyle={
  ochre:[8,1,0xffdec7,3.346],sand:[8,0,0xf3e3cf,3.739],
  cream:[9,1,0xffefd6,3.911],warm:[10,2,0xffe9d7,4.07],
  chalk:[9,0,0xfff9ee,3.323],brick:[7,0,0xf0d7c6,3.476],
  redstrip:[7,2,0xf6e4dc,4.17],strip:[10,2,0xede5d7,4.445],dorm:[8,0,0xffe1ba,3.371]
};

function bay(m,a,h,n,kind,lod){
  const [tile,sash,tint,unit]=wallStyle[kind];
  const count=Math.max(1,Math.round(a/unit));
  m.panel(a*.5,h*.5,0,a,h,tint,100+tile*4+sash,count,n);
  if(lod===2)return;
  if(kind==='dorm'){
    // Dejope. Full-height vertical piers separate groups of dorm rooms.
    m.panel(a/2,.17,.042,a,.34,0xe6d5bb,CUT_STONE);
    m.panel(a/2,h-.173,.172,a+.13,.345,0xe9e7db,ENAMEL);
    for(let j=0;j<=count;j+=4){
      const x=.25+(a-.5)*j/count,w=j===0||j===count?.54:.314;
      if(!lod)blade(m,x,0,h-.264,w,.123,0xe4d5ba,CUT_STONE);
      else m.panel(x,h/2,.136,w,h,0xe4d5ba,CUT_STONE)
    }
  }else if(!lod){
    m.panel(a/2,h-.088,.056,a,.176,0xd2cabc,CUT_STONE);
    m.panel(a/2,h-.212,.044,a,.058,0x686752,ENAMEL);
    if(sash===2)for(let j=1;j<n;j++){
      m.panel(a/2,h*j/n,.083,a,.283,0xb3aba0,CUT_STONE)
    }
  }
}


function frame(m,a,h,n,finish,lod){
  const wide=finish==='steel',grid=finish==='grid',discover=finish==='discover';
  const pitch=grid?5.67:wide?2.24:4.917;
  const cols=Math.max(1,Math.round(a/pitch));
  const tint=wide?0x829fbb:grid?0x8b8a89:0xb9d0cf;
  const trim=grid?0xbcaca0:discover?0xe5dac6:0xd7d8d9;
  if(lod===2)return m.panel(a/2,h/2,0,a,h,wide?0xacb7c4:trim,142,wide?cols:cols*2,n);
  m.panel(a/2,h/2,0,a,h,tint,IRON_SASH,wide?cols:cols*3,n*2);
  for(let j=1;j<=n;j++){
    const w=h/n*(wide?.349:discover?.231:.123);
    m.panel(a/2,h*j/n-w*.5,.037,a,w,trim,ENAMEL)
  }
  if(wide&&a>7.8){
    for(const x of [1.236,a-1.236])m.panel(x,h/2,.094,2.461,h,0xa4a9ae,ENAMEL)
  }else{
    for(let j=0;j<=cols;j++){
      // Keep the end returns off the adjacent pane at a 90° corner.
      const x=.215+(a-.43)*j/cols;
      if(lod)m.panel(x,h/2,.105,.364,h,trim,ENAMEL);
      else blade(m,x,0,h,.36,.293,trim,discover?CUT_STONE:ENAMEL,.091)
    }
  }
}

// The roof survey traces each wing independently. Where two footprints
// touch, their opposite elevations can share a plane for several storeys.
// Only trim an edge when a neighbouring wall covers its entire width.
// Cache once per survey, independent of the mesh batch or LOD.
const joins=new WeakMap();
function sharedWalls(rise){
  if(joins.has(rise))return joins.get(rise);
  const floors=new Map(),edges=[];
  for(let i=2;i<rise.length;i++){
    const [lo,hi,,, ...rings]=rise[i];
    for(const p of rings){
      const levels=new Float64Array(p.length/2).fill(lo);
      floors.set(p,levels);
      for(let j=0,k=p.length-2;j<p.length;k=j,j+=2){
        const x=p[j],z=p[j+1],dx=p[k]-x,dz=p[k+1]-z,len=Math.hypot(dx,dz);
        if(len<.01)continue;
        edges.push({i,lo,hi,x,z,dx:dx/len,dz:dz/len,len,levels,index:j/2})
      }
    }
  }
  // Survey vertices are rounded to millimetres. Check both endpoints
  // against the same segment so nearby parallel setbacks remain intact.
  for(const a of edges)for(const b of edges){
    if(a.i===b.i||a.lo<b.lo||a.lo>=b.hi||a.len>b.len+.006)continue;
    if(a.dx*b.dx+a.dz*b.dz>-.9999999)continue;
    const x=a.x-b.x,z=a.z-b.z,t=x*b.dx+z*b.dz;
    if(t>b.len+.003||t<a.len-.003)continue;
    const start=x*b.dz-z*b.dx,end=start+a.len*(a.dx*b.dz-a.dz*b.dx);
    if(Math.max(Math.abs(start),Math.abs(end))>.003)continue;
    a.levels[a.index]=Math.max(a.levels[a.index],b.hi)
  }
  joins.set(rise,floors);
  return floors
}

export function upperFloors(m,b,rise,lod){
  const [id,,,y]=b,starts=sharedWalls(rise);
  for(let i=2;i<rise.length;i++){
    const [low,top,floors,kind,...rings]=rise[i];
    if(!floors&&rings.length===1){
      const levels=starts.get(rings[0]);
      plantRoom(m,rings[0],y+low,y+top,lod,undefined,j=>levels[j]<top);
      continue
    }
    for(const p of rings)elevations(m,p,y+low,(a,j)=>{
      const bottom=starts.get(p)[j],h=top-bottom;
      if(h<.01)return;
      m.y=y+bottom;
      const n=floors?Math.max(1,Math.round(floors*h/(top-low))):0;
      if(a<2.06||!n)m.panel(a/2,h/2,0,a,h,0xc9c1b3,10);
      else if(id===107463295&&top===29.86)m.panel(a/2,h/2,0,a,h,0xb8d1df,IRON_SASH,Math.max(1,Math.round(a/1.7)),n*3);
      else if(kind==='rib'||kind==='redrib')ribs(m,a,h,n,lod,id,kind==='redrib');
      else if(id===153063309&&lod<2)brogden(m,a,h,n,lod);
      else if(kind==='chem')chemistry(m,a,h,n,lod);
      else if(kind==='plant'){
        m.panel(a/2,h/2,0,a,h,0xd4b291,8);
        if(!lod&&a>7.3)m.panel(a/2,h*.743,.023,a*.787,h*.202,0x665e5b,LOUVRES)
      }else if(wallStyle[kind])bay(m,a,h,n,kind,lod);
      else frame(m,a,h,n,kind,lod)
    });
    m.flat(rings,y+top,0xc4c1b9,10,4.13)
  }
  m.at()
}
