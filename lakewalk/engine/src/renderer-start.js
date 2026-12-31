// Shared with the hosted V22 player and lab. A canvas cannot change its
// context type, so only failures before WebGPU binds it can retry in place.
export async function startRenderer(preference,openNative,prepare){
  if(preference!=='webgl2'){
    let native;
    try{
      native=await openNative();
      if(native)return await prepare(native)
    }catch(error){
      if(native){
        native.device.destroy();
        if(native.context){
          native.recover(error);
          throw error
        }
      }
      console.warn('WebGPU initialization failed. Trying WebGL 2.',error)
    }
  }
  // Never retry WebGPU after a fallback failure.
  return prepare()
}
