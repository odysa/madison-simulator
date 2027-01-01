import {openDistrict,districtPacket,lakePacket} from './district-packets.js';
import {terrainPacketBuilder,districtKernels,lakeMaps} from './terrain-kernel.js';
let world,terrain,wasm,enabled,sprays,panels;
function kernels(){
  if(!enabled)return;
  try{return wasm??=districtKernels()}
  catch{enabled=false}
}
self.onmessage=({data})=>{
  if(data.seed){
    world=openDistrict(data.seed);terrain=null;
    enabled=data.wasm!==false;sprays=data.sprays!==false;panels=data.panels!==false;
    return
  }
  const transfer=[];
  if(data.terrain){
    try{
      const api=kernels();
      if(!api)throw Error('WASM unavailable');
      terrain??=terrainPacketBuilder(world,api);
      const packets=data.terrain.map(({x,z,lod})=>{
        const tile=terrain(x,z,lod);
        if(tile)transfer.push(tile.position.buffer,tile.normal.buffer,tile.uv.buffer,tile.index.buffer);
        return tile
      });
      self.postMessage({terrain:packets},transfer)
    }catch{
      // A blocked module or trap must not disable the rest of the worker.
      self.postMessage({terrain:null})
    }
    return
  }
  if(data.lake){
    const maps=lakeMaps(data.lake.compact,kernels());
    // The skyline reads the survey too. Rebind before building the horizon.
    terrain?.refresh();
    const lake=lakePacket(world,data.lake,transfer,maps);
    self.postMessage({lake},transfer);
    return
  }
  let packet;
  try{
    const native=data.kind==='b'&&(data.lod===0||panels)||sprays&&data.kind==='t'&&data.lod<2;
    const api=native?kernels():undefined;
    packet=districtPacket(data,world,transfer,api,panels,terrain?.refresh)
  }finally{
    // Building or tree geometry may grow the same linear memory that owns the survey.
    terrain?.refresh()
  }
  const bytes=transfer.reduce((n,b)=>n+b.byteLength,0);
  self.postMessage({packet,bytes},transfer)
};
