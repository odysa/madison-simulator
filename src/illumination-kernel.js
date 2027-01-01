// All transfers are paged. A WebAssembly trap discards the partial image
// and leaves the compressed source available to the JS decoder.
export function expandLighting(wasm,src,data,width,size){
  if(!wasm||!Number.isSafeInteger(width)||width<=0||size%(2*width))return false;
  try{
    const page=width*32,ptr=wasm.light_rows(page);
    const input=new Uint8Array(wasm.memory.buffer,ptr,page*4);
    const output=new Uint8Array(wasm.memory.buffer,ptr+page*4,page*4);
    for(let half=0;half<2;half++){
      const end=(half+1)*size/2,alpha=!half||src.length===4*size;
      for(let i=half*size/2;i<end;i+=page){
        const n=Math.min(page,end-i);
        for(let j=0;j<(alpha?4:3);j++){
          const start=j*size+i;
          input.set(src.subarray(start,start+n),j*n)
        }
        wasm.light_expand(n,width,half,alpha);
        data.set(output.subarray(0,n*4),4*i)
      }
    }
    return true
  }catch{return false}
}

// The two textures are built consecutively at startup. Release the score
// grid and result before another kernel can require a larger scratch page.
export function reflectionPixels(wasm,world,{W,H,S,ox,oz},trees){
  if(!wasm)return;
  const page=2048,words=page*(trees?4:5);
  try{
    const ptr=wasm.reflect_grid(W,H,S,ox,oz,trees,words);
    const input=new Float64Array(wasm.memory.buffer,ptr,words);
    let k=0;
    if(trees){
      for(const [x,z,h,evergreen] of world.trees){
        if(x<ox||x>=ox+W*S||z<oz||z>=oz+H*S||h<2.25)continue;
        input[k++]=x;input[k++]=world.altitude(x,z);input[k++]=z;input[k++]=evergreen?-h:h;
        if(k===words){wasm.reflect_trees(page);k=0}
      }
      if(k)wasm.reflect_trees(k/4)
    }else{
      for(const b of world.buildings){
        if(b[4]<3)continue;
        const line=b[6][0],warm=b[7]==='brick'||b[0]===37804098||b[0]===37723611;
        const base=(Math.max(0,Math.min(127,Math.round(b[3]*2)))<<1)+(warm?1:0);
        const code=base+(Math.max(1,Math.min(255,Math.round((b[3]+b[4])*2)))<<8);
        for(let i=0,j=line.length-2;i<line.length;j=i,i+=2){
          input[k++]=line[j];input[k++]=line[j+1];input[k++]=line[i];input[k++]=line[i+1];input[k++]=code;
          if(k===words){wasm.reflect_walls(page);k=0}
        }
      }
      if(k)wasm.reflect_walls(k/5)
    }
    const Type=trees?Uint16Array:Uint8Array;
    return new Type(wasm.memory.buffer,wasm.reflect_output(),W*H*4).slice()
  }catch{/* Use the independent JS grid. */}
  finally{wasm.reflect_release?.()}
}
