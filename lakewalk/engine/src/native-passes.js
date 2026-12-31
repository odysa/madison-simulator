import {createLakePass} from './native-water.js';
import {detailsWGSL,createDetails} from './native-details.js';
import {illumination} from './native-illumination.js';
import {frameWGSL,sceneWGSL,backdrop} from './native-shader.js';
import {vertexBuffers} from './native-mesh.js';
import {createSurface,surfaceWGSL} from './native-surface.js';
import {createSky,skyWGSL,createPost} from './native-sky.js';
import {createSpray} from './native-spray.js';
import {createWeather} from './webgpu-weather.js';
import {clusterWGSL,maxEmitters} from './webgpu-clusters.js';

const alpha={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
  alpha:{srcFactor:'zero',dstFactor:'one'}};
export async function pipelines(d,game,format){
  const F=GPUShaderStage.FRAGMENT,V=GPUShaderStage.VERTEX;
  const layout=d.createBindGroupLayout({entries:[576,128].map((minBindingSize,binding)=>({
    binding,visibility:F|V,buffer:{hasDynamicOffset:true,minBindingSize}
  })).concat({binding:2,visibility:V,buffer:{type:"read-only-storage"}})});
  const lighting=d.createBindGroupLayout({entries:[
    {binding:0,visibility:F,texture:{sampleType:'depth'}},
    {binding:1,visibility:F,sampler:{type:'comparison'}},
    ...[2,3].map(binding=>({binding,visibility:F,buffer:{type:'read-only-storage'}})),
    {binding:4,visibility:F,texture:{sampleType:'depth'}},
    {binding:5,visibility:F,texture:{}},{binding:6,visibility:F,texture:{}},
    {binding:7,visibility:F,sampler:{}},{binding:8,visibility:F,buffer:{}}
  ]});
  const fields=illumination(d,game);
  const sky=createSky(d,game),surface=await createSurface(d,game);
  const make=(...bindGroupLayouts)=>d.createPipelineLayout({bindGroupLayouts:[layout,...bindGroupLayouts]});
  const module=d.createShaderModule({label:'Campus',code:'diagnostic(off, derivative_uniformity);\n'+
    frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL});
  const skyModule=d.createShaderModule({label:'Atmosphere',code:frameWGSL+skyWGSL+backdrop});
  for(const mod of [module,skyModule]){
    const info=await mod.getCompilationInfo();
    const errors=info.messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'))
  }
  function pipeline(label,bind,vertex,fragment,compare='less-equal',write=true,blend,constants){
    const depthOnly=!fragment||fragment==='cut';
    return d.createRenderPipelineAsync({label,layout:bind,
      vertex:{module,entryPoint:vertex,constants,buffers:vertex==='triangle'?[]:
        vertex==='cutLean'?[{arrayStride:20,attributes:[vertexBuffers[0].attributes[0],
          {shaderLocation:1,offset:12,format:'float16x4'}]},vertexBuffers[1]]:
        label==='Position casters'?[{arrayStride:12,attributes:[vertexBuffers[0].attributes[0]]},vertexBuffers[1]]:vertexBuffers},
      depthStencil:{format:'depth24plus',depthWriteEnabled:write,depthCompare:compare},
      fragment:fragment?{module,entryPoint:fragment,constants,targets:depthOnly?[]:[{format:'rgba16float',blend}]}:undefined})
  }
  const main=make(surface.layout,lighting);
  const specialized={};
  // The same override specializes both stages. Terrain, vegetation and
  // masonry never need the generic vertex skinning and cockpit paths.
  const hot=[0,1,2,3,4,5,12,25,28].map(async surfaceKind=>{
    specialized[surfaceKind]=await pipeline('Surface '+surfaceKind,main,'vertex','fragment','less-equal',true,undefined,{surfaceKind})
  });
  const [opaque,transparent,clear,shadow,lean,leaves,cutLean,skyPass,post,weather,spray,details,lake,classify]=await Promise.all([
    pipeline('Campus',main,'vertex','fragment'),
    pipeline('Glass',main,'vertex','fragment','less-equal',false,alpha),
    pipeline('Clear cascade',make(),'triangle',null,'always'),
    pipeline('Casters',make(),'shadow'),pipeline('Position casters',make(),'shadow'),
    pipeline('Cutout casters',make(surface.layout),'cutFull','cut'),
    pipeline('Compact cutout casters',make(surface.layout),'cutLean','cut'),
    d.createRenderPipelineAsync({label:'Sky',layout:make(sky.layout),
      vertex:{module:skyModule,entryPoint:'triangle'},
      depthStencil:{format:'depth24plus',depthWriteEnabled:false,depthCompare:'less-equal'},
      fragment:{module:skyModule,entryPoint:'atmosphere',targets:[{format:'rgba16float'}]}}),
    createPost(d,format),createWeather(d,'rgba16float',true),createSpray(d),createDetails(d,game,surface,layout,lighting,module),
    createLakePass(d,layout,lighting,sky),
    d.createComputePipelineAsync({layout:'auto',compute:{
      module:d.createShaderModule({code:clusterWGSL(false)}),entryPoint:'classify'}}),...hot
  ]);
  const sampler=d.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
  const buffer=(size,usage=GPUBufferUsage.STORAGE)=>d.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST});
  const lights=buffer(maxEmitters*48),bins=buffer(16*12*12*6*4),view=buffer(96,GPUBufferUsage.UNIFORM);
  const masks=d.createBindGroup({layout:classify.getBindGroupLayout(0),
    entries:[view,lights,bins].map((buffer,binding)=>({binding,resource:{buffer}}))});
  const data=new Float32Array(24),size=new Uint32Array(data.buffer,80);
  function cluster(encoder,camera,w,h,emitters,timer){
    if(!emitters.count)return;
    const p=camera.projectionMatrix.elements;
    data.set(camera.matrixWorld.elements);data.set([p[0],p[5],p[8],p[9]],16);size.set([w,h,emitters.count]);
    d.queue.writeBuffer(view,0,data);d.queue.writeBuffer(lights,0,emitters.values,0,emitters.count*12);
    const pass=encoder.beginComputePass({label:'Cluster lists',timestampWrites:timer?.pass('cluster')});
    pass.setPipeline(classify);pass.setBindGroup(0,masks);pass.dispatchWorkgroups(16*12*12*6/64);pass.end()
  }
  function receivers(atlas){
    return d.createBindGroup({layout:lighting,
      entries:[atlas,sampler,{buffer:lights},{buffer:bins},...fields.inputs].map((resource,binding)=>({binding,resource}))})
  }
  return {layout,fields,lake,details,specialized,opaque,transparent,clear,shadow,lean,leaves,cutLean,skyPass,sky,surface,post,weather,spray,cluster,receivers,
    destroy(){for(const r of [lake,details,fields,lights,bins,view,sky,surface,post,weather,spray])r.destroy()}}
}
