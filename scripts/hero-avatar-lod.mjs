// Build smaller views of the same rigged avatar. Use the 2K source for
// portraits and run both levels through the same skinning and UV layout.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
import {parseHeroGLB} from '../src/hero-avatars.js';

const align=n=>(n+3)&~3;
await MeshoptSimplifier.ready;

const [source,near,far]=process.argv.slice(2);
if(source==='--compact'){
  if(!near||!far)throw Error('Usage: node scripts/hero-avatar-lod.mjs --compact <source.glb> <crowd.glb>');
  build(near,null,far)
}else if(source==='--rays'){
  // Rebuild just the reflection indices without transcoding existing WebP images.
  if(!near)throw Error('Usage: node scripts/hero-avatar-lod.mjs --rays <crowd.glb> ...');
  for(const file of process.argv.slice(3))writeFileSync(file,withRayIndices(readFileSync(file)));
}else{
  if(!source||!near||!far)throw Error('Usage: node scripts/hero-avatar-lod.mjs source.glb near.glb far.glb');
  build(source,near,far)
}

// Compact characters with separate eyeballs need enough surface samples at
// the cornea and eyelids to avoid closing the eye during simplification.
function preserveEyes(geometry,joints){
  const {position,region,mimic}=geometry.attributes;
  const locked=new Uint8Array(position.count);
  for(const center of [joints.LEye,joints.REye]){
    if(!center)continue;
    const samples=[];
    for(let i=0;i<position.count;i++){
      if(region.getX(i)!==1)continue;
      const x=position.getX(i)-center[0],y=position.getY(i)-center[1],z=position.getZ(i)-center[2];
      if(Math.abs(x)<.018&&Math.abs(y)<.012&&z>0)samples.push({i,x,y,z,eye:mimic.getZ(i)>.9})
    }
    if(!samples.some(p=>p.eye))continue;
    // Sample the front of each eye and the surrounding rim separately.
    for(const [eye,rx,ry,count] of [
      [true,0,0,1],[true,.008,.005,12],[true,.011,.006,16],
      [false,.008,.003,16],[false,.011,.0045,16],[false,.014,.008,16],[false,.017,.011,22]
    ]){
      for(let k=0;k<count;k++){
        const a=k*2*Math.PI/count,x=rx*Math.cos(a),y=ry*Math.sin(a);
        let best=-1,distance=Infinity;
        for(const p of samples)if(p.eye===eye){
          const d=(p.x-x)**2+(p.y-y)**2+.04*(p.z-.014)**2;
          if(d<distance){best=p.i;distance=d}
        }
        if(best>=0)locked[best]=1
      }
    }
  }
  // Keep both sides of the eyeglass rims and bridge on the same budget.
  // The head accessories live in the opaque body region above the neck.
  if(joints.LEye){
    const [cx,cy,cz]=joints.LEye;
    const rim=[];
    for(let i=0;i<position.count;i++){
      if(region.getX(i)!==0)continue;
      const x=position.getX(i),y=position.getY(i)-cy,z=position.getZ(i)-cz;
      if(Math.abs(y)<.026&&Math.abs(x)<.09&&z>-.10)rim.push({x,y,z,i})
    }
    for(const side of [-1,1])for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      for(const r of [.86,1.15]){
        const x=side*(cx+.003+r*.027*Math.cos(a)),y=r*.015*Math.sin(a);
        let closest=null,distance=Infinity;
        for(const p of rim){
          const d=(p.x-x)**2+(p.y-y)**2+.01*(p.z-.029)**2;
          if(d<distance){closest=p;distance=d}
        }
        if(closest)locked[closest.i]=1
      }
    }
    for(const p of rim)if(Math.abs(p.x)<.004||p.z<-.06)locked[p.i]=1
  }
  return locked
}

// The Wisconsin T-shirt and arms are one mesh. Preserve both sides of
// the material boundary, plus the front of each sleeve and the face. These
// sample distances are calibrated in metres for this specific bind pose.
function preserveShirt(geometry,locked){
  const {position:p,mimic}=geometry.attributes,indices=geometry.index.array;
  const used=new Set();
  const keep=(i,spacing,group)=>{
    const cell=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v/spacing)).join('/');
    const key=group+':'+cell;
    if(!used.has(key)){locked[i]=1;used.add(key)}
  };
  for(let j=0;j<indices.length;j+=3){
    const tri=indices.subarray(j,j+3);
    if(!tri.some(i=>p.getY(i)>1.2&&p.getY(i)<1.48&&Math.abs(p.getX(i))>.146))continue;
    if(tri.some(i=>mimic.getW(i)!==mimic.getW(tri[0]))){
      for(const i of tri)keep(i,.04,mimic.getW(i))
    }
  }
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    if(x>.14&&y>1.23&&y<1.5&&z>=0)keep(i,.025,'sleeve');
    if(x<.08&&y>1.62&&y<1.78&&z>.04)keep(i,.017,'face')
  }
}

function simplify(geometry,triangles,error,locks=null,shirt=false){
  const {position,normal,uv,jointIds,weights}=geometry.attributes;
  const indices=geometry.index.array;

  // Weight each actual bone. Influence slots are sorted independently at
  // each vertex, so comparing four raw slots would penalize equivalent rigs.
  const stride=20;
  const attributes=new Float32Array(position.count*stride);
  for(let i=0;i<position.count;i++){
    const start=i*stride;
    attributes[start]=uv.getX(i);
    attributes[start+1]=uv.getY(i);
    for(let j=0;j<4;j++)attributes[start+2+jointIds.getComponent(i,j)]+=weights.getComponent(i,j);
    for(let j=0;j<3;j++)attributes[start+17+j]=normal.getComponent(i,j);
  }
  const uvCost=shirt?.12:.10;
  const costs=[uvCost,uvCost,...Array(15).fill(shirt?.07:.04),.012,.012,.012];
  const [result]=MeshoptSimplifier.simplifyWithAttributes(indices,position.array,3,
    attributes,stride,costs,locks,Math.min(indices.length,triangles*3),error,['Prune','RegularizeLight']);
  return result
}

// The two visible tiers share a rig. A separate index stream over the
// crowd vertices keeps both in the existing 2,000-face moving BVH slot.
function withRayIndices(raw){
  const jsonEnd=20+raw.readUInt32LE(12);
  const gltf=JSON.parse(raw.toString('utf8',20,jsonEnd));
  const meta=gltf.meshes[0].extras.madverse;
  const {geometry}=parseHeroGLB(raw);
  if(geometry.index.count>2700*3)throw Error('Expected a crowd GLB');
  let indices=simplify(geometry,1960,.06);
  // Ray-tracing proxy indices only use positions/skinning (not UVs), so allow Permissive
  // when high-genus UV charts stall strict simplification above the 2,000-face BVH cap.
  if(indices.length>2000*3){
    const {position}=geometry.attributes;
    [indices]=MeshoptSimplifier.simplify(geometry.index.array,position.array,3,1960*3,.12,['Prune','RegularizeLight','Permissive']);
  }
  if(!indices.length||indices.length>2000*3)throw Error('Avatar exceeds ray face budget');
  const packed=Buffer.alloc(indices.length*2);
  for(const [i,n] of indices.entries())packed.writeUInt16LE(n,i*2);
  // This private accessor always occupies the final buffer view.
  if(meta.rayIndices===undefined){
    meta.rayIndices=gltf.accessors.length;
    gltf.accessors.push({bufferView:gltf.bufferViews.length,componentType:5123,type:'SCALAR'});
    gltf.bufferViews.push({buffer:0,byteOffset:gltf.buffers[0].byteLength});
  }
  const acc=gltf.accessors[meta.rayIndices],view=gltf.bufferViews[acc.bufferView];
  if(acc.bufferView!==gltf.bufferViews.length-1)throw Error('Unexpected ray buffer layout');
  acc.count=indices.length;
  view.byteLength=packed.length;
  const off=jsonEnd+8;
  return encode(gltf,[raw.subarray(off,off+view.byteOffset),packed,Buffer.alloc(align(packed.length)-packed.length)])
}

function encode(gltf,chunks){
  const offset=chunks.reduce((n,c)=>n+c.length,0);
  gltf.buffers[0].byteLength=offset;
  const json=Buffer.from(JSON.stringify(gltf));
  const head=Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67,0);
  head.writeUInt32LE(2,4);
  head.writeUInt32LE(28+align(json.length)+offset,8);
  head.writeUInt32LE(align(json.length),12);
  head.writeUInt32LE(0x4e4f534a,16);
  const chunk=Buffer.alloc(8);
  chunk.writeUInt32LE(offset,0);
  chunk.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([head,json,Buffer.alloc(align(json.length)-json.length,32),chunk,...chunks]);
}

function build(source,near,far){
  const raw=readFileSync(source);
  const jsonEnd=20+raw.readUInt32LE(12);
  const file=JSON.parse(raw.toString('utf8',20,jsonEnd));
  const bin=raw.subarray(jsonEnd+8);
  const {geometry,joints}=parseHeroGLB(raw);
  const {position}=geometry.attributes;
  const temp=mkdtempSync(join(tmpdir(),'madverse-avatar-lod-'));
  try{
    for(const [i,image] of file.images.entries()){
      const inPath=join(temp,`${i}.webp`);
      const view=file.bufferViews[image.bufferView];
      writeFileSync(inPath,bin.subarray(view.byteOffset,view.byteOffset+view.byteLength));
      execFileSync('dwebp',[inPath,'-quiet','-o',join(temp,`${i}.png`)]);
    }
    if(near)writeLevel(near,24000,.018,[1024,512]);
    if(file.meshes[0].extras.madverse.id==='hero-m')writeLevel(far,2660,.060,[480,96],true);
    else writeLevel(far,2600,.060,[256,128]);
  }finally{
    rmSync(temp,{recursive:true,force:true});
  }

  function writeLevel(output,triangles,error,sizes,shirt=false){
    const locks=output===far?preserveEyes(geometry,joints):null;
    if(shirt)preserveShirt(geometry,locks);
    const result=simplify(geometry,triangles,error,locks,shirt);
    if(!result.length)throw Error(`No triangles for ${output}`);
    const vertices=[...new Set(result)].sort((a,b)=>a-b);
    const remap=new Map(vertices.map((vertex,index)=>[vertex,index]));
    const gltf=structuredClone(file);
    const primitive=gltf.meshes[0].primitives[0];
    const editedViews=new Map();
    for(const index of Object.values(primitive.attributes)){
      const accessor=gltf.accessors[index];
      const view=gltf.bufferViews[accessor.bufferView];
      const elementBytes=view.byteLength/accessor.count;
      const packed=Buffer.allocUnsafe(vertices.length*elementBytes);
      for(const [i,vertex] of vertices.entries()){
        const start=view.byteOffset+vertex*elementBytes;
        bin.copy(packed,i*elementBytes,start,start+elementBytes);
      }
      if(accessor.min&&accessor.max){
        accessor.min=[Infinity,Infinity,Infinity];
        accessor.max=[-Infinity,-Infinity,-Infinity];
        for(const vertex of vertices)for(let axis=0;axis<3;axis++){
          const p=position.getComponent(vertex,axis);
          accessor.min[axis]=Math.min(accessor.min[axis],p);
          accessor.max[axis]=Math.max(accessor.max[axis],p);
        }
      }
      accessor.count=vertices.length;
      editedViews.set(accessor.bufferView,packed);
    }
    const indexAccessor=gltf.accessors[primitive.indices];
    const packedIndices=Buffer.allocUnsafe(result.length*2);
    for(const [i,index] of result.entries())packedIndices.writeUInt16LE(remap.get(index),i*2);
    indexAccessor.count=result.length;
    if(indexAccessor.min)indexAccessor.min=[0];
    if(indexAccessor.max)indexAccessor.max=[vertices.length-1];
    editedViews.set(indexAccessor.bufferView,packedIndices);
    for(const [i,image] of gltf.images.entries()){
      const out=join(temp,`lod-${i}.webp`),size=String(sizes[i]);
      const quality=shirt?(i?'72':'84'):output===near&&!i?'93':i&&output===far?'80':'86';
      execFileSync('cwebp',['-quiet','-q',quality,'-resize',size,size,join(temp,`${i}.png`),'-o',out]);
      editedViews.set(image.bufferView,readFileSync(out));
    }
    Object.assign(gltf.meshes[0].extras.madverse,{
      vertices:vertices.length,triangles:result.length/3,indices:result.length,
      atlasSize:[sizes[0],sizes[0]],surfaceSize:[sizes[1],sizes[1]]
    });
    let offset=0;
    const chunks=[];
    for(const [i,view] of gltf.bufferViews.entries()){
      const data=editedViews.get(i)??bin.subarray(view.byteOffset,view.byteOffset+view.byteLength);
      chunks.push(data,Buffer.alloc(align(data.length)-data.length));
      view.byteOffset=offset;
      view.byteLength=data.length;
      offset+=align(data.length);
    }
    const rawLevel=encode(gltf,chunks);
    const out=output===far?withRayIndices(rawLevel):rawLevel;
    writeFileSync(output,out);
    console.log(`${output}: ${result.length/3} triangles, ${Math.round(out.length/1024)} KiB`);
  }
}
