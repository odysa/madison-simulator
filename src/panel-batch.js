import * as T from 'three';
import {Batch,rgb} from './mesh.js';

// Collect in fixed pages. Each command has the transform (5), type (1),
// colour (3), optional normal (3), UV and span (4), and up to four corners.
// Keep at most 3.5 MiB of idle pages, independent of the largest block.
const stride=28,page=1024,pool=[];
const failed=new WeakSet();
// See the matching cases in panels.rs. Commands hold two vertex offsets,
// an operation and at most eleven double-precision parameters.
const editTypes={grade:0,lean:1,rotate:2,pitch:3,light:4,tint:5,arcade:6};
export function staticBatch(wasm){
  return wasm?.panel_input&&!failed.has(wasm)?new Panels(wasm):new Batch()
}
export function facadeBatch(items,world,lod,wasm,building){
  const batch=staticBatch(wasm);
  for(const b of items)building(batch,b,world,lod);
  return batch.finish?.()??batch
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
  // The caller records a disjoint, already-emitted span. Apply the
  // transform once, after rotation and before rounding to float32.
  gradeVertices(first,x,z,dx,dz,grade){
    this.editVertices(first,'grade',[x,z,dx,dz,grade],(m,end)=>{
      for(let i=3*first;i<3*end;i+=3)m.pos[i+1]+=grade*((m.pos[i]-x)*dx+(m.pos[i+2]-z)*dz)
    })
  }
  editVertices(first,kind,args,replay,end=this.tile.length){
    if(first===end)return;
    if(!this.wasm||first<(this.edits?.at(-1)?.end??0)||args.length>11||!Object.hasOwn(editTypes,kind)){
      if(this.wasm)this.restore();
      replay(this,end);return
    }
    const row=[first,end,editTypes[kind],...args];
    (this.edits??=[]).push({row,end,replay})
  }
  // Room and shop tags depend on finished positions. Limit their scan
  // to the original building, even when the next one shares a material.
  deferWindows(fn){
    (this.windows??=[]).push([fn,this.tile.length])
  }
  tagWindows(attributes){
    for(const [fn,end] of this.windows??[])fn(attributes,end)
  }
  begin(n,c,u,v,vertices=4){
    if(this.used===stride*page||this.vertices+vertices>page*4){
      if(this.data)this.data.used=this.used;
      this.data=pool.pop()??new Float64Array(page*stride);
      this.pages.push(this.data);
      this.used=0;this.vertices=0
    }
    this.vertices+=vertices;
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
    const i=this.begin(n,k,u,v,1),d=this.data;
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
  // Two folded leaves sharing the stem. Per-plant rules and random
  // draws stay in the original JS builder, including the riverbank.
  foldedSpray(p,axis,width,tilt,color,tile,normal,fold,replay){
    const i=this.begin(normal,rgb(color),0,0,8),d=this.data;
    this.replaySpray=replay;
    d[i+5]=8;d[i+16]=p[0];d[i+17]=p[1];d[i+18]=p[2];
    d[i+19]=axis[0];d[i+20]=axis[1];d[i+21]=axis[2];
    d[i+22]=width;d[i+23]=tilt;d[i+24]=fold;
    const j=this.tile.length;
    this.tile.push(tile,tile,tile,tile,tile,tile,tile,tile);
    this.idx.push(j,j+1,j+2,j,j+2,j+3,j+4,j+5,j+6,j+4,j+6,j+7)
  }
  // Keep the editable material and index arrays. The trigonometry,
  // silhouette, normal and transformed position streams are expanded in Rust.
  tube(a,b,r,s,color,segments=7,tile=0,len=0,caps=false){
    const amount=2*(segments+1)+(caps?segments*((r>0)+(s>0)):0);
    if(!Number.isSafeInteger(segments)||segments<1||amount>page*4)
      return super.tube(a,b,r,s,color,segments,tile,len,caps);
    const i=this.begin(null,rgb(color),segments,len||1,amount),d=this.data;
    d[i+5]=5;d[i+16]=a[0];d[i+17]=a[1];d[i+18]=a[2];
    d[i+19]=b[0];d[i+20]=b[1];d[i+21]=b[2];d[i+22]=r;d[i+23]=s;d[i+24]=caps?1:0;
    const start=this.tile.length;
    for(let i=0;i<=segments;i++){
      this.tile.push(tile,tile);
      if(i){
        const j=start+2*i;
        this.idx.push(j-2,j,j+1,j-2,j+1,j-1)
      }
    }
    if(caps)for(let top=0;top<2;top++){
      if((top?s:r)<=0)continue;
      const base=this.tile.length;
      for(let k=0;k<segments;k++){
        this.tile.push(tile);
        if(k>1)this.idx.push(base,top?base+k-1:base+k,top?base+k:base+k-1)
      }
    }
    return this
  }
  grid(sides,steps,tile){
    const start=this.tile.length;
    for(let j=0;j<=steps;j++)for(let i=0;i<=sides;i++){
      this.tile.push(tile);
      if(i&&j){
        const k=start+j*(sides+1)+i;
        this.idx.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1)
      }
    }
    return this
  }
  oval(x,y,z,a,b,r,color,sides=10,rings=6,mat=0,portion=1){
    const count=(sides+1)*(rings+1);
    if(!Number.isInteger(rings)||!Number.isInteger(sides)||sides<1||rings<1||count>page*4||!a||!b||!r)
      return super.oval(x,y,z,a,b,r,color,sides,rings,mat,portion);
    const i=this.begin(null,rgb(color),sides,rings,count),d=this.data;
    d[i+5]=6;d[i+16]=x;d[i+17]=y;d[i+18]=z;
    d[i+19]=a;d[i+20]=b;d[i+21]=r;d[i+22]=portion;
    return this.grid(sides,rings,mat)
  }
  ring(x,y,z,r,thick,color,steps=22,sides=5,plane='xy',a=0,b=Math.PI*2){
    const count=(sides+1)*(steps+1);
    if(!Number.isInteger(steps)||!Number.isInteger(sides)||sides<1||steps<1||count>page*4)
      return super.ring(x,y,z,r,thick,color,steps,sides,plane,a,b);
    const i=this.begin(null,rgb(color),sides,steps,count),d=this.data;
    d[i+5]=7;d[i+16]=x;d[i+17]=y;d[i+18]=z;
    d[i+19]=r;d[i+20]=thick;d[i+21]=a;d[i+22]=b;d[i+23]=plane==='xy'?0:plane==='zy'?1:2;
    return this.grid(sides,steps,0)
  }
  expand(wasm){
    const {pages,used,tile,idx,wallTargets}=this;
    const ptrWalls=wasm.panel_walls(wallTargets?.length??0);
    const ptrGrades=this.edits&&wasm.panel_grades(this.edits.length);
    const ptr=wasm.panel_input(),memory=wasm.memory.buffer;
    if(this.edits){
      const rows=new Float64Array(memory,ptrGrades,this.edits.length*14);
      for(let j=0;j<this.edits.length;j++)rows.set(this.edits[j].row,14*j)
    }
    const scratch=new Float64Array(memory,ptr,stride*page);
    const delta=wallTargets&&new Int8Array(tile.length*3);
    if(delta){
      const walls=new Float64Array(memory,ptrWalls,wallTargets.length*7);
      for(let j=0;j<wallTargets.length;j++)walls.set(wallTargets[j],7*j)
    }
    const pos=new Float32Array(tile.length*3),ns=new Float32Array(pos.length);
    const uv=new Float32Array(tile.length*2),col=new Float32Array(pos.length);
    let n=0,last=0;
    for(const d of pages){
      const end=d===this.data?used:d.used;
      scratch.set(d.subarray(0,end));
      const layout=wasm.panel_expand(end/stride);
      const [k,p,t,u,c,w]=new Uint32Array(memory,layout,6);
      pos.set(new Float32Array(memory,p,k*3),n*3);
      ns.set(new Float32Array(memory,t,k*3),n*3);
      uv.set(new Float32Array(memory,u,k*2),n*2);
      col.set(new Float32Array(memory,c,k*3),n*3);
      if(delta)delta.set(new Int8Array(memory,w,k*3),n*3);
      n+=k;last=k
    }
    if(n!==tile.length)throw Error('Incomplete facade geometry');
    const start=wasm.panel_center(last);
    if(n>last){
      const scratch=new Float32Array(memory,start,12*page);
      for(let i=0;i<n-last;i+=4*page){
        const k=Math.min(4*page,n-last-i);
        scratch.set(pos.subarray(i*3,(i+k)*3));
        wasm.panel_radius(k)
      }
    }
    const sphere=new Float64Array(memory,wasm.panel_sphere(),4);
    const bounds=new T.Sphere(new T.Vector3().fromArray(sphere),sphere[3]);
    this.tagWindows({pos,ns,uv,tile});
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(ns,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('tint',new T.BufferAttribute(col,3));
    g.setAttribute('tile',new T.Float32BufferAttribute(tile,1));
    if(delta)g.setAttribute('wallDelta',new T.BufferAttribute(delta,3,true));
    g.setIndex(idx);
    g.boundingSphere=bounds;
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
      const end=d===this.data?this.used:d.used;
      const vec=i=>[d[i],d[i+1],d[i+2]];
      for(let i=0;i<end;i+=stride){
        m.x=d[i];m.y=d[i+1];m.z=d[i+2];m.cos=d[i+3];m.sin=d[i+4];
        const mode=d[i+5],c=vec(i+6),n=mode?vec(i+9):null;
        if(mode===1)m.v(vec(i+16),n,c,d[i+12],d[i+13],0);
        else if(mode===8)this.replaySpray(m,vec(i+16),vec(i+19),d[i+22],d[i+23],c,0,n,d[i+24]);
        else if(mode===5)m.tube(vec(i+16),vec(i+19),d[i+22],d[i+23],c,d[i+12],0,d[i+13],d[i+24]);
        else if(mode===6)m.oval(...vec(i+16),...vec(i+19),c,d[i+12],d[i+13],0,d[i+22]);
        else if(mode===7)m.ring(...vec(i+16),d[i+19],d[i+20],c,d[i+13],d[i+12],['xy','zy','xz'][d[i+23]],d[i+21],d[i+22]);
        else m.quad(vec(i+16),vec(i+19),vec(i+22),vec(i+25),
          c,0,d[i+14],d[i+15],d[i+12],d[i+13],n)
      }
    }
    this.release();
    for(const key of Object.keys(fields)){
      delete this[key];
      this[key]=m[key]
    }
    this.v=m.v;this.quad=m.quad;this.tube=m.tube;this.oval=m.oval;this.ring=m.ring;this.wasm=null;
    this.gradeVertices=this.editVertices=this.deferWindows=this.foldedSpray=null;
    for(const edit of this.edits??[])edit.replay(this,edit.end);
    this.tagWindows(this)
  }
  finish(){
    if(!this.wasm||!this.idx.length)return this;
    if(failed.has(this.wasm)){this.restore();return this}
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
