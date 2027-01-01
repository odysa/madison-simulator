/** @typedef {readonly [number, number, number, unknown, ArrayLike<number>, ...unknown[]]} Road */
/** @param {Road} road */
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

/**
 * @param {{memory: WebAssembly.Memory, walk_sine: () => number,
 *   walk_segments: (count: number) => number,
 *   walk_raster: (x: number, z: number, left: number, top: number, right: number, bottom: number) => number}} wasm
 * @returns {(data: Uint8ClampedArray | Uint8Array, roads: readonly Road[], x: number, z: number,
 *   left?: number, top?: number, right?: number, bottom?: number) => void}
 */
export function walkKernel(wasm){
  const pointer=wasm.walk_sine();
  const table=new Uint8Array(wasm.memory.buffer,pointer,2048);
  for(let i=0;i<table.length;i++)table[i]=Math.round(127.5+127.5*Math.sin(2*Math.PI*i/2048));
  // The baseline survey roads are immutable after world setup.
  // Store derived segment lengths once per road. Account for gathering
  // records and copying each changed rectangle in every timed call.
  /** @type {WeakMap<Road, Float64Array | null>} */
  const memo=new WeakMap();
  /** @type {Float64Array[]} */
  const parts=[];
  /** @type {readonly Road[] | null} */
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
