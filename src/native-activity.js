// Activity cameras and geometry are ordinary Three objects. These display-space
// materials have dedicated WGSL programs. They share the world's GPUDevice but
// have their own swap chain, attachments, and lifetime.
import {BackSide,DoubleSide,Matrix3,RepeatWrapping} from 'three';

const sizes={position:3,normal:3,uv:2,tint:3,tintRGB:3,finish:1,instanceMatrix:16,
  instanceColor:3,data:4,closeBy:4,ends:4,style:4};
const attributes=names=>names.split(' ').map(name=>{
  const n=sizes[name];
  return {name,format:'float32'+(n===1?'':'x'+Math.min(4,n)),width:n,
    type:n===1?'f32':'vec'+Math.min(4,n)+'f'}
});
const fields=spec=>spec?spec.split(' ').map(pair=>pair.split(':')):[];
const location=(n,name,type)=>'@location('+n+') '+name+':'+type;
const blend={
  color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
  alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}
};

// One slot per scalar/vector, four for a matrix. Keep separate streams so we
// only upload dirty poses/colours, never repack a stadium or an entire rack.
function program(spec){
  const inputs=attributes(spec.inputs),members=[],uniforms=fields(spec.uniforms);
  const varying=fields(spec.varying),maps=spec.maps?.split(' ')||[];
  const buffers=inputs.map(({name,width,type,format})=>{
    const list=[];
    for(let i=0;i<width;i+=4){
      list.push({shaderLocation:members.length,offset:i*4,format});
      members.push(location(members.length,width===16?'m'+i/4:name,type))
    }
    return {arrayStride:width*4,stepMode:name.startsWith('instance')||width===4?'instance':'vertex',attributes:list}
  });
  const code=`
diagnostic(off,derivative_uniformity);
struct Params{
  projection:mat4x4f, view:mat4x4f, model:mat4x4f, normal:mat3x3f, eye:vec4f,
  ${uniforms.map(([name,type])=>'@align(16) '+name+':'+type+',').join('\n  ')}
}
@group(0) @binding(0) var<uniform> u:Params;
${maps.map((name,i)=>'@group(0) @binding('+ (1+2*i) +') var '+name+':texture_2d<f32>;\n'+
  '@group(0) @binding('+ (2+2*i) +') var '+name+'Sampler:sampler;').join('\n')}
struct Vertex{ ${members.join(', ')} }
struct Output{
  @builtin(position) clip:vec4f,
  ${varying.map(([name,type],i)=>location(i,name,type)).join(', ')}
}
@vertex fn vs(v:Vertex)->Output{
  var o:Output;
  ${spec.vertex}
  // Keep Three's camera projection and all unproject/picking math intact.
  o.clip.z=(o.clip.z+o.clip.w)*.5;
  return o;
}
${spec.fragment}`;
  return {code,inputs,buffers,uniforms,maps,shadow:spec.shadow}
}

const reduceWGSL=`
@group(0) @binding(0) var img:texture_2d<f32>;
@group(0) @binding(1) var linear:sampler;
struct Out{@builtin(position) pos:vec4f,@location(0) uv:vec2f}
@vertex fn vs(@builtin(vertex_index) i:u32)->Out{
  let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
  return Out(vec4f(uv*vec2f(2,-2)+vec2f(-1,1),0,1),uv);
}
@fragment fn fs(i:Out)->@location(0) vec4f{return textureSample(img,linear,i.uv);}`;
const depthFormat='depth24plus';
const attachment=()=>GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
const byLayer=(a,b)=>Number(a.material.transparent)-Number(b.material.transparent)||
  a.renderOrder-b.renderOrder||a.id-b.id;

export class ActivitySurface{
  constructor(native,canvas){
    this.device=native.device;
    this.format=native.format;
    this.overlay=!canvas;
    this.domElement=canvas||document.createElement('canvas');
    const el=this.domElement;
    el.dataset.activity='webgpu';
    this.context=el.getContext('webgpu');
    this.context.configure({device:this.device,format:this.format,alphaMode:this.overlay?'premultiplied':'opaque'});
    this.bindings=new Map();this.buffers=new Map();this.images=new Map();
    this.draws=new Map();this.programs=new Map();
    this.normal=new Matrix3();
    this.data=new Float32Array(160);
    if(this.overlay){
      const world=native.domElement;
      el.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      el.setAttribute('aria-hidden','true');
      this.setSize(world.width,world.height);
      world.after(el)
    }
  }
  getSize(size){return size.set(this.domElement.width,this.domElement.height)}
  setSize(w,h){
    this.domElement.width=w;this.domElement.height=h
  }
  use(material,spec){this.bindings.set(material,spec)}
  // Render targets and uploaded colours always use the display encoding
  // authored in the original activity shaders, including mirror reflections.
  mips(image){
    const d=this.device;
    if(!this.reduction){
      const module=d.createShaderModule({code:reduceWGSL});
      this.reduction=d.createRenderPipeline({label:'Activity mipmaps',layout:'auto',
        vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'rgba8unorm'}]}});
      this.linear=d.createSampler({minFilter:'linear',magFilter:'linear'})
    }
    const pipeline=this.reduction,encoder=d.createCommandEncoder();
    let source=image.createView({baseMipLevel:0,mipLevelCount:1});
    for(let i=1;i<image.mipLevelCount;i++){
      const view=image.createView({baseMipLevel:i,mipLevelCount:1});
      const pass=encoder.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[{binding:0,resource:source},{binding:1,resource:this.linear}]}));
      pass.draw(3);pass.end();source=view
    }
    d.queue.submit([encoder.finish()])
  }
  release(map){
    const old=this.images.get(map);
    old?.image.destroy();old?.depth?.destroy();this.images.delete(map)
  }
  texture(map,output=false){
    const d=this.device,{width,height,data}=map.image;
    let item=this.images.get(map);
    if(!item||item.image.width!==width||item.image.height!==height){
      this.release(map);
      const mipLevelCount=map.generateMipmaps?Math.floor(Math.log2(Math.max(width,height)))+1:1;
      const image=d.createTexture({size:[width,height],format:'rgba8unorm',mipLevelCount,
        usage:attachment()|GPUTextureUsage.COPY_DST});
      const wrap=x=>x===RepeatWrapping?'repeat':'clamp-to-edge';
      const sampler=d.createSampler({addressModeU:wrap(map.wrapS),addressModeV:wrap(map.wrapT),
        minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',maxAnisotropy:map.anisotropy||1});
      item={image,sampler,view:image.createView(),output};
      this.images.set(map,item)
    }
    if(!item.output&&item.version!==map.version){
      const {image}=item;
      if(data)d.queue.writeTexture({texture:image},data,{bytesPerRow:width*4},[width,height]);
      else d.queue.copyExternalImageToTexture({source:map.image,flipY:map.flipY},{texture:image},[width,height]);
      if(image.mipLevelCount>1)this.mips(image);
      item.version=map.version
    }
    return item
  }
  upload(attribute,index=false){
    const {array,version}=attribute,d=this.device;
    let item=this.buffers.get(attribute);
    if(!item){
      const usage=(index?GPUBufferUsage.INDEX:GPUBufferUsage.VERTEX)|GPUBufferUsage.COPY_DST;
      item={buffer:d.createBuffer({size:(array.byteLength+3)&~3,usage})};
      this.buffers.set(attribute,item)
    }
    if(item.version!==version){
      // Uint16 triangle lists can end on an odd index.
      let src=array;
      if(array.byteLength%4){src=new Uint16Array(array.length+1);src.set(array)}
      d.queue.writeBuffer(item.buffer,0,src);item.version=version
    }
    return item.buffer
  }
  pipeline(material,format){
    const spec=this.bindings.get(material),d=this.device;
    if(!spec)throw Error('Missing WebGPU activity material '+material.id);
    const key=spec.label+'/'+format;
    let p=this.programs.get(key);
    if(!p){
      p=program(spec);
      const module=d.createShaderModule({label:key,code:p.code});
      const cullMode=material.side===DoubleSide?'none':material.side===BackSide?'front':'back';
      p.pipeline=d.createRenderPipeline({label:key,layout:'auto',
        vertex:{module,entryPoint:'vs',buffers:p.buffers},
        fragment:{module,entryPoint:'fs',targets:[{format,blend:material.transparent?blend:undefined}]},
        primitive:{cullMode},
        depthStencil:{format:depthFormat,depthWriteEnabled:material.depthWrite,
          depthCompare:material.depthTest?'less-equal':'always'}});
      this.programs.set(key,p)
    }
    return p
  }
  draw(pass,mesh,camera,format){
    const {geometry:g,material:m}=mesh,d=this.device;
    const count=mesh.isInstancedMesh?mesh.count:1;
    if(!count)return;
    const p=this.pipeline(m,format),values=this.data;
    let draw=this.draws.get(mesh);
    if(!draw){
      const buffer=d.createBuffer({size:values.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      draw={buffer};this.draws.set(mesh,draw)
    }
    camera.projectionMatrix.toArray(values,0);camera.matrixWorldInverse.toArray(values,16);
    mesh.matrixWorld.toArray(values,32);
    const n=this.normal.getNormalMatrix(mesh.matrixWorld).elements;
    for(let i=0;i<9;i++)values[48+i+Math.floor(i/3)]=n[i];
    camera.position.toArray(values,60);
    let at=64;
    for(const [name] of p.uniforms){
      const value=m.uniforms[name].value;
      if(Array.isArray(value)){
        for(const item of value){item.toArray(values,at);at+=4}
      }else{
        if(value?.toArray)value.toArray(values,at);else values[at]=Number(value);
        at+=value?.isMatrix4?16:4
      }
    }
    d.queue.writeBuffer(draw.buffer,0,values,0,at);
    const maps=p.maps.map(name=>this.texture(m.uniforms[name].value));
    // A frozen activity can reuse the depth atlas from the world that
    // produced its background. It does not own or dispose that texture.
    const shadow=p.shadow?.();
    if(draw.program!==p||draw.shadow!==shadow||maps.some((v,i)=>draw.maps[i]!==v)){
      const resources=[{buffer:draw.buffer},...maps.flatMap(v=>[v.view,v.sampler])];
      if(shadow){
        this.compare??=d.createSampler({compare:'less-equal',minFilter:'linear',magFilter:'linear'});
        resources.push(shadow,this.compare)
      }
      draw.shadow=shadow;
      draw.group=d.createBindGroup({layout:p.pipeline.getBindGroupLayout(0),
        entries:resources.map((resource,binding)=>({binding,resource}))});
      draw.program=p;draw.maps=maps
    }
    pass.setPipeline(p.pipeline);pass.setBindGroup(0,draw.group);
    p.inputs.forEach(({name},i)=>pass.setVertexBuffer(i,this.upload(g.attributes[name]||mesh[name])));
    if(g.index){
      pass.setIndexBuffer(this.upload(g.index,true),g.index.array.BYTES_PER_ELEMENT===4?'uint32':'uint16');
      pass.drawIndexed(g.index.count,count)
    }else pass.draw(g.attributes.position.count,count)
  }
  render(scene,camera,viewport=null,target=null){
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    const d=this.device,dest=target?this.texture(target,true):this;
    const image=target?dest.image:this.context.getCurrentTexture();
    const {width,height,format}=image;
    if(dest.depth?.width!==width||dest.depth?.height!==height){
      dest.depth?.destroy();
      dest.depth=d.createTexture({size:[width,height],format:depthFormat,usage:GPUTextureUsage.RENDER_ATTACHMENT})
    }
    const encoder=d.createCommandEncoder(),bg=target?scene.background:scene.background?.clone().convertLinearToSRGB();
    const clearValue=bg?[bg.r,bg.g,bg.b,1]:[0,0,0,this.overlay?0:1];
    const pass=encoder.beginRenderPass({
      colorAttachments:[{view:image.createView({mipLevelCount:1}),clearValue,loadOp:'clear',storeOp:'store'}],
      depthStencilAttachment:{view:dest.depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}
    });
    if(viewport){
      const {x,y,z,w}=viewport;
      pass.setViewport(x,height-y-w,z,w,0,1)
    }
    const list=[];
    scene.traverseVisible(o=>{if(o.isMesh)list.push(o)});
    for(const mesh of list.sort(byLayer))this.draw(pass,mesh,camera,format);
    pass.end();d.queue.submit([encoder.finish()]);
    if(target&&image.mipLevelCount>1)this.mips(image)
  }
  dispose(){
    for(const {buffer} of this.draws.values())buffer.destroy();
    for(const {buffer} of this.buffers.values())buffer.destroy();
    for(const map of this.images.keys())this.release(map);
    this.draws.clear();this.buffers.clear();this.bindings.clear();this.programs.clear();
    this.depth?.destroy();this.context.unconfigure();
    if(this.overlay)this.domElement.remove()
  }
}
