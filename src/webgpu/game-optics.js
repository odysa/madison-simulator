import * as T from 'three/webgpu';
import {BasicShadowFilter,Fn,If,PCFShadowFilter,float,uniform} from 'three/tsl';
import {RayBudget} from '../ray-budget.js';
import {AmbientOcclusion} from './ao.js';
import {TemporalUpscaler} from './temporal.js';
import {ReflectionTracer} from './temporal-bvh.js';

export class Optics{
  constructor(renderer,sun,software,compact,light){
    const device=renderer.backend.device;
    this.renderer=renderer;this.light=light;
    this.image=new T.RenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.FloatType)});
    this.temporal=new TemporalUpscaler(device);
    this.rays={reset:()=>{this.generation=null;this.temporal.reset()}};
    this.tracer=new ReflectionTracer(device);
    this.rayBudget=new RayBudget();
    this.reflections={};
    this.u={exposure:{value:1}};
    this.ao=new AmbientOcclusion(device);
    this.sun=new T.DirectionalLight(0xffefd4,2.15);
    renderer.shadowMap.enabled=true;
    this.sun.castShadow=true;
    this.sun.shadow.autoUpdate=false;
    this.sun.shadow.camera.layers.set(1);
    renderer.shadowMap.type=T.PCFShadowMap;
    // light.js uses one bilinear comparison at tier zero. Keep PCF's
    // linear sampler and switch kernels via a draw-uniform branch so
    // a quality change needs neither a new shadow map type nor a rebuild.
    const quality=uniform(0).onRenderUpdate(()=>light.u.highQuality.value);
    this.sun.shadow.filterNode=Fn(({depthTexture,shadowCoord,shadow,depthLayer})=>{
      const inputs={depthTexture,shadowCoord,shadow,depthLayer};
      const visibility=float(1).toVar();
      If(quality.lessThan(.5),()=>{
        visibility.assign(BasicShadowFilter(inputs))
      }).Else(()=>{
        visibility.assign(PCFShadowFilter(inputs))
      });
      return visibility
    });
    this.sun.shadow.normalBias=.023;
    this.sun.shadow.bias=-.00015;
    this.fill=new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2);
    this.previous=new T.Matrix4();this.inv=new T.Matrix4();this.vp=new T.Matrix4();this.motion=new T.Matrix4();
    this.screen=renderer.getContext();
    this.screen.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
  }
  updateShadow(pos,dirty,q){
    const {sun,light}=this,step=q?8:9;
    const x=Math.round(pos.x/step)*step,y=Math.round(pos.y/6)*6,z=Math.round(pos.z/step)*step;
    if(this.quality!==q){
      this.quality=q;
      const side=[1536,2048,3072][q],span=q?64:36;
      sun.shadow.mapSize.set(side,side);
      sun.shadow.map?.dispose();sun.shadow.map=null;
      Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:1,far:270});
      sun.shadow.camera.updateProjectionMatrix();
      dirty=true
    }
    // Reuse main's surveyed roof extrusions, tree masks and 40 m cache.
    // Its VP must be calculated after choosing WebGPU's [0,1] depth range.
    const far=light.distant;
    if(far.camera.coordinateSystem!==T.WebGPUCoordinateSystem){
      far.camera.coordinateSystem=T.WebGPUCoordinateSystem;
      far.camera.updateProjectionMatrix()
    }
    const previous=this.renderer.getRenderTarget();
    try{
      far.update(this.renderer,pos,light.sun,light.plants?.uniforms.trees.value)
    }finally{
      if(previous!==this.renderer.getRenderTarget())this.renderer.setRenderTarget(previous)
    }
    const p=sun.target.position;
    if(!dirty&&x===p.x&&y===p.y&&z===p.z&&this.direction?.distanceToSquared(light.sun)<.00001)return;
    p.set(x,y,z);
    sun.position.copy(light.sun).multiplyScalar(140).add(p);
    this.direction=light.sun.clone();sun.shadow.needsUpdate=true
  }
  renderInterior(scene,camera){this.render(scene,camera,0,0,true)}
  photograph(scene,camera,time){this.render(scene,camera,time,2)}
  render(scene,camera,time,q,inside=false){
    const {renderer:r,image,light}=this,device=r.backend.device;
    const {width,height}=r.domElement;
    image.setSize(width,height);
    if(this.sun.parent!==scene){
      scene.add(this.sun,this.sun.target,this.fill);
      this.temporal.reset()
    }
    this.sun.intensity=2.15*Math.max(0,1-light.u.keyLight.value.x);
    this.fill.intensity=1.2-.92*light.u.climate.value.y;
    this.sun.castShadow=!inside;
    r.setRenderTarget(image);
    r.render(scene,camera);
    r.setRenderTarget(null);
    const color=r.backend.get(image.texture).texture,depth=r.backend.get(image.depthTexture).texture;
    const encoder=device.createCommandEncoder();
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.inv.copy(this.vp).invert();
    this.motion.multiplyMatrices(this.previous,this.inv);
    this.previous.copy(this.vp);
    const atlas=light.u.rayAtlas?.value,header=light.u.rayHeader?.value;
    if(!inside&&header?.x>0&&atlas.image.data&&this.generation!==atlas.userData.generation){
      this.tracer.setField({data:atlas.image.data,end:header.x});
      this.generation=atlas.userData.generation
    }
    const reflections=!inside&&header?.x>0&&this.tracer.atlas?this.tracer.encode(encoder,
      {depth,inverseViewProjection:this.inv,cameraPosition:camera.position,waterHeight:0}):null;
    const shaded=this.ao.encode(encoder,{camera,color,depth});
    const spatial=!inside&&q===0&&!this.autoAA&&!this.capture;
    const frame=this.temporal.encode(encoder,{color:shaded,depth,width,height,reprojection:this.motion.elements,historyWeight:.844,movementFalloff:.287,reflections});
    r.campusPresent(encoder,this.screen.getCurrentTexture(),frame,this.u.exposure.value,light.afternoon?1-light.u.keyLight.value.z:0,Number(spatial));
    if(this.capture){
      const row=Math.ceil(width/64)*256;
      const read=device.createBuffer({size:row*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      encoder.copyTextureToBuffer({texture:this.screen.getCurrentTexture()},{buffer:read,bytesPerRow:row},[width,height]);
      device.queue.submit([encoder.finish()]);
      this.capture(read,width,height,row);this.capture=null
    }else device.queue.submit([encoder.finish()]);
    const status=window.__madverseRenderer;
    status.frames++;status.ready=true
  }
}
