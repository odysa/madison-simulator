import {nearbyTrees} from './tree-index.js';
import * as T from 'three';
import {shade,fixedLocal} from './mesh.js';
import {staticBatch} from './panel-batch.js';
import {nativeKernels} from './walk-bridge.js';
import {traceCurbs} from './curb-kernel.js';
import {clamp,dist,wayTo} from './geo.js';
import {SurfaceBridges} from './creek.js';
import {Railroad} from './railroad.js';
import {nearOverpass,upperLevel} from './overpasses.js';
import {crossingTreatment} from './crossings.js';
import {lanes,approaches} from './road-controls.js';
import {streetMaterial,finish} from './roadside-material.js';
import {gutterLitter,inlet} from './roadside-gutter.js';
import {isStateRoad,stateHalfWidth,stateCrossing} from './state-street.js';

// The pavement mask is a union of strokes with circular end caps. Trace
// that union locally so a curb can follow bends and turn around corners
// without ever continuing across the mouth of a joining street.
const size=32,step=.5,N=size/step,pad=3,stride=N+pad*2+1;
const field=new Float32Array(stride*stride);
const smooth=new Float32Array(stride*stride);
const irregular=(x,z)=>Math.sin(x*78.5+z*13.19)*.5+.5;
const mix=(a,b,k)=>a+(b-a)*k;

function crossStyle(name,p){
  const close=(x,z)=>Math.abs((p[0]+p.at(-2))*.5-x)<1.8&&Math.abs((p[1]+p.at(-1))*.5-z)<1.8;
  if(close(-51.1,226.4))return 'library';
  if(close(-48.7,69.2)||close(-48.3,38.9))return 'ladder';
  if(name==='East Campus Mall'&&close(76.9,415.2))return 'mall';
  return stateCrossing(p)||crossingTreatment(p);
}

function lines(w,x,z){
  const roads=[],access=[];
  for(const road of w.street.near(x+16,z+16,24)){
    const [k,width,material,name,p]=road;
    if(w.overhead.has(p))continue;
    // Include the concrete part of State in the curb union, without
    // adding ordinary traffic paint or extending into Library Mall.
    const state=isStateRoad(name,p);
    const main=k===1||k===2||state;
    const style=k===5?crossStyle(name,p):'';
    const r=state?stateHalfWidth:style==='library'?2.24:style==='mall'?5.45:width*.5;
    const edge=r+(main?7.25:3.5);
    // Exclude unpaved roads and erroneous widths in the source map.
    if(width>24||main&&material===4)continue;
    let run=0;
    for(let i=2;i<p.length;i+=2){
      const a=p[i-2],b=p[i-1],c=p[i],d=p[i+1],length=dist(a,b,c,d);
      if(length<.001)continue;
      const start=run;run+=length;
      if(Math.max(a,c)<x-edge||Math.min(a,c)>x+size+edge||
         Math.max(b,d)<z-edge||Math.min(b,d)>z+size+edge)continue;
      const u=(c-a)/length,v=(d-b)/length;
      const item={a,b,c,d,u,v,r,length,k,start,p,index:i,name,style};
      if(main&&!state)item.lanes=lanes(road,(a+c)*.5,(b+d)*.5);
      (main?roads:access).push(item);
    }
  }
  return {roads,access};
}
function project(t,x,z,extra=0){
  const a=x-t.a,b=z-t.b,s=clamp(a*t.u+b*t.v,-extra,t.length+extra);
  return Math.sqrt((a-t.u*s)**2+(b-t.v*s)**2)-t.r;
}
// The end of Babcock Drive is mapped as a convex asphalt polygon.
// Include the same outline in the curb field, including its shared
// samples on either side of every 32 m tile boundary.
function babcockCourt(world,x,z){
  if(x< -1056||x> -1024||z< -128||z> -96)return;
  for(const [kind,rings] of world.areasGrid.get(-1024,-90)){
    const p=rings[0];
    if(kind===2&&p.length===46&&p[0]===-1039.6&&p[1]===-98.9)return p
  }
}
function courtField(p,field,X,Z,step,stride){
  const edges=[];
  for(let j=p.length-2,i=0;i<p.length;j=i,i+=2){
    const a=p[j],b=p[j+1],u=p[i]-a,v=p[i+1]-b,d=Math.hypot(u,v);
    if(d>0)edges.push([a,b,v/d,-u/d])
  }
  for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
    const x=X+i*step,z=Z+j*step,index=j*stride+i;
    let dist=-Infinity;
    for(const edge of edges){
      dist=Math.max(dist,(x-edge[0])*edge[2]+(z-edge[1])*edge[3]);
      if(dist>=field[index])break
    }
    if(dist<field[index])field[index]=dist
  }
}
function trace(roads,x,z,court,access,behind,wasm){
  const X=x-pad*step,Z=z-pad*step;
  if(court){
    field.fill(5);
    courtField(court,field,X,Z,step,stride)
  }
  const result=traceCurbs(wasm,roads,access,behind,X,Z,court&&field);
  if(result)return result;
  if(!court)field.fill(5);
  for(const t of roads){
    const r=t.r+2.15;
    const left=Math.max(0,Math.floor((Math.min(t.a,t.c)-r-X)/step));
    const right=Math.min(stride-1,Math.ceil((Math.max(t.a,t.c)+r-X)/step));
    const top=Math.max(0,Math.floor((Math.min(t.b,t.d)-r-Z)/step));
    const bottom=Math.min(stride-1,Math.ceil((Math.max(t.b,t.d)+r-Z)/step));
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const index=j*stride+i;
      field[index]=Math.min(field[index],project(t,X+i*step,Z+j*step));
    }
  }
  // Round sharp inside corners slightly. All samples, including the
  // derivative at a tile boundary, are shared with the neighboring tile.
  const L=stride*2;
  for(let j=2;j<stride-2;j++)for(let i=2;i<stride-2;i++){
    const a=j*stride+i;
    smooth[a]=field[a]*.48+
      (field[a+2]+field[a-2]+field[a+L]+field[a-L])*.085+
      (field[a+L+2]+field[a+L-2]+field[a-L+2]+field[a-L-2])*.045;
  }
  const nodes=new Map();
  function point(key,offset){
    const id=key*2+(offset===1?0:1);
    if(nodes.has(id))return nodes.get(id);
    const f=smooth[key]/(smooth[key]-smooth[key+offset]);
    const i=key%stride+(offset===1?f:0),j=Math.floor(key/stride)+(offset===1?0:f);
    const change=h=>mix(smooth[key+h]-smooth[key-h],smooth[key+offset+h]-smooth[key+offset-h],f);
    const dx=change(1),dz=change(stride),s=Math.hypot(dx,dz)||1;
    const node={x:X+i*step,z:Z+j*step,nx:dx/s,nz:dz/s,links:[]};
    nodes.set(id,node);
    return node;
  }
  function link(a,b){a.links.push(b);b.links.push(a)}
  for(let j=pad;j<pad+N;j++)for(let i=pad;i<pad+N;i++){
    const a=j*stride+i,b=a+1,c=b+stride,d=a+stride;
    const A=smooth[a]<0,B=smooth[b]<0,C=smooth[c]<0,D=smooth[d]<0;
    if(A===B&&B===C&&C===D)continue;
    const top=A!==B&&point(a,1),right=B!==C&&point(b,stride);
    const bottom=C!==D&&point(d,1),left=D!==A&&point(a,stride);
    if(top&&right&&bottom&&left){link(top,right);link(bottom,left)}
    else link(top||right||bottom,left||bottom||right);
  }
  const chains=[];
  function walk(start){
    const chain=[start];
    let a=start;
    do {
      a.seen=true;
      const b=a.links.find(p=>!p.seen);
      if(!b)break;
      if(dist(a.x,a.z,b.x,b.z)>.00001)chain.push(b);
      a=b;
    }while(a!==start);
    if(a!==start&&a.links.includes(start)&&start.links.length===2)chain.push(start);
    if(chain.length>1)chains.push(chain);
  }
  for(const a of nodes.values())if(!a.seen&&a.links.length===1)walk(a);
  for(const a of nodes.values())if(!a.seen)walk(a);
  return chains;
}

// How far along the curb a bridge deck takes over from the ground.
function deckAhead(x,z,nx,nz,y){
  if(nearOverpass(x,z))for(let s=0;s<.66;s+=.03)for(const k of [-s,s]){
    const deck=upperLevel(x-nz*k,z+nx*k);
    if(deck!==null&&Math.abs(deck-y)<.5)return s;
  }
  return 2;
}
function grade(w,a,access){
  const {x,z,nx,nz}=a;
  let clearance=a.gap??2;
  if(a.gap===undefined)for(const t of access){
    if(w.behindCurb?.has(t.p))continue;
    // A sidewalk running parallel to the road keeps its curb. Crosswalks,
    // driveways, rail crossings and paths receive a flush apron.
    if(t.k!==3&&t.k!==5&&t.k!==7&&Math.abs(nx*t.u+nz*t.v)<.55)continue;
    clearance=Math.min(clearance,project(t,x,z,t.k===5?.92:.15));
  }
  a.y=w.altitude(x,z);
  // Slope down to a bridge deck over the last half meter.
  clearance=Math.min(clearance,deckAhead(x,z,nx,nz,a.y)*2.3-.2);
  const f=clamp((clearance-.16)/1.15);
  a.rise=f*f*(3-2*f);
}
function simplify(chain,fine){
  const result=[chain[0]];
  let a=chain[0];
  for(let i=1;i<chain.length-1;i++){
    const b=chain[i],c=chain[i+1];
    const d=dist(a.x,a.z,c.x,c.z);
    const t=d<.001?0:dist(a.x,a.z,b.x,b.z)/d;
    if(d<(fine?1.82:3.28)&&
      Math.abs(mix(a.rise,c.rise,t)-b.rise)<.042&&
      Math.abs(mix(a.y,c.y,t)-b.y)<(fine?.009:.042)&&
      dist(b.x,b.z,mix(a.x,c.x,t),mix(a.z,c.z,t))<(fine?.014:.05)&&
      a.nx*c.nx+a.nz*c.nz>.986)continue;
    result.push(b);a=b;
  }
  result.push(chain[chain.length-1]);
  return result;
}

// Colored aggregate, a silt-darkened drainage channel and the chamfered
// nose. Distances are relative to the asphalt edge, in metres.
const full=[
  [-.394,-.023],[-.37,.015],[-.049,.022],[-.008,.027],
  [.019,.119],[.047,.145],[.203,.142],[.296,-.033]
];
const simple=[full[0],full[2],full[4],full[6],full[7]];
const curbProfile=[-.394,-.37,-.049,-.008,.091,.128,.284,.472];
const farProfile=[-.394,-.049,.091,.284,.472];
const aggregate=[
  [0x524e47,0x6b655f],[0xdddcd8,0x978e82],[0x675e53,0x403c37],
  [0x948c80,0xe3ded4],[0xfffcf8,0xffffff],[0xfbf9f2,0xe2ded9],[0xd1cfc4,0x746957]
];
const distant=[aggregate[1],aggregate[3],aggregate[5],aggregate[6]];
function section(w,a,profile){
  const {x,z,nx,nz,rise}=a;
  return profile.map(([offset,h])=>{
    const X=x+nx*offset,Z=z+nz*offset;
    return [X,w.altitude(X,Z)+mix(-.014,h,rise),Z];
  });
}
function strip(m,a,b,A,B,run,length,fine,joint=false){
  const bands=fine?aggregate:distant,profile=fine?curbProfile:farProfile;
  const flip=a.nx*(b.z-a.z)-a.nz*(b.x-a.x)<0;
  const factor=.944+.068*irregular(a.x*.22,a.z*.34);
  const langdon=a.x> -39&&a.x<93&&a.z>121.1&&a.z<124.7&&a.nz<-.91;
  const median=a.x> -53.2&&a.x< -49.1&&a.z>428.4&&a.z<431.1;
  for(let i=0;i<bands.length;i++){
    const [c,d]=bands[i];
    const l=A[i],u=A[i+1],r=B[i],v=B[i+1];
    const begin=m.tile.length;
    const paint=(langdon||median)&&(fine?i>=3&&i<=5:i===2);
    const tile=joint?finish.joint:paint?finish.ochre:finish.curb;
    const k=joint?[.93,.887,.81]:shade(paint?0xe69831:c,factor);
    const end=joint?k:shade(paint?0xffc255:d,factor);
    const vertical=profile[i],height=profile[i+1];
    const dx=u[0]-l[0],dy=u[1]-l[1],dz=u[2]-l[2];
    const X=r[0]-l[0],Y=r[1]-l[1],Z=r[2]-l[2];
    let nx=Y*dz-Z*dy,ny=Z*dx-X*dz,nz=X*dy-Y*dx;
    const scale=(flip?-1:1)/(Math.hypot(nx,ny,nz)||1);
    const n=[nx*scale,ny*scale,nz*scale];
    const s=joint?0:run,t=joint?1:s+length;
    m.v(l,n,k,s,vertical,tile);m.v(r,n,k,t,vertical,tile);
    m.v(v,n,end,t,height,tile);m.v(u,n,end,s,height,tile);
    m.idx.push(begin,begin+1,begin+2,begin,begin+2,begin+3);
    if(fine&&i===3){
      // For the depth pass only the raised part casts a useful shadow.
      // Span the lip, cap and back in two strips, skipping flush details.
      const a=begin,b=begin+10,c=begin+14;
      m.shadow.push(a,a+1,b,a,b,b+1,b+1,b,c,b+1,c,c+1);
    }
  }
}

// Follow the ground under the small castings rather than laying a flat
// rectangle above the scene. This matters on Observatory Drive.
// Clip a paving panel to the triangles in the campus elevation model.
// A wide ground-level quad alone would float above dips or disappear into
// the hillside. Adjacent panels share world-space grain at their edges.
function clip(poly,u,v,b){
  if(!poly.length)return poly;
  const out=[];
  let a=poly.at(-1),da=u*a[0]+v*a[1]-b;
  for(const c of poly){
    const dc=u*c[0]+v*c[1]-b;
    if((da<0)!==(dc<0)){
      const f=da/(da-dc);
      out.push([mix(a[0],c[0],f),mix(a[1],c[1],f)]);
    }
    if(dc>=0)out.push(c);
    a=c;da=dc;
  }
  return out;
}
function drape(m,w,poly,h,c,tile=37,scale=1.94,frame=null){
  if(m.ink&&tile===37)tile=finish.ink;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const [x,z] of poly){
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,z);bottom=Math.max(bottom,z);
  }
  function face(points){
    if(points.length<3)return;
    const base=m.tile.length;
    for(const [x,z] of points){
      const uv=frame&&frame(x,z);
      m.v([x,w.altitude(x,z)+h,z],[0,1,0],c,uv?uv[0]:x/scale,uv?uv[1]:z/scale,tile);
    }
    for(let i=2;i<points.length;i++)m.idx.push(base,base+i-1,base+i);
  }
  for(let x=Math.floor(left*.5)*2;x<right;x+=2){
    const col=clip(clip(poly,1,0,x),-1,0,-x-2);
    if(col.length<3)continue;
    for(let z=Math.floor(top*.5)*2;z<bottom;z+=2){
      const cell=clip(clip(col,0,1,z),0,-1,-z-2);
      if(cell.length<3)continue;
      face(clip(cell,-1,-1,-x-z-2));
      face(clip(cell,1,1,x+z+2));
    }
  }
}
function patch(m,w,x,z,u,v,slant=0){
  const map=(s,t)=>{s+=t*slant;return [x+u*s-v*t,z+v*s+u*t]};
  const p=(s,t,h)=>{
    const [a,b]=map(s,t);
    return [a,w.altitude(a,b)+h,b];
  };
  function rect(l,r,a,b,h,color,tile=37){
    if(Math.max(r-l,b-a)>.61){
      drape(m,w,[map(l,b),map(r,b),map(r,a),map(l,a)],h,shade(color,1),tile);
      return;
    }
    if(m.ink&&tile===37)tile=finish.ink;
    m.quad(p(l,b,h),p(r,b,h),p(r,a,h),p(l,a,h),color,tile,(r-l)*.85,(b-a)*.85,
      x*.21+l*.85,z*.21-b*.85);
  }
  return {p,rect};
}
// A projected local rectangle preserves its material coordinates across
// every clipped ground triangle. Axes are along and across the street.
function plate(m,w,x,z,u,v,s,t,h,color,finish,normalized=false,unit=1){
  const at=(a,b)=>[x+u*a-v*b,z+v*a+u*b];
  const frame=(a,b)=>[
    ((a-x)*u+(b-z)*v)/(normalized?s:unit),
    ((b-z)*u-(a-x)*v)/(normalized?t:unit)
  ];
  drape(m,w,[at(-s,t),at(s,t),at(s,-t),at(-s,-t)],h,shade(color,1),finish,1,frame);
}

function apron(m,w,x,z,nx,nz,large){
  const {rect}=patch(m,w,x,z,nz,-nx);
  const hw=large?2.13:1.16;
  plate(m,w,x+.549*nx,z+.549*nz,nz,-nx,hw,.571,.017,0xf3efe7,finish.threshold,true);
  // Truncated domes, fixing bolts and the bevels of the two panels share
  // a single relief finish, saving hundreds of small triangles per ramp.
  const n=large?1.912:.962;
  rect(-n,n,.074,.721,.022,0x625148);
  for(const side of large?[-3,-1,1,3]:[-1,1]){
    const s=side*.475;
    const A=x+nz*s+nx*.3975,B=z-nx*s+nz*.3975;
    plate(m,w,A,B,nz,-nx,.47,.3125,.025,side===1?0xc46e53:0xc3684f,finish.dome);
  }
}
function crossings(m,w,chain,cross,placed){
  for(const t of cross){
    for(let i=1;i<chain.length;i++){
      const a=chain[i-1],b=chain[i];
      if(a.rise>.1||Math.abs(t.u*a.nx+t.v*a.nz)<.68)continue;
      const k=(a.x-t.a)*t.v-(a.z-t.b)*t.u;
      const l=(b.x-t.a)*t.v-(b.z-t.b)*t.u;
      if((k<0)===(l<0))continue;
      const f=k/(k-l),x=mix(a.x,b.x,f),z=mix(a.z,b.z,f);
      const s=(x-t.a)*t.u+(z-t.b)*t.v;
      if(s<-.92||s>t.length+.92||placed.some(p=>dist(x,z,p.x,p.z)<2.4))continue;
      const nx=mix(a.nx,b.nx,f),nz=mix(a.nz,b.nz,f),r=Math.hypot(nx,nz);
      if(r<.95)continue;
      apron(m,w,x,z,nx/r,nz/r,t.style==='library');
      placed.push({x,z});
    }
  }
}
// Do not place ironwork or a leaf pile across a sharp break in grade.
// The traced curb can bridge the corner of a steep terrain triangle or
// round an inside bend outside both original carriageway footprints.
function levelChannel(w,roads,A,B){
  if(Math.abs(A[2][1]-A[1][1]-.007)>.048||Math.abs(B[2][1]-B[1][1]-.007)>.048)return false;
  const a=A[1],b=B[2];
  const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5;
  const h=(a[1]+b[1])*.5-w.altitude(x,z);
  return h>.0005&&h<.039&&roads.some(t=>project(t,x,z)<-.112)
}

function curb(m,w,chain,fine,roads){
  const profile=fine?full:simple;
  let run=0,next=1.3+irregular(chain[0].x,chain[0].z)*2.9;
  let A=section(w,chain[0],profile);
  let best=0,drain=null;
  for(let i=1;i<chain.length;i++){
    const a=chain[i-1],b=chain[i];
    const length=dist(a.x,a.z,b.x,b.z),B=section(w,b,profile);
    if(length>.0001&&a.rise+b.rise>.014){
      let start=run;
      if(fine&&length>.28&&run+length>=next&&a.rise>.45&&b.rise>.45){
        // Saw-cut expansion joint with dark sealant through the gutter.
        const cut=A.map((s,i)=>s.map((v,j)=>mix(v,B[i][j],.023/length)));
        strip(m,a,b,A,cut,run,.023,true,true);
        A=cut;start+=.023;
        next=run+3.82+irregular(a.x,a.z)*.55;
      }
      strip(m,a,b,A,B,start,run+length-start,fine);
      if(fine&&a.rise===1&&b.rise===1&&a.nx*b.nx+a.nz*b.nz>.997&&levelChannel(w,roads,A,B)){
        const span=run+length-start;
        gutterLitter(m,A,B,span,m.trees);
        // Favor the low point of a long straight section. A new panel
        // needs room for the frame on both sides of the iron throat.
        const score=irregular(a.x,b.z)*.54+span*.128-.27*(a.y+b.y-chain[0].y*2);
        if(span>1.063&&score>best){
          best=score;
          drain={A,B,length:span,nx:a.nx,nz:a.nz,slotted:irregular(a.z,b.x)>.22};
        }
      }
    }
    A=B;run+=length;
  }
  if(drain&&run>11&&irregular(chain[0].x,chain[0].z)<run/49){
    inlet(m,drain);
    gutterLitter(m,drain.A,drain.B,drain.length,m.trees,true);
  }
}
function lid(m,w,x,z,u,v,unit=1,mapped=false){
  const variant=irregular(x,z);
  if(!mapped&&variant>.58){
    const length=.772+.63*irregular(x+18,z-.23);
    plate(m,w,x+.119*u,z+.119*v,u,v,length,.672,.009,
      variant>.87?0xd1ccd1:0xedeced,finish.mend,true);
  }
  // Leave some older covers turned a little in their collars.
  const a=variant*1.421;
  plate(m,w,x,z,Math.cos(a),Math.sin(a),.433*unit,.433*unit,.017,0xd9d4ce,finish.lid,false,unit);
}

// Covers and the dark rectangular repair on the north approach, estimated
// from UW–Madison's Aug. 13, 2025 overhead photograph of the junction.
// Align the four crossing bands and use offsets from the two curb faces.
const parkCovers=[
  [-.4,418.89,1],[8.39,410.52,.78],
  [-48.67,406.45,.69],[-48.58,417.84,.74],
  [-58.68,418.11,.74],[-60.47,417.39,.692],
  [-76.95,416.32,1.016],[-91.57,414.31,.946],
  [-93.94,414.27,.973],[-95,405.46,.735]
];
function foundry(m,w,x,z,inside){
  if(x>=-128&&x<32&&z>=352&&z<448){
    for(const [a,b,r] of parkCovers)if(inside(a,b))lid(m,w,a,b,1,0,r,true);
    if(inside(-46.6,393.5)){
      plate(m,w,-46.6,393.5,.089,.996,1.316,.932,.009,0xa19ea3,finish.mend,true);
    }
    if(inside(-48.62,431.03)){
      // Flush combination catch basin immediately behind the stop bar.
      plate(m,w,-48.62,431.03,.9999,-.014,.471,.492,.009,0xaeaead,finish.mend,true);
      plate(m,w,-48.62,431.03,.9999,-.014,.385,.388,.019,0xe6e7e8,finish.square);
    }
  }
  // Small patches near older service entries. A flat overlay leaves
  // lane markings, curb ramps and tire contact at their original grade.
  for(const [a,b,u,v,s,t,c] of [
    [96.32,126.83,.9998,.02,.623,1.471,0xc7c3c2],
    [133.68,131.51,.9997,.026,1.174,.541,0xe1dfdf],
    [-51.81,118.74,-.015,1,1.118,.594,0xe0d8d1],
    [-51.52,181.61,-.016,1,.513,2.014,0xd0cccb]
  ])if(inside(a,b))plate(m,w,a,b,u,v,s,t,.009,c,finish.mend,true);
}
function pavement(t,a,b,left,right){
  function edge(s,r){
    let x=t.a+t.u*s,z=t.b+t.v*s;
    let u=t.u,v=t.v;
    let dx=0,dz=0;
    const i=t.index,p=t.p;
    if(s<.0001&&i>2){dx=t.a-p[i-4];dz=t.b-p[i-3]}
    if(s>t.length-.0001&&i+2<p.length){dx=p[i+2]-t.c;dz=p[i+3]-t.d}
    const d=Math.hypot(dx,dz);
    if(d>.001){
      dx/=d;dz/=d;
      const dot=u*dx+v*dz;
      if(dot>.47){u=(u+dx)/(1+dot);v=(v+dz)/(1+dot)}
    }
    return [x-v*r,z+u*r];
  }
  return [edge(a,right),edge(b,right),edge(b,left),edge(a,left)];
}
// Divide a stroke at tile boundaries, then at every transition between an
// intersection and open roadway. The stripe pattern stays continuous.
function intervals(x,z,t,signed,emit){
  let a=0,b=t.length;
  for(const [p,d] of [[t.a-x,t.u],[t.b-z,t.v]]){
    if(Math.abs(d)<.00001){if(p<0||p>=size)return}
    else{
      a=Math.max(a,(d>0?-p:size-p)/d);
      b=Math.min(b,(d>0?size-p:-p)/d);
    }
  }
  if(b-a<.001)return;
  const inside=s=>signed(t.a+t.u*s,t.b+t.v*s);
  let start=a,flag=inside(a);
  for(let j=a;j<b;j+=.64){
    let l=j,r=Math.min(j+.64,b);
    const next=inside(r);
    if(next===flag)continue;
    for(let n=0;n<6;n++){
      const s=(l+r)*.5;
      if(inside(s)===flag)l=s;else r=s;
    }
    if(r-start>.001)emit(start,r,flag);
    start=r;flag=next;
  }
  if(b-start>.001)emit(start,b,flag);
}
const ivory=0xf7f6ef;
function arrows(m,w,x,z,u,v,shared=false){
  const {p}=patch(m,w,x,z,u,v);
  const pen=shade(ivory,1.21);
  // A local marking on the grade. Cap each straight paint stroke with
  // a half-width overlap so the elbow stays closed over uneven pavement.
  function stroke(a,b,c,d,width){
    const delta=width*.5/(Math.hypot(c-a,d-b)||1),s=(c-a)*delta,t=(d-b)*delta;
    const h=.024;
    m.quad(p(a-t-s,b+s-t,h),p(c-t+s,d+s+t,h),p(c+t+s,d-s+t,h),p(a+t-s,b-s-t,h),
      pen,finish.ink,.32,.13,a,b,[0,1,0]);
  }
  function ring(s,t,width,length,thick,count){
    const at=(angle,r)=>p(s+length*Math.cos(angle)*r,t+width*Math.sin(angle)*r,.025);
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count,b=2*Math.PI*(i+1)/count;
      m.quad(at(a,1),at(b,1),at(b,thick),at(a,thick),pen,finish.ink,.12,.12,s,t,[0,1,0]);
    }
  }
  // Side view of a cyclist and both wheels, longitudinally stretched
  // for the foreshortened view from a rider's eye.
  ring(-.47,-.296,.204,.33,.68,12);ring(-.47,.296,.204,.33,.68,12);
  stroke(-.47,-.296,-.037,-.238,.057);
  stroke(-.43,.285,-.19,.104,.061);
  stroke(-.39,-.239,-.29,.028,.058);
  stroke(.001,-.232,.048,-.139,.059);
  stroke(.197,-.074,-.019,-.199,.077);
  stroke(.174,-.072,-.092,.132,.149);
  stroke(-.131,.124,-.251,-.019,.108);
  stroke(-.26,-.015,-.592,.049,.084);
  ring(.408,-.179,.101,.161,0,9);
  if(shared){
    for(const s of [.91,1.38]){
      stroke(s,-.441,s+.29,0,.116);stroke(s+.29,0,s,.441,.116);
    }
  }else{
    stroke(.976,0,1.634,0,.142);
    stroke(1.528,0,1.99,0,.142);
    stroke(1.529,-.325,2.02,0,.124);stroke(2.02,0,1.529,.325,.124);
  }
}

// Condensed pavement lettering vectorized as strokes. It stays on the
// ground triangles with the bus lane even across the slight crown.
const glyphs={
  B:[[0,0,0,1,.66,1,1,.91,1,.59,.69,.5,0,.5],[.69,.5,1,.4,1,.09,.68,0,0,0]],
  U:[[0,1,0,.09,.3,0,.7,0,1,.09,1,1]],
  S:[[1,.84,1,.94,.8,1,.2,1,0,.94,0,.62,1,.39,1,.07,.81,0,.19,0,0,.07,0,.17]],
  O:[[0,.08,0,.92,.24,1,.76,1,1,.92,1,.08,.76,0,.24,0,0,.08]],
  N:[[0,0,0,1,1,0,1,1]],L:[[0,1,0,0,1,0]],
  Y:[[0,1,.5,.54,1,1],[.5,.54,.5,0]]
};
function stencil(m,w,x,z,u,v,word){
  const width=word.length===4?.307:.388,advance=width+.193;
  const world=(s,t)=>[x+u*s-v*t,z+v*s+u*t];
  for(let i=0;i<word.length;i++){
    const offset=(i-word.length*.5)*advance+.096;
    const at=(a,b)=>world((b-.5)*2.26,offset+a*width);
    for(const path of glyphs[word[i]])for(let j=2;j<path.length;j+=2){
      const a=path[j-2],b=path[j-1],c=path[j],d=path[j+1];
      const l=Math.hypot(c-a,d-b),dx=(c-a)/l,dz=(d-b)/l;
      const q=(x,y,k,t)=>at(x+(dx*k-dz*t)*.046/width,y+(dz*k+dx*t)*.047);
      const poly=[q(a,b,-.46,1),q(c,d,.46,1),q(c,d,.46,-1),q(a,b,-.46,-1)];
      drape(m,w,poly,.024,shade(ivory,1.276),37,.78);
    }
  }
}
// North Park has dedicated turning lanes on each side of University.
// Draw a US turn arrow with its shaft displaced from the lane center,
// the wide tip in the turn direction and a swept heel at the elbow.
// Split the stencil along the actual slope, as for the bordering stripes.
function turnArrow(m,w,x,z,u,v,turn){
  const at=(s,t)=>[x+u*s-v*turn*t,z+v*s+u*turn*t];
  const ink=shade(ivory,1.166);
  const fill=(...points)=>drape(m,w,points,.018,ink,finish.ink);
  fill(at(-1.75,-.398),at(.12,-.398),at(.12,-.641),at(-1.75,-.641));
  const elbow=(j,r)=>{
    const a=j*Math.PI/10;
    return at(.12+Math.sin(a)*r,.011-Math.cos(a)*r)
  };
  for(let j=0;j<5;j++){
    fill(elbow(j,.409),elbow(j,.652),elbow(j+1,.652),elbow(j+1,.409))
  }
  const tip=at(.65,.993);
  fill(at(.772,.011),at(1.664,-.047),tip);
  fill(at(.529,.011),at(.772,.011),tip);
  fill(at(-.393,-.047),at(.529,.011),tip);
}

// The Park Street intersection includes a westbound bus lane, a bicycle
// pocket between turning lanes and an eastbound protected cycle track.
function parkJunction(m,w,x,z){
  if(x>60||x< -128||z<352||z>448)return;
  const owns=(a,b)=>a>=x&&a<x+size&&b>=z&&b<z+size;
  const green=0x56b377;
  if(owns(-75,407)){
    const u=-.999807,v=-.019668;
    const {rect}=patch(m,w,-75,406.68,u,v);
    rect(-8.04,8.04,-1.261,1.261,.017,0xde392c);
    rect(-6.62,5.1,-2.859,-1.522,.017,green);
    stencil(m,w,-72.74,406.73,u,v,'BUS');
    stencil(m,w,-77.72,406.62,u,v,'ONLY');
    arrows(m,w,-73.93,408.83,u,v);
  }
  // Reference UW overhead from Aug 2025. The southbound turn bay is
  // on the far side of the green bike pocket (OSM way 102199572).
  if(owns(-56.47,394.7))turnArrow(m,w,-56.47,394.7,.091,.99585,1);
  // Northbound drivers in the left lane turn west onto University.
  // Keep the front arrow beyond the catch basin and stop line.
  if(owns(-47.75,435.1))turnArrow(m,w,-47.75,435.1,.01995,-.9998,-1);
  if(owns(-48.06,450.7))turnArrow(m,w,-48.06,450.7,.01995,-.9998,-1);
  if(owns(-48.15,455.18))stencil(m,w,-48.15,455.18,.01995,-.9998,'ONLY');
  if(owns(-51,423)){
    const {rect}=patch(m,w,-51.07,423.31,.99974,.0224);
    rect(-11.48,11.47,-1.07,1.07,.017,0x8ec959);
    rect(-11.48,11.47,-1.14,-1.035,.021,0xffffff);
    rect(-11.48,11.47,1.035,1.14,.021,0xffffff);
    arrows(m,w,-59.47,423.12,.99974,.0224);
  }
  if(owns(-55,392)){
    const s=.091,v=.99585;
    const {rect}=patch(m,w,-54.99,391.43,s,v);
    rect(-5.67,6.69,-.622,.622,.017,green);
    arrows(m,w,-54.93,392.34,s,v);
  }
  for(let a=-8;a<53;a+=2.74){
    const b=409.35+(a+51.2)*.025;
    if(owns(a,b))patch(m,w,a,b,-.99969,-.02498).rect(-.323,.323,-.681,.681,.017,0x93c968);
  }
}

// Flanking the wide Library Mall crossing are narrow planted beds. Trace
// the mapped outlines with a low, chamfered limestone retaining edge.
function libraryBeds(m,w,x,z){
  if(x!==-64||z<192||z>256)return;
  const edge=p=>p[0]>-59&&p[0]<-57&&p[1]>222&&p[1]<231;
  for(const p of w.gardensGrid.get(-57,226)){
    if(!edge(p))continue;
    let area=0;
    for(let j=p.length-2,i=0;i<p.length;j=i,i+=2)area+=p[j]*p[i+1]-p[i]*p[j+1];
    for(let j=p.length-2,i=0;i<p.length;j=i,i+=2){
      const a=p[j],b=p[j+1],dx=p[i]-a,dz=p[i+1]-b;
      const length=Math.hypot(dx,dz);
      if(length<.05)continue;
      const nx=dz/length*Math.sign(area),nz=-dx/length*Math.sign(area);
      const count=Math.ceil(length/1.79);
      for(let k=0;k<count;k++){
        if(b+dz*(k+.5)/count<z||b+dz*(k+.5)/count>=z+size)continue;
        const local=(s,t,h)=>{
          const X=a+s*dx+nx*t,Z=b+s*dz+nz*t;
          return [X,w.altitude(X,Z)+h,Z];
        };
        const c=k/count,d=(k+1)/count,L=length/count;
        const panel=(r,h,l,g,tint,normal)=>{
          m.quad(local(c,r,h),local(d,r,h),local(d,l,g),local(c,l,g),tint,37,L*.73,Math.hypot(h-g,r-l)*.73,
            a*.83+k,b*.74,normal);
        };
        panel(.068,-.036,.068,.317,0xdad0bf,[nx,0,nz]);
        panel(.068,.317,.044,.343,0xfff8e8,[nx*.707,.707,nz*.707]);
        panel(.044,.343,-.104,.343,0xfbf2e4,[0,1,0]);
        panel(-.104,.343,-.104,-.024,0xb7a58d,[-nx,0,-nz]);
      }
    }
  }
}

// Marking coordinates stay continuous along each stroke. Abrasion and
// oblique chips belong to the paint surface instead of raised triangles.
function stripeBand(m,w,t,a,b,offset,width,h,ink){
  const frame=(x,z)=>{
    const u=x-t.a,v=z-t.b;
    return [u*t.u+v*t.v,(v*t.u-u*t.v-offset)*2/width]
  };
  drape(m,w,pavement(t,a,b,offset-width*.5,offset+width*.5),h,ink,finish.stripe,1,frame);
}

const roadTint=[.962,.982,.994];
function markings(m,w,x,z,roads,cross,bars){
  for(const t of roads){
    if(!t.lanes||t.r<=3||t.k!==1&&!t.lanes.bicycle)continue;
    const {paired,cycle,shared,bus,count,split}=t.lanes;
    const joins=roads.filter(s=>s!==t&&Math.abs(s.u*t.u+s.v*t.v)<.85);
    const white=shade(ivory,1.185+.082*irregular(t.a,t.b));
    const yellow=shade(0xfebc53,1.199+.057*irregular(t.a,t.b));
    const stripe=(a,b,o,width,ink=white)=>{
      stripeBand(m,w,t,a,b,o,width,.012,ink);
    };
    function dashed(a,b,o,width,ink,repeat=11.6,length=3.07){
      for(let j=repeat*Math.floor((t.start+a)/repeat)-t.start;j<b;j+=repeat){
        const c=Math.max(j,a),d=Math.min(j+length,b);
        if(d-c>.016)stripe(c,d,o,width,ink);
      }
    }
    const occupied=(a,b)=>joins.some(s=>project(s,a,b)<5.76)||
      cross.some(s=>s.style!=='no'&&project(s,a,b)<.565);
    intervals(x,z,t,occupied,(a,b,skip)=>{
      if(!paired&&t.k===1)drape(m,w,pavement(t,a,b,-.32,.32),.005,roadTint,3,3.62);
      if(skip)return;
      // On the north approach to University the bicycle lane separates
      // two through lanes and a right turn. The centerline shifts over.
      const mid=split?2.44:0;
      if(!paired&&t.k===1){
        if(t.name==='Langdon Street')dashed(a,b,0,.133,yellow,11.96,3.16);
        else for(const j of [-1,1])stripe(a,b,mid+j*.089,.103,yellow);
      }
      if(cycle&&!shared){
        if(bus){
          for(const j of [-1,1])stripe(a,b,cycle+j*.739,.123);
          // A narrow red stripe borders the bus lane either side of the
          // painted BUS ONLY pocket. Keep both bike lane lines in place.
          if(t.u<-.994&&t.r>6){
            for(const [lo,hi] of [[-145,-83.2],[-35,71]]){
              const start=Math.max(a,(hi-t.a)/t.u),end=Math.min(b,(lo-t.a)/t.u);
              if(end-start>.043)stripe(start,end,cycle+.893,.163,shade(0xc43130,1.016))
            }
          }
        }else{
          const edge=t.r-Math.min(1.66,t.r*.39);
          stripe(a,b,edge,.123);
          if(!paired){
            if(split){
              stripe(a,b,-2.57,.12);stripe(a,b,-3.95,.12);
            }else stripe(a,b,-edge,.123);
          }
        }
      }
      const margin=cycle&&!shared?Math.min(1.66,t.r*.39):.33;
      if(paired){
        const inside=bus?count-1:count;
        const left=-t.r+.33,right=bus?cycle-.739:t.r-margin;
        for(let i=1;i<inside;i++)dashed(a,b,mix(left,right,i/inside),.136,white);
      }else if(split)dashed(a,b,-.092,.137,white);
      else if(count===4)for(const j of [-1,1])dashed(a,b,j*(t.r-margin)*.5,.134,white);
    });
  }
  for(const t of cross){
    if(!roads.some(s=>project(s,t.a,t.b)<8||project(s,t.c,t.d)<8))continue;
    const ladder=t.style==='library'||t.style==='ladder';
    const half=ladder?t.r:t.r-.026;
    intervals(x,z,t,(a,b)=>roads.some(s=>project(s,a,b)<.04),(a,b,street)=>{
      const band=pavement(t,a,b,-half-.137,half+.137);
      if(!street){
        drape(m,w,band,.011,[.99,.994,1.025],finish.threshold);
        return;
      }
      if(t.style==='no')return;
      if(t.style==='mall'){
        drape(m,w,band,.014,shade(0xd75437,1.034),37,1.27);
        const seam=shade(0x813d2c,.92);
        for(const o of [-3.6,0,3.6])drape(m,w,pavement(t,a,b,o-.01,o+.01),.016,seam);
        return;
      }
      if(t.style!=='state-lines'&&t.style!=='state-zebra')drape(m,w,band,.008,roadTint,3,3.62);
      const lines=t.style==='lines'||t.style==='state-lines';
      if(ladder||lines)for(const j of [-1,1]){
        const offset=j*(half-.064);
        stripeBand(m,w,t,a,b,offset,.138,.016,shade(0xeeeae1,1.132));
      }
      if(lines)return;
      for(let i=Math.floor(t.start+a)-t.start;i<b;i++){
        const lo=Math.max(a,i+.016),hi=Math.min(b,i+.453);
        if(hi-lo<.006)continue;
        const white=shade(0xf2f4fb,1.112+.185*irregular(t.a+i,t.b));
        const frame=(x,z)=>[(z-t.b)*t.u-(x-t.a)*t.v,
          (2*((x-t.a)*t.u+(z-t.b)*t.v)-lo-hi)/(hi-lo)];
        drape(m,w,pavement(t,lo,hi,-half,half),.014,white,finish.stripe,1,frame);
      }
    });
  }
  for(const s of bars.get(x,z)){
    const {rect}=patch(m,w,s.x,s.z,s.u,s.v,s.slant);
    rect(-.207,.207,s.left,s.right,.017,0xffffff);
  }
}
function paint(m,w,x,z,roads,access){
  const inside=(a,b)=>a>=x&&a<x+size&&b>=z&&b<z+size;
  foundry(m,w,x,z,inside);
  for(const t of roads){
    if(!t.lanes||t.length<6)continue;
    const clear=(a,b,pad)=>!roads.some(s=>s.p!==t.p&&project(s,a,b)<pad)
      &&!access.some(s=>s.k===5&&project(s,a,b)<pad);
    const offset=t.r*.35;
    for(let j=27+Math.ceil((t.start-27)/91)*91-t.start;j<t.length;j+=91){
      const a=t.a+t.u*j-t.v*offset,b=t.b+t.v*j+t.u*offset;
      if(!inside(a,b)||!clear(a,b,1.5))continue;
      if(t.name==='University Avenue'&&a>=-108&&a<18)continue;
      lid(m,w,a,b,t.u,t.v);
    }
    const {paired,cycle,shared,bus,split}=t.lanes;
    if(!cycle)continue;
    for(const side of paired?[1]:[-1,1]){
      const phase=side===1?19.2:27.4;
      for(let j=phase+Math.ceil((t.start-phase)/76)*76-t.start;j<t.length;j+=76){
        if(j<2.06||j>t.length-2.06)continue;
        const center=side===-1&&split?-3.26:side*cycle;
        const a=t.a+t.u*j-t.v*center,b=t.b+t.v*j+t.u*center;
        if(!inside(a,b)||!clear(a,b,5.1))continue;
        if(bus&&a> -96&&a< -53||split&&b>371)continue;
        arrows(m,w,a,b,t.u*side,t.v*side,shared);
      }
    }
  }
}

// The short staircase at the foot of Bascom Hill. Follow the measured
// slope with fifteen treads, with the existing terrain serving as the
// smooth walking surface. The path through the northern bay stays clear.
const first=60.524,run=.367,risers=15,last=first+risers*run;
const stairCenter=s=>226.2594-(s-first)*.025;
const rails=[-2.39,.366,2.39];
const cheeks=[
  [-60.54,223.56,-64.8,223.4,-67.2,223.3],
  [-60.54,229.18,-64.8,229.1,-67.4,229]
];
function wallLines(w){
  const result=cheeks.slice();
  for(const [type,p] of w.wallsGrid.get(-65,226)){
    if(type===0&&p.length===10&&dist(p[0],p[1],-61.2,226)<7.1)result.push(p.slice(0,-2));
  }
  return result;
}
const stairsReady=new WeakSet();
function stairBarriers(w){
  if(stairsReady.has(w))return;
  stairsReady.add(w);
  // Register collisions once per world, independently of render chunks.
  const mark=(a,b,c,d,r)=>{
    const count=Math.ceil(dist(a,b,c,d)/.23);
    for(let j=0;j<=count;j++)w.circle(mix(a,c,j/count),mix(b,d,j/count),r,'railing',{height:1});
  };
  for(const v of rails)mark(-first,stairCenter(first)+v,-last,stairCenter(last)+v,.079);
  for(const p of wallLines(w))for(let j=2;j<p.length;j+=2)mark(p[j-2],p[j-1],p[j],p[j+1],.208);
}
function lowerBascom(m,w){
  const shadowStart=m.idx.length;
  // Terminate each lip a little above the surveyed cross slope. Treads
  // have a light bullnose and four slabs with separate vertical joints.
  const top=(s,t)=>w.altitude(-s,stairCenter(s)+t)+.027;
  const pos=(s,t,H)=>[-s,H,stairCenter(s)+t];
  const half=2.64;
  for(let i=0;i<risers;i++){
    const a=first+i*run,b=a+run;
    for(let j=0;j<4;j++){
      const t=(j-2)*half*.5,u=t+half*.5;
      const p=(s,v,h=0)=>pos(s,v,top(b,v)+h);
      const base=shade(0xf3eee5,.954+.057*irregular(i,j));
      m.quad(p(a+.018,t),p(b,t),p(b,u),p(a+.018,u),base,37,.246,.853,i*.246,t,[0,1,0]);
      m.quad(p(a,t,-.016),p(a+.018,t),p(a+.018,u),p(a,u,-.016),
        0xfff7ec,37,.022,.853,i*.246,t,[.66,.75,0]);
      const foot=v=>pos(a,v,top(a,v)-(i?.003:.2));
      m.quad(foot(t),p(a,t,-.016),p(a,u,-.016),foot(u),shade(base,.83),37,.117,.853,i*.117,t,[1,0,0]);
      if(j){
        m.quad(p(a+.018,t-.006,.002),p(b,t-.006,.002),p(b,t+.006,.002),p(a+.018,t+.006,.002),
          0x8b8175,37,.26,.02,i*.2,t,[0,1,0]);
      }
    }
  }
  const iron=0x252c31;
  for(const t of rails){
    const rod=(a,b,r=.025)=>m.tube(a,b,r,r,iron,7);
    let prior;
    for(const j of [0,5,10,14]){
      const s=first+run*(j+.43);
      const y=top(first+run*(j+1),t);
      const z=stairCenter(s)+t;
      m.box(-s,y+.011,z,.264,.022,.108,0x443c33);
      for(const dir of [-1,1])m.box(-s+.088*dir,y+.514,z,.041,1.029,.042,iron);
      const at=[-s,y+.923,z];
      if(prior)rod(prior,at);
      if(j===0||j===14){
        const ext=j===0?.27:-.27;
        const end=[-s+ext,at[1],z];
        rod(at,end);rod(end,[-s+ext,at[1]-.067,z],.021);
        rod([-s+ext,at[1]-.067,z],[-s,at[1]-.067,z],.019);
      }
      prior=at;
    }
  }
  // The posts and step noses cast shadows even from the opposite curb.
  for(let i=shadowStart;i<m.idx.length;i++)m.shadow.push(m.idx[i]);
  for(const line of wallLines(w))stairWall(m,w,line);
}
function stairWall(m,w,p){
  for(let i=2;i<p.length;i+=2){
    const a=p[i-2],b=p[i-1],dx=p[i]-a,dz=p[i+1]-b;
    const length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length;
    const count=Math.ceil(length/1.18);
    for(let j=0;j<count;j++){
      const span=length/count;
      const cap=s=>w.altitude(a+dx*s,b+dz*s)+.464;
      const lo=j/count,hi=(j+1)/count;
      const point=(s,t,h)=>[a+dx*s+nx*t,cap(s)+h,b+dz*s+nz*t];
      const c=shade(0xe6c59b,.931+.075*irregular(a,j));
      for(const side of [-1,1]){
        const wall=(r,h,g,color,tile)=>{
          const n=[nx*side,0,nz*side];
          m.quad(point(lo,r*side,h),point(hi,r*side,h),point(hi,r*side,g),point(lo,r*side,g),
            color,tile,span*.752,(g-h)*.752,a*.24,b*.24,n);
        };
        wall(.188,-.893,-.118,c,46);
        wall(.195,-.14,-.11,0x87735c,37);
        wall(.227,-.111,0,0xfff3df,37);
      }
      m.quad(point(lo,-.227,0),point(hi,-.227,0),point(hi,.227,0),point(lo,.227,0),
        0xfff7e9,37,span*.752,.34,a,b,[0,1,0]);
      for(const s of [lo,hi]){
        const sign=s===lo?-1:1,n=[dx*sign/length,0,dz*sign/length];
        for(const [width,c1,c2,col] of [[.227,-.114,0,0xfff3df],[.188,-.864,-.108,c]]){
          m.quad(point(s,-width,c1),point(s,width,c1),point(s,width,c2),point(s,-width,c2),
            col,37,width*1.5,(c2-c1)*.75,0,0,n);
        }
      }
    }
  }
}

export function buildRoadside(w,light,x,z,fine,bars,street,wasm=nativeKernels('curbs')){
  const {roads,access}=lines(w,x,z);
  const court=babcockCourt(w,x,z);
  if(!roads.length&&!court)return null;
  const chains=trace(roads,x,z,court,access,w.behindCurb,wasm);
  const cross=access.filter(t=>t.k===5&&dist(t.p[0],t.p[1],t.p.at(-2),t.p.at(-1))>3.55);
  const m=staticBatch(wasm),placed=[];
  m.shadow=[];m.ink=true;
  if(fine){
    m.trees=[];
    for(const t of nearbyTrees(w,x+16,z+16,33,32,0,true)){
      if(!t[3]&&Math.abs(t[0]-x-16)<32&&Math.abs(t[1]-z-16)<32)m.trees.push(t)
    }
  }
  markings(m,w,x,z,roads,cross,bars);
  parkJunction(m,w,x,z);
  m.ink=false;
  libraryBeds(m,w,x,z);
  if(x===-64&&z===224)lowerBascom(m,w);
  for(const chain of chains){
    for(const a of chain)grade(w,a,access);
    if(fine)crossings(m,w,chain,cross,placed);
    curb(m,w,simplify(chain,fine),fine,roads);
  }
  if(fine)paint(m,w,x,z,roads,access);
  if(!m.idx.length)return null;
  const mesh=(m.finish?.()??m).mesh(street,false);
  mesh.name='Madison curbs and streetwork';
  if(m.shadow.length){
    const g=new T.BufferGeometry();
    g.setAttribute('position',mesh.geometry.attributes.position);
    g.setIndex(m.shadow);
    g.boundingSphere=mesh.geometry.boundingSphere;
    const depth=new T.Mesh(g,light.depth||light.solid);
    depth.layers.set(1);
    mesh.add(depth);
  }
  return mesh;
}

export class Roadside {
  constructor(scene,world,light){
    this.group=fixedLocal(new T.Group());
    this.group.name='Roadside';
    scene.add(this.group);
    this.bridges=new SurfaceBridges(scene,light.solid,world);
    this.rails=new Railroad(scene,world,light);
    this.world=world;
    this.bars=approaches(world);
    stairBarriers(world);
    this.light=light;
    this.street=streetMaterial(light);
    this.active=new Map();
    this.jobs=[];
    this.x=Infinity;this.z=Infinity;
  }
  schedule(x,z,q,[u,v]){
    const near=[20,32,43][q],far=[52,70,88][q];
    const needed=new Set();
    this.jobs.length=0;
    for(let i=Math.floor((x+Math.min(0,u)-far)/size);i<=Math.floor((x+Math.max(0,u)+far)/size);i++)
      for(let j=Math.floor((z+Math.min(0,v)-far)/size);j<=Math.floor((z+Math.max(0,v)+far)/size);j++){
        const a=i*size,b=j*size;
        const d=dist(x,z,clamp(x,a,a+size),clamp(z,b,b+size));
        if(wayTo(x,z,[u,v],a,b,size)>far)continue;
        const key=i+','+j,old=this.active.get(key);
        const fine=d<near+(old?.fine?4:0);
        needed.add(key);
        if(!old||old.fine!==fine)this.jobs.push({x:a,z:b,key,d,fine});
      }
    let changed=this.bridges.update(x,z,q);
    if(this.rails.update(x,z,q,[u,v]))changed=true;
    for(const [key,old] of this.active)if(!needed.has(key)){
      if(old.mesh)changed=true;
      this.remove(key,old);
    }
    this.jobs.sort((a,b)=>a.d-b.d);
    this.x=x;this.z=z;this.q=q;
    return changed;
  }
  remove(key,old){
    if(old.mesh){
      old.mesh.removeFromParent();
      old.mesh.traverse(node=>node.geometry.dispose());
    }
    this.active.delete(key);
  }
  // lead is how far ahead a fast rider needs curbs already, as [x,z].
  update(x,z,q=1,lead=[0,0]){
    const distance=dist(x,z,this.x,this.z),jump=distance>18+Math.hypot(...lead);
    let changed=distance>7||q!==this.q?this.schedule(x,z,q,lead):false;
    if(!this.jobs.length)return changed;
    const start=performance.now();
    do{
      const {x:a,z:b,key,fine}=this.jobs.shift();
      const old=this.active.get(key);
      if(old)this.remove(key,old);
      const mesh=buildRoadside(this.world,this.light,a,b,fine,this.bars,this.street);
      if(mesh)this.group.add(fixedLocal(mesh));
      this.active.set(key,{mesh,fine});
      if(mesh||old?.mesh)changed=true;
    }while(this.jobs.length&&(jump||performance.now()-start<1.8));
    return changed;
  }
}
