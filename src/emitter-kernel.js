// Only the WebGPU path consumes a flat light list. WebGL's CPU bin
// builder, mutable external proxies and custom streams keep the JS path.
const failed=new WeakSet(),owners=new WeakMap();
const stride=10,limit=192;
function upload(wasm,game,still){
  const {stream,world}=game;
  let n=still?.length??0;
  for(const list of stream.apertures.values())n+=list.length;
  if(n>65536)return;
  owners.delete(wasm.memory);
  const layout=wasm.light_sources(n),memory=wasm.memory.buffer;
  const [lamps,view,out]=new Uint32Array(memory,layout,3);
  const data=new Float64Array(memory,lamps,n*stride);
  let j=0;
  for(const list of stream.apertures.values())for(const s of list){
    // Floor samples can run other WASM kernels. Do not retain a detached
    // typed-array destination after a nested memory.grow.
    const ground=s.floor??=world.altitude(s.x,s.z);
    const seed=17.37*s.seed;
    data[j++]=s.x;data[j++]=s.y;data[j++]=s.z;
    data[j++]=s.y-ground>5.5||s.y-ground<.2?Infinity:s.store?.09:.18+.57*(seed-Math.floor(seed));
    data[j++]=s.nx||0;data[j++]=s.nz||0;data[j++]=s.width||0;
    data[j++]=s.h||0;data[j++]=s.top||0;data[j++]=0
  }
  const windows=j/stride;
  if(still)for(const [x,y,z,,,gain] of still){
    data[j++]=x;data[j++]=y;data[j++]=z;data[j++]=1-(1-gain);
    data[j++]=0;data[j++]=0;data[j++]=0;data[j++]=0;data[j++]=0;data[j++]=1
  }
  if(memory!==wasm.memory.buffer)return;
  const state={view,out,windows,version:stream.blockVersion,stream,still,token:{}};
  owners.set(wasm.memory,state.token);
  return state
}
export function selectLights(wasm,lights,game,cam,width,height,night){
  const {stream}=game,still=game.nightLights?.still;
  if(!wasm?.light_visible||failed.has(wasm)||stream?.blockVersion===undefined||game.lampProxies?.lamps?.length)return;
  try{
    let state=lights.sources;
    if(state?.stream!==stream||state.version!==stream.blockVersion||state.still!==still||
       owners.get(wasm.memory)!==state.token){
      state=lights.sources=upload(wasm,game,still);
      if(!state)return
    }
    const memory=wasm.memory.buffer;
    if(state.camera?.buffer!==memory){
      state.camera=new Float64Array(memory,state.view,28);
      state.values=new Float32Array(memory,state.out,limit*12)
    }
    const v=state.camera,p=cam.projectionMatrix.elements;
    v.set(cam.matrixWorldInverse.elements);
    v[16]=p[0];v[17]=p[5];v[18]=p[8];v[19]=p[9];
    cam.position.toArray(v,20);v[23]=cam.near;v[24]=width;v[25]=height;v[26]=night;
    const skip=game.light.u.lampCount?.value??0;
    const count=wasm.light_visible(state.windows+skip);
    if(count>limit||memory!==wasm.memory.buffer)throw Error('Invalid light list');
    if(count)lights.values.set(state.values.subarray(0,count*12));
    return count
  }catch{failed.add(wasm);owners.delete(wasm.memory);lights.sources=null}
}
