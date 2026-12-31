// Offline, deterministic cosine-weighted ambient occlusion on the same
// geometry used by the game. No renderer, readback or external inputs.
// node scripts/snack-occlusion.mjs
import {gzipSync} from 'node:zlib';
import {writeFileSync,mkdirSync} from 'node:fs';
import * as T from 'three';
import {PRODUCTS} from '../src/dining.js';
import {Part,Surface} from '../src/snack-geometry.js';
import {snackFor} from '../src/snack-menu.js';
import {serving} from '../src/snack-model.js';
import {SnackRig} from '../src/snack-rig.js';
import {keyForContact} from '../src/snack-contact.js';

const {min,max,sqrt,cos,sin,abs}=Math;
const count=64,range=27;
const V=T.Vector3;
function plate(order){
  const rig=new SnackRig(),view=new T.PerspectiveCamera();
  view.aspect=16/9;
  rig.select(order.info,order.spec,order.info.portions);
  rig.pose(view,null,{photo:true});
  const {position,normal,tile}=order.opaque.attributes;
  const {index}=order.opaque,points=[];
  for(let j=0;j<position.count;j++){
    const raw=tile.getX(j);
    const id=raw%64,part=Math.floor(raw/64)%8,gate=Math.floor(raw/512);
    // Only pieces with a fixed relative pose can cast on one another.
    // Tilting drinks, soup and the moving sleeves use runtime lighting.
    if(part===Part.float||part===Part.broth||id===Surface.ale||id===Surface.drink||
        id===10||id===11){points.push(null);continue}
    const left=part===Part.side||part===Part.left;
    const pose=rig.poses[part===Part.mouthful?0:part];
    const p=new V().fromBufferAttribute(position,j).applyMatrix4(pose).multiplyScalar(1000);
    const n=new V().fromBufferAttribute(normal,j).transformDirection(pose);
    points.push({p,n,id,part,gate,left})
  }
  const faces=[[],[]];
  for(let j=0;j<index.count;j+=3){
    const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2);
    if(!points[a])continue;
    const {p,gate,left,part}=points[a],q=points[b].p,r=points[c].p;
    const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
    const ex=r.x-p.x,ey=r.y-p.y,ez=r.z-p.z;
    const low=[min(p.x,q.x,r.x),min(p.y,q.y,r.y),min(p.z,q.z,r.z)];
    const high=[max(p.x,q.x,r.x),max(p.y,q.y,r.y),max(p.z,q.z,r.z)];
    const mid=[p.x+q.x+r.x,p.y+q.y+r.y,p.z+q.z+r.z];
    faces[Number(left)].push({a,b,c,x:p.x,y:p.y,z:p.z,dx,dy,dz,ex,ey,ez,gate,part,low,high,mid})
  }
  return {points,trees:faces.map(build)}
}

function build(faces){
  const nodes=[];
  function split(lo,hi){
    const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];
    for(let j=lo;j<hi;j++){
      const f=faces[j];
      for(let k=0;k<3;k++){a[k]=min(a[k],f.low[k]);b[k]=max(b[k],f.high[k])}
    }
    const node={x:a[0],y:a[1],z:a[2],u:b[0],v:b[1],w:b[2],lo,hi,next:0};
    nodes.push(node);
    if(hi-lo>8){
      let axis=0;
      for(let k=1;k<3;k++)if(b[k]-a[k]>b[axis]-a[axis])axis=k;
      const ordered=faces.slice(lo,hi).sort((i,j)=>i.mid[axis]-j.mid[axis]);
      for(let j=0;j<ordered.length;j++)faces[lo+j]=ordered[j];
      const mid=(lo+hi)>>1;
      node.hi=lo;
      split(lo,mid);split(mid,hi)
    }
    node.next=nodes.length
  }
  if(faces.length)split(0,faces.length);
  return {nodes,faces}
}

// Flattened slab walk. Ignore the vertex's own faces and every piece
// that is gone before the vertex is. A missing fry cannot leave a dark
// imprint in the paper after it has been picked up.
function distance({nodes,faces},i,portion,part,x,y,z,u,v,w){
  const U=1/(u||1e-10),V=1/(v||1e-10),W=1/(w||1e-10);
  let nearest=range;
  for(let j=0;j<nodes.length;){
    const box=nodes[j++];
    const x0=(box.x-x)*U,x1=(box.u-x)*U;
    const y0=(box.y-y)*V,y1=(box.v-y)*V;
    const z0=(box.z-z)*W,z1=(box.w-z)*W;
    if(max(.058,min(x0,x1),min(y0,y1),min(z0,z1))>
       min(nearest,max(x0,x1),max(y0,y1),max(z0,z1))){j=box.next;continue}
    for(let k=box.lo;k<box.hi;k++){
      const f=faces[k];
      if(i===f.a||i===f.b||i===f.c||
         (f.gate>6?f.gate-6!==portion:f.gate>portion)||
         (f.part===Part.mouthful&&part!==Part.mouthful))continue;
      const h1=v*f.ez-w*f.ey,h2=w*f.ex-u*f.ez,h3=u*f.ey-v*f.ex;
      const det=f.dx*h1+f.dy*h2+f.dz*h3;
      if(abs(det)<1e-11)continue;
      const a=x-f.x,b=y-f.y,c=z-f.z;
      const first=(a*h1+b*h2+c*h3)/det;
      if(first<0||first>1)continue;
      const q1=b*f.dz-c*f.dy,q2=c*f.dx-a*f.dz,q3=a*f.dy-b*f.dx;
      const second=(u*q1+v*q2+w*q3)/det;
      if(second<0||first+second>1)continue;
      const d=(f.ex*q1+f.ey*q2+f.ez*q3)/det;
      if(d>.058&&d<nearest)nearest=d
    }
  }
  return nearest
}

function cast(tree,vertex,i,side){
  const {p,n,gate,part}=vertex;
  const remaining=gate>6?gate-6:max(1,gate);
  const A=abs(n.y)<.81?new V(0,1,0):new V(1,0,0);
  A.cross(n).normalize();
  const B=new V().crossVectors(n,A);
  const x=p.x+side*.107*n.x,y=p.y+side*.107*n.y,z=p.z+side*.107*n.z;
  let score=0;
  for(let k=0;k<count;k++){
    const q=(k+.5)/count,h=side*sqrt(1-q),angle=2.399963229728653*k;
    const a=sqrt(q)*cos(angle),b=sqrt(q)*sin(angle);
    const u=A.x*a+B.x*b+n.x*h,v=A.y*a+B.y*b+n.y*h,w=A.z*a+B.z*b+n.z*h;
    const d=distance(tree,i,remaining,part,x,y,z,u,v,w);
    if(d<range)score+=(1-d*d/(range*range))/(1+.012*d*d)
  }
  return score/count
}

function bake(order){
  const {points,trees}=plate(order);
  const data=Buffer.alloc(Math.ceil(points.length*.5));
  for(let i=0;i<points.length;i++){
    const vertex=points[i];
    if(!vertex)continue;
    const {left,id}=vertex;
    const tree=trees[Number(left)];
    let value=cast(tree,vertex,i,1);
    // Paper, herbs, kernels and thin pan contents also show their backs.
    if(id===Surface.wrap||id===Surface.leaf||id===Surface.paper||id===Surface.cheese){
      value=min(value,.087+cast(tree,vertex,i,-1))
    }
    const shade=min(15,Math.round(15*value**.776));
    data[i>>1]|=shade<<(4*(i&1))
  }
  return data
}

const subset=process.argv.slice(2);
const header={},pieces=[];
let offset=0;
for(const [key,{item}] of PRODUCTS){
  if(subset.length&&!subset.includes(key))continue;
  const info=snackFor(item);
  if(!info)continue;
  const order=serving(info),name=keyForContact(order);
  if(header[name]==null){
    const start=process.cpuUsage();
    const data=bake(order);
    header[name]=offset;offset+=data.length;pieces.push(data);
    const cpu=process.cpuUsage(start);
    console.log(key,data.length,Math.round((cpu.user+cpu.system)/1000)+'ms')
  }
  order.dispose()
}
const archive=gzipSync(Buffer.concat([Buffer.from(JSON.stringify(header)+'\n'),...pieces]),{level:9});
const folder=new URL('../public/art/snack/',import.meta.url);
mkdirSync(folder,{recursive:true});
if(!subset.length)writeFileSync(new URL('contact.gz',folder),archive);
console.log(pieces.length+' servings, '+archive.length+' bytes'+(subset.length?' (test only)':''));
