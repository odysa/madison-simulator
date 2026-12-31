import * as T from 'three/webgpu';
import {warmupCampus} from './game-warmup.js';
import {updateShadow} from './campus-shadow.js';
import {RayBudget} from '../ray-budget.js';
import {Temporal} from '../temporal.js';
import {CampusPost} from './campus-post.js';
import {RayField} from './game-rays.js';
import {RayReflections} from './game-reflections.js';
import {RayLight} from './game-ray-light.js';

export class Optics{
  constructor(renderer,sun,software,compact,light){
    const device=renderer.backend.device;
    Object.assign(this,{renderer,software,compact,light});
    this.u={exposure:{value:1},localStrength:{value:1}};
    this.temporal=new Temporal(this.u);
    this.post=new CampusPost(device,this.temporal);
    this.rayBudget=new RayBudget();
    this.field=new RayField(renderer,light.u);
    this.reflections=new RayReflections(this);
    this.rays=new RayLight(this);
    this.sun=new T.DirectionalLight(0xffefd4,2.15);
    this.fill=new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2);
    this.eyeToLight=new T.Matrix4();this.key=new T.Vector3();this.sunUV=new T.Vector3();
    this.screen=renderer.getContext();
    this.screen.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
  }
  warmup(game){return warmupCampus(game)}
  updateShadow(scene,pos,dirty){updateShadow(scene,this.light,pos,dirty)}
  targets(width,height,q,inside){
    const history=q>0||!!this.autoAA||!!this.lens||inside&&!!this.capturing;
    // WebGPU only supports one or four samples for render attachments.
    const samples=this.software||this.compact||q<2?0:4;
    // As in Optics.renderInterior, q0 with AA, a lens or capture uses the
    // same indoor target precision as Balanced.
    const wide=!this.compact&&(q>0||inside&&history)&&width*height<=(samples?5.2e6:4.45e6);
    if(this.image?.width===width&&this.image.height===height&&this.q===q&&
      this.history===history&&this.inside===inside)return;
    Object.assign(this,{q,history,samples,wide,inside});
    this.image?.dispose();
    this.image=new T.RenderTarget(width,height,{
      samples,type:wide?T.HalfFloatType:T.UnsignedByteType,storeMultisampledDepthBuffer:true,
      depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)});
    this.image.texture.userData.campusColor=true;
    this.image.texture.userData.campusExterior=!inside;
    this.image.texture.userData.campusRoomDirect=inside&&!history;
    const factor=this.software?.42:q===0?.45:q===2?.75:.57;
    this.post.setup(width,height,q,history,!this.compact&&q>0&&!inside,factor,inside)
  }
  renderInterior(scene,camera,q){
    const exposures=this.capturing&&q&&!this.software?4:1;
    if(exposures>1)this.temporal.reset();
    for(let i=0;i<exposures;i++)this.render(scene,camera,0,q,exposures>1?i:-1,true);
    if(exposures>1)this.temporal.reset()
  }
  photograph(scene,camera,time){
    this.temporal.reset();
    try{
      for(let i=0;i<4;i++)this.render(scene,camera,time,this.compact?1:2,i)
    }finally{this.temporal.reset()}
  }
  render(scene,camera,time,q,still=-1,inside=false){
    const {renderer:r,light,temporal:t,post,u,key,sunUV,eyeToLight}=this;
    const device=r.backend.device,{width,height}=r.domElement;
    this.targets(width,height,q,inside);
    if(this.activeScene!==scene){
      // Rooms have authored lights. Keep outdoor lights on the campus scene.
      this.activeScene=scene;
      if(!inside&&this.sun.parent!==scene)scene.add(this.sun,this.sun.target,this.fill);
      t.reset()
    }
    const weather=light.u.keyLight.value;
    this.sun.intensity=2.15*Math.max(0,1-weather.x);
    this.fill.intensity=1.2-.92*light.u.climate.value.y;
    this.sun.position.copy(light.sun);
    t.start(camera,width,height,still);
    try{
      const single=still<0&&!this.capturing&&!this.samples&&!u.historyMix.value;
      const spatial=single?(this.history?.76:1):0;
      key.copy(light.sun).transformDirection(camera.matrixWorldInverse);
      sunUV.copy(key);
      if(key.z<0)sunUV.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5);
      sunUV.z=-key.z;
      // light.js provides a WebGPU projection with Z already in [0,1].
      eyeToLight.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1)
        .multiply(light.u.sunVP.value).multiply(camera.matrixWorld);
      const {image}=this;
      if(!inside){
        this.field.update();
        this.reflections.render(scene,camera,q,still)
      }else{
        this.reflections.release();
        this.rays.release()
      }
      r.setRenderTarget(image);
      const visibility=!inside&&r.campusOcclusion;
      if(visibility){
        visibility.begin(scene,camera,width,height);
        try{r.render(scene,camera)}finally{visibility.end()}
      }else r.render(scene,camera);
      r.setRenderTarget(null);
      const color=r.backend.get(image.texture).texture;
      const encoder=device.createCommandEncoder({label:'Campus optics'});
      const depth=post.prepareDepth(encoder,r.backend.get(image.depthTexture).texture);
      const output=still<0||still===3?this.screen.getCurrentTexture().createView():null;
      const sunDepth=inside?null:r.backend.get(light.u.shadows.value).texture;
      const bounce=inside?null:this.rays.encode(encoder,camera,color,depth,sunDepth,q,still);
      post.encode(encoder,{camera,color,depth,sunDepth,output,bounce,rayStrength:u.rayStrength.value,eyeToLight,key,sunUV,weather,
        late:light.afternoon?1-weather.z:0,exposure:u.exposure.value,time,spatial,lens:this.lens,
        capturing:this.capturing,localStrength:u.localStrength.value});
      device.queue.submit([encoder.finish()]);
      const status=window.__madverseRenderer;
      if(status&&output){status.frames++;status.ready=true}
    }finally{
      if(r.getRenderTarget())r.setRenderTarget(null);
      t.finish(camera)
    }
  }
}
