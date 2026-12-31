// Optional instrumentation for a separate still-image run. WebGL queries
// binding state during allocation, so never install this in a speed test.
// Track requested resource sizes and explicit destroys, not driver residency.
export function installAllocationMeter(){
  const owners=new WeakMap();
  const records=new WeakMap();
  const state=owner=>{
    let counters=owners.get(owner);
    if(!counters)owners.set(owner,counters={buffers:0,textures:0,bufferBytes:0,textureBytes:0,
      peakBytes:0,unknownFormats:[],seen:0});
    return counters
  };
  function release(resource){
    const previous=records.get(resource);
    if(!previous)return;
    const {c,key,size}=previous;
    c[key+'s']--;
    c[key+'Bytes']-=size;
    records.delete(resource)
  }
  function track(owner,resource,key,size){
    if(!resource||!Number.isFinite(size))return;
    release(resource);
    const c=state(owner);
    records.set(resource,{c,key,size});
    c.seen++;
    c[key+'s']++;
    c[key+'Bytes']+=size;
    c.peakBytes=Math.max(c.peakBytes,c.bufferBytes+c.textureBytes)
  }
  const instrument=(prototype,method,observe)=>{
    const actual=prototype?.[method];
    if(!actual)return;
    prototype[method]=function(...args){
      const result=actual.apply(this,args);
      observe(this,result,...args);
      return result
    }
  };
  const bpp={
    r8:1,rg8:2,r16:2,rg16:4,r32:4,rg32:8,rgba8:4,bgra8:4,rgba16:8,rgba32:16,
    depth16unorm:2,depth24plus:4,'depth24plus-stencil8':4,depth32float:4,'depth32float-stencil8':8,
    stencil8:1,rg11b10ufloat:4,rgb10a2unorm:4,rgb9e5ufloat:4
  };
  const bytes=(owner,w,h,d,levels,samples,volume,format,faces=1)=>{
    const width=bpp[format]??bpp[format.replace(/(unorm|snorm|uint|sint|float)(-srgb)?$/,'')];
    const block=/^bc[1-7]/.test(format)?(/^bc[14]/.test(format)?8:16):0;
    if(!width&&!block){
      const list=state(owner).unknownFormats;
      if(!list.includes(format))list.push(format);
      return 0
    }
    let size=0;
    for(let i=0;i<levels;i++){
      size+=(block?Math.ceil(w/4)*Math.ceil(h/4)*block:w*h*width)*d;
      w=Math.max(1,w>>1);h=Math.max(1,h>>1);
      if(volume)d=Math.max(1,d>>1)
    }
    return size*faces*Math.max(1,samples)
  };
  if(globalThis.GPUDevice){
    instrument(GPUDevice.prototype,'createBuffer',(device,buffer)=>track(device,buffer,'buffer',buffer.size));
    instrument(GPUDevice.prototype,'createTexture',(device,t)=>track(device,t,'texture',
      bytes(device,t.width,t.height,t.depthOrArrayLayers,t.mipLevelCount,t.sampleCount,t.dimension==='3d',t.format)));
    for(const kind of [GPUBuffer,GPUTexture])instrument(kind.prototype,'destroy',resource=>release(resource))
  }
  if(globalThis.WebGL2RenderingContext){
    const p=WebGL2RenderingContext.prototype;
    const texBindings=new Map([[p.TEXTURE_2D,p.TEXTURE_BINDING_2D],[p.TEXTURE_2D_ARRAY,p.TEXTURE_BINDING_2D_ARRAY],
      [p.TEXTURE_3D,p.TEXTURE_BINDING_3D],[p.TEXTURE_CUBE_MAP,p.TEXTURE_BINDING_CUBE_MAP]]);
    const bufferBindings=new Map(['ARRAY_BUFFER','ELEMENT_ARRAY_BUFFER','UNIFORM_BUFFER','PIXEL_PACK_BUFFER',
      'PIXEL_UNPACK_BUFFER','COPY_READ_BUFFER','COPY_WRITE_BUFFER','TRANSFORM_FEEDBACK_BUFFER']
      .map(name=>[p[name],p[name+'_BINDING']]).filter(([,v])=>v!==undefined));
    const formats=new Map([
      ['r8','R8','RED','ALPHA','LUMINANCE'],['rg8','RG8','RG','LUMINANCE_ALPHA'],['r16','R16F','R16UI'],
      ['rg16','RG16F','RG16UI'],['r32','R32F','R32UI'],['rg32','RG32F','RG32UI'],
      ['rgba8','RGBA','RGBA8','SRGB8_ALPHA8','RGBA8UI','DEPTH24_STENCIL8','DEPTH_COMPONENT24','DEPTH_COMPONENT32F'],
      ['rgba16','RGBA16F','RGBA16UI','DEPTH32F_STENCIL8'],['rgba32','RGBA32F','RGBA32UI'],
      ['depth16unorm','DEPTH_COMPONENT16','RGB565','RGBA4','RGB5_A1'],['rg11b10ufloat','R11F_G11F_B10F']
    ].flatMap(([fmt,...keys])=>keys.map(name=>[p[name],fmt])).filter(([k])=>k!==undefined));
    bpp.rgb8=3;formats.set(p.RGB,'rgb8');formats.set(p.RGB8,'rgb8');
    const allocate=(g,target,levels,format,w,h,d=1)=>{
      const cube=target===g.TEXTURE_CUBE_MAP||target>=g.TEXTURE_CUBE_MAP_POSITIVE_X&&target<=g.TEXTURE_CUBE_MAP_NEGATIVE_Z;
      const binding=texBindings.get(cube?g.TEXTURE_CUBE_MAP:target);
      if(binding===undefined)return;
      track(g,g.getParameter(binding),'texture',
        bytes(g,w,h,d,levels,1,target===g.TEXTURE_3D,formats.get(format)??String(format),cube?6:1))
    };
    instrument(p,'texStorage2D',(g,_,...args)=>allocate(g,...args));
    instrument(p,'texStorage3D',(g,_,...args)=>allocate(g,...args));
    instrument(p,'texImage2D',(g,_,target,level,fmt,...args)=>{
      if(level!==0)return;
      const [w,h]=args.length===3?[args[2]?.width,args[2]?.height]:args;
      allocate(g,target,1,fmt,w,h)
    });
    instrument(p,'texImage3D',(g,_,target,level,fmt,w,h,d)=>{
      if(level===0)allocate(g,target,1,fmt,w,h,d)
    });
    function attachment(g,samples,fmt,w,h){
      track(g,g.getParameter(g.RENDERBUFFER_BINDING),'texture',
        bytes(g,w,h,1,1,samples,false,formats.get(fmt)??String(fmt)))
    }
    instrument(p,'renderbufferStorage',(g,_,target,...args)=>attachment(g,1,...args));
    instrument(p,'renderbufferStorageMultisample',(g,_,target,...args)=>attachment(g,...args));
    instrument(p,'bufferData',(g,_,target,data,usage,start=0,length=0)=>{
      const binding=bufferBindings.get(target);
      if(binding===undefined||data==null)return;
      const unit=data.BYTES_PER_ELEMENT??1;
      const size=typeof data==='number'?data:length?length*unit:data.byteLength-start*unit;
      track(g,g.getParameter(binding),'buffer',size)
    });
    for(const key of ['deleteTexture','deleteBuffer','deleteRenderbuffer'])instrument(p,key,(g,_,o)=>release(o))
  }
  window.campusAllocations=owner=>{
    const c=state(owner);
    return {...c,unknownFormats:[...c.unknownFormats],totalBytes:c.bufferBytes+c.textureBytes}
  }
}
