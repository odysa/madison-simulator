// Share the copied stream only for a synchronous visit to one district.
// Separate the letter decals and filter distant shadow faces in one scan.
export function shadowKernel(wasm,letters,patina){
  if(!wasm)return;
  let positions,materials;
  return (g,depth)=>{
    const p=g.attributes.position,t=g.attributes.tile,ids=g.index?.array;
    if(!ids||ids.length<900||ids.length>1572864||ids.length%3||p?.count>524288||p?.itemSize!==3||
        !t||t.itemSize!==1||t.count!==p.count||t.isInterleavedBufferAttribute||p.isInterleavedBufferAttribute||
        !(p.array instanceof Float32Array)||!(ids instanceof Uint16Array||ids instanceof Uint32Array))return;
    try{
      if(positions!==p||materials!==t){
        const ptr=wasm.shadow_vertices(p.count);
        const attributes=new Float32Array(wasm.memory.buffer,ptr,p.count*4);
        attributes.set(p.array);attributes.set(t.array,3*p.count);
        positions=p;materials=t
      }
      const ptr=wasm.shadow_indices(ids.length);
      new Uint32Array(wasm.memory.buffer,ptr,ids.length).set(ids);
      const n=wasm.shadow_filter(letters,patina,!depth);
      const buffer=wasm.memory.buffer,count=wasm.shadow_count();
      let keep=null;
      if(count&&count<=ids.length*.92)keep=new ids.constructor(new Uint32Array(buffer,wasm.shadow_keep(),count));
      if(n!==ids.length){
        ids.set(new Uint32Array(buffer,wasm.shadow_order(),ids.length));
        g.userData.casterCount=n
      }
      return {keep}
    }catch{positions=materials=null}
  }
}
