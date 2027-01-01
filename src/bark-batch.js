// Independent shoots can be tessellated after growth. Keep the parent,
// collars and scars in Batch so the next attachment can sample their
// original double-precision facets. Record both cursors at each insertion.
import {Batch} from './mesh.js';
import {barkRows} from './arbor.js';
import {standMesh} from './spray-batch.js';

const broken=new WeakSet();
let spare;
export function barkBatch(wasm,count){
  return wasm?.bark_mesh&&!broken.has(wasm)&&count>0&&count<=128?new Bark(wasm):new Batch()
}

class Bark extends Batch{
  constructor(wasm){
    super();
    this.wasm=wasm;
    this.data=spare??new Float64Array(8192);
    spare=null;
    this.words=0;this.extra=0
  }
  branch(rows,grain,seed,sides,layer){
    let i=this.words;
    this.words+=7+rows.length*6;
    if(this.words>this.data.length){
      const grown=new Float64Array(Math.max(this.words,this.data.length*2));
      grown.set(this.data);
      this.data=grown
    }
    const d=this.data;
    d[i++]=this.tile.length;d[i++]=this.idx.length;
    d[i++]=rows.length;d[i++]=grain;d[i++]=seed;d[i++]=sides;d[i++]=layer;
    for(const {p,r,n,u} of rows){
      d[i++]=p[0];d[i++]=p[1];d[i++]=p[2];d[i++]=r;d[i++]=n;d[i++]=u;
      this.extra+=n+1
    }
  }
  geometry(){
    const {words,data,wasm}=this,n=this.tile.length,total=n+this.extra;
    try{
      if(!words)return super.geometry();
      if(total>262144||words>524288)return this.replay();
      const ptr=wasm.bark_input(words,n,this.idx.length),memory=wasm.memory.buffer;
      const [commands,attrs,ids]=new Uint32Array(memory,ptr,3);
      new Float64Array(memory,commands,words).set(data.subarray(0,words));
      const columns=new Float32Array(memory,attrs,n*12);
      columns.set(this.pos);columns.set(this.ns,3*n);columns.set(this.col,6*n);
      columns.set(this.uv,9*n);columns.set(this.tile,11*n);
      new Uint32Array(memory,ids,this.idx.length).set(this.idx);
      const layout=wasm.bark_mesh(total);
      return standMesh(wasm.memory.buffer,layout,true,total)
    }catch{
      broken.add(wasm);
      return this.replay()
    }finally{
      if(data.byteLength<=2*1024*1024)spare=data
    }
  }
  replay(){
    // A failed allocation can detach the worker survey. Replay stored
    // profiles in order, without touching the terrain or random stream.
    const out=new Batch(),d=this.data;
    let a=0,b=0;
    const append=(v,e)=>{
      const base=out.tile.length-a;
      for(;a<v;a++){
        for(const k of ['pos','ns','col'])out[k].push(this[k][3*a],this[k][3*a+1],this[k][3*a+2]);
        out.uv.push(this.uv[2*a],this.uv[2*a+1]);
        out.tile.push(this.tile[a])
      }
      for(;b<e;b++)out.idx.push(this.idx[b]+base)
    };
    for(let i=0;i<this.words;){
      append(d[i],d[i+1]);
      const count=d[i+2],grain=d[i+3],seed=d[i+4],sides=d[i+5],layer=d[i+6];
      i+=7;
      const rows=[];
      for(let j=0;j<count;j++,i+=6)rows.push({p:[d[i],d[i+1],d[i+2]],r:d[i+3],n:d[i+4],u:d[i+5]});
      barkRows(out,rows,grain,seed,sides,layer)
    }
    append(this.tile.length,this.idx.length);
    return out.geometry()
  }
}
