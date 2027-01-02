// Final offline step for scripts/blender/visitor-rig.py. This is the only place we use
// meshoptimizer. The browser sees aligned Uint16 indices, with no decoder.
// Verify an existing library via node scripts/visitor-distance.mjs --check.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MeshoptSimplifier} from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import {decodeVisitors} from '../src/visitor-library.js';

// Small isolated eyes are easily pruned, and closing a lid over a
// collapsed socket can expose the back of a cheek. Preserve each ring
// and a few visible landmarks before simplifying. Measurements are in
// millimetres relative to the eye line of the individual model.
function landmarks(geometry,[ex,ey,ez],iris){
  const {position:p,region,mimic}=geometry.attributes;
  const lock=new Uint8Array(p.count),skin=[],front=[];
  let corners=0,total=0;
  for(let i=0;i<p.count;i++){
    if(region.getX(i)!==1||iris(i))continue;
    const x=p.getX(i)*1000,y=(p.getY(i)-ey)*1000,z=(p.getZ(i)-ez)*1000;
    const socket=Math.hypot(Math.abs(x)-Math.abs(ex)*1000,y,z)<10.2;
    skin[i]={i,x,y,z,socket};
    // The exporter reuses the blink channel for mouth corners below
    // the cheekbones. This locates the smile on long and short faces.
    if(y<-25&&z>-6&&mimic.getX(i)>.52){corners+=y;total++}
  }
  const indices=geometry.index.array;
  for(let i=0;i<indices.length;i+=3){
    const a=skin[indices[i]],b=skin[indices[i+1]],c=skin[indices[i+2]];
    if(!a||!b||!c)continue;
    if(a.socket||b.socket||c.socket)lock[a.i]=lock[b.i]=lock[c.i]=1;
    if(Math.max(a.z,b.z,c.z)>-25)front.push({a,b,c})
  }

  // Follow a ray from the front to avoid picking a vertex from inside
  // a nostril or from behind a lip. Select the nearest original corner.
  function anchor(x,y){
    let nearest=-1,depth=-50;
    for(const {a,b,c} of front){
      const X=x-a.x,Y=y-a.y,dx=b.x-a.x,dy=b.y-a.y,px=c.x-a.x,py=c.y-a.y;
      const det=dx*py-px*dy;
      if(Math.abs(det)<.001)continue;
      const v=(X*py-Y*px)/det,w=(dx*Y-dy*X)/det,u=1-v-w;
      if(Math.min(u,v,w)<-1e-6)continue;
      const z=a.z*u+b.z*v+c.z*w;
      if(z>depth){
        depth=z;nearest=u>=v&&u>=w?a.i:v>=w?b.i:c.i
      }
    }
    if(nearest>=0)lock[nearest]=1
  }
  for(let i=-8;i<=8;i+=2)for(let j=-9;j<=9;j+=2)anchor(i*55/8,j*78/9-31);
  if(total){
    const lip=corners/total;
    for(const x of [0,-11,11,-21,21])for(const y of [-6,6])anchor(x,lip+y);
    for(const x of [0,-7,7,-15,15])anchor(x,lip*.59);
    for(const x of [0,-8,8,-16,16])for(const y of [-6,7])anchor(x,lip*.59+y)
  }
  return lock
}

function simplify(geometry,id,eye){
  const {position,normal,region,uv,weights,jointIds,mimic}=geometry.attributes;
  const iris=i=>region.getX(i)===1&&mimic.getZ(i)>.99&&mimic.getW(i)>.99;
  const locks=landmarks(geometry,eye,iris);
  // Pair each skin weight with its actual bone. Packed influences are
  // sorted by magnitude, so their slot order changes across a joint.
  const stride=20,attributes=new Float32Array(position.count*stride);
  for(let i=0,j=0;i<position.count;i++,j+=stride){
    const face=region.getX(i)===1,scale=face?2.5:1;
    attributes[j]=uv.getX(i)*scale;
    attributes[j+1]=uv.getY(i)*scale;
    for(let k=0;k<4;k++)attributes[j+2+jointIds.getComponent(i,k)]+=weights.getComponent(i,k);
    for(let k=0;k<3;k++)attributes[j+17+k]=normal.getComponent(i,k)*(face?8:1)
  }
  const costs=[.081,.081,...Array(15).fill(.023),.006,.006,.006];
  function reduce(source,faces,error,prune=true){
    if(source.length<=faces*3)return new Uint16Array(source);
    const [result]=MeshoptSimplifier.simplifyWithAttributes(
      new Uint16Array(source),position.array,3,attributes,stride,costs,locks,
      faces*3,error,prune?['Prune','RegularizeLight']:['RegularizeLight']
    );
    return result
  }

  // Keep the head and torso together so neck seams remain watertight.
  // Tighten error on the disconnected hair cards to keep their silhouette.
  // A separate budget protects elbows, knees, shoes and the coat.
  // A distant sweater still needs its broad collar or cap. The metal
  // toggle and drawcords sit well below the pixel footprint of this LOD.
  const opaque=[],corneas=[],cards=[],cloth=[],shoes=[],index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const first=index[i],part=region.getX(first);
    const layer=part===0?Math.round(255*mimic.getW(first))-128:0;
    if(layer>2)continue;
    const joint=jointIds.getX(first);
    const fabric=joint===5||joint===10?shoes:cloth;
    const group=part===2?cards:layer>0?fabric:iris(first)?corneas:opaque;
    group.push(index[i],index[i+1],index[i+2])
  }
  // Meshopt can trade the edge of a side fringe against the back of a
  // coat. Grant a little more space to the few silhouettes that need it.
  function area(list,part){
    const p=position.array;
    let sum=0;
    for(let i=0;i<list.length;i+=3){
      if(region.getX(list[i])!==part)continue;
      const a=list[i]*3,b=list[i+1]*3,c=list[i+2]*3;
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
      const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
      sum+=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)
    }
    return sum
  }
  let hair=reduce(cards,174,.0073);
  if(area(hair,2)<area(cards,2)*.836)hair=reduce(cards,223,.0057);
  // Preserve the tight fold at the neck of the ribbed base layer.
  // Below 112 triangles its inside edge can cross the outer rim.
  const fabric=reduce(cloth,id==='f07'?112:91,.0164);
  const soles=reduce(shoes,143,.018);
  const layers=(hair.length+fabric.length+soles.length)/3;
  // Keep a separate allowance for both eyeballs and retain their
  // disconnected islands. The neck remains part of the torso.
  const eyes=reduce(corneas,84,.63,false);
  let body=reduce(opaque,Math.max(1145,1412-layers),.034);
  function thin(){
    const skin=area(body,1)<area(opaque,1)*.889;
    const suit=area(body,0)+area(fabric,0)+area(soles,0)<area(index,0)*.953;
    return skin||suit
  }
  if(thin())body=reduce(opaque,Math.max(1298,1527-layers),.029);
  if(thin())body=reduce(opaque,Math.max(1451,1668-layers),.026);
  return new Uint16Array([...body,...fabric,...soles,...hair,...eyes])
}

const target=new URL('../public/world/visitors.gz',import.meta.url);
const pipeline=process.argv.includes('--stdin');
const archive=pipeline?null:readFileSync(target);
const raw=pipeline?readFileSync(0):gunzipSync(archive);
const offset=4+raw.readUInt32LE(0),list=JSON.parse(raw.toString('utf8',4,offset));
const models=decodeVisitors(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const aligned=n=>(n+3)&~3;
// Strip just the previous distance indices if this is a re-run. Preserve
// every byte of the original high-detail vertex and triangle streams.
const end=list.reduce((size,m)=>size-aligned(2*(m.farIndices||0)),raw.length);
const parts=[raw.subarray(offset,end)];
let near=0,far=0;
await MeshoptSimplifier.ready;
for(const entry of list){
  const model=models.get(entry.id);
  const levels=simplify(model.geometry,entry.id,model.joints.REye);
  const bytes=Buffer.alloc(aligned(2*levels.length));
  for(let i=0;i<levels.length;i++)bytes.writeUInt16LE(levels[i],i*2);
  parts.push(bytes);
  entry.farIndices=levels.length;
  near+=entry.indices/3;far+=levels.length/3
}
const json=Buffer.from(JSON.stringify(list));
const header=Buffer.alloc(4+aligned(json.length),32);
header.writeUInt32LE(header.length-4);json.copy(header,4);
const out=Buffer.concat([header,...parts]);
if(pipeline){
  // Let the FBX exporter retain its existing deterministic gzip settings.
  process.stdout.write(out);
  console.error('Visitor meshes',{models:models.size,near,far})
}else{
  if(!raw.equals(out))throw Error('Rebuild visitors.gz with scripts/blender/visitor-rig.py');
  console.log('Visitor library verified',{models:models.size,near,far,bytes:out.length,gzip:archive.length})
}
