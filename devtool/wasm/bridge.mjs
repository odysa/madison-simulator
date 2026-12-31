// Only the lab imports these adapters. WASM buffers are scratch space.
// The returned results have standalone buffers that Three or a worker can keep.
import * as T from 'three';
import {terrainGeo} from '../../src/ground.js';
import {terrain} from '../../src/henry.js';

export {rayKernel} from '../../src/ray-bridge.js';

export function specialTile(w,x,z){
  // One extra altitude query on each side for exact surface normals.
  const touches=(west,north,east,south)=>x<=east+1.5 && z<=south+1.5 && x+129.5>=west && z+129.5>=north;
  return touches(-42,-20,144,60)||touches(-309,177,-295,197)||
    !!(w.east&&touches(terrain.west,terrain.north,terrain.east,terrain.south));
}

export function terrainKernel(wasm,w){
  const [west,north,east,south]=w.bounds;
  const size=((east-west)/2+1)*((south-north)/2+1);
  if(size!==w.elevation.length||!(w.elevation instanceof Int16Array))throw Error('Bad height field');
  const addr=wasm.terrain_grid(...w.bounds);
  new Int16Array(wasm.memory.buffer,addr,size).set(w.elevation);
  return (world,x,z,step,scale)=>{
    if(world!==w || x%128 || z%128 || ![2,4,8,16].includes(step) || specialTile(w,x,z))
      return terrainGeo(world,x,z,step,scale);
    const n=wasm.terrain_mesh(x,z,step,scale);
    if(!n)return;
    const g=new T.BufferGeometry();
    const bytes=wasm.memory.buffer;
    const bind=(name,address,width)=>{
      const data=new Float32Array(bytes,address,n*width).slice();
      g.setAttribute(name,new T.BufferAttribute(data,width));
    };
    bind('position',wasm.terrain_positions(),3);
    bind('normal',wasm.terrain_normals(),3);
    bind('uv',wasm.terrain_uvs(),2);
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,wasm.terrain_indices(),wasm.terrain_index_count()).slice(),1));
    g.userData.needsClip=!!wasm.terrain_clip();
    return g;
  };
}

export function linesFor(road){
  const [kind,width,surface,,p]=road;
  if(surface!==1||kind===5||kind===6||kind===7||width<.72||width>12)return null;
  const lines=[];
  let length=0;
  for(let k=2;k<p.length;k+=2){
    const a=p[k-2],b=p[k-1],c=p[k],d=p[k+1],dx=c-a,dz=d-b,L=Math.hypot(dx,dz);
    if(!L)continue;
    lines.push(a,b,c,d,.5*width,dx/L,dz/L,L,length,0);
    length+=L;
  }
  if(length<.63)return null;
  const aim=Math.max(1.52,Math.min(2.37,width*(width>3.12?.515:1.)));
  const pitch=2048*Math.max(1,Math.round(length/aim))/length;
  for(let i=9;i<lines.length;i+=10)lines[i]=pitch;
  return Float64Array.from(lines);
}

export function walkKernel(wasm){
  const pointer=wasm.walk_sine();
  const table=new Uint8Array(wasm.memory.buffer,pointer,2048);
  for(let i=0;i<table.length;i++)table[i]=Math.round(127.5+127.5*Math.sin(2*Math.PI*i/2048));
  // The baseline survey roads are immutable for the duration of a replay.
  // Store derived segment lengths once per road. Account for gathering
  // records and copying each changed rectangle in every timed call.
  const memo=new WeakMap(),parts=[];
  let previous=null;
  return (data,roads,x,z,left=0,top=0,right=512,bottom=512)=>{
    if(roads!==previous){
      let length=0;
      parts.length=0;
      for(const road of roads){
        if(!memo.has(road))memo.set(road,linesFor(road));
        const a=memo.get(road);
        if(!a)continue;
        parts.push(a);
        length+=a.length;
      }
      const ptr=wasm.walk_segments(length/10);
      const input=new Float64Array(wasm.memory.buffer,ptr,length);
      let at=0;
      for(const line of parts){input.set(line,at);at+=line.length;}
      previous=roads;
    }
    const ptr=wasm.walk_raster(x,z,left,top,right,bottom);
    const stride=(right-left)*4;
    const bytes=new Uint8Array(wasm.memory.buffer,ptr,stride*(bottom-top));
    if(stride===2048)data.set(bytes,top*stride);
    else for(let y=top,k=0;y<bottom;y++,k+=stride)
      data.set(bytes.subarray(k,k+stride),4*(y*512+left));
  };
}
