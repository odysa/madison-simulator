import {shade} from './mesh.js';
import {capitals,GLASS,CUT_STONE,ENAMEL,IRON_SASH,PAINTED_SASH,OAK,MILK_GLASS,BRONZE} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {hipRoof,arch,leafDoor} from './landmark-kit.js';
import {lakeStone} from './district-houses.js';

// Arthur Peabody's 1926 Lakeshore quadrangle: Tripp Residence Hall,
// Adams Residence Hall and Carson Gulley Center (formerly Van Hise
// Refectory). Fine warm Madison sandstone rubble, weathered stone-tan
// 4th-storey stucco friezes (3-storey wings stay pure sandstone),
// paired narrow multi-pane windows, arched House entry portals around
// the inner courtyards and projecting bays, wrought-iron courtyard
// gates, deep overhanging weathered terracotta tile roofs with cross-
// gables, dormers, cream timber brackets and tall stone chimneys.
const adams={
  x:-1004.4,z:-132.9,a:0,
  extra:[34.94,61.11,32.4,61.11,13.5,55],
  rooms:[
    [12.276,[0,1,2,38,34,35]],
    [12.276,[7,8,9,10,11,12,13,14,15,16,17,18]],
    [12.276,[4,5,6,7,18,19,20,21,22,23,24,25,26,27,28,36,3]],
    [9.864,[2,3,36,37,32,33,34,38]],
    [3.461,[32,37,36,28,29,30,31]]
  ],
  gable:27,gableFull:13.10,gableSkip:-1,endWall:28,porch:31,sideDoor:-1,gateWall:29,
  bayEntries:new Set([9,24]),
  courtEntries:new Map([[2,[.30,.70]],[3,[.50]],[4,[.30,.70]]]),
  hips:[
    [6.75,36.52,14.9,38.4,12.22,3.82,.79],
    [30.80,7.53,41.6,15.8,12.22,3.72,.69],
    [23.28,54.20,24.4,14.8,9.82,3.45,.79]
  ],
  ends:[
    [41.60,17.99,71.92,13.36,12.26,3.85,.98,true],
    [29.20,61.12,68.72,6.44,3.46,1.88,.54,false]
  ],
  // Cross-gables over projecting stair/entry bays so eaves clear every projection.
  // [cx, cz, dir(0:+x,1:-x,2:+z,3:-z), span, proj, h, rise]
  crossGables:[
    [49.40,56.30,0,8.95,7.4,12.26,3.35],
    [30.80,15.40,2,9.75,6.8,12.22,3.15],
    [37.45,0.00,3,9.95,6.8,12.22,3.15]
  ],
  // Pitched terracotta roof dormers breaking up long courtyard and lawn wings.
  // [x, z, rotY, w, h, rise]
  dormers:[
    [48.20,34.80,Math.PI/2,3.6,12.26,2.15],
    [34.90,32.70,-Math.PI/2,3.5,12.26,2.10],
    [13.50,32.70,Math.PI/2,3.5,12.22,2.10],
    [24.20,47.40,Math.PI,3.5,9.82,2.05]
  ],
  neck:null,
  chimneys:[[11.42,33.65,16.9],[33.84,5.62,17.0],[45.60,33.54,16.9],[45.60,52.00,16.6]],
  sign:[19.2,63.0,0,'ADAMS RESIDENCE HALL','TRIPP CIRCLE'],
  mailbox:null
};
const tripp={
  x:-926.5368,z:-133.9897,a:-.00773,
  extra:[48.218,38.742],
  rooms:[
    [12.246,[0,1,2,15,16,32,33,34,35,36,37]],
    [12.246,[2,3,4,5,6,7,8,9,10,11,12,13,14,15]],
    [12.246,[17,18,19,38,23,24,25,26]],
    [9.814,[19,20,21,22,23,38]],
    [3.129,[26,27,28,29,30,31,32,16,17]]
  ],
  gable:33,gableFull:13.20,gableSkip:32,endWall:26,porch:29,sideDoor:30,gateWall:27,
  bayEntries:new Set([13,36]),
  courtEntries:new Map([[16,[.32,.68]],[19,[.30,.70]],[20,[.50]]]),
  hips:[
    [45.45,9.06,55.6,15.8,12.20,3.82,.79],
    [36.46,43.71,38.7,15.8,12.20,3.82,.87],
    [54.53,28.90,13.6,21.8,9.78,3.42,.86]
  ],
  ends:[
    [7.94,-.01,39.15,13.26,12.22,3.80,.98,true],
    [11.12,43.24,51.24,8.80,3.13,2.00,.56,false]
  ],
  crossGables:[
    [0.04,12.79,1,9.90,7.4,12.24,3.30],
    [36.66,16.48,2,9.80,6.8,12.20,3.15],
    [56.08,1.07,3,9.80,6.8,12.20,3.15]
  ],
  dormers:[
    [1.37,28.40,-Math.PI/2,3.6,12.24,2.15],
    [14.53,27.50,Math.PI/2,3.5,12.24,2.10],
    [33.15,36.60,Math.PI,3.6,12.20,2.10],
    [36.46,50.73,0,3.6,12.20,2.10]
  ],
  neck:[13.52,41.25,9.10,4.55,3.13,1.22],
  chimneys:[[22.44,40.84,16.9],[46.63,39.32,16.9],[8.93,15.45,16.8],[38.50,8.90,16.8]],
  sign:[3.1,43.4,0,'TRIPP RESIDENCE HALL','TRIPP CIRCLE'],
  mailbox:[7.25,52.25]
};

const wall=0xe8cfa6,plinth=0xd4bc96,sand=0xe0cca9;
const stucco=0xcfc5b6,gableStucco=0xe7dfd1;
const brickWall=0xd9aa99,brickTrim=0xaa5c45,brown=0x49372b,oakDoor=0x9d6f3d;
const iron=0x2d2925,sash=0x767067,cream=0xf0dfc0,soffit=0xd2b78c;
const terra=0x8d4537,red=[.96,.43,.33];

// Lightweight sill ledge (front + underside, visible from street level).
function sillLedge(m,x,y,w,depth=.17,thick=.12,col=sand){
  const l=x-w*.5,r=x+w*.5,b=y-thick*.5,t=y+thick*.5;
  m.quad([l,b,depth],[r,b,depth],[r,t,depth],[l,t,depth],col,CUT_STONE);
  m.quad([l,b,0],[r,b,0],[r,b,depth],[l,b,depth],shade(col,.76),CUT_STONE)
}

// Single tall vertical multi-pane double-hung dorm window.
function dormWindow(m,x,y,w,h,lod,inStucco=false,arched=false,featured=false,whiteSash=false){
  if(lod===2)return;
  if(inStucco){
    m.panel(x,y,.022,w+.32,h+.26,brickWall,7)
  }else if(!lod&&featured){
    m.panel(x,y+h*.5+.09,.044,w+.16,.17,brickTrim,CUT_STONE)
  }
  if(!lod&&featured)m.panel(x,y,.036,w+.09,h+.08,whiteSash?cream:iron,ENAMEL);
  m.panel(x,y,.054,w,h,whiteSash?0xeae6dc:sash,whiteSash?PAINTED_SASH:IRON_SASH,2,2);
  if(arched&&!lod){
    arch(m,x,y+h*.5-.02,.048,w*.5,.19,sand,7);
    for(let k=0;k<6;k++){
      const p=t=>[x+w*.5*Math.cos(t),y+h*.5-.02+w*.5*Math.sin(t),.054];
      m.tri([x,y+h*.5-.02,.054],p(k*Math.PI/6),p((k+1)*Math.PI/6),whiteSash?0xeae6dc:sash,whiteSash?PAINTED_SASH:IRON_SASH)
    }
  }
  if(!lod&&featured)sillLedge(m,x,y-h*.5-.06,w+.22,.17,.12,sand);
  else m.panel(x,y-h*.5-.06,.068,w+.20,.12,sand,CUT_STONE)
}

// Rhythmic paired vertical windows sharing one sill, header and brick frame.
function windowPair(m,cx,y,w,h,gap,lod,inStucco){
  const total=w*2+gap;
  if(inStucco)m.panel(cx,y,.022,total+.34,h+.26,brickWall,7);
  else m.panel(cx,y+h*.5+.08,.042,total+.18,.15,brickTrim,CUT_STONE);
  for(const s of [-1,1]){
    m.panel(cx+s*(w+gap)*.5,y,.054,w,h,sash,IRON_SASH,2,2)
  }
  m.panel(cx,y-h*.5-.06,.068,total+.24,.12,sand,CUT_STONE)
}

// Wall-mounted black wrought-iron carriage lantern with warm frosted glass.
function lantern(m,x,y,z){
  m.box(x,y,.07+z,.16,.10,.14,iron,BRONZE);
  m.box(x,y-.03,.19+z,.21,.34,.21,iron,ENAMEL);
  m.panel(x,y-.03,.30+z,.14,.25,0xf7deb0,MILK_GLASS);
  m.box(x,y+.18,.19+z,.27,.07,.27,iron,BRONZE)
}

// Arched stone & red-brick House entry portal with steps, oak doors and lantern.
function housePortal(m,cx,base,lod){
  if(lod)return;
  const h=2.34,w=1.72;
  // Projecting sandstone & red-brick surround + granite entry steps.
  m.panel(cx,base+1.50,.032,w+1.14,h+1.00,brickWall,7);
  for(const s of [-1,1])m.panel(cx+s*(w*.5+.38),base+1.22,.055,.28,h+.28,sand,CUT_STONE);
  m.box(cx,base+.05,.24,w+.86,.16,.52,sand,CUT_STONE);
  m.box(cx,base-.08,.44,w+1.12,.14,.42,sand,CUT_STONE);
  // Warm honey-oak glazed double doors inside dark frame.
  m.panel(cx,base+h*.5+.07,.048,w+.12,h-.12,iron,ENAMEL);
  for(const s of [-1,1]){
    const dx=cx+s*.42;
    m.panel(dx,base+h*.5+.07,.068,.80,h-.18,oakDoor,OAK);
    m.panel(dx,base+1.52,.085,.58,1.00,0x8c877d,IRON_SASH,2,3);
    m.panel(dx,base+.56,.085,.58,.58,shade(oakDoor,.85),OAK)
  }
  arch(m,cx,base+h,.07,w*.5+.04,.22,sand,7);
  for(let k=0;k<6;k++){
    const p=t=>[cx+w*.5*Math.cos(t),base+h+w*.5*Math.sin(t),.075];
    m.tri([cx,base+h,.075],p(k*Math.PI/6),p((k+1)*Math.PI/6),gableStucco,CUT_STONE)
  }
  lantern(m,cx+w*.5+.38,base+2.14,.04)
}

// Historic black wrought-iron courtyard entry gate & stone piers.
function ironGate(m,d,base,lod){
  if(lod===2)return;
  const top=base+2.55;
  for(const x of [.22,d-.22]){
    m.box(x,base+1.38,.08,.42,2.80,.42,wall,9);
    m.box(x,base+2.82,.08,.52,.14,.52,sand,CUT_STONE)
  }
  if(lod)return;
  for(const y of [base+.28,base+1.45,top])m.box(d*.5,y,.08,d-.44,.06,.06,iron,ENAMEL);
  const bars=Math.max(5,Math.round((d-.5)/.22));
  for(let i=1;i<bars;i++){
    const x=.22+i*(d-.44)/bars;
    m.panel(x,(base+top)*.5+.14,.08,.045,top-base-.24,iron,ENAMEL)
  }
}

// UW-Madison residence hall monument sign (matching campus signage).
function monumentSign(m,x,z,y,rotY,line1,line2,lod){
  if(lod)return;
  m.push?.();
  const c=Math.cos(rotY),s=Math.sin(rotY);
  // Placed in local building space; call after m.at(o.x, y, o.z, o.a).
  m.box(x,y+.82,z,2.35,.92,.12,0x2b2928,ENAMEL);
  m.box(x,y+.40,z,2.35,.06,.14,0xa31f24,ENAMEL);
  for(const d of [-1,1])m.box(x+d*1.12,y+.56,z,.11,1.42,.15,0x6e7074,ENAMEL);
  capitals(m,line1,x,y+.92,z+.07,2.10,.115,0xf7f1e3);
  capitals(m,line2,x,y+.68,z+.07,1.45,.085,0xe2dac8)
}

// Classic blue USPS collection box (matching Tripp Gatehouse photo).
function mailBox(m,x,y,z,lod){
  if(lod)return;
  const blue=0x234a7a;
  m.box(x,y+.68,z,.52,.82,.54,blue,ENAMEL);
  m.tube([x-.26,y+1.06,z],[x+.26,y+1.06,z],.27,.27,blue,8,ENAMEL,0,true);
  for(const i of [-1,1])for(const j of [-1,1])
    m.box(x+i*.22,y+.16,z+j*.22,.06,.34,.06,blue,ENAMEL);
  m.box(x,y+1.04,z+.29,.44,.09,.08,0x142c4a,ENAMEL)
}

// Projecting cream timber eave bracket along a gable verge.
function gableBracket(m,x,y,z,proj){
  m.box(x,y-.16,z+proj*.44,.18,.22,proj,cream);
  m.tube([x,y-.78,z+.04],[x,y-.22,z+proj*.78],.078,.082,cream,5)
}

// Lightweight 3-face eave corbel (underside + 2 sides; top/back hidden).
function corbel(m,x,y,z,dx,dy,dz){
  const a=x-dx*.5,b=x+dx*.5,lo=y-dy*.5,hi=y+dy*.5,f=z-dz*.5,bk=z+dz*.5;
  m.quad([a,lo,f],[b,lo,f],[b,lo,bk],[a,lo,bk],shade(cream,.86));
  m.quad([a,lo,bk],[a,lo,f],[a,hi,f],[a,hi,bk],cream);
  m.quad([b,lo,f],[b,lo,bk],[b,hi,bk],[b,hi,f],cream)
}

// Deep overhanging hip roof with warm timber soffit, cream fascia and brackets.
function hippedRoof(m,x,z,w,d,h,r,taper,lod){
  const over=.96,W=w+over*2,D=d+over*2;
  const drop=over*r*2/Math.min(w,d);
  hipRoof(m,x,h-drop,z,W,D,r+drop,red,TILE_ROOF,taper);
  if(lod)return;
  const eaveY=h-drop;
  // Underside warm timber soffit quad + perimeter fascia band (leaner than 3 boxes).
  const a=x-W*.5,b=x+W*.5,t=z-D*.5,f=z+D*.5;
  m.quad([a,eaveY-.14,t],[b,eaveY-.14,t],[b,eaveY-.14,f],[a,eaveY-.14,f],soffit,OAK);
  m.quad([a,eaveY-.14,f],[b,eaveY-.14,f],[b,eaveY+.02,f],[a,eaveY+.02,f],cream);
  m.quad([b,eaveY-.14,t],[a,eaveY-.14,t],[a,eaveY+.02,t],[b,eaveY+.02,t],cream);
  m.quad([a,eaveY-.14,t],[a,eaveY-.14,f],[a,eaveY+.02,f],[a,eaveY+.02,t],cream);
  m.quad([b,eaveY-.14,f],[b,eaveY-.14,t],[b,eaveY+.02,t],[b,eaveY+.02,f],cream);
  m.quad([a-.04,eaveY+.02,f+.04],[b+.04,eaveY+.02,f+.04],[b+.04,eaveY+.09,f+.04],[a-.04,eaveY+.09,f+.04],terra,ENAMEL);
  m.quad([b+.04,eaveY+.02,t-.04],[a-.04,eaveY+.02,t-.04],[a-.04,eaveY+.09,t-.04],[b+.04,eaveY+.09,t-.04],terra,ENAMEL);
  // Repeating cream rafter-tail corbels tucked under the overhanging eaves.
  const step=3.35;
  const nx=Math.max(2,Math.round(w/step)),nz=Math.max(2,Math.round(d/step));
  for(let i=1;i<nx;i++){
    const u=x-w*.5+i*w/nx;
    for(const s of [-1,1])corbel(m,u,eaveY-.26,z+s*(d*.5+.42),.16,.18,.84)
  }
  for(let j=1;j<nz;j++){
    const v=z-d*.5+j*d/nz;
    for(const s of [-1,1])corbel(m,x+s*(w*.5+.42),eaveY-.26,v,.84,.18,.16)
  }
}

// Projecting cross-gable terracotta roof over a stair/entry bay.
function crossGable(m,cx,cz,dir,span,proj,h,rise,lod){
  const over=.76,R=h+rise,hw=span*.5;
  const low=h-over*rise/hw;
  // Map local gable frame (u across gable, v out toward front) to building (x,z).
  const pt=(u,yy,v)=>{
    if(dir===0)return [cx+v,yy,cz+u]; // +x
    if(dir===1)return [cx-v,yy,cz-u]; // -x
    if(dir===2)return [cx-u,yy,cz+v]; // +z
    return [cx+u,yy,cz-v];            // -z
  };
  const front=0,end=over,back=-proj;
  // Front sandstone gable wall + pale stucco tympanum triangle.
  m.tri(pt(-hw,h,front),pt(hw,h,front),pt(0,R,front),wall,9);
  if(lod<2)m.tri(pt(-hw*.66,h+.14,front+.03),pt(hw*.66,h+.14,front+.03),pt(0,R-.65,front+.03),gableStucco,CUT_STONE);
  for(const side of [-1,1]){
    const a=side*(hw+over),b=side<0?end:back,c=side<0?back:end;
    m.quad(pt(a,low,b),pt(0,R,b),pt(0,R,c),pt(a,low,c),red,TILE_ROOF,span/4,proj/3);
    if(lod===2)continue;
    const p=side<0?a:0,q=side<0?0:a,f=side<0?low:R,g=side<0?R:low;
    m.quad(pt(p,f-.22,end),pt(q,g-.22,end),pt(q,g,end),pt(p,f,end),cream);
    m.quad(pt(a,low-.22,c),pt(0,R-.22,c),pt(0,R-.22,b),pt(a,low-.22,b),soffit,OAK)
  }
}

// Pitched terracotta roof dormer projecting out of a long main slope.
function dormer(m,x,z,rotY,w,h,rise,lod){
  if(lod===2)return;
  const hw=w*.5,over=.42,d=3.6,R=h+rise,low=h-.18;
  const c=Math.cos(rotY),s=Math.sin(rotY);
  const pt=(u,yy,v)=>[x+u*c+v*s,yy,z-u*s+v*c];
  m.tri(pt(-hw,h,.04),pt(hw,h,.04),pt(0,R,.04),wall,9);
  m.quad(pt(-hw,h-1.2,.04),pt(hw,h-1.2,.04),pt(hw,h,.04),pt(-hw,h,.04),stucco,CUT_STONE);
  if(!lod)m.quad(pt(-hw*.42,h-1.0,.08),pt(hw*.42,h-1.0,.08),pt(hw*.42,h-.06,.08),pt(-hw*.42,h-.06,.08),sash,IRON_SASH,2,1);
  for(const side of [-1,1]){
    const a=side*(hw+over),b=side<0?over:-d,cc=side<0?-d:over;
    m.quad(pt(a,low,b),pt(0,R,b),pt(0,R,cc),pt(a,low,cc),red,TILE_ROOF,w/3,d/3);
    const p=side<0?a:0,q=side<0?0:a,f=side<0?low:R,g=side<0?R:low;
    m.quad(pt(p,f-.16,over),pt(q,g-.16,over),pt(q,g,over),pt(p,f,over),cream)
  }
}

function roof(m,o,y,w,lod){
  m.at(o.x,y,o.z,o.a);
  for(const [x,z,ww,d,h,r,taper] of o.hips){
    hippedRoof(m,x,z,ww,d,h,r,taper,lod)
  }
  if(o.neck){
    const [nx,nz,nw,nd,nh,nr]=o.neck;
    hipRoof(m,nx,nh-.06,nz,nw+.4,nd+.4,nr,red,TILE_ROOF,.78);
    if(!lod)m.box(nx,nh-.12,nz,nw+.3,.12,nd+.3,cream)
  }
  for(const [x,back,front,ww,h,r,over,tall] of o.ends){
    const end=front+(tall?.92:.68),start=back-(tall?.65:.25),R=r+h;
    const v=x-ww*.5,u=x+ww*.5;
    m.tri([v,h,front],[u,h,front],[x,R,front],wall,9);
    m.tri([u,h,back],[v,h,back],[x,R,back],wall,9);
    if(!tall&&!lod){
      const gw=1.78,gh=r*(1-gw/(ww*.5));
      m.quad([x-gw,h,.022+front],[x+gw,h,.022+front],[x+gw*.52,h+gh*.78,.022+front],[x-gw*.52,h+gh*.78,.022+front],brickWall,7);
      m.tri([x-gw*.52,h+gh*.78,.022+front],[x+gw*.52,h+gh*.78,.022+front],[x,R-.18,.022+front],brickWall,7)
    }
    for(const side of [-1,1]){
      const a=x+side*(ww*.5+over),b=side<0?end:start,c=side<0?start:end;
      const low=h-over*r*2/ww;
      m.quad([a,low,b],[x,R,b],[x,R,c],[a,low,c],red,TILE_ROOF,ww/5,(c-b)/3);
      if(lod===2)continue;
      // Separate front/back bargeboard faces by 6cm to prevent coplanar z-fighting.
      for(const z of [end,start]){
        const p=z===end?a:x,q=z===end?x:a;
        const f=z===end?low:R,g=z===end?R:low;
        const zi=z===end?z-.06:z+.06;
        m.quad([p,f-.24,z],[q,g-.24,z],[q,g,z],[p,f,z],cream);
        if(!lod)m.quad([q,g-.24,zi],[p,f-.24,zi],[p,f,zi],[q,g,zi],shade(cream,.92))
      }
      m.quad([a,low-.24,c],[x,R-.24,c],[x,R-.24,b],[a,low-.24,b],soffit,OAK);
      if(!lod){
        m.box(a,low-.05,(end+start)/2,.16,.14,end-start,terra);
        const step=tall?2.65:1.65;
        for(let Z=back+.65;Z<front-.35;Z+=step)
          corbel(m,a-side*(over*.54),low-.26,Z,over*1.04,.17,.15);
        const qs=tall?[.82,.56,.26]:[.68,.36];
        for(const q of qs){
          const X=x+side*q*ww*.5,T=R-r*q;
          gableBracket(m,X,T-.06,front,tall?.84:.60)
        }
      }
    }
    if(!lod)m.box(x,R+.07,(end+start)*.5,.24,.15,end-start,terra,ENAMEL)
  }
  for(const [cx,cz,dir,span,proj,h,rise] of o.crossGables){
    crossGable(m,cx,cz,dir,span,proj,h,rise,lod)
  }
  for(const [dx,dz,rot,dw,dh,dr] of o.dormers){
    dormer(m,dx,dz,rot,dw,dh,dr,lod)
  }
  if(lod!==2)for(const [x,z,h] of o.chimneys){
    m.box(x,h-2.25,z,1.10,4.50,.88,wall,9,2.1,true);
    m.box(x,h+.04,z,1.26,.16,1.04,sand,CUT_STONE);
    if(!lod){
      m.box(x,h-.16,z,1.18,.10,.96,sand,CUT_STONE);
      for(const s of [-.22,.22])m.box(x+s,h+.24,z,.28,.28,.30,brown)
    }
  }
  if(!lod){
    const c=Math.cos(o.a),s=Math.sin(o.a);
    if(o.sign){
      const [sx,sz,sr,l1,l2]=o.sign;
      const sy=w.altitude(o.x+sx*c-sz*s,o.z+sx*s+sz*c)-y;
      monumentSign(m,sx,sz,sy,sr,l1,l2,lod)
    }
    if(o.mailbox){
      const [mx,mz]=o.mailbox;
      const my=w.altitude(o.x+mx*c-mz*s,o.z+mx*s+mz*c)-y;
      mailBox(m,mx,my,mz,lod)
    }
  }
  m.at()
}

// Historic 1926 Gatehouse front elevation.
function gate(m,w,h,isAdams,lod,base){
  const x=w*.5;
  m.panel(x,(h-1.35)/2,0,w,h+1.35,wall,9);
  m.panel(x,base+.18,.04,w,.44,plinth,9);
  m.panel(x,base+.41,.06,w,.09,sand,CUT_STONE);
  const bw=isAdams?3.25:3.55;
  const a=isAdams?2.22:2.18;
  m.panel(x,(base+h)*.5,.022,bw,h-base+.25,brickWall,7);
  if(lod){
    m.panel(x,base+a*.5,.055,1.82,a,isAdams?sash:oakDoor,isAdams?IRON_SASH:OAK,2,1);
    return
  }
  for(const j of [-1,1]){
    for(let i=0;i<6;i++){
      const qw=.26+(i%2?.18:0);
      m.panel(x+j*(bw*.5-qw*.5+.02),base+.24+i*(h-base-.32)/6,.038,qw,.32,shade(sand,1-.04*(i%3)),CUT_STONE)
    }
    lantern(m,x+j*(isAdams?1.28:1.42),base+2.14,.02)
  }
  const r=isAdams?.86:.98;
  arch(m,x,base+a,.052,r,.26,sand,13);
  for(let k=0;k<12;k++){
    const p=t=>[x+r*Math.cos(t),base+a+r*Math.sin(t),.055];
    m.tri([x,base+a,.055],p(k*Math.PI/12),p((k+1)*Math.PI/12),gableStucco,CUT_STONE)
  }
  m.box(x,base+a+.42,.085,1.02,.46,.06,sand,CUT_STONE);
  capitals(m,isAdams?'ADAMS':'TRIPP',x,base+a+.51,.122,.74,.14,brown);
  capitals(m,'GATEHOUSE',x,base+a+.33,.122,.86,.10,brown);
  if(!isAdams){
    m.box(x,base+.06,.14,2.14,.13,.36,sand,CUT_STONE);
    m.panel(x,base+a*.5,.038,1.98,a,iron,ENAMEL);
    for(const s of [-1,1]){
      const dx=x+s*.47;
      m.box(dx,base+a*.5,.065,.90,a-.06,.06,oakDoor,OAK);
      m.panel(dx,base+1.45,.102,.68,1.08,0x8c877d,IRON_SASH,2,3);
      m.panel(dx,base+.48,.102,.68,.62,shade(oakDoor,.86),OAK);
      m.box(dx-s*.36,base+1.02,.125,.04,.28,.06,0xb8965c,BRONZE)
    }
    m.panel(x,base+a+.01,.07,2.04,.09,sand,CUT_STONE)
  }else{
    m.panel(x,base+1.36,.062,1.38,1.66,sash,IRON_SASH,3,3);
    sillLedge(m,x,base+.48,1.72,.22,.14,sand);
    m.panel(x,base+a+.01,.07,1.68,.09,sand,CUT_STONE)
  }
}

// Unified tall gable end elevation (Tripp south gable = 13.20m, Adams = 13.10m).
function gableFace(m,w,h,cutX,cutY,lod){
  const cx=w*.5,friezeY=h-2.96;
  if(cutX>0&&cutX<w){
    m.panel(cutX*.5,(friezeY-1.2)*.5,0,cutX,friezeY+1.2,wall,9);
    m.panel(cutX+(w-cutX)*.5,(friezeY+cutY)*.5,0,w-cutX,friezeY-cutY,wall,9);
    m.panel(cutX*.5,-.15,.045,cutX,2.05,plinth,9);
    m.panel(cutX*.5,.90,.07,cutX,.14,sand,CUT_STONE)
  }else{
    m.panel(cx,(friezeY-1.2)*.5,0,w,friezeY+1.2,wall,9);
    m.panel(cx,-.15,.045,w,2.05,plinth,9);
    m.panel(cx,.90,.07,w,.14,sand,CUT_STONE)
  }
  const sw=Math.min(w-2.4,8.6),hl=sw*.5;
  const pierW=(w-sw)*.5;
  m.panel(pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  m.panel(w-pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  const eaveH=h-.08,apexY=h+2.30;
  m.panel(cx,(friezeY+eaveH)*.5,.006,sw,eaveH-friezeY,gableStucco,CUT_STONE);
  m.tri([cx-hl,eaveH,.025],[cx+hl,eaveH,.025],[cx,apexY,.025],gableStucco,CUT_STONE);
  m.box(cx,friezeY,.04,w+.06,.24,.10,brickTrim,CUT_STONE);
  if(lod<2){
    for(const s of [-1,1]){
      m.panel(cx+s*(hl+.09),(friezeY+eaveH)*.5,.038,.22,eaveH-friezeY,brickTrim,CUT_STONE);
      const bx=cx+s*hl,by=eaveH;
      const dx=cx-bx,dy=apexY-by,len=Math.hypot(dx,dy);
      const nx=-dy/len*.24*s,ny=dx/len*.24*s;
      m.quad([bx,by,.042],[cx,apexY,.042],[cx+nx,apexY+ny,.042],[bx+nx,by+ny,.042],brickTrim,CUT_STONE)
    }
    if(!lod){
      for(let u=.45;u<w-.3;u+=.68)m.panel(u,friezeY-.17,.058,.24,.13,brickTrim,CUT_STONE)
    }
  }
  const winW=.94,winH=1.70,pitch=1.34;
  for(let floor=0;floor<4;floor++){
    const wy=2.08+floor*2.78;
    const isTop=floor===3;
    if(isTop&&lod<2){
      const topH=wy+winH*.5+.26-(friezeY+.10);
      m.panel(cx,(friezeY+.10+wy+winH*.5+.26)*.5,.024,pitch*2+winW+.48,topH,brickWall,7)
    }
    for(const k of [-1,0,1]){
      const wx=cx+k*pitch;
      if(cutX>0&&floor===0&&wx+winW*.5>cutX-.12)continue;
      dormWindow(m,wx,wy,winW,winH,lod,false,false,true)
    }
    if(!lod&&!isTop){
      const span=cutX>0&&floor===0?pitch+winW+.28:pitch*2+winW+.32;
      const sx=cutX>0&&floor===0?cx-pitch*.5:cx;
      sillLedge(m,sx,wy-winH*.5-.06,span,.18,.12,sand)
    }
  }
}

// Narrow wing end wall overlooking the gatehouse (Tripp edge 26, Adams edge 28).
function endFace(m,w,h,lod){
  const cx=w*.5,friezeY=h-2.96;
  m.panel(cx,(friezeY-1.2)*.5,0,w,friezeY+1.2,wall,9);
  const pierW=Math.min(1.05,w*.16),sw=w-2*pierW;
  m.panel(pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  m.panel(w-pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  m.panel(cx,(friezeY+h)*.5,.006,sw,h-friezeY,stucco,CUT_STONE);
  m.box(cx,friezeY,.04,w+.06,.22,.09,brickTrim,CUT_STONE);
  if(!lod){
    for(let u=.4;u<w-.3;u+=.68)m.panel(u,friezeY-.16,.055,.22,.12,brickTrim,CUT_STONE)
  }
  dormWindow(m,cx,2.08+3*2.78,1.04,1.72,lod,true,false,true);
  dormWindow(m,cx,2.08+2*2.78,1.04,1.74,lod,false,true,true)
}

// Projecting stair/entry bay facade (Adams east bay 24, Tripp west bay 36,
// and north courtyard bays): arched House entry portal on ground floor,
// tripled vertical windows above and stone-tan 4th-storey stucco frieze.
function bayFace(m,d,h,base,lod){
  const cx=d*.5,friezeY=h-2.92;
  if(lod){
    m.panel(cx,(friezeY-1.1)*.5,0,d,friezeY+1.1,wall,136,3,3);
    m.panel(cx,(friezeY+h)*.5,0,d,h-friezeY,stucco,136,3,1);
    return
  }
  m.panel(cx,(friezeY-1.2)*.5,0,d,friezeY+1.2,wall,9);
  m.panel(cx,-.15,.04,d,2.02,plinth,9);
  m.panel(cx,.88,.065,d,.14,sand,CUT_STONE);
  const pierW=.95,sw=Math.max(1,d-2*pierW);
  m.panel(pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  m.panel(d-pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
  m.panel(cx,(friezeY+h)*.5,.006,sw,h-friezeY,stucco,CUT_STONE);
  m.box(cx,friezeY,.038,d+.04,.22,.09,brickTrim,CUT_STONE);
  housePortal(m,cx,base,lod);
  // Tripled vertical stair/lounge windows on upper storeys.
  const winW=.92,winH=1.68,pitch=1.28;
  for(let floor=1;floor<4;floor++){
    const wy=2.08+floor*2.78,top=floor===3;
    if(top)m.panel(cx,wy,.022,pitch*2+winW+.42,winH+.28,brickWall,7);
    for(const k of [-1,0,1])dormWindow(m,cx+k*pitch,wy,winW,winH,lod,false,false,floor===1);
    if(!top)sillLedge(m,cx,wy-winH*.5-.06,pitch*2+winW+.32,.16,.11,sand)
  }
}

// Residential wing facade. 4-storey wings carry the subtle weathered
// taupe stucco frieze below the eaves; 3-storey wings (matching the real
// Adams west-south wing and Tripp east wing) are pure Madison sandstone
// all the way up to the deep bracketed eaves. Windows are grouped in
// authentic Arthur Peabody pairs with basement plinth openings below.
function peabodyWall(m,d,h,base,entries,lod){
  const tall=h>=11,floors=tall?4:3;
  const friezeY=tall?h-2.92:h;
  const cols=Math.max(1,Math.round((d-1.4)/3.10));
  if(lod){
    if(tall){
      m.panel(d*.5,(friezeY-1.1)*.5,0,d,friezeY+1.1,wall,136,cols,3);
      m.panel(d*.5,(friezeY+h)*.5,0,d,h-friezeY,stucco,136,cols,1);
      if(lod===1&&d>8)m.panel(d*.5,friezeY,.04,d,.22,brickTrim,CUT_STONE)
    }else{
      m.panel(d*.5,(h-1.1)*.5,0,d,h+1.1,wall,136,cols,3)
    }
    return
  }
  // Madison sandstone rubble lower wall + battered water-table plinth.
  m.panel(d*.5,(friezeY-1.2)*.5,0,d,friezeY+1.2,wall,9);
  m.panel(d*.5,-.15,.04,d,2.02,plinth,9);
  m.panel(d*.5,.88,.065,d,.14,sand,CUT_STONE);
  const pierW=Math.min(1.05,d*.12),sw=Math.max(.5,d-2*pierW);
  if(tall){
    m.panel(pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
    m.panel(d-pierW*.5,(friezeY+h)*.5,0,pierW,h-friezeY,wall,9);
    m.panel(d*.5,(friezeY+h)*.5,.006,sw,h-friezeY,stucco,CUT_STONE);
    m.box(d*.5,friezeY,.038,d+.04,.22,.09,brickTrim,CUT_STONE)
  }
  const entryXs=(entries||[]).map(f=>f*d);
  // Rhythmic paired windows on long wings; single bays on narrow returns.
  const pairs=d>=11?Math.max(2,Math.round(sw/4.75)):0;
  const lowerRows=tall?3:3;
  const stepY=(friezeY-.95)/lowerRows;
  if(pairs){
    const pitch=sw/pairs;
    const winW=Math.min(.92,(pitch-1.6)*.44),gap=.38,winH=1.64;
    if(tall&&pairs>=4){
      for(let k=2;k<pairs;k+=2){
        m.panel(pierW+k*pitch,(friezeY+h)*.5,.022,.56,h-friezeY,wall,9)
      }
    }
    for(let k=0;k<pairs;k++){
      const cx=pierW+(k+.5)*pitch;
      // Subtle basement plinth window under alternate pairs.
      if(k%2===0&&!entryXs.some(ex=>Math.abs(cx-ex)<2.2))
        m.panel(cx,.32,.058,winW*1.15,.54,0x272420,IRON_SASH,2,1);
      for(let r=0;r<lowerRows;r++){
        if(r===0&&entryXs.some(ex=>Math.abs(cx-ex)<2.2))continue;
        const wy=.95+(r+.52)*stepY;
        windowPair(m,cx,wy,winW,winH,gap,lod,false)
      }
      if(tall)windowPair(m,cx,friezeY+1.44,winW,1.52,gap,lod,true)
    }
  }else{
    const n=Math.max(1,Math.round(sw/2.85)),pitch=sw/n;
    const winW=Math.min(.96,pitch*.44),winH=1.64;
    for(let k=0;k<n;k++){
      const wx=pierW+(k+.5)*pitch;
      for(let r=0;r<lowerRows;r++){
        if(r===0&&entryXs.some(ex=>Math.abs(wx-ex)<1.75))continue;
        const wy=.95+(r+.52)*stepY;
        dormWindow(m,wx,wy,winW,winH,lod,false,false,false)
      }
      if(tall)dormWindow(m,wx,friezeY+1.44,winW,1.52,lod,true,false,false)
    }
  }
  for(const ex of entryXs)housePortal(m,ex,base,lod)
}

export function courts(m,b,w,lod){
  const [id,,,y,,,[p]]=b,spec=id===173710620?adams:tripp;
  const start=m.tile.length;
  const c=Math.cos(spec.a),s=Math.sin(spec.a),v=p.slice();
  for(let i=0;i<spec.extra.length;i+=2){
    const x=spec.extra[i],z=spec.extra[i+1];
    v.push(spec.x+x*c-z*s,spec.z+x*s+z*c)
  }
  const adjacent=new Map();
  for(const [h,r] of spec.rooms){
    for(let j=0;j<r.length;j++)adjacent.set((r[j]<<6)+r[(j+1)%r.length],h)
  }
  for(const [h,r] of spec.rooms){
    const ring=r.flatMap(i=>[v[i*2],v[i*2+1]]);
    m.flat([ring],y+h-.15,0x8e6153,9);
    for(let k=0,j=r.length-1;k<r.length;j=k,k++){
      const i=r[k],x=v[i*2],z=v[i*2+1],dx=v[r[j]*2]-x,dz=v[r[j]*2+1]-z;
      const a=Math.atan2(dz,dx),d=Math.hypot(dx,dz),other=adjacent.get((i<<6)+r[j]);
      if(other>=h)continue;
      if(i===spec.gableSkip&&h>4)continue;
      m.at(x,y,z,a);
      if(i===spec.gable){
        const cutX=spec.gableSkip>=0?d:0;
        gableFace(m,spec.gableFull,h,cutX,3.02,lod)
      }else if(i===spec.endWall&&h>4){
        endFace(m,d,h,lod)
      }else if(i===spec.porch){
        const base=w.altitude(x+dx/2,z+dz/2)-y;
        gate(m,d,h,spec===adams,lod,base)
      }else if(spec.bayEntries.has(i)&&h>4){
        const base=w.altitude(x+dx/2,z+dz/2)-y;
        bayFace(m,d,h,base,lod)
      }else if(other||d<3.35||h<4){
        const low=other?other-.25:-1.20;
        m.panel(d/2,(low+h)*.5,0,d,h-low,wall,9);
        if(!lod&&h<4){
          const base=w.altitude(x+dx/2,z+dz/2)-y;
          if(spec===adams&&i===30){
            m.box(d/2,base+1.22,.05,2.24,2.52,.14,sand,CUT_STONE);
            leafDoor(m,d/2,base,.09,1.88,2.32,2,oakDoor)
          }else if(spec===tripp&&i===spec.sideDoor){
            const ux=1.35;
            m.panel(ux,base+1.10,.03,1.12,2.24,iron,ENAMEL);
            m.box(ux,base+1.08,.055,.98,2.14,.06,oakDoor,OAK);
            m.box(ux,base+2.24,.06,1.26,.16,.14,sand,CUT_STONE)
          }else if(i===spec.gateWall){
            ironGate(m,d,base,lod)
          }
        }
      }else{
        const entries=spec.courtEntries.get(i);
        const base=w.altitude(x+dx/2,z+dz/2)-y;
        peabodyWall(m,d,h,base,entries,lod)
      }
      if(lod!==2&&d>1.54&&h>4){
        m.panel(d/2,h-.11,.14,d,.19,cream);
        m.panel(d/2,h-.29,.11,d,.11,0x685345,ENAMEL)
      }
    }
    m.at()
  }
  roof(m,spec,y,w,lod);
  lakeStone(m,start)
}

// Carson Gulley Center (1515 Tripp Circle, 1926 Van Hise Refectory).
// Pure warm Madison sandstone rubble walls up to deep overhanging
// cream-bracketed terracotta hipped roofs, tall white-mullioned arched
// ("circlehead") dining hall windows on the east/west refectory wings,
// white 6-over-6 upper windows and the raised cream-columned north porch.
export function carsonGulley(m,b,w,lod){
  const [,,,y,,,[p]]=b;
  const start=m.tile.length;
  const h=9.35;
  m.flat([p],y+h-.14,0x8e6153,9);
  const nPts=p.length/2;
  for(let k=0,j=nPts-1;k<nPts;j=k,k++){
    const x=p[k*2],z=p[k*2+1],X=p[j*2],Z=p[j*2+1];
    const dx=X-x,dz=Z-z,d=Math.hypot(dx,dz);
    if(d<.05)continue;
    const a=Math.atan2(dz,dx);
    const low=Math.min(w.altitude(x,z),w.altitude(X,Z),w.altitude((x+X)*.5,(z+Z)*.5))-y-1.15;
    m.at(x,y,z,a);
    if(lod||d<4.2){
      const cols=Math.max(1,Math.round(d/3.4));
      m.panel(d*.5,(h+low)*.5,0,d,h-low,wall,d<4.2?9:136,cols,2);
      continue
    }
    // Full-height Madison sandstone rubble + water-table plinth.
    m.panel(d*.5,(h+low)*.5,0,d,h-low,wall,9);
    const plinthTop=Math.min(.75,low+1.95);
    m.panel(d*.5,(low+plinthTop)*.5,.04,d,plinthTop-low,plinth,9);
    m.panel(d*.5,plinthTop,.065,d,.13,sand,CUT_STONE);

    const northMain=k===0,northEast=k===2,westLong=k===15,eastLong=k===5;
    if(northMain){
      // Raised cream-columned north entry porch facing Tripp Circle + white upper windows.
      const cx=d*.5,base=w.altitude((x+X)*.5,(z+Z)*.5)-y;
      // Stone porch retaining base & lower garden-level entry door.
      m.box(cx-3.1,base+1.15,.08,2.10,2.30,.14,sand,CUT_STONE);
      leafDoor(m,cx-3.1,base,.14,1.64,2.12,2,oakDoor);
      m.box(cx+1.2,base+.72,1.55,6.40,1.55,3.10,wall,9);
      m.box(cx+1.2,base+1.52,1.55,6.56,.14,3.26,sand,CUT_STONE);
      // Cream wood porch columns, balustrade & red-terracotta shed canopy roof.
      for(const u of [cx-1.6,cx+1.2,cx+4.0]){
        m.box(u,base+3.18,2.82,.26,3.20,.26,cream);
        m.box(u,base+3.18,.32,.26,3.20,.26,cream)
      }
      m.box(cx+1.2,base+2.05,2.82,5.60,.92,.08,cream);
      m.box(cx+1.2,base+4.86,1.62,6.40,.22,3.40,cream);
      m.quad([cx-2.1,base+4.98,3.45],[cx+4.5,base+4.98,3.45],[cx+4.5,base+6.15,.02],[cx-2.1,base+6.15,.02],red,TILE_ROOF,3,1.5);
      leafDoor(m,cx+1.2,base+1.58,.12,1.90,2.52,2,oakDoor);
      arch(m,cx+1.2,base+4.10,.12,.96,.24,sand,9);
      monumentSign(m,cx+1.2,3.35,base,0,'CARSON GULLEY CENTER','TRIPP CIRCLE',lod);
      // Three crisp white-sash 6-over-6 upper windows directly under the eaves.
      for(const u of [cx-4.4,cx,cx+4.4]){
        dormWindow(m,u,7.45,1.22,1.68,lod,false,false,true,true)
      }
    }else if(northEast){
      // Three iconic tall white-mullioned circlehead dining hall windows.
      for(const f of [.24,.50,.76]){
        dormWindow(m,d*f,4.55,1.42,2.45,lod,false,true,true,true)
      }
    }else if(westLong||eastLong){
      const cols=Math.max(3,Math.round((d-2.4)/3.35)),pitch=(d-2.4)/cols;
      for(let i=0;i<cols;i++){
        const wx=1.2+(i+.5)*pitch;
        dormWindow(m,wx,4.35,1.22,2.25,lod,false,true,false,true);
        dormWindow(m,wx,7.45,1.04,1.46,lod,false,false,false,true)
      }
    }else{
      const cols=Math.max(1,Math.round((d-2.0)/3.3)),pitch=(d-2.0)/cols;
      for(let i=0;i<cols;i++){
        const wx=1.0+(i+.5)*pitch;
        dormWindow(m,wx,4.35,1.02,1.68,lod,false,false,false,true);
        dormWindow(m,wx,7.45,.96,1.38,lod,false,false,false,true)
      }
    }
    m.panel(d*.5,h-.11,.14,d,.18,cream)
  }
  m.at(0,y,0,0);
  hippedRoof(m,-930.20,-17.45,16.6,34.1,h,3.45,.82,lod);
  hippedRoof(m,-914.05,-20.35,16.8,25.1,h,3.30,.80,lod);
  hipRoof(m,-933.55,h-.35,.75,5.9,3.2,1.45,red,TILE_ROOF,.75);
  if(lod!==2)for(const [cx,cz] of [[-933.8,-24.5],[-915.2,-15.5]]){
    m.box(cx,h+1.55,cz,1.02,3.80,.84,wall,9,2.1,true);
    m.box(cx,h+3.48,cz,1.18,.15,.98,sand,CUT_STONE)
  }
  m.at();
  lakeStone(m,start)
}
