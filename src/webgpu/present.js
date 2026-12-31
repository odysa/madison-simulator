// Resolve linear color into the browser's sRGB swap chain. Reflection
// confidence is zero outside water. Never darken misses.
export async function presenter(device,grade=false,campus=false){
  const module=device.createShaderModule({code:`
    @group(0) @binding(0) var image:texture_2d<f32>;
    @group(0) @binding(1) var reflection:texture_2d<f32>;
    ${campus?'@group(0) @binding(2) var<uniform> meter:vec4f;':''}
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
      ${campus?`
      // Match optics.js tone() and highlights.js shoulder() in the game's
      // display-referred space. The study has its own independent grade.
      var c=pow(col,vec3f(1./2.2));
      // Recover fine print and grass contrast with the bounded four-neighbour
      // detail pass from temporal.js. Keep reflective pixels out of the kernel.
      let limit=vec2i(textureDimensions(image))-1;
      let west=textureLoad(image,max(uv-vec2i(1,0),vec2i(0)),0).rgb;
      let east=textureLoad(image,min(uv+vec2i(1,0),limit),0).rgb;
      let north=textureLoad(image,max(uv-vec2i(0,1),vec2i(0)),0).rgb;
      let south=textureLoad(image,min(uv+vec2i(0,1),limit),0).rgb;
      let surround=pow(max((west+east+north+south)*.25,vec3f(0.)),vec3f(1./2.2));
      var detail=clamp(c-surround,vec3f(-.107),vec3f(.107))*(1.-ray.a);
      // Use optics.js edge resolve for non-jittered tier zero. Reuse the four
      // taps above and leave reconstructed frames on the temporal path.
      if(meter.z>0.){
        let gamma=vec3f(1./2.2);
        let a=pow(max(west,vec3f(0.)),gamma);
        let b=pow(max(east,vec3f(0.)),gamma);
        let d=pow(max(north,vec3f(0.)),gamma);
        let e=pow(max(south,vec3f(0.)),gamma);
        let mean=(a+b+d+e)*.25;
        let delta=c-mean;
        let diff=abs(delta);
        let luma=vec3f(.25,.67,.08);
        let ridge=max(abs(dot(delta,luma)),.29*max(diff.x,max(diff.y,diff.z)));
        let across=max(abs(dot(a-b,luma)),abs(dot(d-e,luma)));
        let shape=ridge/max(.03,ridge+.25*across);
        let weight=smoothstep(.027,.147,max(across,2.*ridge));
        let amount=meter.z*(.105+.395*smoothstep(.426,.81,shape));
        let rms=sqrt(mix(c*c,(a*a+b*b+d*d+e*e)*.25,amount));
        let filtered=mix(mix(c,mean,amount),rms,.665);
        let fine=c+clamp(delta*.064,vec3f(-.008),vec3f(.008));
        c=mix(c,clamp(mix(fine,filtered,weight),vec3f(0.),vec3f(3.28)),1.-ray.a);
        detail=vec3f(0.);
      }
      let adjusted=c*(1.+(meter.x-1.)*(1.-.938*smoothstep(vec3f(.43),vec3f(.986),c)));
      let y=dot(adjusted,vec3f(.25,.67,.08));
      let sky=smoothstep(.44,.9,y);
      let balance=mix(vec3f(.96,.997,1.066),vec3f(1.053,1.012,.946),sky*.89+.12);
      let finish=mix(vec3f(.984,.994,1.057),vec3f(1.057,1.003,.945),smoothstep(.19,.687,y));
      let s=max(vec3f(0.),mix(vec3f(y),adjusted,.905)*balance*mix(vec3f(1.),finish,meter.y));
      let peak=max(max(s.r,s.g),s.b);
      let end=min(s,vec3f(.844))+.156*(1.-exp(-max(s-.844,vec3f(0.))/.156));
      let lum=.844+.156*(1.-exp(-max(0.,peak-.844)/.156));
      let safe=s*(lum/max(.001,peak));
      let rolled=select(s,mix(safe,end,.63+.257*smoothstep(.887,1.51,peak)),peak>=.844);
      let display=rolled+.213*rolled*(1.-rolled)*(2.*rolled-.867)
        +vec3f(.011,.009,.006)*smoothstep(.024,.188,y)*(1.-smoothstep(.194,.407,y));
      return vec4f(clamp(display+.328*detail,vec3f(0.),vec3f(1.)),1.);
      `:(grade?`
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
  const values=new Float32Array(4);
  const meter=campus&&device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  let empty;
  return (encoder,output,{color,reflections},exposure=1,afternoon=0,spatial=0)=>{
    if(meter&&(values[0]!==exposure||values[1]!==afternoon||values[2]!==spatial)){
      values[0]=exposure;values[1]=afternoon;values[2]=spatial;
      device.queue.writeBuffer(meter,0,values)
    }
    reflections??=empty??=device.createTexture({size:[1,1],format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING});
    let group=cache.get(color);
    if(!group||group.reflections!==reflections){
      group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[color,reflections].map((t,binding)=>({binding,resource:t.createView()})).concat(meter?[{binding:2,resource:{buffer:meter}}]:[])});
      group={reflections,bind:group};
      cache.set(color,group)
    }
    const pass=encoder.beginRenderPass({colorAttachments:[{view:output.createView(),loadOp:'clear',storeOp:'store'}]});
    pass.setPipeline(pipeline);pass.setBindGroup(0,group.bind);pass.draw(3);pass.end()
  }
}
