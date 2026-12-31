import {sheets,sheetIds,packSheets} from './atlas-pixels.js';
import {openModule} from './module-worker.js';
import {asset,imageFromBlob} from './game-assets.js';

async function threaded(source,side,downloads,part,highClose){
  const {worker,url}=openModule(source,'Campus textures');
  let timer,running=true;
  try{
    return await new Promise((resolve,reject)=>{
      worker.onerror=e=>{e.preventDefault?.();reject(Error(e.message))};
      worker.onmessageerror=()=>reject(Error('Unable to transfer textures'));
      worker.onmessage=({data})=>{
        if(data.error)reject(Error(data.error));
        else resolve(data)
      };
      worker.postMessage({side,part,highClose,limit:highClose?1:navigator.hardwareConcurrency>=4?3:2});
      let sent=0;
      // Dispatch each sheet as it becomes available. Start the timeout
      // only when the last network request has actually completed.
      for(const [index,request] of downloads){
        request.then(blob=>{
          if(!running)return;
          worker.postMessage({index,blob});
          if(++sent===downloads.length)
            timer=setTimeout(()=>reject(Error('Texture worker timed out')),30000)
        }).catch(reject)
      }
    })
  }finally{
    running=false;
    clearTimeout(timer);
    worker.terminate();
    if(url)URL.revokeObjectURL(url)
  }
}

export async function loadSheets(compact,source=null,part='all',highClose=false){
  highClose=compact&&highClose&&part!=='colors';
  const side=compact?256:512;
  const folder=compact?'art/compact/':'art/';
  const downloads=sheetIds(part).map(i=>{
    const path=highClose&&sheets[i]==='close'?'art/':folder;
    return [i,asset(path+sheets[i]+'.webp',r=>r.blob())]
  });
  if(source&&typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    try{
      const data=await threaded(source,side,downloads,part,highClose);
      return {...data,threaded:true}
    }catch{/* Older WebKit and blocked workers use the same downloaded bytes. */}
  }
  const {copy,data}=packSheets(side,document.createElement('canvas'),part,highClose);
  const blobs=await Promise.all(downloads.map(([,p])=>p));
  for(const [i,blob] of blobs.entries()){
    copy(await imageFromBlob(blob),downloads[i][0])
  }
  return {...data,threaded:false}
}
