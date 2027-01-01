// The returned stream aliases reusable WASM scratch. GPUQueue.writeBuffer
// snapshots it synchronously. Never retain a view between mesh uploads.
const page=8192;
function scale(a,size,count){
  if(!a)return 0;
  if(a.itemSize!==size||a.count<count||a.isInterleavedBufferAttribute||a.isFloat16BufferAttribute)return -1;
  const v=a.array;
  if(v instanceof Float32Array||typeof Float16Array!=='undefined'&&v instanceof Float16Array)return 1;
  if(v instanceof Uint8Array)return a.normalized?255:1;
  if(v instanceof Int8Array)return a.normalized?127:1;
  if(v instanceof Int16Array)return a.normalized?32767:1;
  if(v instanceof Uint16Array)return a.normalized?65535:1;
  return -1
}
const bytes=(a,n,normalized)=>a?.array instanceof Uint8Array&&a.normalized===normalized&&scale(a,4,n)>0;

export function meshKernel(wasm,a,cut){
  const p=a.position,n=p.count,words=n*(cut?5:11);
  // Tiny geometries, unusual materials and custom getters keep their
  // existing packers. Cap the retained arena for unbounded user meshes.
  if(n<128||n>524288||p.itemSize!==3||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array))return;
  const uv=a.uv,layer=a.tile||a.source||a.region;
  const coat=!layer&&(a.coat||a.footprint),tile=layer||(!coat&&(a.actor||a.who));
  if((uv&&scale(uv,2,n)!==1)||(tile&&scale(tile,1,n)!==1))return;
  const normal=a.normal,t=a.tint||a.color||a.coat||a.footprint;
  const wake=a.flow||a.trail||a.spray;
  const h=a.sampleAt||a.axis||a.joint||a.hinge||a.wallDelta||a.heightDelta||a.lever;
  let flags=(uv?1:0)|(tile?2:0),ns=0,ts=0,hs=0,aux;
  // Interior pages keep the material layer in the fourth coat channel.
  if(coat){
    if(t!==coat||(ts=scale(coat,4,n))<=0)return;
    flags|=2048
  }
  if(cut)flags|=128;
  else{
    if(a.signSide)return;
    // Standard Three skinned meshes carry four raw IDs and four float
    // weights. They use the normal tint and extra planes instead of the
    // compact byte ABI for game avatars.
    if(a.skinIndex||a.skinWeight){
      if(a.sampleAt||a.opening||a.enclosure||a.mimic||a.jointIds||a.weights||
        a.axis||a.joint||a.spot||wake||coat||scale(a.skinIndex,4,n)!==1||
        !(a.skinWeight?.array instanceof Float32Array)||scale(a.skinWeight,4,n)!==1)return;
      flags|=131072
    }
    // One extra stream can share the packed opening / rigging workspace.
    // Unsupported combinations retain the original attribute getters.
    aux=wake||a.spot||a.enclosure;
    if(aux){
      if(a.opening||a.jointIds||a.weights||h||coat||
        (wake&&a.spot)||(a.enclosure&&(a.spot||wake)))return;
      if(a.enclosure){
        if(!a.tile||scale(aux,1,n)!==255)return;
        flags|=65536
      }else{
        if(scale(aux,4,n)!==1)return;
        if(wake&&a.slot){
          if(scale(a.slot,1,n)!==1)return;
          flags|=16384
        }
        flags|=wake?8192:32768
      }
    }
    if(a.sampleAt&&a.sampleAt.itemSize!==2||a.joint&&a.joint.itemSize!==1)return;
    if(a.axis){
      if(a.axis.itemSize===1)flags|=4096;
      else if(a.axis.itemSize!==2)return
    }
    ns=scale(normal,3,n);ts=scale(t,t?.itemSize,n);hs=scale(h,h?.itemSize,n);
    if(ns<0||ts<0||hs<0||t&&(t.itemSize!==3&&t.itemSize!==4)||h&&(h.itemSize<1||h.itemSize>3))return;
    flags|=(t?.itemSize||0)<<2|(h?.itemSize||0)<<5;
    if(a.opening){
      if(!bytes(a.opening,n,true))return;
      flags|=256
    }
    if(a.jointIds&&a.weights){
      if(!bytes(a.jointIds,n,false)||!bytes(a.weights,n,true))return;
      flags|=512;
      if(a.mimic){
        if(!bytes(a.mimic,n,true)||layer!==a.region)return;
        flags|=1024
      }
    }
  }
  try{
    const base=wasm.mesh_input(page,words),buffer=wasm.memory.buffer;
    const input=new Float32Array(buffer,base,page*20),extra=new Uint8Array(buffer,base+page*64,page*16);
    let result;
    for(let start=0;start<n;start+=page){
      const count=Math.min(page,n-start);
      const copy=(attr,plane)=>{
        const v=attr.array,d=attr.itemSize;
        input.set(v.length===d*count?v:v.subarray(start*d,(start+count)*d),page*plane)
      };
      const raw=(attr,plane)=>extra.set(attr.array.subarray(start*4,(start+count)*4),page*4*plane);
      copy(p,0);
      if(uv)copy(uv,3);
      if(tile)copy(tile,5);
      if(cut&&coat)copy(coat,9);
      if(!cut){
        if(normal)copy(normal,6);
        if(flags&131072){
          copy(a.skinIndex,9);copy(a.skinWeight,16)
        }else if(t)copy(t,9);
        if(h)copy(h,13);
        if(flags&16384)copy(a.slot,13);
        if(aux)copy(aux,16);
        if(a.opening)raw(a.opening,0);
        if(flags&512){
          raw(a.jointIds,1);raw(a.weights,2);
          if(a.mimic)raw(a.mimic,3)
        }
      }
      result=wasm.mesh_pack(start*(cut?5:11),count,flags,ns,ts,hs)
    }
    return new Float32Array(buffer,result,words)
  }catch{/* Repack entirely from the untouched Three attributes. */}
}

const uploads=new WeakMap();
// Rigid bodies and the visible lawn share the same 80-byte record. Limit
// the typed input to one upload only. Unsupported attribute layouts go
// through Three's own getters, including normalized and interleaved tints.
export function instanceKernel(wasm,o,t,channels,planes,eye,reach,extent){
  const n=o.count,m=o.instanceMatrix;
  if(n<64||n>65536||!(m?.array instanceof Float32Array)||m.array.length<n*16||
    (t&&(!(t.array instanceof Float32Array)||t.itemSize!==channels||t.isInterleavedBufferAttribute||
      t.count<n||t.normalized))||planes&&planes.length!==6)return;
  try{
    const data=wasm.mesh_input(n,n*20),memory=wasm.memory.buffer;
    // mesh_input can relocate without growing the memory. Both the
    // address and the buffer must match before reusing a cached view.
    let batch=uploads.get(wasm.memory);
    if(batch?.input.buffer!==memory||batch.input.byteOffset!==data||batch.input.length<n*20){
      batch={input:new Float32Array(memory,data,n*20)};
      uploads.set(wasm.memory,batch)
    }
    const {input}=batch;
    input.set(m.array.length===n*16?m.array:m.array.subarray(0,n*16));
    if(t)input.set(t.array.length===n*channels?t.array:t.array.subarray(0,n*channels),n*16);
    if(planes){
      const plane=batch.plane??=new Float64Array(memory,wasm.instance_planes(),24);
      for(let i=0;i<6;i++){
        const p=planes[i],j=i*4;
        plane[j]=p.normal.x;plane[j+1]=p.normal.y;plane[j+2]=p.normal.z;plane[j+3]=p.constant
      }
    }
    const mode=planes?(o.name==='Lawn'?1:2):0;
    const end=wasm.instance_pack(n,channels,mode,eye?.x,eye?.y,eye?.z,reach,extent);
    if(end>n*20||end%20||!planes&&end!==n*20)return;
    return new Float32Array(memory,wasm.instance_stream(),end)
  }catch{/* No data has reached the destination yet. */}
}
