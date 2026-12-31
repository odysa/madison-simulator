// Resolve linear color into the browser's sRGB swap chain. Reflection
// confidence is zero outside water. Never darken misses.
export async function presenter(device){
  const module=device.createShaderModule({code:`
    @group(0) @binding(0) var image:texture_2d<f32>;
    @group(0) @binding(1) var reflection:texture_2d<f32>;
    @vertex fn vert(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
      return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
    }
    @fragment fn frag(@builtin(position) p:vec4f)->@location(0) vec4f{
      let uv=vec2i(p.xy);
      let ray=textureLoad(reflection,uv,0);
      let base=textureLoad(image,uv,0).rgb;
      let col=max(mix(base,pow(ray.rgb,vec3f(2.2)),.38*ray.a),vec3f(0.));
      let x=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
      return vec4f(pow(clamp(x,vec3f(0.),vec3f(1.)),vec3f(1./2.2)),1.);
    }`});
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vert'},
    fragment:{module,entryPoint:'frag',targets:[{format:navigator.gpu.getPreferredCanvasFormat()}]}});
  const cache=new WeakMap();
  return (encoder,output,{color,reflections})=>{
    let group=cache.get(color);
    if(!group){
      group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[color,reflections].map((t,binding)=>({binding,resource:t.createView()}))});
      cache.set(color,group)
    }
    const pass=encoder.beginRenderPass({colorAttachments:[{view:output.createView(),loadOp:'clear',storeOp:'store'}]});
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end()
  }
}
