import * as T from 'three';
import {pantry} from '#madison/render/materials/art.js';
import {material} from './light.js';
import {unpack} from './geo.js';
import {contactTable} from './snack-contact.js';
import {clothSwatch} from './cockpit-fabric.js';
import {vertex,solid,clear} from './snack-shader.js';

const V=T.Vector3,Q=T.Quaternion;
const inverse=new Q(),target=new V();
const warm=new V(-.461,.838,.334).normalize(),day=new V(.654,.602,.458).normalize();

// One small, near-field shadow resolves the real food and finger
// silhouettes. The large campus cascades supply tree and building shade.
// No cubemap, world pass, screen readback or additional color copy.
class TableShadow{
  constructor(side,renderer){
    this.map=renderer.isNativeGPU?renderer.createSnackShadow(side):this.glMap(side);
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.054,1.484);
    this.center=new V();this.light=new V();
    this.poses=Array.from({length:4},()=>new T.Matrix4());
    this.slope=new T.Vector2();
    this.size=side
  }
  glMap(side){
    const depth=new T.DepthTexture(side,side,T.UnsignedShortType);
    depth.minFilter=depth.magFilter=T.LinearFilter;
    depth.compareFunction=T.LessEqualCompare;
    return new T.WebGLRenderTarget(side,side,{
      magFilter:T.NearestFilter,minFilter:T.NearestFilter,
      depthTexture:depth,format:T.RedFormat
    })
  }
  update(renderer,rig,u,caster){
    if(this.mesh===caster&&this.amount===rig.level&&this.count===rig.portions&&this.loaded===rig.loaded&&
      this.light.equals(u.lamp.value)&&this.slope.equals(rig.tilt)&&
      this.poses.every((p,i)=>p.equals(rig.poses[i])))return;
    const {camera,center}=this;
    this.light.copy(u.lamp.value);
    center.copy(rig.anchor);
    if(rig.spec.side)center.lerp(rig.sidePosition,.5);
    camera.zoom=1/(rig.spec.side?.461:.247);
    camera.position.copy(center).addScaledVector(this.light,.773);
    camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    u.snackVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(renderer.isNativeGPU){
      if(!this.map.render(caster)){u.shadeStep.value=0;return}
      u.snackMap.value=this.map
    }else{
      const previous=renderer.getRenderTarget();
      const face=renderer.getActiveCubeFace(),lod=renderer.getActiveMipmapLevel();
      try{
        renderer.setRenderTarget(this.map);
        renderer.clearDepth();
        renderer.render(caster,camera)
      }finally{
        renderer.setRenderTarget(previous,face,lod)
      }
      u.snackMap.value=this.map.depthTexture
    }
    u.shadeStep.value=1/this.size;
    u.shadePitch.value=2/(this.size*camera.zoom);
    this.mesh=caster;this.amount=rig.level;this.count=rig.portions;this.loaded=rig.loaded;
    this.slope.copy(rig.tilt);
    for(let i=0;i<4;i++)this.poses[i].copy(rig.poses[i])
  }
  dispose(){
    this.mesh=null;this.map.dispose()
  }
}

function pointOnHand(out,rig,which,spec){
  if(!spec){out.set(0,0,0,0);return}
  const {radius:r}=spec.hand;
  target.set(which===1?.29:-.29,.011+r*.000664,.028).applyMatrix4(rig.poses[which]);
  out.set(target.x,target.y,target.z,.031+r*.000214)
}
function configure(texture){
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture
}

export class SnackPaint{
  constructor(game,rig){
    this.game=game;
    game.ensureVehicle?.('kayak');
    const swatch=game.kayak?.mat?.uniforms?.swatch?.value;
    this.ownSwatch=swatch?null:clothSwatch();
    this.size=game.software||game.compact?256:448;
    const interim=configure(new T.DataTexture(new Uint8Array([126,141,137,73]),1,1));
    this.cascades=game.light?.u;
    this.u={
      ...this.cascades,shadows:{value:null},outsideMap:{value:null},
      swatch:{value:swatch||this.ownSwatch},pantry:{value:interim},
      poses:{value:rig.poses},joints:{value:rig.arms.joints},
      eyePose:{value:new T.Matrix4()},lamp:{value:new V()},holdPoints:{value:[new T.Vector4(),new T.Vector4()]},
      snackVP:{value:new T.Matrix4()},shadeStep:{value:0},shadePitch:{value:0},snackMap:{value:null},
      liquid:{value:new T.Vector4()},fridge:{value:new T.Vector4()},
      wave:{value:rig.tilt},floating:{value:rig.floating},notch:{value:rig.cut},
      portions:{value:1},drained:{value:0},loaded:{value:1},dressed:{value:0},served:{value:0},inside:{value:0},
      late:{value:0},variant:{value:0},cuisine:{value:0},meter:{value:1}
    };
    this.paint=material(this.u,vertex,solid);
    this.depth=material(this.u,vertex,'void main(){gl_FragColor=vec4(0.);}',
      {defines:{PORTION_SHADOW:1},colorWrite:false});
    this.load()
  }
  // The small neutral texture keeps an unresolved network request from
  // hiding a purchase. One map serves all the ingredients across orders.
  // A file that got lost is asked for again with the next order, or after
  // eight seconds while the food is in view. A photo stands still, so ask
  // for one frame then.
  load(){
    const {u,game}=this;
    let lost=false;
    const miss=()=>{lost=true;return null};
    this.due=Infinity;clearTimeout(this.wake);
    const art=this.painted||typeof Image==='undefined'?null:pantry.load().catch(miss);
    const contacts=this.contact||typeof document==='undefined'?null:
      unpack('snack/contact','art').then(contactTable).catch(miss);
    this.ready=Promise.all([art,contacts]).then(([image,field])=>{
      if(this.disposed)return false;
      if(lost){
        this.due=performance.now()+8000;
        this.wake=setTimeout(()=>{if(this.current)game.force=true},8050)
      }
      if(field){
        this.contact=field;
        if(this.current)field(this.current)
      }
      if(image){
        u.pantry.value.dispose();
        u.pantry.value=configure(new T.Texture(image));
        this.painted=true
      }
      if(this.current&&(image||field))game.force=true;
      return !!this.painted
    })
  }
  hold(order){
    this.current=order;this.contact?.(order);
    if(this.due<Infinity)this.load()
  }
  transparent(){
    return this.glass??=material(this.u,vertex,clear,
      {transparent:true,forceSinglePass:true,depthWrite:false})
  }
  update(game,view,rig,indoor,frozen){
    if(performance.now()>=this.due)this.load();
    const {u}=this,{info,spec}=rig;
    u.eyePose.value.copy(view.matrixWorld);
    if(indoor)u.lamp.value.copy(warm);
    else u.lamp.value.copy(game.light?.sun||day).applyQuaternion(inverse.copy(view.quaternion).invert());
    u.inside.value=indoor?1:0;u.late.value=game.light?.afternoon&&!indoor?1:0;
    u.served.value=frozen?0:rig.life;
    u.portions.value=rig.portions;u.loaded.value=rig.loaded?1:0;
    u.drained.value=rig.level;
    u.variant.value=spec.variant||0;
    u.cuisine.value=info.kind==='brat'?1:info.kind==='pizza'?2:info.kind==='corn'?3:0;
    u.meter.value=indoor?1:game.optics?.u?.exposure?.value||1;
    if(spec.liquid)u.liquid.value.fromArray(spec.liquid).multiplyScalar(.001).setW(spec.liquid[3]);
    else u.liquid.value.set(0,1,.04,0);
    if(spec.wash)u.fridge.value.set(...spec.wash,(spec.foam||0)*.001);
    else u.fridge.value.set(0,0,0,0);
    pointOnHand(u.holdPoints.value[0],rig,1,spec);
    pointOnHand(u.holdPoints.value[1],rig,2,spec.side)
  }
  project(renderer,rig,caster){
    if(!renderer.isWebGLRenderer&&!renderer.isNativeGPU)return;
    this.shadow??=new TableShadow(this.size,renderer);
    const {u,cascades}=this;
    this.shadow.update(renderer,rig,u,caster);
    if(renderer.isNativeGPU)return;
    // A direct interior start has never allocated the outdoor framebuffers.
    // WebGL validates all active comparison samplers even when their branch
    // is skipped. Bind the valid local depth texture for those unused slots.
    const room=u.inside.value>0;
    u.shadows.value=room?u.snackMap.value:cascades?.shadows?.value??u.snackMap.value;
    u.outsideMap.value=room?u.snackMap.value:cascades?.outsideMap?.value??u.snackMap.value
  }
  forget(){
    this.current=null;
    this.shadow?.dispose();this.shadow=null;
    this.u.shadows.value=this.u.outsideMap.value=null;
    this.u.snackMap.value=null;this.u.shadeStep.value=0
  }
  dispose(){
    this.disposed=true;this.forget();this.contact=null;clearTimeout(this.wake);
    this.ownSwatch?.dispose();this.u.pantry.value.dispose();
    this.paint.dispose();this.glass?.dispose();this.depth.dispose()
  }
}
