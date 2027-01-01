// Survey polygons have stable identities after Campus finishes its site
// edits. Only immutable rings are indexed, never live occupants of a bin.
const indices=new WeakMap(),owners=new WeakMap();
export function indexFootprints(world,wasm){
  if(!wasm?.footprint_input||!world.solid?.cells||!world.paved?.cells)return false;
  try{
    const offsets=new Map();
    let n=0;
    const add=rings=>{
      if(!rings?.length||offsets.has(rings))return;
      offsets.set(rings,n);
      n+=5;
      for(const p of rings)n+=1+p.length
    };
    for(const cell of world.solid.cells.values())for(const o of cell)if(o.rings)add(o.rings);
    for(const cell of world.paved.cells.values())for(const a of cell)add(a[1]);
    owners.delete(wasm.memory);
    const ptr=wasm.footprint_input(n),data=new Float64Array(wasm.memory.buffer,ptr,n);
    for(const [rings,offset] of offsets){
      let i=offset+5,x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
      for(const p of rings){
        if(p.length%2)throw Error('Invalid survey ring');
        data[i++]=p.length;data.set(p,i);i+=p.length;
        for(let j=0;j<p.length;j+=2){
          x0=Math.min(x0,p[j]);z0=Math.min(z0,p[j+1]);
          x1=Math.max(x1,p[j]);z1=Math.max(z1,p[j+1])
        }
      }
      data[offset]=x0;data[offset+1]=z0;data[offset+2]=x1;data[offset+3]=z1;data[offset+4]=rings.length
    }
    const index={offsets,wasm};
    indices.set(world,index);owners.set(wasm.memory,index);
    return true
  }catch{return false}
}

export function footprintHit(world,rings,x,z,radius){
  const index=indices.get(world);
  if(!index||owners.get(index.wasm.memory)!==index)return;
  const offset=index.offsets.get(rings);
  if(offset===undefined)return;
  try{return !!index.wasm.footprint_hit(offset,x,z,radius)}
  catch{indices.delete(world)}
}
