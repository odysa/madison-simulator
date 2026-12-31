export function rayKernel(wasm){
  return (records,count,extraRows=0)=>{
    if(!Number.isInteger(count)||count<0||count*16>records.length||count>86000||
       !Number.isInteger(extraRows)||extraRows<0||extraRows>512)throw Error('Invalid BVH job');
    const ptr=wasm.bvh_input(count);
    new Float32Array(wasm.memory.buffer,ptr,count*16).set(records.subarray(0,count*16));
    return readTree(wasm,count,extraRows)
  };
}

export function readTree(wasm,count,extraRows){
  const address=wasm.bvh_run(extraRows);
  const [rows,end,leaves,deepest]=new Uint32Array(wasm.memory.buffer,wasm.bvh_stats(),4);
  const data=new Float32Array(wasm.memory.buffer,address,rows*4096).slice();
  return {data,width:1024,rows,end,count,leaves,deepest};
}
