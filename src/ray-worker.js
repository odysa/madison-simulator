import {buildField} from './ray-bvh.js';
import {staticBuilder} from './ray-kernel.js';
let construct;

// Geometry is immutable for the lifetime of a streamed batch. The main
// thread retains the vertex buffers it needs for drawing. Only newly
// entered meshes cross this boundary, even when many share one attribute.
let cache=new Map();
let coverCtx=null;

function extractCover(bitmap){
  if(!coverCtx){
    const c=new OffscreenCanvas(128,128);
    coverCtx=c.getContext('2d',{willReadFrequently:true,alpha:false});
    coverCtx.imageSmoothingQuality='high'
  }
  // Match terrainCover's filtering, including the two-pixel gutter.
  coverCtx.fillStyle='#000';
  coverCtx.fillRect(0,0,128,128);
  coverCtx.drawImage(bitmap,2,2,bitmap.width-4,bitmap.height-4,0,0,128,128);
  const pixels=coverCtx.getImageData(0,0,128,128).data;
  if(coverCtx.isContextLost?.())throw Error('Terrain readback lost');
  return pixels
}

self.onmessage=({data:job})=>{
  // Only replace the cache after every snapshot works. A failed worker
  // readback can then retry with the same known geometry on the main thread.
  try{
    for(const item of job.added)if(item.coverBitmap)item.cover=extractCover(item.coverBitmap)
  }catch{
    self.postMessage({retryCover:true});
    return
  }finally{
    for(const item of job.added)if(item.coverBitmap){
      item.coverBitmap.close();
      delete item.coverBitmap
    }
  }
  const next=new Map();
  for(const key of job.keepKeys)if(cache.has(key))next.set(key,cache.get(key));
  for(const item of job.added)next.set(item.id,item);
  cache=next;
  const active=[];
  for(const key of job.keys){
    const item=cache.get(key);
    if(item)active.push(item);
  }
  construct??=staticBuilder(job.wasm!==false);
  const result=construct.select(active,job)??buildField(active,job.eye,job.limit,job.distance,job.extraRows,construct);
  result.selectionKind??='js';
  // Bucket texture height so repeated rebuilds reuse the existing GPU texture
  // in place instead of reallocating a multi-megabyte Float32 texture.
  const prevRows=job.prevRows||0;
  const targetRows=(prevRows&&result.rows<=prevRows&&result.rows>=prevRows-64)
    ?prevRows
    :Math.ceil(result.rows/16)*16;
  if(targetRows>result.rows){
    const padded=new Float32Array(targetRows*result.width*4);
    padded.set(result.data);
    result.data=padded;
    result.rows=targetRows;
  }
  self.postMessage(result,[result.data.buffer])
};
