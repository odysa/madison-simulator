// Embedded workers and kernels must also load from the portable offline
// game. Avoid the per-character callback and large intermediate JS arrays.
export function embeddedBytes(data){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(data);
  const text=atob(data),bytes=new Uint8Array(text.length);
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  return bytes
}
