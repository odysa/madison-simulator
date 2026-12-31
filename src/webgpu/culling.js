import {Matrix4,WebGPUCoordinateSystem} from 'three';
import {reduceDepth,visibility,paint} from './culling-wgsl.js';

// One opaque view per depth texture per encoder. Subsequent batches can
// only add nearer samples, so reusing the first hierarchy is conservative.
const pyramids=new WeakMap();

// One static batch of instances. Encode once per frame, after opaque
// depth is available, and submit before updating the same uniform buffer.
// Depth must be current-frame, single sampled and standard [0,1] forward Z.
export function createCullingBatch(device,{near,far,armNear,armFar,arms,matrices,colors,format='bgra8unorm',
  depthFormat='depth24plus',lodPixels=26,vertexTint=false}){
  const total=matrices.length/16;
  if(!Number.isInteger(total)||!total||colors&&colors.length!==total*3)throw Error('Invalid instance data');
  const models=arms?[near,far,armNear,armFar]:[near,far];
  if(arms&&(!armNear||!armFar||arms.length!==total))throw Error('Invalid frame variants');
  const B=GPUBufferUsage,buffers=[];
  function buffer(label,size,usage,data){
    const b=device.createBuffer({label,size,usage,mappedAtCreation:!!data});
    if(data){
      new data.constructor(b.getMappedRange()).set(data);
      b.unmap()
    }
    buffers.push(b);
    return b
  }
  const instances=new Float32Array(total*20);
  for(let i=0;i<total;i++){
    instances.set(matrices.subarray(16*i,16*i+16),20*i);
    instances.set(colors?colors.subarray(3*i,3*i+3):[1,1,1],20*i+16);
    instances[20*i+19]=arms?.[i]?1:0
  }
  const objects=buffer('Instance transforms',instances.byteLength,B.STORAGE,instances);
  const ids=buffer('Visible ids per LOD',total*4*models.length,B.STORAGE|B.VERTEX);
  const params=new Float32Array(28),vp=new Matrix4();
  const uniforms=buffer('Culling camera',params.byteLength,B.UNIFORM|B.COPY_DST);
  const levels=models.map(g=>{
    const {position,normal,uv,tile,tint}=g.attributes;
    const vertices=new Float32Array(position.count*9);
    for(let i=0;i<position.count;i++){
      vertices.set([position.getX(i),position.getY(i),position.getZ(i),
        normal.getX(i),normal.getY(i),normal.getZ(i),
        vertexTint?tint?.getX(i)??1:uv?.getX(i)??0,
        vertexTint?tint?.getY(i)??1:uv?.getY(i)??0,
        vertexTint?tint?.getZ(i)??1:tile?.getX(i)??0],9*i)
    }
    const indices=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:position.count},(_,i)=>i);
    if(!g.boundingBox)g.computeBoundingBox();
    return {
      vertices:buffer('Model vertices',vertices.byteLength,B.VERTEX,vertices),
      indices:buffer('Model indices',indices.byteLength,B.INDEX,indices),count:indices.length
    }
  });
  const bounds=near.boundingBox.clone();
  for(const model of models)bounds.union(model.boundingBox);
  bounds.expandByScalar(.001);
  bounds.min.toArray(params,16);bounds.max.toArray(params,20);
  const initial=new Uint32Array(levels.flatMap(({count})=>[count,0,0,0,0]));
  const indirect=buffer('LOD indexed draws',initial.byteLength,B.STORAGE|B.INDIRECT|B.COPY_SRC|B.COPY_DST,initial);
  const compute=(label,code)=>device.createComputePipeline({label,layout:'auto',
    compute:{module:device.createShaderModule({label,code}),entryPoint:'main'}});
  const first=compute('Opaque depth to Hi-Z',reduceDepth(true));
  const reduce=compute('Hi-Z max depth',reduceDepth(false));
  const cull=compute('Frustum, Hi-Z and LOD',visibility);
  const module=device.createShaderModule({label:'Enamel',code:paint});
  const draw=device.createRenderPipeline({label:'Indirect LOD',layout:'auto',
    vertex:{module,entryPoint:'vertex',constants:{vertexTint},buffers:[
      {arrayStride:36,attributes:[0,1,2].map(shaderLocation=>({shaderLocation,
        offset:shaderLocation*12,format:'float32x3'}))},
      {arrayStride:4,stepMode:'instance',attributes:[{shaderLocation:3,offset:0,format:'uint32'}]}
    ]},
    fragment:{module,entryPoint:'fragment',targets:[{format}]},
    depthStencil:{format:depthFormat,depthWriteEnabled:true,depthCompare:'less'}
  });
  const group=(pipeline,...resources)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:resources.map((resource,binding)=>({binding,resource}))});
  const renderGroup=group(draw,{buffer:uniforms},{buffer:objects});
  let previous,hierarchy,cullGroup;
  function release(){
    if(hierarchy&&--hierarchy.users===0){
      hierarchy.pyramid.destroy();
      pyramids.delete(previous)
    }
    hierarchy=previous=null
  }
  function prepare(depth){
    if(previous===depth)return;
    release();
    previous=depth;
    hierarchy=pyramids.get(depth);
    if(!hierarchy){
      hierarchy=buildPyramid(depth);
      pyramids.set(depth,hierarchy)
    }
    hierarchy.users++;
    cullGroup=group(cull,{buffer:uniforms},{buffer:objects},{buffer:indirect},{buffer:ids},hierarchy.pyramid.createView())
  }
  function buildPyramid(depth){
    const depthView=depth.createView();
    let w=Math.max(1,depth.width>>1),h=Math.max(1,depth.height>>1);
    const mipLevelCount=Math.floor(Math.log2(Math.max(w,h)))+1;
    const pyramid=device.createTexture({label:'Conservative Hi-Z',size:[w,h],mipLevelCount,
      format:'r32float',usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});
    const passes=[];
    let source=depthView;
    for(let i=0;i<mipLevelCount;i++){
      const dest=pyramid.createView({baseMipLevel:i,mipLevelCount:1});
      const pipeline=i?reduce:first;
      passes.push({pipeline,bindings:group(pipeline,source,dest),x:Math.ceil(w/8),y:Math.ceil(h/8)});
      source=dest;
      w=Math.max(1,w>>1);h=Math.max(1,h>>1)
    }
    return {users:0,pyramid,depthView,passes,last:null}
  }
  function encode(encoder,{camera,color,depth,occlusion=true}){
    if(camera.coordinateSystem!==WebGPUCoordinateSystem||camera.reversedDepth)
      throw Error('Culling requires WebGPU projection with standard depth');
    if(depth.sampleCount!==1||!(depth.usage&GPUTextureUsage.TEXTURE_BINDING))
      throw Error('Culling requires sampleable single-sample depth');
    prepare(depth);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(params);
    params.set([depth.width,depth.height,lodPixels,Number(occlusion)],24);
    device.queue.writeBuffer(uniforms,0,params);
    for(let i=0;i<levels.length;i++)encoder.clearBuffer(indirect,20*i+4,4);
    const computePass=encoder.beginComputePass({label:'Build depth pyramid and compact'});
    if(occlusion&&hierarchy.last!==encoder){
      hierarchy.last=encoder;
      for(const {pipeline,bindings,x,y} of hierarchy.passes){
        computePass.setPipeline(pipeline);
        computePass.setBindGroup(0,bindings);
        computePass.dispatchWorkgroups(x,y)
      }
    }
    computePass.setPipeline(cull);
    computePass.setBindGroup(0,cullGroup);
    computePass.dispatchWorkgroups(Math.ceil(total/64));
    computePass.end();
    const pass=encoder.beginRenderPass({label:'Render visible LODs',
      colorAttachments:[{view:color.createView(),loadOp:'load',storeOp:'store'}],
      depthStencilAttachment:{view:hierarchy.depthView,depthLoadOp:'load',depthStoreOp:'store'}
    });
    pass.setPipeline(draw);
    pass.setBindGroup(0,renderGroup);
    levels.forEach(({vertices,indices},i)=>{
      pass.setVertexBuffer(0,vertices);
      // No indirect-first-instance feature needed. Offset each LOD's ID stream.
      pass.setVertexBuffer(1,ids,i*total*4,total*4);
      pass.setIndexBuffer(indices,'uint32');
      pass.drawIndexedIndirect(indirect,i*20)
    });
    pass.end()
  }
  // Optional diagnostics, never called by the frame loop.
  async function stats(){
    const read=device.createBuffer({size:initial.byteLength,usage:B.MAP_READ|B.COPY_DST});
    try{
      const encoder=device.createCommandEncoder();
      encoder.copyBufferToBuffer(indirect,0,read,0,initial.byteLength);
      device.queue.submit([encoder.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const data=new Uint32Array(read.getMappedRange()),near=data[1]+(data[11]??0),far=data[6]+(data[16]??0);
      return {total,near,far,culled:total-near-far}
    }finally{read.destroy()}
  }
  function dispose(){release();for(const b of buffers)b.destroy()}
  return {encode,stats,dispose}
}
