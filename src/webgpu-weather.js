import {precipitationWGSL} from './webgpu-precipitation.js';

// Sample opaque scene depth before composing the cockpit.
export async function createWeather(device,format){
  const d=device,V=GPUShaderStage.VERTEX,F=GPUShaderStage.FRAGMENT;
  const layout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:V|F,buffer:{type:'uniform',minBindingSize:160}},
    {binding:1,visibility:V,texture:{sampleType:'unfilterable-float'}},
    {binding:2,visibility:F,texture:{sampleType:'depth'}},
    ...[3,4,5].map(binding=>({binding,visibility:V,buffer:{type:'read-only-storage'}}))
  ]});
  const pipelineLayout=d.createPipelineLayout({bindGroupLayouts:[layout]});
  const module=d.createShaderModule({label:'Outdoor weather',code:precipitationWGSL});
  const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
    alpha:{srcFactor:'zero',dstFactor:'one'}};
  const [rain,points]=await Promise.all(['rainVS','snowVS'].map(entryPoint=>
    d.createRenderPipelineAsync({label:entryPoint,layout:pipelineLayout,
      primitive:{topology:'triangle-strip'},vertex:{module,entryPoint},
      fragment:{module,entryPoint:'weatherFS',targets:[{format,blend}]}})));
  const data=new Float32Array(40);
  const bindings=[null,null,null,null,null,null];
  let groups=new WeakMap(),roof,ceiling,version=-1,seeds;
  function buffer(binding,size,usage=GPUBufferUsage.STORAGE){
    let b=bindings[binding]?.buffer;
    if(b&&b.size>=size)return b;
    b?.destroy();
    b=d.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST});
    bindings[binding]={buffer:b};
    groups=new WeakMap();
    return b
  }
  function updateRoof(tex){
    const image=tex?.image;
    const width=image?.width??1,height=image?.height??1;
    if(!roof||width!==roof.width||height!==roof.height){
      roof?.destroy();
      roof=d.createTexture({size:[width,height],format:'r32float',
        usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
      bindings[1]=roof.createView();groups=new WeakMap();
      version=-1
    }
    if(image&&(ceiling!==tex||version!==tex.version)){
      d.queue.writeTexture({texture:roof},image.data,{bytesPerRow:4*width},[width,height]);
      ceiling=tex;version=tex.version
    }
  }
  function draw(pass,depthView,cam,width,height,fx){
    const wet=fx?.rain?.visible,active=fx?.points.visible;
    if(!wet&&!active)return 0;
    const u=fx.points.material.uniforms;
    const p=cam.projectionMatrix.elements;
    data.set(cam.matrixWorld.elements);
    data.set([p[0],p[5],width,height],16);
    u.rainBounds.value.toArray(data,20);
    data[23]=u.night.value;
    updateRoof(u.rainCeiling.value);
    const attr=fx.rain?.geometry.attributes.drop;
    const drops=buffer(3,attr?.array.byteLength??16);
    if(wet){
      const v=fx.rain.material.uniforms;
      data[23]=v.night.value;
      v.travel.value.toArray(data,24);data[27]=v.rain.value;
      v.wind.value.toArray(data,28);data[30]=v.limit.value;data[31]=attr.count;
      if(seeds!==attr){d.queue.writeBuffer(drops,0,attr.array);seeds=attr}
    }
    const position=buffer(4,fx.position.array.byteLength),style=buffer(5,fx.style.array.byteLength);
    const count=active?fx.points.geometry.drawRange.count:0;
    if(count){
      u.breeze.value.toArray(data,32);data[34]=u.clock.value;data[35]=u.density.value;
      d.queue.writeBuffer(position,0,fx.position.array,0,count*3);
      d.queue.writeBuffer(style,0,fx.style.array,0,count*3)
    }
    data[36]=count;data[37]=height*.5*p[5];
    data[38]=(1-p[10])/-p[14];data[39]=2/p[14];
    d.queue.writeBuffer(buffer(0,160,GPUBufferUsage.UNIFORM),0,data);
    let group=groups.get(depthView);
    if(!group){
      bindings[2]=depthView;
      group=d.createBindGroup({layout,entries:bindings.map((resource,binding)=>({resource,binding}))});
      groups.set(depthView,group);bindings[2]=null
    }
    const streaks=wet?fx.rain.geometry.instanceCount*5:0;
    const particles=count?count*fx.points.geometry.instanceCount:0;
    if(streaks||particles)pass.setBindGroup(0,group);
    if(streaks){pass.setPipeline(rain);pass.draw(4,streaks)}
    if(particles){pass.setPipeline(points);pass.draw(4,particles)}
    return streaks+particles
  }
  return {draw,destroy(){
    for(const resource of bindings)resource?.buffer?.destroy();
    roof?.destroy()
  }}
}
