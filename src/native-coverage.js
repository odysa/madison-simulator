// Safari shades every sample of a 4x target when a shader has loops, so
// High relies on TAA there. iOS browsers share the engine. See #446.
const webkit=/^Apple/.test(globalThis.navigator?.vendor);
export const wantsCoverage=g=>!webkit&&g.q===2&&!g.software&&!g.compact;

// WebGPU guarantees 4 samples for these two attachments. Resolve color in
// hardware and retain nearest depth for reprojection and contact lighting.
// Reflections, the shadow atlas, ray receivers and the cockpit are separate
// passes and keep their original sample count.
export async function createCoverage(device){
  const module=device.createShaderModule({label:'Nearest covered depth',code:`
    @group(0) @binding(0) var depth:texture_depth_multisampled_2d;
    @vertex fn screen(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
      return vec4f(f32(id&1u)*4.-1.,f32(id&2u)*2.-1.,1.,1.);
    }
    @fragment fn nearest(@builtin(position) pos:vec4f)->@builtin(frag_depth) f32{
      let p=vec2i(pos.xy);
      return min(min(textureLoad(depth,p,0),textureLoad(depth,p,1)),
                 min(textureLoad(depth,p,2),textureLoad(depth,p,3)));
    }`});
  const pipeline=await device.createRenderPipelineAsync({
    label:'Resolve covered depth',layout:'auto',vertex:{module,entryPoint:'screen'},
    depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'always'},
    fragment:{module,entryPoint:'nearest',targets:[]}
  });
  let color,depth,group,views;
  function release(){
    color?.destroy();depth?.destroy();
    color=depth=views=group=null
  }
  function resize(w,h){
    if(color?.width===w&&color.height===h)return views;
    release();
    const make=(format,usage)=>device.createTexture({format,size:[w,h],sampleCount:4,usage:GPUTextureUsage.RENDER_ATTACHMENT|usage});
    color=make('rgba16float',0);depth=make('depth24plus',GPUTextureUsage.TEXTURE_BINDING);
    views={color:color.createView(),depth:depth.createView()};
    group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:views.depth}]});
    return views
  }
  function resolve(encoder,view,timer){
    const pass=encoder.beginRenderPass({label:'Resolve depth',timestampWrites:timer?.pass('resolve'),colorAttachments:[],
      depthStencilAttachment:{view,depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'store'}});
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end()
  }
  return {resize,resolve,destroy:release}
}
