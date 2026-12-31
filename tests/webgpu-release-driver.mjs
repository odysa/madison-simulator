// Exercise Three r188's actual WebGPU render-object retention and disposal
// callbacks on CPU. No shader compilation, pipeline or buffers are required.
import RenderObjects from 'three/src/renderers/common/RenderObjects.js';

export function makeStore(){
  const renderer={_currentSourceMaterial:null,contextNode:{id:1,version:0},backend:{isWebGPUBackend:true}};
  const hooks={
    getCacheKey:()=>0,getCustomProgramCacheKey:()=>'',
    delete(){},deleteForRender(){},deleteNodeAttributes(){},deleteVertexState(){}
  };
  return new RenderObjects(renderer,hooks,hooks,hooks,hooks,{})
}
