import {embeddedBytes} from './embedded-bytes.js';
// Keep the production URL scheme and the portable, offline game in sync.
// Offline builds have an entry in MENDOTA_FILES for each bundled worker.
export function openModule(path,name){
  const packed=globalThis.MENDOTA_FILES;
  if(!packed)return {worker:new Worker(path,{type:'module',name})};
  const key='assets/'+path.split('/').pop();
  if(!packed[key])throw new Error('Missing bundled worker '+name);
  const bytes=embeddedBytes(packed[key].split(',')[1]);
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  try{return {worker:new Worker(url,{name}),url}}
  catch(e){URL.revokeObjectURL(url);throw e}
}
