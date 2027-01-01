import * as T from 'three';
import {Batch,rgb} from './mesh.js';

// Collect in fixed pages. Each command has the transform (5), type (1),
// colour (3), optional normal (3), UV and span (4), and up to four corners.
// Keep at most 3.5 MiB of idle pages, independent of the largest block.
const stride=28,page=1024,pool=[];
const failed=new WeakSet();
export function facadeBatch(items,world,lod,wasm,building){
  const use=wasm?.panel_input&&!failed.has(wasm);
  const batch=use?new Panels(wasm):new Batch();
  for(const b of items)building(batch,b,world,lod);
  return use?batch.finish():batch
}

// Some landmarks edit existing vertices (flags, roofs, glazing). Switch to
// the regular arrays on first access, before the builder makes the edit.
const fields={};
for(const key of ['pos','ns','uv','col']){
  fields[key]={configurable:true,get(){this.restore();return this[key]},
    set(value){this.restore();this[key]=value}}
}

class Panels extends Batch{
  constructor(wasm){
    super();
    this.wasm=wasm;
    Object.defineProperties(this,fields);
    this.data=null;this.pages=[];this.used=page*stride
  }
  // Room and shop tags depend on finished positions. Limit their scan
  // to the original building, even when the next one shares a material.
  deferWindows(fn){
    (this.windows??=[]).push([fn,this.tile.length])
  }
  tagWindows(attributes){
    for(const [fn,end] of this.windows??[])fn(attributes,end)
  }
  begin(n,c,u,v){
    if(this.used===stride*page){
      this.data=pool.pop()??new Float64Array(page*stride);
      this.pages.push(this.data);
      this.used=0
    }
    const i=this.used;
    const d=this.data;
    d[i]=this.x;d[i+1]=this.y;d[i+2]=this.z;d[i+3]=this.cos;d[i+4]=this.sin;
    d[i+6]=c[0];d[i+7]=c[1];d[i+8]=c[2];
    if(n){d[i+9]=n[0];d[i+10]=n[1];d[i+11]=n[2]}
    d[i+12]=u;d[i+13]=v;
    this.used+=stride;
    return i
  }
  v(p,n,k,u,v,tile){
    const i=this.begin(n,k,u,v),d=this.data;
    d[i+5]=1;
    d[i+16]=p[0];d[i+17]=p[1];d[i+18]=p[2];
    this.tile.push(tile)
  }
  quad(a,b,c,p,color=0xffffff,mat=0,w=1,h=1,u=0,v=0,normal=null){
    const i=this.begin(normal,rgb(color),u,v),d=this.data;
    d[i+5]=normal?4:0;
    d[i+14]=w;d[i+15]=h;
    d[i+16]=a[0];d[i+17]=a[1];d[i+18]=a[2];
    d[i+19]=b[0];d[i+20]=b[1];d[i+21]=b[2];
    d[i+22]=c[0];d[i+23]=c[1];d[i+24]=c[2];
    d[i+25]=p[0];d[i+26]=p[1];d[i+27]=p[2];
    const j=this.tile.length;
    this.tile.push(mat,mat,mat,mat);
    this.idx.push(j,j+1,j+2,j,j+2,j+3);
    return this
  }
  expand(wasm){
    const {pages,used,tile,idx,wallTargets}=this;
    const ptrWalls=wasm.panel_walls(wallTargets?.length??0);
    const ptr=wasm.panel_input(),memory=wasm.memory.buffer;
    const scratch=new Float64Array(memory,ptr,stride*page);
    const delta=wallTargets&&new Int8Array(tile.length*3);
    if(delta){
      const walls=new Float64Array(memory,ptrWalls,wallTargets.length*7);
      for(let j=0;j<wallTargets.length;j++)walls.set(wallTargets[j],7*j)
    }
    const pos=new Float32Array(tile.length*3),ns=new Float32Array(pos.length);
    const uv=new Float32Array(tile.length*2),col=new Float32Array(pos.length);
    let n=0;
    for(const d of pages){
      const end=d===this.data?used:d.length;
      scratch.set(d.subarray(0,end));
      const layout=wasm.panel_expand(end/stride);
      const [k,p,t,u,c,w]=new Uint32Array(memory,layout,6);
      pos.set(new Float32Array(memory,p,k*3),n*3);
      ns.set(new Float32Array(memory,t,k*3),n*3);
      uv.set(new Float32Array(memory,u,k*2),n*2);
      col.set(new Float32Array(memory,c,k*3),n*3);
      if(delta)delta.set(new Int8Array(memory,w,k*3),n*3);
      n+=k
    }
    if(n!==tile.length)throw Error('Incomplete facade geometry');
    this.tagWindows({pos,ns,uv,tile});
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(ns,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('tint',new T.BufferAttribute(col,3));
    g.setAttribute('tile',new T.Float32BufferAttribute(tile,1));
    if(delta)g.setAttribute('wallDelta',new T.BufferAttribute(delta,3,true));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g
  }
  release(){
    for(const d of this.pages)if(pool.length<16)pool.push(d);
    this.data=null;this.pages.length=0
  }
  // Replay only the attributes still pending. The original indices and
  // material tags can already include custom edits. Do not run building()
  // twice or sample a height field after memory.grow in the worker.
  restore(){
    const m=new Batch();
    for(const d of this.pages){
      const end=d===this.data?this.used:d.length;
      const vec=i=>[d[i],d[i+1],d[i+2]];
      for(let i=0;i<end;i+=stride){
        m.x=d[i];m.y=d[i+1];m.z=d[i+2];m.cos=d[i+3];m.sin=d[i+4];
        const mode=d[i+5],c=vec(i+6),n=mode?vec(i+9):null;
        if(mode===1)m.v(vec(i+16),n,c,d[i+12],d[i+13],0);
        else m.quad(vec(i+16),vec(i+19),vec(i+22),vec(i+25),
          c,0,d[i+14],d[i+15],d[i+12],d[i+13],n)
      }
    }
    this.release();
    for(const key of Object.keys(fields)){
      delete this[key];
      this[key]=m[key]
    }
    this.v=m.v;this.quad=m.quad;this.wasm=null;
    this.deferWindows=null;
    this.tagWindows(this)
  }
  finish(){
    if(!this.wasm||!this.idx.length)return this;
    // Finish all survey reads before letting the worker grow its WASM
    // heap. The transferable arrays are independent of both scratch areas.
    try{
      const g=this.expand(this.wasm);
      this.release();
      const {tile,idx,street}=this;
      return {tile,idx,street,geometry:()=>g,mesh:Batch.prototype.mesh}
    }catch{
      failed.add(this.wasm);
      this.restore();
      return this
    }
  }
}
