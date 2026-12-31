// Native texture inputs are the decoded campus assets. They are never copied
// through a GL framebuffer. Each array layer filters independently and uses
// the same orientation, alpha convention and layer index as the source.
export async function createSurface(device,game){
  const queue=device.queue;
  const kernel=device.createShaderModule({label:'Campus texture mip chain',code:`
    @group(0) @binding(0) var src:texture_2d_array<f32>;
    @group(0) @binding(1) var dst:texture_storage_2d_array<rgba8unorm,write>;
    @group(0) @binding(2) var linear:sampler;
    @compute @workgroup_size(8,8)
    fn down(@builtin(global_invocation_id) id:vec3u){
      let size=textureDimensions(dst);
      if(any(id.xy>=size)){return;}
      let uv=(vec2f(id.xy)+0.5)/vec2f(size);
      textureStore(dst,id.xy,id.z,textureSampleLevel(src,linear,uv,id.z,0.));
    }`});
  const mip=await device.createComputePipelineAsync({layout:'auto',compute:{module:kernel,entryPoint:'down'}});
  const clamp=device.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'});
  const repeat=device.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',
    addressModeU:'repeat',addressModeV:'repeat',maxAnisotropy:2});
  const live=new Set(),cache=new WeakMap(),sheets=new WeakMap();
  function upload(image,array=false,chart=false){
    const {data,width,height,depth=1}=image.image;
    const levelCount=chart?1:1+Math.floor(Math.log2(Math.max(width,height)));
    const texture=device.createTexture({
      label:image.name||'Campus surface',size:[width,height,depth],format:'rgba8unorm',
      mipLevelCount:levelCount,usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|
        GPUTextureUsage.STORAGE_BINDING|(data?0:GPUTextureUsage.RENDER_ATTACHMENT)
    });
    if(data){
      queue.writeTexture({texture},data,{bytesPerRow:width*4,rowsPerImage:height},[width,height,depth])
    }else{
      queue.copyExternalImageToTexture({source:image.image,flipY:!!image.flipY},
        {texture,premultipliedAlpha:!!image.premultiplyAlpha},[width,height])
    }
    if(levelCount>1){
      const encoder=device.createCommandEncoder();
      const view=baseMipLevel=>texture.createView({dimension:'2d-array',baseMipLevel,mipLevelCount:1});
      let previous=view(0);
      for(let k=1;k<levelCount;k++){
        const next=view(k);
        const bind=device.createBindGroup({layout:mip.getBindGroupLayout(0),entries:[
          {binding:0,resource:previous},{binding:1,resource:next},{binding:2,resource:clamp}
        ]});
        const p=encoder.beginComputePass();
        p.setPipeline(mip);p.setBindGroup(0,bind);
        p.dispatchWorkgroups(Math.ceil(Math.max(1,width>>k)/8),Math.ceil(Math.max(1,height>>k)/8),depth);
        p.end();previous=next
      }
      queue.submit([encoder.finish()])
    }
    function dispose(){
      image.removeEventListener?.('dispose',dispose);
      live.delete(dispose);cache.delete(image);sheets.delete(image);texture.destroy()
    }
    live.add(dispose);if(!array)image.addEventListener?.('dispose',dispose);
    return texture.createView({dimension:array?'2d-array':'2d'})
  }
  // One small unfiltered survey grid locates every blade on the same
  // triangles as the ground mesh, even as the active survey scrolls.
  const lawn=device.createTexture({size:[24,24],format:'rgba32float',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  let survey,revision;
  const layout=device.createBindGroupLayout({entries:[
    ...[0,1].map(binding=>({binding,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}})),
    ...[2,3,4,5,6,7,8,9,10].map(binding=>({binding,visibility:GPUShaderStage.FRAGMENT,
      texture:{viewDimension:binding>=5?'2d':'2d-array'}})),
    {binding:11,visibility:GPUShaderStage.VERTEX,texture:{sampleType:'unfilterable-float'}}
  ]});
  const u=game.light.u;
  const white={image:{width:1,height:1,data:new Uint8Array([255,255,255,255])}};
  const inputs=[u.palette,u.reliefMap,u.closeTex].map(t=>upload(t?.value?.image?.data?t.value:white,true));
  const defaults=[repeat,clamp,...inputs].map((resource,binding)=>({binding,resource}));
  defaults.push({binding:11,resource:lawn.createView()});
  const neutral=upload(white);
  function sheet(t){
    if(!t||t===white)return neutral;
    if(!sheets.has(t))sheets.set(t,upload(t));
    return sheets.get(t)
  }
  function bind(image,room,grass){
    // All pages, including glass, share one set of light charts per visit.
    // The adjacent light patches are independent. Mips would bleed across seams.
    const map=t=>t?.value?upload(t.value):neutral;
    const views=room?[map(room.specimens),upload(image,false,true),
      upload((room.glazing??room.sunlight).value,false,true),map(room.paintings??room.prints),
      map(room.probes),map(room.wool??room.bindings)]:
      [sheet(image),sheet(grass),neutral,neutral,neutral,neutral];
    const result=device.createBindGroup({layout,entries:[...defaults,
      ...views.map((resource,i)=>({binding:i+5,resource}))]});
    cache.set(image,result);
    return result
  }
  const group=bind(white);
  function forMaterial(m){
    const u=m.uniforms;
    const grid=u?.sodHeights?.value;
    if(grid&&(grid!==survey||grid.version!==revision)){
      queue.writeTexture({texture:lawn},grid.image.data,{bytesPerRow:24*16},[24,24]);
      survey=grid;revision=grid.version
    }
    const field=(u?.shoots??u?.nature??u?.florets)?.value;
    if(field?.image?.data){
      if(cache.has(field))return cache.get(field);
      const entries=defaults.slice();
      entries[3]={binding:3,resource:upload(field,true)};
      for(let i=5;i<=10;i++)entries.push({binding:i,resource:i===5?sheet(u.trees?.value):neutral});
      const result=device.createBindGroup({layout,entries});
      cache.set(field,result);
      return result
    }
    const chart=(u?.baked??u?.illumination)?.value;
    if(chart&&u.chartScale)return cache.get(chart)??bind(chart,u);
    const map=u?.groundMap??u?.tufts??u?.crowns??u?.trees??u?.woods??u?.wardrobe??u?.letterMask??u?.signs;
    const image=map?.value??m.map;
    if(!image?.image?.width||image.isRenderTargetTexture||image.isDataArrayTexture||
       (image.image.data&&image.image.data.byteLength!==4*image.image.width*image.image.height))return group;
    return cache.get(image)??bind(image,null,u?.grassMap?.value)
  }
  return {layout,group,forMaterial,destroy(){lawn.destroy();for(const dispose of live)dispose()}}
}
