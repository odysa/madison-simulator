import {Matrix4} from 'three';
import {cameraBytes} from './native-shader.js';
import {rayReceiverMaterial} from './native-surface.js';
import {traceWGSL,filterWGSL,compositeWGSL} from './native-ray-light.js';

async function compile({device:d,p}){
  const C=GPUShaderStage.COMPUTE,F=GPUShaderStage.FRAGMENT;
  const frameLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:C,buffer:{hasDynamicOffset:true,minBindingSize:cameraBytes}}
  ]});
  const shadowLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:C,texture:{sampleType:'depth'}},
    {binding:1,visibility:C,sampler:{type:'comparison'}},
    {binding:10,visibility:C,texture:{}}
  ]});
  const traceCommon=[
    {binding:0,visibility:C,buffer:{}},
    {binding:1,visibility:C,buffer:{type:'read-only-storage'}},
    {binding:2,visibility:C,texture:{viewDimension:'2d-array'}},
    {binding:3,visibility:C,sampler:{}},
    {binding:4,visibility:C,texture:{sampleType:'depth'}},
    {binding:5,visibility:C,storageTexture:{access:'write-only',format:'rgba16float'}}
  ];
  const reflectLayout=d.createBindGroupLayout({entries:[...traceCommon,
    {binding:6,visibility:C,texture:{}},
    {binding:7,visibility:C,texture:{sampleType:'depth'}}
  ]});
  const bounceLayout=d.createBindGroupLayout({entries:[...traceCommon,
    {binding:8,visibility:C,texture:{}}
  ]});
  const filterLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:C,texture:{}},
    {binding:1,visibility:C,storageTexture:{access:'write-only',format:'rgba16float'}}
  ]});
  const compositeLayout=d.createBindGroupLayout({entries:[
    {binding:0,visibility:F,buffer:{hasDynamicOffset:true,minBindingSize:cameraBytes}},
    {binding:1,visibility:F,texture:{sampleType:'depth'}},
    {binding:2,visibility:F,texture:{}},
    {binding:3,visibility:F,texture:{}}
  ]});
  const compute=(module,entryPoint,bindGroupLayouts)=>d.createComputePipelineAsync({
    label:entryPoint,layout:d.createPipelineLayout({bindGroupLayouts}),compute:{module,entryPoint}
  });
  const trace=d.createShaderModule({label:'Local BVH',code:traceWGSL});
  const filter=d.createShaderModule({label:'Diffuse reconstruction',code:filterWGSL});
  const module=d.createShaderModule({label:'Local light composite',code:compositeWGSL});
  const compPipelineLayout=d.createPipelineLayout({bindGroupLayouts:[compositeLayout]});
  const blend=(entryPoint,srcFactor,dstFactor)=>d.createRenderPipelineAsync({
    label:entryPoint,layout:compPipelineLayout,vertex:{module,entryPoint:'triangle'},
    fragment:{module,entryPoint,targets:[{format:'rgba16float',blend:{
      color:{srcFactor,dstFactor},alpha:{srcFactor:'zero',dstFactor:'one'}
    }}]}
  });
  const [receiver,reflect,bounce,smooth,indirect,specular]=await Promise.all([
    p.rayReceiver(),
    compute(trace,'reflections',[frameLayout,reflectLayout,shadowLayout]),
    compute(trace,'bounce',[frameLayout,bounceLayout,shadowLayout]),
    compute(filter,'filterLight',[filterLayout]),
    blend('indirect','zero','src'),blend('specular','one','one-minus-src-alpha'),p.lake.prepareReceiver()
  ]);
  const pcf=d.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
  const layouts={frameLayout,shadowLayout,reflectLayout,bounceLayout,filterLayout,compositeLayout};
  return {receiver,reflect,bounce,smooth,indirect,specular,pcf,layouts}
}

function bind(d,layout,resources){
  const entries=[];
  resources.forEach((resource,binding)=>{if(resource)entries.push({binding,resource})});
  return d.createBindGroup({layout,entries})
}

function dimensions({width,height},quota,limit){
  const scale=Math.min(limit,Math.sqrt(quota/(width*height)));
  return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))]
}

// The world and kayak are submitted to the same encoder. The second
// receiver pass can reuse the first one's scratch space after compositing.
export class NativeRays{
  constructor(renderer){
    this.renderer=renderer;
    this.previous=new Matrix4();
    this.options=new Float32Array(28);
    this.frames=0;
    this.views={};
    this.groups=null;
    this.parity=0;
    this.reset()
  }
  reset(){this.age=0}
  invalidate(){this.groups=null}
  prepare(){
    return this.pending??=compile(this.renderer).then(p=>{
      this.p=p;
      this.renderer.game.force=true
    }).catch(error=>this.renderer.game.rays.fail(error.message))
  }
  release(){
    for(const key of ['atlas','params','reflection','normals','surfaceDepth','diffuse','raw','history']){
      this[key]?.destroy();this[key]=null
    }
    this.views={};
    this.groups=null;
    this.parity=0;
    this.generation=0;
    this.reset()
  }
  begin(){
    const {device:d,game:g}=this.renderer;
    const world=g.rays;
    this.active=false;
    if(!world.enabled||g.interior){
      if(this.atlas)this.release();
      return
    }
    if(!this.p){this.prepare();return}
    if(!world.active){this.reset();return}
    const u=g.light.u;
    const {data,width}=u.rayAtlas.value.image;
    if(this.generation!==world.generation){
      this.reset();
      if(this.atlas?.size!==data.byteLength){
        this.atlas?.destroy();
        this.atlas=d.createBuffer({label:'Campus BVH',size:data.byteLength,
          usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
        this.invalidate()
      }
      // Offset units in the tree are vec4s. writeBuffer takes destination
      // bytes but source elements. Upload the static prefix just once.
      d.queue.writeBuffer(this.atlas,0,data,0,4*world.start);
      this.generation=world.generation
    }
    if(u.rayMoving.value.y>0){
      const rows=world.people.stats.rows;
      d.queue.writeBuffer(this.atlas,16*world.start,data,4*world.start,4*rows*width)
    }
    if(!this.params){
      this.params=d.createBuffer({label:'Local ray options',size:this.options.byteLength,
        usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      this.invalidate()
    }
    this.active=true
  }
  resize(){
    const {device:d,game:g,color,optics}=this.renderer;
    const args=[g.q,g.compact,g.software,optics.photo||optics.capturing];
    const reflection=dimensions(color,optics.rayBudget.reflection(...args),1);
    const diffuse=dimensions(color,optics.rayBudget.diffuse(...args),.5);
    const target=(key,size,surface=false)=>{
      const before=this[key];
      if(before?.width===size[0]&&before.height===size[1])return;
      before?.destroy();
      const usage=GPUTextureUsage.TEXTURE_BINDING|(surface?GPUTextureUsage.RENDER_ATTACHMENT:
        GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC);
      this[key]=d.createTexture({label:'Local '+key,size,usage,
        format:key==='surfaceDepth'?'depth24plus':'rgba16float'});
      this.views[key]=this[key].createView();
      this.invalidate();
      if(!surface&&key!=='reflection'){this.parity=0;this.reset()}
    };
    target('reflection',reflection);
    target('normals',reflection,true);
    target('surfaceDepth',reflection,true);
    for(const name of ['raw','history','diffuse'])target(name,diffuse)
  }
  upload(camera){
    const {game:g,device:d,optics}=this.renderer;
    const data=this.options,u=g.light.u;
    u.rayHeader.value.toArray(data);
    u.rayMoving.value.toArray(data,4);
    g.kayak.mat.uniforms.direction.value.toArray(data,6);
    this.previous.toArray(data,8);
    const samples=optics.photo||optics.capturing?(g.software?2:4):g.q===2&&!g.software&&!g.compact?2:1;
    data.set([this.age*.7548776662%1,this.age*.569840291%1,Math.min(.911,this.age/(1+this.age)),samples],24);
    d.queue.writeBuffer(this.params,0,data);
    this.previous.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  }
  ensureGroups(z,boat){
    const r=this.renderer,{device:d}=r;
    const {pcf,layouts}=this.p,{palette,repeat}=r.p.surface,v=this.views;
    let c=this.groups;
    const mainChanged=!c||c.cameras!==r.cameras||c.maps!==r.maps||c.caster!==r.casterView||
      c.atlas!==this.atlas||c.params!==this.params||(!boat&&c.z!==z);
    if(mainChanged){
      const cam={buffer:r.cameras,size:cameraBytes};
      const baseZ=boat?c?.z??r.z:z;
      const frame=bind(d,layouts.frameLayout,[cam]);
      const shadow=bind(d,layouts.shadowLayout,Object.assign([r.maps,pcf],{10:r.casterView}));
      const rawA=this.parity?v.history:v.raw,rawB=this.parity?v.raw:v.history;
      const mkBounce=(out,hist)=>bind(d,layouts.bounceLayout,
        [{buffer:this.params},{buffer:this.atlas},palette,repeat,baseZ,out,null,null,hist]);
      const mkFilter=src=>bind(d,layouts.filterLayout,[src,v.diffuse]);
      c=this.groups={
        cameras:r.cameras,maps:r.maps,caster:r.casterView,atlas:this.atlas,params:this.params,z:baseZ,
        frame,shadow,
        reflect:bind(d,layouts.reflectLayout,
          [{buffer:this.params},{buffer:this.atlas},palette,repeat,baseZ,v.reflection,v.normals,v.surfaceDepth]),
        bounce:[mkBounce(rawA,rawB),mkBounce(rawB,rawA)],
        filter:[mkFilter(rawA),mkFilter(rawB)],
        indirect:bind(d,layouts.compositeLayout,[cam,baseZ,v.diffuse,v.normals]),
        specular:bind(d,layouts.compositeLayout,[cam,baseZ,v.reflection,v.normals]),
        boatZ:null,boatReflect:null,boatSpecular:null
      }
    }
    if(boat&&c.boatZ!==z){
      const cam={buffer:r.cameras,size:cameraBytes};
      c.boatZ=z;
      c.boatReflect=bind(d,layouts.reflectLayout,
        [{buffer:this.params},{buffer:this.atlas},palette,repeat,z,v.reflection,v.normals,v.surfaceDepth]);
      c.boatSpecular=bind(d,layouts.compositeLayout,[cam,z,v.reflection,v.normals])
    }
    return c
  }
  render(view,scene,cam,opaque,alpha,boat){
    const r=this.renderer,{encoder,game:g,timer}=r;
    const {receiver,reflect,bounce,smooth,indirect,specular}=this.p;
    if(!boat){this.resize();this.upload(cam)}
    const v=this.views;
    const pass=encoder.beginRenderPass({label:'Ray receivers',timestampWrites:timer?.pass('receivers'),
      colorAttachments:[{view:v.normals,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}],
      depthStencilAttachment:{view:v.surfaceDepth,depthLoadOp:'clear',depthStoreOp:'store',depthClearValue:1}});
    const near=({m,o,g:geo})=>{
      if(!rayReceiverMaterial(m))return false;
      const sphere=o.boundingSphere||geo.boundingSphere;
      return boat||!sphere||r.center.copy(sphere.center).applyMatrix4(o.matrixWorld).distanceTo(cam.position)
        <=48+sphere.radius*o.matrixWorld.getMaxScaleOnAxis()
    };
    r.draw(pass,opaque.filter(near),scene,cam,view,false,receiver);
    r.draw(pass,alpha.filter(near),scene,cam,view,false,receiver);
    if(!boat)r.p.lake.drawReceiver(pass,r,g,view);
    pass.end();

    const z=boat?r.cockpitDepth():r.z;
    const groups=this.ensureGroups(z,boat);
    const run=(pipeline,out,list,label,dynamic=false)=>{
      const c=encoder.beginComputePass({label,timestampWrites:timer?.pass(label)});
      c.setPipeline(pipeline);
      list.forEach((group,i)=>c.setBindGroup(i,group,dynamic&&i===0?[view]:undefined));
      c.dispatchWorkgroups(Math.ceil(out.width/8),Math.ceil(out.height/8));c.end()
    };
    run(reflect,this.reflection,[groups.frame,boat?groups.boatReflect:groups.reflect,groups.shadow],'rayReflection',true);
    if(!boat){
      run(bounce,this.raw,[groups.frame,groups.bounce[this.parity],groups.shadow],'rayLight',true);
      run(smooth,this.diffuse,[groups.filter[this.parity]],'rayFilter');
      [this.raw,this.history]=[this.history,this.raw];
      [v.raw,v.history]=[v.history,v.raw];
      this.parity^=1;
      this.age++;this.frames++
    }
    const merge=encoder.beginRenderPass({label:'Local lighting',timestampWrites:timer?.pass('rayComposite'),
      colorAttachments:[{view:r.hdr,loadOp:'load',storeOp:'store'}]});
    const apply=(pipeline,group)=>{
      merge.setPipeline(pipeline);
      merge.setBindGroup(0,group,[view]);
      merge.draw(3)
    };
    if(!boat)apply(indirect,groups.indirect);
    apply(specular,boat?groups.boatSpecular:groups.specular);
    merge.end()
  }
}
