// Walk the exact same deterministic generator for tools, synchronous season
// switches and the interactive loading screen. A checkpoint is cheap unless
// a chunk has occupied most of a frame.
export const breathe=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));

export function finish(steps){
  let result;
  do{result=steps.next()}while(!result.done);
  return result.value
}

// Only for constructors whose whole initialization lives in assemble().
// Keep partial scenes private until all geometry and collision data agree.
export async function prepareScenery(Type,...args){
  const model=Object.create(Type.prototype);
  let since=performance.now();
  for(const _ of model.assemble(...args)){
    if(performance.now()-since<13)continue;
    await breathe();
    since=performance.now()
  }
  return model
}
