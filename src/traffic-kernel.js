// Pack once per physics substep. Car-specific lane rules and player
// emergency braking still run in the original order.
const failed=new WeakSet();
export function pedestrianBatch(wasm,users,units){
  if(!wasm||failed.has(wasm)||users.length<8||units<8)return;
  const rest=[];
  try{
    let n=0;
    for(const p of users)if(p.car||p.mine)rest.push(p);else n++;
    if(n<8)return;
    const ptr=wasm.traffic_buffer(n);
    const data=new Float64Array(wasm.memory.buffer,ptr,n*5);
    let i=0;
    for(const p of users){
      if(p.car||p.mine)continue;
      data[i++]=p.x;data[i++]=p.z;data[i++]=p.vx;data[i++]=p.vz;data[i++]=p.radius
    }
    return {rest,gap(v){
      try{return wasm.traffic_gap(v.x,v.z,v.dx,v.dz,v.half,v.width,v.speed)}
      catch{failed.add(wasm);return undefined}
    }}
  }catch{failed.add(wasm)}
}
