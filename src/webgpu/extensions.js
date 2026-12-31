// A future splat provider can upload once and encode in the same command
// buffer as opaque geometry. Blend into linear color using read-only depth.
// It owns its GPU allocations and must never submit or finish our encoder.
export function splatSlot(){
  let current;
  return {
    replace(provider){
      if(provider&&(!provider.encode||!provider.dispose))throw TypeError('Expected a splat pass');
      if(current===provider)return;
      current?.dispose();
      current=provider
    },
    encode(encoder,frame){current?.encode(encoder,frame)},
    dispose(){current?.dispose();current=null}
  }
}
