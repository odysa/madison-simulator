// Shadows preserve traversal order. The eye pass sorts by renderOrder,
// then by distance in opposite directions for opaque and blended surfaces.
const front=(a,b)=>a.order-b.order||a.z-b.z;
const back=(a,b)=>a.order-b.order||b.z-a.z;
const failed=new WeakSet();
const scratch=[];
export function drawOrder(items,reverse,wasm){
  const n=items.length,compare=reverse?back:front;
  if(n<128||n>32768||!wasm?.draw_sort||failed.has(wasm))return items.sort(compare);
  try{
    const ptr=wasm.draw_keys(n);
    const pairs=new Float64Array(wasm.memory.buffer,ptr,n*2);
    for(let i=0;i<n;i++){
      const {order,z}=items[i];
      if(!Number.isFinite(order)||!Number.isFinite(z))return items.sort(compare);
      pairs[2*i]=order;pairs[2*i+1]=z
    }
    const out=wasm.draw_sort(n,reverse);
    const ids=new Uint32Array(wasm.memory.buffer,out,n);
    // Keep the original references intact until all WASM reads finish.
    for(let i=0;i<n;i++)scratch[i]=items[ids[i]];
    for(let i=0;i<n;i++)items[i]=scratch[i];
    return items
  }catch{
    failed.add(wasm);
    return items.sort(compare)
  }finally{scratch.length=0}
}
