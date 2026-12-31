import {openDistrict,districtPacket,lakePacket} from './district-packets.js';
import {terrainPacketBuilder} from './terrain-kernel.js';
let world,terrain;
self.onmessage=({data})=>{
  if(data.seed){world=openDistrict(data.seed);terrain=null;return}
  const transfer=[];
  if(data.terrain){
    try{
      terrain??=terrainPacketBuilder(world);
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
    const lake=lakePacket(world,data.lake,transfer);
    self.postMessage({lake},transfer);
    return
  }
  const packet=districtPacket(data,world,transfer);
  const bytes=transfer.reduce((n,b)=>n+b.byteLength,0);
  self.postMessage({packet,bytes},transfer)
};
