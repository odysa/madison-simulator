// Resolve linear color into the browser's sRGB swap chain. Reflection
// confidence is zero outside water. Never darken misses.
export async function presenter(device,grade=false){
  const module=device.createShaderModule({code:`
    @group(0) @binding(0) var image:texture_2d<f32>;
    @group(0) @binding(1) var reflection:texture_2d<f32>;
    @vertex fn vert(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
      return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
    }
    @fragment fn frag(@builtin(position) p:vec4f)->@location(0) vec4f{
      let uv=vec2i(p.xy);
      let ray=textureLoad(reflection,min(uv,vec2i(textureDimensions(reflection))-1),0);
      let base=textureLoad(image,uv,0).rgb;
      // Most pixels are dry land or sky. Misses have no reflection
      // contribution, so skip decoding all three channels there.
      var blended=base;
      if(ray.a!=0.){
        blended=mix(base,pow(ray.rgb,vec3f(2.2)),.38*ray.a);
      }
      let col=max(blended,vec3f(0.));
      ${(grade?`
      // Compress chroma in display space so saturated painted steel
      // retains a visible penumbra. Cool skylight, warm direct light.
      let exposed=col*vec3f(1.035,1.06,1.085);
      let film=exposed*(2.51*exposed+.03)/(exposed*(2.43*exposed+.59)+.14);
      let y=dot(film,vec3f(.2126,.7152,.0722));
      let chroma=max(film.r,max(film.g,film.b))-min(film.r,min(film.g,film.b));
      let sat=mix(.98,.78,smoothstep(.18,.82,chroma));
      let balance=mix(vec3f(.905,.97,1.07),vec3f(1.025,1.,.951),smoothstep(.07,.77,y));
      let toned=mix(vec3f(y),film,sat)*balance;
      let x=toned*(.90+.14*smoothstep(.0,.46,y))+.002;
      `:`
      let x=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
      `)+`
      return vec4f(pow(clamp(x,vec3f(0.),vec3f(1.)),vec3f(1./2.2)),1.);`}
    }`});
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vert'},
    fragment:{module,entryPoint:'frag',targets:[{format:navigator.gpu.getPreferredCanvasFormat()}]}});
  const cache=new WeakMap();
  let empty;
  return (encoder,output,{color,reflections})=>{
    reflections??=empty??=device.createTexture({size:[1,1],format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING});
    let group=cache.get(color);
    if(!group||group.reflections!==reflections){
      group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[color,reflections].map((t,binding)=>({binding,resource:t.createView()}))});
      group={reflections,bind:group};
      cache.set(color,group)
    }
    const pass=encoder.beginRenderPass({colorAttachments:[{view:output.createView(),loadOp:'clear',storeOp:'store'}]});
    pass.setPipeline(pipeline);pass.setBindGroup(0,group.bind);pass.draw(3);pass.end()
  }
}
