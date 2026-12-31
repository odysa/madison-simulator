import {packSheets,sheetIds} from './atlas-pixels.js';

// Start decoding the first WebP while slower ones are still in flight.
// Limit the number of simultaneously decoded 2K/4K images on small GPUs.
let atlas,limit,count,decoding=0,completed=0;
const queue=[];
async function work(){
  if(!queue.length||decoding>=limit)return;
  decoding++;
  const {index,blob}=queue.shift();
  try{
    const image=await createImageBitmap(blob);
    try{atlas.copy(image,index)}finally{image.close()}
    if(++completed===count){
      self.postMessage(atlas.data,Object.values(atlas.data).map(v=>v.buffer))
    }
  }catch(error){self.postMessage({error:error.message})}
  finally{decoding--;work()}
}
self.onmessage=({data})=>{
  if(data.side){
    count=sheetIds(data.part).length;
    atlas=packSheets(data.side,new OffscreenCanvas(1,1),data.part,data.highClose);
    limit=data.limit;return
  }
  queue.push(data);work()
}
