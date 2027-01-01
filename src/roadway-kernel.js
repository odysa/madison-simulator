// The street grid is finalized by Campus. Each worker / game owns its
// survey. No cache state or functions are added to the transferable grid.
const indices=new WeakMap(),owners=new WeakMap();
export function indexRoadways(world,wasm){
  const grid=world.street;
  if(!wasm||!grid?.cells)return false;
  try{
    const offsets=new Map(),bins=new WeakMap();
    let words=0,count=0;
    for(const cell of grid.cells.values()){
      bins.set(cell,{first:count,size:cell.length});
      count+=cell.length;
      for(const r of cell)if(r[0]!==5&&!offsets.has(r)){
        offsets.set(r,words);
        words+=1+r[4].length
      }
    }
    // Invalidate before resizing. A trap in the second allocation must
    // never let the previous grid query a partially replaced survey.
    owners.delete(wasm.memory);
    const coords=wasm.road_points(words),entries=wasm.road_entries(count);
    const memory=wasm.memory.buffer;
    const values=new Float64Array(memory,coords,words),links=new Uint32Array(memory,entries,2*count);
    for(const [r,offset] of offsets){
      values[offset]=r[1]*.5+.06;
      values.set(r[4],offset+1)
    }
    let i=0;
    for(const cell of grid.cells.values())for(const r of cell){
      const offset=offsets.get(r);
      links[i++]=offset??0;
      links[i++]=offset===undefined?0:offset+1+r[4].length
    }
    const index={wasm,bins};
    owners.set(wasm.memory,index);
    indices.set(grid,index);
    return true
  }catch{return false}
}

// null requests the independent reference. Undefined means no matching road.
export function indexedRoad(grid,roads,x,z){
  const index=indices.get(grid);
  if(!index||owners.get(index.wasm.memory)!==index)return null;
  const bin=index.bins.get(roads);
  if(bin?.size!==roads.length)return null;
  try{
    const i=index.wasm.road_at(bin.first,bin.size,x,z);
    return i<0?undefined:roads[i]
  }catch{
    indices.delete(grid);
    return null
  }
}
