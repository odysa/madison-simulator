// No GPU probe, context allocation or WebGPU imports on the normal game path.
// The lab has a separate build until all gameplay passes support node materials.
export function rendererChoice(search,lab=false,available=!!globalThis.navigator?.gpu){
  const requested=new URLSearchParams(search).get('renderer')==='webgpu'?'webgpu':'webgl';
  const reason=requested==='webgl'?null:!available?'WebGPU unavailable':
    !lab?'Gameplay requires WebGL2 shaders':null;
  return {requested,active:reason?'webgl':requested,reason}
}
