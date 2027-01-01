// Built only after Campus has placed all surveyed and supplemental trees.
// The transferable Grid stays untouched. A new world on the same client
// invalidates the old index before the first allocation, even on failure.
const owners=new WeakMap(),indices=new WeakMap();
export function indexTrees(w,wasm){
  const grid=w.treesGrid,trees=w.trees;
  if(!wasm?.trees_index||!grid?.cells||!trees?.length)return false;
  try{
    const bins=new WeakMap();
    let count=0;
    for(const cell of grid.cells.values()){
      bins.set(cell,{first:count,length:cell.length});
      count+=cell.length
    }
    owners.delete(wasm.memory);
    const layout=wasm.trees_index(trees.length,count),memory=wasm.memory.buffer;
    const [src,refs,dst]=new Uint32Array(memory,layout,3);
    const points=new Float64Array(memory,src,trees.length*4);
    const ids=new Uint32Array(memory,refs,count);
    for(let i=0;i<trees.length;i++){
      const t=trees[i];
      points[i*4]=t[0];points[i*4+1]=t[1];points[i*4+2]=t[2];points[i*4+3]=t[3]?1:0
    }
    let j=0;
    for(const cell of grid.cells.values())for(const t of cell){
      if(trees[t.id]!==t)return false;
      ids[j++]=t.id
    }
    const index={wasm,bins,trees,size:trees.length,dst,token:{}};
    owners.set(wasm.memory,index.token);indices.set(grid,index);
    return true
  }catch{return false}
}

// Callers retain the original exact test on this conservative shortlist.
// Materialize JS references now. The next query or memory growth is safe.
export function nearbyTrees(w,x,z,r,pad,scale,deciduous=false){
  const grid=w.treesGrid,index=indices.get(grid);
  if(index&&owners.get(index.wasm.memory)===index.token&&index.trees===w.trees&&index.size===w.trees.length){
    const {wasm,bins,trees,dst}=index,s=grid.step;
    try{
      wasm.trees_begin();
      let n=0;
      for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++){
        for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
          const cell=grid.cells.get(i+65536*j);
          if(!cell)continue;
          const bin=bins.get(cell);
          if(bin?.length!==cell.length)return grid.near(x,z,r);
          n=wasm.trees_cell(bin.first,bin.length,x,z,pad,scale,deciduous)
        }
      }
      if(!n)return [];
      const ids=new Uint32Array(wasm.memory.buffer,dst,n),out=new Array(n);
      for(let i=0;i<n;i++)out[i]=trees[ids[i]];
      return out
    }catch{indices.delete(grid)}
  }
  return grid.near(x,z,r)
}
