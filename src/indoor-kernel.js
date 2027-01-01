// Room authors continue to use Workshop, including its seats, held props
// and material charts. Submit one page of quads at a time. A JS copy of
// the source commands survives memory growth or an interrupted WASM call.
import {nativeKernels} from './walk-bridge.js';

const stride=43,limit=1024;
const failed=new WeakSet();
export function indoorBatch(room,wasm=nativeKernels('indoor')){
  if(!wasm?.indoor_page||room.bake||failed.has(wasm))return room;
  const data=new Float64Array(limit*stride),rows=new Uint32Array(18);
  const oldQuad=room.quad,oldFlush=room.flush,oldEnd=room.end;
  let faces=0,first=0,base=0;

  function replay(){
    const b=room.target;
    b.vertices=first;b.indices=base;
    const {origin,c,s}=room;
    const vec=i=>[data[i],data[i+1],data[i+2]];
    for(let i=0;i<faces*stride;i+=stride){
      room.origin=vec(i+12);room.c=data[i+15];room.s=data[i+16];
      const uv=data[i+21]?Array.from(data.subarray(i+22,i+22+data[i+21])):null;
      const normals=!data[i+30]?null:data[i+30]===1?vec(i+31):
        Array.from({length:data[i+20]},(_,j)=>vec(i+31+3*j));
      oldQuad.call(room,vec(i),vec(i+3),vec(i+6),data[i+20]===3?null:vec(i+9),data[i+17],data[i+18],uv,normals)
    }
    Object.assign(room,{origin,c,s})
  }
  function commit(){
    if(!faces)return;
    const b=room.target,{charts}=room,large=charts.large.length;
    try{
      const ptr=wasm.indoor_input(),buffer=wasm.memory.buffer;
      const [input,state]=new Uint32Array(buffer,ptr,2);
      new Float64Array(buffer,input,faces*stride).set(data.subarray(0,faces*stride));
      rows[0]=charts.height;rows[1]=charts.samples;
      for(let j=1;j<=8;j++){
        rows[j*2]=charts.rows[j]?.x??0;rows[j*2+1]=charts.rows[j]?.y??0
      }
      new Uint32Array(buffer,state,18).set(rows);
      const layout=wasm.indoor_page(faces,first,2048),memory=wasm.memory.buffer;
      const [nv,ne,nl,pos,normal,uv,light,finish,idx,patches,updated]=new Uint32Array(memory,layout,11);
      if(first+nv!==b.vertices||base+ne!==b.indices||nl>faces)throw Error('Incomplete room geometry');
      b.xyz.set(new Float32Array(memory,pos,nv*3),3*first);
      b.norm.set(new Int8Array(memory,normal,nv*3),3*first);
      b.tex.set(new Float32Array(memory,uv,nv*2),2*first);
      b.light.set(new Uint16Array(memory,light,nv*2),2*first);
      b.finish.set(new Uint8Array(memory,finish,nv*4),4*first);
      b.idx.set(new Uint32Array(memory,idx,ne),base);
      const more=new Uint32Array(memory,patches,nl*4);
      rows.set(new Uint32Array(memory,updated,18));
      for(let j=0;j<more.length;j+=4)charts.large.push([more[j],more[j+1],b,more[j+2],undefined,more[j+3]]);
      charts.height=rows[0];charts.samples=rows[1];
      for(let j=1;j<=8;j++)if(rows[j*2]){
        const row=charts.rows[j]??={};
        row.x=rows[j*2];row.y=rows[j*2+1]
      }
    }catch{
      failed.add(wasm);
      charts.large.length=large;
      room.quad=oldQuad;
      replay()
    }
    faces=0
  }
  function write(i,p){
    data[i]=p[0];data[i+1]=p[1];data[i+2]=p[2]
  }
  room.quad=function(a,b,c,d,color,f=0,uv,normals){
    const target=this.target;
    // Workshop owns buffer growth. Flush before letting the reference
    // writer grow it, or handling a nonstandard hand-authored unwrap.
    if(target.vertices+4>target.limit||uv&&uv.length!==4&&uv.length!==8&&(d||uv.length!==6)){
      commit();
      return oldQuad.apply(this,arguments)
    }
    if(!faces){first=target.vertices;base=target.indices}
    const i=faces++*stride,n=d?4:3;
    write(i,a);write(i+3,b);write(i+6,c);write(i+9,d||c);
    write(i+12,this.origin);
    data[i+15]=this.c;data[i+16]=this.s;data[i+17]=color;data[i+18]=f;
    data[i+19]=this.density[f]||0;data[i+20]=n;data[i+21]=uv?.length||0;
    if(uv)for(let j=0;j<uv.length;j++)data[i+22+j]=uv[j];
    const style=normals?(typeof normals[0]==='number'?1:n):0;
    data[i+30]=style;
    if(style===1)write(i+31,normals);
    else for(let j=0;j<style;j++)write(i+31+3*j,normals[j]);
    target.vertices+=n;target.indices+=d?6:3;
    if(faces===limit)commit()
  };
  room.flush=function(){commit();oldFlush.call(this)};
  room.end=function(){
    try{return oldEnd.call(this)}
    finally{
      delete this.quad;delete this.flush;delete this.end
    }
  };
  return room
}
