/** Composes the ordinary buildings that line the streets: apartment towers,
 * walk-ups and storefronts. A building is a stack of horizontal zones. Each
 * zone repeats a rhythm of bays along every wall of the surveyed outline.
 * The same zones, colors and window positions are used at all three levels
 * of detail. Only the relief (reveals, blinds, railings) is dropped. */
import {streetWindow} from './street-displays.js';
import {frontageGrade} from './henry.js';
import {bbox,inPolygon,closest,random} from './geo.js';
import {buriedSill} from './slope-windows.js';
import {shade} from './mesh.js';
import {capitals,ENAMEL,CUT_STONE,PAINTED_SASH,IRON_SASH,DENTIL,PICKETS,PANELS,STREET_BRICK,FAR_BRICK,FAR_WALL,FAR_STRIP,BRONZE,OAK,MILK_GLASS} from './landmark-surfaces.js';
import {face,shelf,doors,belt} from './landmark-corridor-kit.js';

const plans=new WeakMap(),neighborhoods=new WeakMap(),envelopes=new WeakMap();

function envelope(road){
  let box=envelopes.get(road);
  if(!box){
    const p=road[4],[x,z,X,Z]=bbox(p);
    // A millimetre of slack keeps rounding at the edges conservative.
    box={p,x:x-.001,z:z-.001,X:X+.001,Z:Z+.001,r:road[1]/2,
      street:road[0]!==5||!!road[3],bonus:road[3]==='State Street'?12:0};
    envelopes.set(road,box)
  }
  return box
}
// A 60 m square spans two or three cells of the 40 m street grid in each
// direction. Share the candidates, never the measured distances. Keep this
// local to a few blocks even after the player has crossed the whole map.
function streets(grid,x,z){
  const r=30,step=grid.step;
  if(step!==40)return Array.from(grid.near(x,z,r),envelope);
  const a=Math.floor((x-r)/step),b=Math.floor((z-r)/step);
  const c=Math.floor((x+r)/step),d=Math.floor((z+r)/step);
  // Grid key for the first cell plus two bits for the two possible spans.
  const key=(a+b*65536)*4+(c-a-1)+2*(d-b-1);
  let cells=neighborhoods.get(grid);
  if(!cells)neighborhoods.set(grid,cells=new Map());
  let roads=cells.get(key);
  if(!roads){
    if(cells.size>=512)cells.clear();
    cells.set(key,roads=Array.from(grid.near(x,z,r),envelope))
  }
  return roads
}
/** Walls with their outward direction, abutting neighbours and street. */
export function survey(b,w){
  let plan=plans.get(b);
  if(plan)return plan;
  const walls=[];
  let front=null,best=-Infinity;
  for(let ring=0;ring<b[6].length;ring++){
    const p=b[6][ring];
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const x=p[i],z=p[i+1],len=Math.hypot(p[j]-x,p[j+1]-z);
      if(len<.012)continue;
      const dx=(p[j]-x)/len,dz=(p[j+1]-z)/len,nx=-dz,nz=dx;
      const mx=x+dx*len/2,mz=z+dz*len/2;
      // A party wall is hidden up to the roof of the building next door.
      let party=-Infinity;
      const u=mx+nx*.75,v=mz+nz*.75;
      for(const o of w.solid.get(u,v)){
        if(o.type!=='building'||o.b===b)continue;
        // A transferred work item is a clone. Separate parts of a single
        // relation may share its ID, so also compare their centres.
        if(o.b[0]===b[0]&&o.b.x===b.x&&o.b.z===b.z)continue;
        if(inPolygon(o.rings,u,v))party=Math.max(party,o.b[3]+o.b[4]-b[3])
      }
      let street=Infinity,path=Infinity;
      if(ring===0)for(const road of streets(w.street,mx,mz)){
        // Bound both tests below before projecting onto a polyline. The
        // larger axis gap is a lower bound on distance. The furthest
        // corner along the normal bounds how far in front the road can be.
        const x0=road.x-mx,x1=road.X-mx,z0=road.z-mz,z1=road.Z-mz;
        const lower=Math.max(0,x0,-x1,z0,-z1);
        const reach=(road.street?Math.max(path,street+road.bonus):path)+road.r;
        if(lower>reach||(nx<0?x0:x1)*nx+(nz<0?z0:z1)*nz<.55*lower)continue;
        const s=closest(road.p,mx,mz),d=s.dist-road.r;
        if((s.x-mx)*nx+(s.z-mz)*nz<.55*s.dist)continue;
        path=Math.min(path,d);
        // State Street is the address, even for a lot that runs through.
        if(road.street)street=Math.min(street,d-road.bonus)
      }
      const wall={x,z,dx,dz,nx,nz,mx,mz,len,ring,index:i/2,party,street,path,angle:Math.atan2(dz,dx)};
      // Hawthorne Apartments. The facing walls are only 1.24–1.30 m apart.
      // Stop the 1.32 m canopies at the north mouth. Keep the street frontage.
      if(ring===0&&b[0]===415152479&&i===22)wall.canopyEnd=0;
      if(ring===0&&b[0]===415152480&&i===2)wall.canopyEnd=(199.55-z)/dz;
      walls.push(wall);
      const score=Math.min(len,24)*.5-street*.7;
      if(ring===0&&party<2&&len>3&&score>best){best=score;front=wall}
    }
  }
  if(front)front.main=true;
  plan={walls,front};
  plans.set(b,plan);
  return plan
}

/** Offset a ring outward (or inward, when d is negative) with mitred corners. */
export function offset(p,d){
  const n=p.length/2,out=[];
  for(let i=0;i<n;i++){
    const X=p[2*i],Z=p[2*i+1];
    let k=1,l=1;
    while(k<n&&Math.hypot(p[2*((i-k+n)%n)]-X,p[2*((i-k+n)%n)+1]-Z)<.02)k++;
    while(l<n&&Math.hypot(p[2*((i+l)%n)]-X,p[2*((i+l)%n)+1]-Z)<.02)l++;
    const a=2*((i-k+n)%n),c=2*((i+l)%n);
    const A=Math.hypot(p[a]-X,p[a+1]-Z)||1,C=Math.hypot(p[c]-X,p[c+1]-Z)||1;
    // Outward normals of the two walls that meet here.
    const ax=-(p[a+1]-Z)/A,az=(p[a]-X)/A,cx=(p[c+1]-Z)/C,cz=-(p[c]-X)/C;
    let f=1/Math.max(.34,1+ax*cx+az*cz);
    out.push(X+(ax+cx)*f*d,Z+(az+cz)*f*d)
  }
  return out
}
/** A continuous projecting band around the whole outline, in world space. */
export function course(m,p,y0,y1,d,tint,tile=CUT_STONE,soffit=0){
  const q=offset(p,d);
  m.at();
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const len=Math.hypot(p[j]-p[i],p[j+1]-p[i+1]);
    if(len<.05)continue;
    const a=[q[i],y0,q[i+1]],b=[q[j],y0,q[j+1]],A=[q[i],y1,q[i+1]],B=[q[j],y1,q[j+1]];
    m.quad(a,b,B,A,tint,tile,len/3,(y1-y0)/3);
    if(m.buildingLod===2)continue;
    const r=[p[i],0,p[i+1]],s=[p[j],0,p[j+1]];
    m.quad(A,B,[s[0],y1,s[2]],[r[0],y1,r[2]],shade(tint,1.03),tile,len/3,d/3);
    m.quad([r[0],y0,r[2]],[s[0],y0,s[2]],b,a,soffit||shade(tint,.66),tile,len/3,d/3)
  }
}

/** A box fixed to a wall, without the face nobody can see. */
function block(m,x,y,z,w,h,d,tint,tile=ENAMEL,ends=true){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
  m.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],tint,tile,w/3,h/3);
  m.quad([l,t,f],[r,t,f],[r,t,n],[l,t,n],tint,tile,w/3,d/3);
  if(!ends)return;
  m.quad([l,b,n],[r,b,n],[r,b,f],[l,b,f],shade(tint,.7),tile,w/3,d/3);
  m.quad([l,b,n],[l,b,f],[l,t,f],[l,t,n],tint,tile,d/3,h/3);
  m.quad([r,b,f],[r,b,n],[r,t,n],[r,t,f],tint,tile,d/3,h/3)
}
export function railing(m,l,r,y,d,back,style,tint,right=r){
  const h=1.07,tile=style==='picket'?PICKETS:style==='glass'?IRON_SASH:PANELS;
  const co=style==='glass'?0xb9cdd2:tint;
  const run=(a,b,len)=>{
    const u=style==='picket'?Math.max(2,Math.round(len/.125)):Math.max(1,Math.round(len/1.4));
    m.quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],co,tile,u,1)
  };
  run([l,d],[r,d],r-l);
  if(m.buildingLod===2)return;
  if(d-back>.3){run([l,back],[l,d],d-back);run([right,d],[right,back],d-back)}
  if(m.buildingLod===0)block(m,(l+r)/2,y+h,d,r-l+.05,.055,.06,tint,ENAMEL,false)
}
function balcony(m,cx,y,a,width){
  const w=Math.min(a.w||3,width),d=a.d||1.45,tint=a.tint??0x4a4d4f,slab=a.slab??tint;
  if(m.buildingLod===2){m.panel(cx,y+.42,d*.8,w,1.15,shade(tint,.62),ENAMEL);return}
  block(m,cx,y-.08,d/2,w,.2,d,slab,ENAMEL,m.buildingLod===0);
  railing(m,cx-w/2+.04,cx+w/2-.04,y+.03,d-.05,0,a.rail||'picket',tint)
}

/** Repeat the bay rhythm to fill a wall, stretching it slightly to fit. */
function rhythm(len,bays,margin){
  const free=len-2*margin,list=[];
  if(free<Math.min(bays[0].p,2.2)*.74)return list;
  let sum=0,i=0;
  while(i<240){
    const next=bays[i%bays.length].p;
    if(sum&&sum+next*.5>free)break;
    sum+=next;i++
  }
  const s=free/sum;
  let x=margin;
  for(let j=0;j<i;j++){
    const bay=bays[j%bays.length],l=x;
    x+=bay.p*s;list.push({bay,l,r:x})
  }
  return list
}

/** Round head over an opening, with a stone surround. */
function lunette(m,x,y,r,z,trim){
  const n=m.buildingLod?6:10;
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n,P=(t,k,d)=>[x+Math.cos(t)*r*k,y+Math.sin(t)*r*k,z+d];
    m.tri([x,y,z],P(a,1,0),P(b,1,0),0x35434a,ENAMEL);
    m.quad(P(a,1,.03),P(a,1.22,.03),P(b,1.22,.03),P(b,1,.03),i%2?trim:shade(trim,.93),CUT_STONE)
  }
}
/** The same bays without relief: one wall behind, and the openings on it. */
function farWindows(m,wall,zone,y0,y1,blind,rand,from,to){
  const [tile,tint]=zone.wall,far=m.buildingLod===2&&!zone.grade;
  const floors=zone.n||Math.max(1,Math.round((y1-y0)/(zone.floor||3.1))),H=(y1-y0)/floors;
  const bays=rhythm(to-from,zone.bays,zone.margin??.55);
  const open=Math.max(0,Math.ceil((blind-y0)/H-.3)),ya=y0+open*H;
  const strips=zone.strip||bays.some(b=>b.bay.strip||b.bay.tight);
  if(far&&!strips&&bays.length&&open<floors){
    if(open)face(m,from,to,y0,ya,tint,tile);
    m.quad([from,ya,0],[to,ya,0],[to,y1,0],[from,y1,0],tint,tile===STREET_BRICK?FAR_BRICK:FAR_WALL,bays.length,floors-open)
  }else face(m,from,to,y0,y1,tint,tile);
  for(const {bay,l,r} of bays){
    if(!bay.w||(far&&!strips&&!bay.balcony))continue;
    const cx=(l+r)/2+from,ww=Math.min(bay.w,r-l-(bay.tight?0:.24))/2;
    if(ww<.2)continue;
    const strip=bay.strip||zone.strip;
    if(far){
      if(strips&&open<floors){
        const [,co]=strip||zone.wall;
        m.quad([cx-ww,ya,.05],[cx+ww,ya,.05],[cx+ww,y1,.05],[cx-ww,y1,.05],co,FAR_STRIP,1,floors-open)
      }
      if(!bay.balcony)continue;
    }else if(strip)face(m,cx-ww,cx+ww,y0,y1,strip[1],strip[0],.03);
    for(let k=0;k<floors;k++){
      const a=y0+k*H+Math.min(bay.y,H*.4),b=Math.min(a+bay.h,y0+(k+1)*H-.13);
      if(k===0&&zone.solid||a<blind||buriedSill(zone.grade,cx,ww,a))continue;
      if(!far){
        const g=bay.glass??zone.glass??0xd6dde3;
        m.panel(cx,(a+b)/2,.06,2*ww,b-a,shade(g,.8+.32*rand()),bay.sash||zone.sash||IRON_SASH,bay.c||2,bay.r||1);
        if(bay.arch)lunette(m,cx,b,ww,.07,bay.arch)
      }
      if(bay.balcony&&(k>0||!bay.balcony.up))balcony(m,cx,y0+k*H+.05,bay.balcony,r-l-.1);
      else if(!far&&bay.juliet&&(k>0||zone.n===1))railing(m,cx-ww,cx+ww,y0+k*H+.12,.1,0,'picket',bay.juliet)
    }
  }
}
function windows(m,wall,zone,y0,y1,blind,rand,from,to){
  // Reveals and blinds are only worth building where somebody can walk by.
  const near=m.buildingLod===0&&wall.path<30,[tile,tint]=zone.wall;
  if(m.buildingLod)return farWindows(m,wall,zone,y0,y1,blind,rand,from,to);
  const floors=zone.n||Math.max(1,Math.round((y1-y0)/(zone.floor||3.1))),H=(y1-y0)/floors;
  let last=from;
  const bays=rhythm(to-from,zone.bays,zone.margin??.55);
  for(const {bay,l,r} of bays){
    if(!bay.w)continue;
    const cx=(l+r)/2+from,ww=Math.min(bay.w,r-l-(bay.tight?0:.24))/2;
    const L=cx-ww,R=cx+ww;
    if(ww<.2)continue;
    if(zone.pier){
      face(m,last,L,y0,y1,tint,tile,zone.pier);
      if(near){
        for(const [x,s] of [[last,1],[L,-1]]){
          if(x<=from+.01||x>=to-.01)continue;
          const a=[x,y0,s>0?0:zone.pier],b=[x,y0,s>0?zone.pier:0];
          m.quad(a,b,[x,y1,b[2]],[x,y1,a[2]],shade(tint,.84),tile,zone.pier/3,(y1-y0)/3)
        }
      }
    }else face(m,last,L,y0,y1,tint,tile);
    last=R;
    const [stile,scol]=bay.strip||zone.strip||zone.wall;
    const depth=near?bay.depth||.17:0,skin=near&&(bay.strip||zone.strip)?-.055:0;
    let done=y0,open=false;
    for(let k=0;k<floors;k++){
      let a=y0+k*H+Math.min(bay.y,H*.4),b=Math.min(a+bay.h,y0+(k+1)*H-.13);
      if(bay.full){a=y0+k*H+.12;b=y0+(k+1)*H-.12}
      if(k===0&&zone.solid||a<blind||buriedSill(zone.grade,cx,ww,a))continue;
      open=true;
      face(m,L,R,done,a,scol,stile,skin);
      done=b;
      // Lamps, curtains and sky reflections vary from one flat to the next.
      const f=.8+.32*rand(),g=bay.glass??zone.glass??0xd6dde3;
      m.panel(cx,(a+b)/2,-depth,2*ww,b-a,shade(g,f),bay.sash||zone.sash||IRON_SASH,bay.c||2,bay.r||1);
      if(bay.arch)lunette(m,cx,b,ww,.02,bay.arch);
      if(near){
        const trim=bay.trim??zone.trim??shade(scol,.92);
        shelf(m,L,R,a,-depth,skin+.001,shade(trim,.94));
        shelf(m,L,R,b,-depth,skin+.001,shade(trim,.55),false);
        if(bay.step){
          // Two stone steps, kept off the sidewalk.
          const d=Math.min(.8,wall.path-.35);
          if(d>.3)for(const [out,y] of [[d*.55,a-.1],[d,a-.28]])m.box(cx,(y-1)/2,out/2,2*ww+.5,y+1,out,0xa8a397,CUT_STONE)
        }else if(rand()<.38&&bay.blind!==false){
          const drop=(b-a)*(.18+.5*rand());
          m.panel(cx,b-drop/2,-depth+.012,2*ww-.09,drop,rand()<.5?0xcfc8b8:0xb9b7ae)
        }
        if(bay.sill||zone.sill)block(m,cx,a-.06,.045,2*ww+.26,.13,.15,bay.sill||zone.sill,CUT_STONE,false);
        if(bay.lintel||zone.lintel)m.panel(cx,b+.12,.035,2*ww+.3,.25,bay.lintel||zone.lintel,CUT_STONE);
        if(bay.frame){
          for(const s of [-1,1])m.panel(cx+s*(ww+.075),(a+b)/2,.03,.15,b-a+.2,bay.frame,ENAMEL);
          m.panel(cx,b+.09,.034,2*ww+.36,.18,bay.frame,ENAMEL)
        }
        if(bay.ac&&rand()<.72)block(m,cx+ww*.36,a-.27,.1,.68,.42,.3,0x8d877c)
      }
      if(bay.balcony&&(k>0||!bay.balcony.up))balcony(m,cx,y0+k*H+.05,bay.balcony,r-l-.1);
      else if(bay.juliet&&(k>0||zone.n===1))railing(m,L,R,y0+k*H+.12,.07,0,'picket',bay.juliet)
    }
    face(m,L,R,done,y1,scol,stile,skin);
    if(near&&open)for(const s of [-1,1]){
      const x=s<0?L:R,A=s<0?0:-depth,B=s<0?-depth:0;
      m.quad([x,y0,A],[x,y0,B],[x,y1,B],[x,y1,A],shade(scol,.7),stile,depth/3,(y1-y0)/3)
    }
  }
  face(m,last,to,y0,y1,tint,tile,zone.pier&&bays.length?zone.pier:0)
}

// Numeric street addresses in short strokes, independent of the letter atlas.
export function address(m,num,x,y,d,h,ink){
  const digits={
    0:[[1,0],[4,0],[5,1],[5,7],[4,8],[1,8],[0,7],[0,1],[1,0]],
    1:[[1,6],[3,8],[3,0],[1,0],[5,0]],
    2:[[0,7],[1,8],[4,8],[5,7],[5,5],[0,0],[5,0]],
    4:[[4,0],[4,8],[0,3],[5,3]],
    5:[[5,8],[0,8],[0,4],[4,4],[5,3],[5,1],[4,0],[0,0]],
    6:[[5,8],[3,8],[0,5],[0,1],[1,0],[4,0],[5,1],[5,3],[4,4],[0,4]],
    7:[[0,8],[5,8],[1,0]],
    8:[[1,4],[0,5],[0,7],[1,8],[4,8],[5,7],[5,5],[4,4],[1,4],[0,3],[0,1],[1,0],[4,0],[5,1],[5,3],[4,4]],
    3:[[0,8],[4,8],[5,7],[5,5],[4,4],[1,4],[4,4],[5,3],[5,1],[4,0],[0,0]],
    9:[[5,4],[1,4],[0,5],[0,7],[1,8],[4,8],[5,7],[5,2],[3,0],[1,0]]
  };
  for(const [i,n] of [...num].entries()){
    const points=digits[n].map(([u,v])=>[x+h*(i-(num.length-1)/2+(u-2.5)/8),y+h*(v-4)/8,d]);
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1],[c,e]=points[j],s=h*.074/Math.hypot(c-a,e-b);
      const dx=(e-b)*s,dy=(a-c)*s;
      m.quad([a+dx,b+dy,d],[c+dx,e+dy,d],[c-dx,e-dy,d],[a-dx,b-dy,d],ink)
    }
  }
}

const plain=t=>t.toUpperCase().replace(/[^A-Z' ]/g,'').trim();
export function lettering(m,text,x,y,d,width,height,tint){
  if(m.buildingLod<2)capitals(m,plain(text),x,y,d,width,height,tint)
}
function awning(m,l,r,y,colors,name,ink,striped=false){
  const [a,b=a]=colors,d=1.28,drop=.78,back=0,hem=name?.52:.31;
  const at=(x,k)=>[x,y-drop*k,back+.04+(d-back)*k];
  if(striped&&m.buildingLod<2&&a!==b){
    const n=Math.max(4,Math.min(18,Math.round((r-l)/.36)));
    for(let i=0;i<n;i++){
      const x0=l+(r-l)*i/n,x1=l+(r-l)*(i+1)/n,c=i%2?b:a;
      m.quad(at(x0,1),at(x1,1),at(x1,0),at(x0,0),c,ENAMEL);
      if(!name)m.panel((x0+x1)/2,y-drop-hem/2+.005,d+.04,x1-x0,hem,shade(c,.92),ENAMEL)
    }
    if(name)m.panel((l+r)/2,y-drop-hem/2+.005,d+.04,r-l,hem,a,ENAMEL);
  }else{
    m.quad(at(l,1),at(r,1),at(r,0),at(l,0),a,ENAMEL);
    m.panel((l+r)/2,y-drop-hem/2+.005,d+.04,r-l,hem,b,ENAMEL);
  }
  if(name)lettering(m,name,(l+r)/2,y-drop-hem/2,d+.075,(r-l)*.8,.32,ink??0xf6f0e2);
  if(m.buildingLod)return;
  for(const [x,s] of [[l,1],[r,-1]]){
    const p=at(x,0),q=at(x,1),c=[x,y-drop,back+.04];
    if(s>0)m.tri(c,q,p,shade(a,.8),ENAMEL);else m.tri(q,c,p,shade(a,.8),ENAMEL)
  }
}
// Double-sided projecting blade sign mounted high above pedestrian clearance.
export function bladeSign(m,x,y,bg,ink,text,glow=false){
  if(m.buildingLod===2)return;
  const w=.09,h=.52,d=.86,iron=0x222426;
  // Wall mounting plate and upper/lower iron support arms.
  m.box(x,y+h*.36,.48,.045,.045,.92,iron,ENAMEL);
  m.box(x,y-h*.36,.48,.045,.045,.92,iron,ENAMEL);
  m.box(x,y,.54,w,h,d,bg,ENAMEL);
  const {x:ox,y:oy,z:oz,cos,sin}=m,angle=Math.atan2(sin,cos);
  const [px,,pz]=m.point(x,0,.54);
  for(const s of [-1,1]){
    m.at(px,oy,pz,angle-s*Math.PI/2);
    if(glow)m.panel(0,y,w/2+.008,d-.08,h-.08,bg,MILK_GLASS);
    else if(!m.buildingLod){
      for(const dy of [-h/2+.045,h/2-.045])m.panel(0,y+dy,w/2+.008,d-.08,.02,ink,BRONZE)
    }
    if(text)lettering(m,text,0,y,w/2+.018,d-.14,.16,ink);
  }
  Object.assign(m,{x:ox,y:oy,z:oz,cos,sin})
}
// Gooseneck sign lamps above the shop fascia.
export function signLamps(m,l,r,y){
  if(m.buildingLod||r-l<2.4)return;
  const iron=0x232527,n=r-l>6.5?3:2;
  for(let i=0;i<n;i++){
    const u=l+(r-l)*(i+.5)/n;
    m.tube([u,y,.04],[u,y+.1,.38],.016,.016,iron,4,ENAMEL);
    m.tube([u,y+.1,.38],[u,y-.03,.48],.016,.016,iron,4,ENAMEL);
    m.cyl(u,y-.08,.48,.11,.09,iron,7,.045,ENAMEL,false);
    m.cyl(u,y-.13,.48,.095,.012,0xffe4ae,7,.095,MILK_GLASS)
  }
}
// Shallow interior window dressing inside the -0.42..0 display recess.
// Uses MILK_GLASS ceiling strips and pendants for warm night glow parity.
function shopDisplay(m,l,r,sill,top,kind){
  const w=r-l,h=top-sill;
  if(w<1.25||h<1.5)return;
  const c=(l+r)/2,oak=0x9c6b42,brass=0xc89d54,cream=0xf5ebd5,ink=0x242628,warm=0xffe0a3;
  const span=Math.min(w-.24,3.4);
  // Warm illuminated lightbar tucked under the window head + soft warm interior backdrop.
  m.panel(c,top-.1,-.26,span*.82,.055,warm,MILK_GLASS);
  m.panel(c,sill+h*.46,-.395,span*.92,h*.74,kind==='books'?0xe8cfa0:kind==='wine'?0xd9b88c:0xf2d9a8,MILK_GLASS);
  if(kind==='cafe'||kind==='bakery'||kind==='noodles'){
    const barY=sill+.36;
    belt(m,c-span/2,c+span/2,barY-.06,barY,-.14,oak,OAK,-.38);
    const n=Math.max(1,Math.min(3,Math.floor(span/1.1)));
    for(let i=0;i<n;i++){
      const u=c+(i-(n-1)/2)*(span/n);
      const drop=Math.min(h-.28,1.52);
      m.cyl(u,sill+drop+(h-drop)/2,-.25,.01,h-drop,ink,4,.01,ENAMEL);
      m.cyl(u,sill+drop,-.25,.14,.12,kind==='noodles'?0xb83028:brass,8,.05,ENAMEL);
      m.cyl(u,sill+drop-.068,-.25,.11,.025,warm,8,.11,MILK_GLASS);
      if(kind==='bakery'){
        m.box(u,barY+.09,-.24,.34,.14,.16,0xf2e8d2,ENAMEL);
        m.panel(u,barY+.17,-.21,.22,.05,0xd87a4a,ENAMEL)
      }else if(kind==='noodles'){
        m.cyl(u,barY+.06,-.24,.11,.11,0xc63228,8,.06,ENAMEL);
        m.panel(u,barY+.12,-.24,.17,.02,cream,ENAMEL)
      }else{
        m.cyl(u-.09,barY+.06,-.23,.055,.11,cream,6,.055,ENAMEL);
        m.box(u+.1,barY+.07,-.24,.14,.13,.1,0x784426,OAK)
      }
    }
  }else if(kind==='books'){
    const rows=3,pal=[0xa6342e,0x2b5a7c,0xd49b3b,0x2c6648,0x6e4068,0xc46032];
    for(let j=0;j<rows;j++){
      const y=sill+.24+j*.42;
      belt(m,c-span/2,c+span/2,y-.045,y,-.15,oak,OAK,-.38);
      const count=Math.min(12,Math.max(4,Math.floor(span/.22)));
      for(let i=0;i<count;i++){
        const u=c+(i-(count-1)/2)*(span-.12)/count;
        const bh=.22+((i*3+j*2)%4)*.032;
        m.box(u,y+bh/2,-.26,.13,bh,.12,pal[(i+j*2)%pal.length],ENAMEL)
      }
    }
  }else if(kind==='gear'||kind==='boutique'){
    const pal=kind==='gear'?[0xc5050c,0xf5f1e6,0x2b2d30,0x9b181f]:[0x4d6b7c,0xd8a85c,0x9e3b38,0x3d5c4c];
    const barY=sill+.22;
    belt(m,c-span/2,c+span/2,barY-.05,barY,-.15,oak,OAK,-.38);
    const n=Math.min(4,Math.max(2,Math.floor(span/.62)));
    for(let i=0;i<n;i++){
      const u=c+(i-(n-1)/2)*(span/n),col=pal[i%pal.length];
      m.box(u,sill+.96,-.26,.34,.66,.12,col,ENAMEL);
      m.cyl(u,sill+.48,-.26,.02,.46,brass,5,.02,BRONZE);
      if(kind==='gear')m.panel(u,sill+1.04,-.19,.16,.14,col===0xf5f1e6?0xc5050c:0xf5f1e6,ENAMEL);
      m.box(u,barY+.09,-.22,.32,.14,.16,pal[(i+2)%pal.length],ENAMEL)
    }
  }else if(kind==='wine'){
    const pal=[0x2c4a2e,0x5a2328,0x7d4c24,0x1f3626];
    for(let j=0;j<3;j++){
      const y=sill+.26+j*.42;
      belt(m,c-span/2,c+span/2,y-.045,y,-.15,0x5d3d28,OAK,-.38);
      const count=Math.min(10,Math.max(4,Math.floor(span/.26)));
      for(let i=0;i<count;i++){
        const u=c+(i-(count-1)/2)*(span-.16)/count;
        m.cyl(u,y+.14,-.26,.042,.26,pal[(i+j)%pal.length],6,.038,ENAMEL);
        m.panel(u,y+.12,-.215,.065,.09,cream,ENAMEL)
      }
    }
  }
}
/** Report a street door to a caller that collects them, in world coordinates. */
export function entrance(m,name,u,y,d){
  if(!m.doors)return;
  const [x,Y,z]=m.point(u,y,d),[fx,,fz]=m.point(u,y,d+1);
  m.doors.push({name:name||'',x,y:Y,z,facing:[fx-x,fz-z]})
}
/** Glazed ground floor split into tenancies, with a sign band and awnings. */
function shopfront(m,wall,zone,y0,y1,level,foot,main,id){
  const near=m.buildingLod===0&&wall.path<30,len=wall.len,[tile,tint]=zone.wall;
  const n=Math.max(1,Math.round(len/(zone.unit||6.2))),U=len/n,back=near?-.42:0;
  const units=zone.shops||[{}],band=zone.band??.78,post=Math.min(zone.post??.42,U*.2);
  const metal=zone.metal??0x2c2d2d;
  for(let j=0;j<n;j++){
    const l=j*U+post/2,r=(j+1)*U-post/2,x=(l+r)/2,store=units[(j+(zone.first||0))%units.length];
    const canopyRight=Math.min(r,wall.canopyEnd??len);
    // A sign on an omitted valance belongs on the original sign band.
    const shop=canopyRight<r&&store.awning&&canopyRight-l<=1.4?{...store,awning:null}:store;
    const g=Math.min(1.4,level(x)),top=Math.max(g+2.35,y1-band),sill=g+(shop.sill??.46);
    face(m,l,r,foot,sill,shop.base??shade(tint,.7),tile);
    const wide=r-l>3.3&&shop.entry!=='none',entry=wide?1.924:0,side=j%2?1:-1;
    const dl=shop.entry==='mid'?x-entry/2:side<0?l+.12:r-.12-entry,dr=dl+entry;
    if(wide&&main)entrance(m,j<units.length&&shop.name,(dl+dr)/2,g,back);
    const glaze=(a,b)=>b-a>.25&&m.panel((a+b)/2,(sill+top)/2,back,b-a,top-sill,0xcfd8d6,shop.sash||IRON_SASH,Math.max(1,Math.round((b-a)/1.35)),1);
    if(wide&&near){
      glaze(l,dl);glaze(dr,r);
      if(main){
        streetWindow(m,id,j,l,dl,sill,top);
        streetWindow(m,id,j,dr,r,sill,top);
        if(shop.display){
          shopDisplay(m,l,dl,sill,top,shop.display);
          shopDisplay(m,dr,r,sill,top,shop.display)
        }
      }
      m.panel((dl+dr)/2,(sill+top)/2,back-.02,entry,top-sill,0xa9b3b2,IRON_SASH,2,1);
      face(m,dl,dr,foot,g-.02,0x8c877e,CUT_STONE,back+.03);
      doors(m,(dl+dr)/2,g-.03,back+.02,1,shop.door??metal);
      shelf(m,l,r,sill,back,0,shade(tint,.8))
    }else{
      glaze(l,r);
      if(near&&main){
        streetWindow(m,id,j,l,r,sill,top);
        if(shop.display)shopDisplay(m,l,r,sill,top,shop.display)
      }
    }
    if(near){
      shelf(m,l,r,top,back,.02,0x2e2c2a,false);
      for(const s of [l,r]){
        const a=s===l?0:back,b=s===l?back:0;
        m.quad([s,foot,a],[s,foot,b],[s,top,b],[s,top,a],shade(tint,.62),tile,.15,1)
      }
    }
    const sign=shop.sign??metal;
    face(m,l,r,top,y1,sign,ENAMEL,.05);
    // Each tenant has one sign, on the main front.
    const name=shop.name&&main&&j<units.length?shop.name:'';
    if(name&&(!shop.awning||shop.header))
      lettering(m,shop.name,x,(top+y1)/2,.085,(r-l)*.84,Math.min(.46,(y1-top)*.52),shop.ink??0xf6f0e2);
    if(shop.awning&&canopyRight-l>1.4)awning(m,l+.03,canopyRight-.03,top+.06,shop.awning,shop.header?'':name,shop.ink,!!shop.striped);
    if(main&&shop.lamps&&near)signLamps(m,l,r,y1-.06);
    if(main&&shop.blade&&j<units.length){
      const bl=shop.blade,bx=bl.at==='right'?r-.12:l+.12;
      bladeSign(m,bx,y1-.18,bl.bg??sign,bl.ink??shop.ink??0xf6f0e2,bl.text??name,!!bl.glow)
    }
  }
  for(let j=0;j<=n;j++){
    const a=j?j*U-post/2:0,b=j===n?len:j*U+post/2;
    face(m,a,b,foot,y1,zone.post0??tint,zone.postTile??tile,.09);
    if(!near)continue;
    for(const [x,s] of [[a,-1],[b,1]]){
      if(x<.01||x>len-.01)continue;
      const p=s>0?.09:0,q=s>0?0:.09;
      m.quad([x,foot,p],[x,foot,q],[x,y1,q],[x,y1,p],shade(tint,.78),tile,.1,1.2)
    }
  }
}
/** A garage deck: long open slots between precast parapets. */
function deck(m,wall,zone,y0,y1,footing){
  const n=zone.n||Math.max(1,Math.round((y1-y0)/3.2)),H=(y1-y0)/n,len=wall.len,near=m.buildingLod===0;
  const [tile,tint]=zone.wall,back=near?-.9:0;
  for(let k=0;k<n;k++){
    const y=y0+k*H,a=y+H*.42,b=y+H*.9;
    face(m,0,len,k?y:Math.min(y,footing),a,tint,tile);face(m,0,len,b,y+H,tint,tile);
    face(m,0,len,a,b,0x24221f,0,back);
    if(near){shelf(m,0,len,a,back,0,shade(tint,.7),true,tile);shelf(m,0,len,b,back,0,shade(tint,.42),false,tile)}
  }
  const bays=Math.max(1,Math.round(len/9));
  for(let i=0;i<=bays;i++){
    const x=Math.min(len-.35,Math.max(.35,i*len/bays));
    m.panel(x,(y0+y1)/2,near?-.03:.02,.7,y1-y0,shade(tint,.93),tile)
  }
}

/** Slate mansard with round-headed dormers in place of the top storey. */
function mansard(m,b,plan,y,top,style){
  const base=b[3];
  b[6].forEach(p=>{
    const q=offset(p,-1.5);m.at();
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const len=Math.hypot(p[j]-p[i],p[j+1]-p[i+1]);
      if(len>.05)m.quad([p[i],base+y,p[i+1]],[p[j],base+y,p[j+1]],[q[j],top,q[j+1]],[q[i],top,q[i+1]],style.tint,style.tile??13,len/3,1.2)
    }
  });
  if(m.buildingLod===2||style.dormers===false)return;
  for(const e of plan.walls){
    if(e.len<4.2||e.ring)continue;
    m.at(e.x,base,e.z,e.angle);
    const n=Math.max(1,Math.round((e.len-1.4)/(style.pitch||3.5))),H=Math.min(2.7,top-base-y-.4);
    for(let i=0;i<n;i++){
      const x=e.len*(i+.5)/n;
      m.box(x,y+.25+H/2,-.62,1.72,H,1.1,style.trim??0xa99a80,CUT_STONE);
      m.panel(x,y+.25+H/2,-.055,1.45,H*.94,0xe2dccd,19)
    }
  }
}
/** Elevator overrun, set on the widest part of the roof. */
function penthouse(m,b,plan,top,tint){
  const p=b[6][0];
  let x=0,z=0,n=0,long=plan.walls[0];
  for(const e of plan.walls)if(e.ring===0){x+=e.mx*e.len;z+=e.mz*e.len;n+=e.len;if(e.len>long.len)long=e}
  x/=n;z/=n;
  const c=long.dx,s=long.dz;
  for(let r=1;r>.34;r*=.78){
    const u=long.len*.17*r,v=4.1*r;
    if([[u,v],[-u,v],[u,-v],[-u,-v],[0,0]].every(([i,j])=>inPolygon(b[6],x+1.2*(i*c-j*s),z+1.2*(i*s+j*c)))){
      m.at(x,top,z,long.angle);
      m.box(0,1.45,0,2*u,2.9,2*v,tint,PANELS,0,true);
      if(m.buildingLod===0)m.box(u*.3,3.25,0,u*.5,.7,v*.8,0x8e9294,ENAMEL);
      return
    }
  }
}

/** A stretch of a wall, from l to r, that uses its own set of zones. */
export function part(e,l,r,zones){
  const len=r-l,mid=(l+r)/2;
  return {...e,part:zones,len,x:e.x+e.dx*l,z:e.z+e.dz*l,mx:e.x+e.dx*mid,mz:e.z+e.dz*mid}
}
const volumes=new WeakMap();
/** One surveyed outline can hold blocks of different heights. Each block is
 * [ring, height, spec] and keeps the building's identity and centre. */
function blocks(b,w,spec){
  let list=volumes.get(b);
  if(list)return list;
  list=spec.masses(b).map(([ring,h,own])=>{
    const part=b.slice();
    part[4]=h;part[6]=[ring];
    part.x=b.x;part.z=b.z;part.r=b.r;
    return {part,spec:own}
  });
  // Where two blocks touch, nothing shows below the roof of the other one.
  for(const {part} of list)for(const e of survey(part,w).walls)for(const o of list)
    if(o.part!==part&&inPolygon(o.part[6],e.mx+e.nx*.4,e.mz+e.nz*.4))e.party=Math.max(e.party,o.part[4]);
  volumes.set(b,list);
  return list
}
// Walls using the same elevation, including the continuous belts, share
// their floor heights. Flexible storeys divide the remaining space.
function zoneTops(zones,height){
  let fixed=0,flexible=0;
  for(const zone of zones){
    if(zone.h)fixed+=zone.h;
    else flexible++
  }
  const scale=Math.min(1,height*(flexible ? .72 : 1)/Math.max(.1,fixed));
  const rest=(height-fixed*scale)/Math.max(1,flexible);
  const tops=[];
  let y=0;
  for(let i=0;i<zones.length;i++){
    const h=zones[i].h;
    y=i===zones.length-1?height:y+(h?h*scale:rest);
    tops.push(y)
  }
  return tops
}
/** Build one ordinary street building from its description. */
export function streetBuilding(m,b,w,lod,spec){
  if(spec.masses){
    for(const o of blocks(b,w,spec))streetBuilding(m,o.part,w,lod,o.spec);
    return
  }
  const plan=survey(b,w),base=b[3],h=spec.eave||b[4],top=base+h,rand=random(b[0]^0x5bd1);
  m.buildingLod=lod;
  const roof=spec.mansard?Math.min(3.6,h*.3):0,avail=h-roof;
  const elevations=Array.isArray(spec.zones[0])?spec.zones:[spec.zones];
  const tops=elevations.map(zones=>zoneTops(zones,avail));
  if(spec.covered);
  else if(spec.mansard)m.at().flat(b[6].map(p=>offset(p,-1.5)),top,0x7f7a74,10,4);
  else m.at().flat(b[6],top,spec.roof??0xa9a49b,10,4.25);
  for(const e of spec.split?plan.walls.flatMap(e=>spec.split(e)||[e]):plan.walls){
    const {len}=e,blind=e.party>1.5?e.party+.4:-9;
    const mode=elevations.length>1&&spec.pick?spec.pick(e,b):0;
    const zones=elevations[mode],ends=tops[mode];
    m.at(e.x,base,e.z,e.angle);
    const level=(u,d=.3)=>{const [X,,Z]=m.point(u,0,d);return frontageGrade(w,b[0],X,Z)-base};
    const foot=Math.min(0,level(0),level(len/2),level(len))-.9;
    let y=0;
    for(let i=0;i<zones.length;i++){
      const zone=zones[i],y1=ends[i];
      const [tile,tint]=zone.wall,y0=i?y:foot;
      // An upper block starts at the roof of the block that carries it.
      if(spec.from&&y1<spec.from+.3){y=y1;continue}
      const shops=zone.type==='shop'&&(e.street<24||e.path<7||zone.always)&&e.party<1.5&&len>2.1;
      if(zone.draw&&blind<0)zone.draw(m,e,y1,level,foot);
      else if(len<1.35||blind>=y1||zone.type==='shop'&&!shops&&(len<4||blind>0)){
        face(m,0,len,y0,y1,tint,tile)
      }else if(shops)shopfront(m,e,zone,y,y1,level,foot,zone.frontEdges?zone.frontEdges.includes(e.index):e===plan.front||!!zone.always,b[0]);
      else if(zone.type==='deck'){
        // Extend only the bottom panel down the bank. Keep the deck and slot elevations.
        let footing=y0;
        if(!i)for(let j=0;j<=Math.ceil(len);j++)footing=Math.min(footing,level(Math.min(j,len),0)-.3);
        deck(m,e,zone,Math.max(y0,y-.6),y1,footing);
      }
      else{
        if(i===0)face(m,0,len,foot,0,shade(zone.plinth??tint,zone.plinth?1:.82),zone.plinth?CUT_STONE:tile);
        const glass=spec.corner?.[e.index]||[0,0];
        for(const [a,c] of [[0,glass[0]],[len-glass[1],len]])if(c>a&&i>0){
          m.panel((a+c)/2,(y+y1)/2,0,c-a,y1-y,spec.cornerGlass??0x7f98a3,IRON_SASH,Math.max(1,Math.round((c-a)/1.4)),Math.max(1,Math.round((y1-y)/1.6)))
        }
        // Casa Blanca's first floor meets the bank halfway along two walls.
        if(zone.bays)windows(m,e,b[0]===366245391&&!i?{...zone,grade:level}:zone,y,y1,blind,rand,i?glass[0]:0,i?len-glass[1]:len);
        else face(m,0,len,y,y1,tint,tile)
      }
      y=y1
    }
    if(lod<2)for(const s of spec.signs||[])if(s.edge===e.index&&!e.ring){
      const x=len*(s.x??.5);
      m.box(x,s.y,.16,s.w,s.h,.2,s.bg,ENAMEL);
      lettering(m,s.text,x,s.y,.275,s.w*.86,s.h*(s.size??.46),s.ink??0xfbf6ea)
    }
  }
  // Continuous belts at the zone boundaries follow the default elevation.
  if(lod<2)for(let i=0;i<elevations[0].length;i++){
    const z=elevations[0][i],y=tops[0][i];
    if(z.belt)course(m,b[6][0],base+y-(z.beltHeight||.32),base+y+.04,z.beltDepth||.13,z.belt,z.beltTile??CUT_STONE)
  }
  const c=spec.crown||{type:'coping',tint:0x8a857c};
  if(c.type==='none');
  else if(c.type==='cornice'){
    course(m,b[6][0],top-.62,top-.34,.2,shade(c.tint,.86),ENAMEL);
    course(m,b[6][0],top-.34,top+.2,c.d||.58,c.tint,ENAMEL);
    if(lod===0)for(const e of plan.walls)if(!e.ring&&e.len>2&&e.party<h-1){
      m.at(e.x,base,e.z,e.angle);
      m.panel(e.len/2,h-.52,.23,e.len,.34,shade(c.tint,.95),DENTIL,Math.round(e.len/.62))
    }
  }else if(c.type==='eave'){
    course(m,b[6][0],top-.02,top+.24,c.d||1,c.tint,ENAMEL,c.soffit||0)
  }else if(roof){
    mansard(m,b,plan,avail,top,spec.mansard);
    course(m,b[6][0],base+avail-.3,base+avail+.1,.36,spec.mansard.trim??0xa99a80,CUT_STONE)
  }else for(const p of b[6])course(m,p,top-(c.h||.34),top+.14,c.d||.09,c.tint,c.tile??ENAMEL);
  if(spec.deckRail&&lod<2){
    for(const e of plan.walls)if(!e.ring&&e.len>2&&e.party<h-1){
      m.at(e.x,base,e.z,e.angle);
      railing(m,.3,e.len-.3,h+.12,-.35,-.35,spec.deckRail,0x5a5f62)
    }
  }
  if(h>15&&!spec.mansard&&!spec.eave&&spec.plant!==null)penthouse(m,b,plan,top,spec.plant??0x85827c);
  spec.extra?.(m,b,plan,lod,w);
  m.at()
}
