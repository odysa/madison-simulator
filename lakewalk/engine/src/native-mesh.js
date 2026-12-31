import {DataUtils} from 'three';

// Keep positions and repeating world-space UVs at full precision. Hinge,
// normal, tint and texture layer occupy three aligned half4 attributes.
export const vertexBuffers=[
  {arrayStride:44,attributes:[
    {shaderLocation:0,offset:0,format:'float32x3'},
    {shaderLocation:1,offset:12,format:'float32x2'},
    ...[0,1,2].map(i=>({shaderLocation:i+2,offset:20+8*i,format:'float16x4'}))
  ]},
  {arrayStride:80,stepMode:'instance',attributes:Array.from({length:5},(_,i)=>({
    shaderLocation:5+i,offset:i*16,format:'float32x4'
  }))}
];
const half=DataUtils.toHalfFloat;
const layer=(a,i)=>a.tile?.getX(i)??a.source?.getX(i)??a.region?.getX(i)??a.coat?.getW(i)??a.footprint?.getW(i)??0;
// Off-screen cutouts keep only position, UV and the packed layer code.
// The eye pass may promote this to a full mesh later in the same encoder.
function packCutout(g){
  const a=g.attributes,p=a.position,u=a.uv;
  const data=new Float32Array(p.count*5),bits=new Uint16Array(data.buffer);
  for(let i=0,j=0;i<p.count;i++,j+=5){
    data[j]=p.getX(i);data[j+1]=p.getY(i);data[j+2]=p.getZ(i);
    bits[2*j+6]=half(u?.getX(i)??0);bits[2*j+7]=half(u?.getY(i)??0);
    bits[2*j+8]=half(layer(a,i))
  }
  return data
}
function pack(g){
  const a=g.attributes,p=a.position,n=a.normal,u=a.spot||a.uv,t=a.tint||a.color||a.coat||a.footprint;
  const h=a.hinge||a.wallDelta||a.heightDelta||a.lever;
  const data=new Float32Array(p.count*11),bits=new Uint16Array(data.buffer);
  for(let i=0,j=0;i<p.count;i++,j+=11){
    data[j]=p.getX(i);data[j+1]=p.getY(i);data[j+2]=p.getZ(i);
    data[j+3]=u?.getX(i)??0;data[j+4]=u?.getY(i)??0;
    const k=2*j+10;
    bits[k]=half(n?.getX(i)??0);bits[k+1]=half(n?.getY(i)??1);bits[k+2]=half(n?.getZ(i)??0);
    bits[k+4]=half(t?.getX(i)??1);bits[k+5]=half(t?.getY(i)??1);bits[k+6]=half(t?.getZ(i)??1);
    bits[k+7]=half(layer(a,i));
    if(a.sampleAt){bits[k+8]=half(a.sampleAt.getX(i));bits[k+9]=half(a.sampleAt.getY(i))}
    else if(a.jointIds&&a.weights){
      // No new vertex stream for skinning. Joint IDs index the 15-bone rig,
      // so two fit exactly in each half. Reuse vertex tint for weights.
      const ids=a.jointIds,w=a.weights;
      bits[k+4]=half(w.getX(i));bits[k+5]=half(w.getY(i));bits[k+6]=half(w.getZ(i));
      bits[k+8]=half(ids.getX(i)+16*ids.getY(i));bits[k+9]=half(ids.getZ(i)+16*ids.getW(i));
      bits[k+10]=half(w.getW(i))
    }else if(a.joint){bits[k+8]=half(a.joint.getX(i))}
    else if(a.spot){bits[k+8]=half(a.spot.getZ(i));bits[k+9]=half(a.spot.getW(i))}
    else if(h){
      bits[k+8]=half(h.getX(i));bits[k+9]=half(h.itemSize>1?h.getY(i):0);
      bits[k+10]=half(h.itemSize>2?h.getZ(i):0)
    }
  }
  return data
}
const revision=a=>a.isInterleavedBufferAttribute?a.data.version:a.version;
export class MeshCache{
  constructor(device){
    this.device=device;this.bytes=0;this.cache=new Map();this.clock=0;this.retire=[];
    const identity=new Float32Array(20);
    for(const k of [0,5,10,15,16,17,18,19])identity[k]=1;
    this.turf=new Float32Array(4096*20);
    this.lawnBuffer=null;
    this.identity=this.upload(null,identity)
  }
  upload(buffer,data,usage=GPUBufferUsage.VERTEX){
    const size=Math.ceil(data.byteLength/4)*4;
    if(!buffer||buffer.size<size){
      if(buffer){this.bytes-=buffer.size;buffer.destroy()}
      this.bytes+=size;
      buffer=this.device.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST})
    }
    if(size===data.byteLength)this.device.queue.writeBuffer(buffer,0,data);
    else{
      const padded=new Uint8Array(size);
      padded.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
      this.device.queue.writeBuffer(buffer,0,padded)
    }
    return buffer
  }
  entry(key){
    let r=this.cache.get(key);
    if(!r){
      const drop=()=>{
        for(const b of [r.vertex,r.index,r.instances,r.depth])if(b){this.bytes-=b.size;b.destroy()}
        this.cache.delete(key);key.removeEventListener('dispose',drop)
      };
      this.cache.set(key,r={drop});key.addEventListener('dispose',drop)
    }
    r.used=this.clock;
    return r
  }
  mesh(g,depthOnly=false,cut=false){
    const r=this.entry(g);
    const positions=g.attributes.position;
    const lean=depthOnly&&!r.vertex&&!positions.isInterleavedBufferAttribute&&
      positions.itemSize===3&&positions.array instanceof Float32Array;
    if(r.checked===this.clock&&(r.vertex||lean&&r.cut===cut))return r;
    r.checked=this.clock;
    let dirty=!r.vertex&&(!lean||!r.depth||r.cut!==cut);
    if(!dirty)for(const a of r.attrs)if(g.attributes[a.key]!==a.ref||revision(a.ref)!==a.rev){dirty=true;break}
    if(lean){
      if(dirty){
        if(r.depth&&cut!==r.cut){this.retire.push(r.depth);r.depth=null}
        r.depth=this.upload(r.depth,cut?packCutout(g):positions.array);
        r.cut=cut;
        r.attrs=Object.entries(cut?g.attributes:{position:positions}).map(([key,ref])=>({key,ref,rev:revision(ref)}))
      }
    }else if(dirty){
      if(r.depth){
        // A caster can enter the eye pass later in this same encoder.
        this.retire.push(r.depth);r.depth=null
      }
      r.attrs=Object.entries(g.attributes).map(([key,ref])=>({key,ref,rev:revision(ref)}));
      r.vertex=this.upload(r.vertex,pack(g))
    }
    if(g.index&&(r.ref!==g.index||r.rev!==g.index.version)){
      const a=g.index.array;
      r.ref=g.index;r.rev=g.index.version;
      r.format=a.BYTES_PER_ELEMENT===4?'uint32':'uint16';
      r.index=this.upload(r.index,a.BYTES_PER_ELEMENT===1?new Uint16Array(a):a,GPUBufferUsage.INDEX)
    }
    return r
  }
  instance(o){
    if(!o.isInstancedMesh)return this.identity;
    const r=this.entry(o),m=o.instanceMatrix,t=o.instanceColor;
    if(r.matrix!==m||r.mv!==m.version||r.tv!==t?.version||o.count>r.count){
      const data=new Float32Array(o.count*20);
      for(let i=0,j=0;i<o.count;i++,j+=20){
        for(let k=0;k<16;k++)data[j+k]=m.array[i*16+k];
        data[j+16]=t?.getX(i)??1;data[j+17]=t?.getY(i)??1;data[j+18]=t?.getZ(i)??1;data[j+19]=1
      }
      r.instances=this.upload(r.instances,data);
      r.mv=m.version;r.matrix=m;r.tv=t?.version;r.count=o.count
    }
    return r.instances
  }
  flush(){
    for(const b of this.retire){this.bytes-=b.size;b.destroy()}
    this.retire.length=0
  }
  uploadLawn(){
    if(this.turfUsed)this.device.queue.writeBuffer(this.lawnBuffer,0,this.turf,0,this.turfUsed)
  }
  begin(){
    this.turfUsed=0;
    const pressure=this.bytes>144*1024*1024;
    if(++this.clock%30&&!pressure)return;
    // Streamed cells have dispose events. Also evict long-hidden LODs.
    for(const r of this.cache.values())if(this.clock-r.used>(pressure?8:180))r.drop()
  }
  destroy(){
    for(const r of this.cache.values())r.drop();
    this.lawnBuffer?.destroy();this.identity.destroy()
  }
}
