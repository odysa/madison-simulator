import {buildField} from './ray-bvh.js';

// Geometry is immutable for the lifetime of a streamed batch. The main
// thread retains the vertex buffers it needs for drawing. Only newly
// entered meshes cross this boundary, even when many share one attribute.
let cache=new Map();
self.onmessage=({data:job})=>{
  const next=new Map();
  for(const key of job.keys)if(cache.has(key))next.set(key,cache.get(key));
  for(const item of job.added)next.set(item.id,item);
  cache=next;
  const result=buildField([...cache.values()],job.eye,job.limit,job.distance,job.extraRows);
  self.postMessage(result,[result.data.buffer])
};
