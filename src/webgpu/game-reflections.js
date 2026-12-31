import {computePipeline,prepareCompute} from './campus-pipelines.js';
// Classify the frontmost reflective surface once. Reflection rays are then
// traced once per surviving pixel, irrespective of glass/paint overdraw.
// A signed normal scaled by its material ID and a full-precision eye depth
// fit one attachment. Preserve the primary depth in this attachment too
// when the kayak's different projection clears the hardware depth buffer.
import * as T from 'three/webgpu';
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,highpModelViewMatrix,modelWorldMatrix,positionGeometry,positionWorld,texture,
  vec2,vec4,varying} from 'three/tsl';
import {prepareGeometry} from './game-materials.js';
import {rayKernel} from './game-rays.js';
import {surveyWGSL} from './campus-shadow.js';
import {waterFacet} from './game-lake.js';
import {rayPane} from './game-pane.js';
import {stamp,emboss} from './game-terrace.js';
import {trafficPose} from './actor-traffic.js';
import {live} from './campus-uniforms.js';

const kinds={water:1,glass:2,enamel:3,traffic:4,gear:5};
function any(id,...values){
  return values.map(n=>id.equal(n)).reduce((a,b)=>a.or(b))
}
function facet(mesh,src,kind){
  const m=new T.MeshBasicNodeMaterial({side:kind==='gear'?T.FrontSide:T.DoubleSide,
    fog:false,blending:T.NoBlending,toneMapped:false});
  m.name='Reflective surface · '+kind;
  const u=src.uniforms,tile=attribute('tile','float'),id=tile.add(.5).floor();
  const delta=cameraPosition.sub(positionWorld),d=delta.length();
  let n,accepted;
  if(kind==='water'){
    const water=waterFacet(m,u);
    n=water.xyz;
    m.maskNode=water.w.greaterThan(.5)
  }else if(kind==='traffic'){
    n=trafficPose(m,u);
    const code=tile.negate().add(.5).floor();
    m.maskNode=any(code,1,8,13,19,2,9,10,12).and(live(u.ride).z.greaterThanEqual(.42))
      .and(live(u.shape).y.greaterThanEqual(.5)).and(d.lessThanEqual(20))
  }else{
    n=varying(modelWorldMatrix.mul(vec4(attribute('normal','vec3'),0)).xyz).normalize();
    if(kind==='glass'){
      accepted=any(id,-1,-13,-14,-26).or(tile.greaterThanEqual(16).and(tile.lessThanEqual(19))).or(tile.greaterThanEqual(100));
      const pane=rayPane(mesh,u,id,n,delta.normalize());
      m.maskNode=positionWorld.sub(live(u.rayHeader).yzw).length().lessThanEqual(34).and(pane.mask);
      n=pane.normal
    }else if(kind==='enamel'){
      accepted=tile.lessThan(48);
      const rim=stamp(tile),punched=tile.greaterThan(29.5);
      const chamfer=punched.select(rim.smoothstep(.001,.007).oneMinus(),float(0));
      m.maskNode=d.lessThanEqual(14).and(tile.lessThan(48)).and(punched.not().or(rim.greaterThanEqual(0)));
      const mark=positionWorld.xz.mul(3.56).add(positionWorld.y.mul(vec2(.357,2.88)));
      const dust=texture(u.palette.value,mark).depth(37).r;
      n=n.dot(delta).greaterThan(0).select(n,n.negate());
      n=emboss(n,dust.mul(.14).sub(chamfer),float(.00107),.273)
    }else{
      // Match the source's exact interpolated ID test. Rounding only
      // this pass changes the water visible through the paddle gaps.
      m.maskNode=any(tile,1,3,18)
    }
  }
  // Source geometry applies model to position before projection*view.
  // Keep that order even on thin, nearly coplanar trim and blade layers.
  // Reject opaque facade and trim batches before running pane/relief math.
  // On both perspective lenses clip.w is the positive view depth. Carry it
  // directly instead of inverting the projection again in every fragment.
  const clip=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionWorld,1));
  m.vertexNode=accepted?accepted.select(clip,vec4(2,2,2,1)):clip;
  m.outputNode=vec4(n.mul(kinds[kind]),varying(clip.w));
  return m
}

function occluder(kind){
  const m=new T.MeshBasicNodeMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide});
  const clip=cameraProjectionMatrix.mul(highpModelViewMatrix).mul(vec4(positionGeometry,1));
  m.vertexNode=clip;
  if(kind==='wall'){
    const tag=attribute('tile','float').add(.5).floor();
    const excluded=any(tag,-1,-13,-14,-15,-26,-56,-12,-50).or(tag.greaterThanEqual(16))
      .or(tag.lessThanEqual(-16).and(tag.greaterThanEqual(-29)));
    m.vertexNode=excluded.select(vec4(2,2,2,1),clip)
  }
  if(kind==='ground'){
    m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionWorld,1));
    const p=positionWorld,end=p.x.greaterThan(64).select(float(10.22),float(40));
    const edge=p.x.greaterThanEqual(-24).and(p.x.lessThanEqual(144)).and(p.z.greaterThanEqual(-20)).and(p.z.lessThan(end));
    m.maskNode=p.y.greaterThanEqual(.001).and(edge.not())
  }
  return m
}

// Match ray-reflections.js. Skip the entire ring mesh when all bilinear
// neighbors of the 19 m query footprint are dry, except at the modeled
// seating edge or within the shore texture's analytic blend margin.
function dryShore({shore,shoreUV},p){
  const map=shore?.value?.image,uv=shoreUV?.value;
  if(!map?.data||!uv||p.x>=-44&&p.x<=164&&p.z>=-40&&p.z<=26)return false;
  const {width,height,data}=map;
  if(data.length!==width*height||Math.abs(uv.x*width-.5)>1e-6||Math.abs(uv.y*height-.5)>1e-6)return false;
  const i=Math.floor((p.x*uv.x+uv.z)*width),j=Math.floor((p.z*uv.y+uv.w)*height);
  if(i<22||j<22||i>=width-22||j>=height-22)return false;
  for(let row=j-11;row<=j+11;row++){
    const mid=row*width+i;
    for(let k=mid-11;k<=mid+11;k++)if(data[k])return false
  }
  return true
}

const reflectionShader=rayKernel+surveyWGSL+/* wgsl */`
struct ReflectionView{
  world:mat4x4f,
  sunVP:mat4x4f,
  outsideVP:mat4x4f,
  projection:vec4f,
  depth:vec4f,
  gear:vec4f,
  rider:vec4f,
  sun:vec4f,
  climate:vec4f,
  key:vec4f,
  season:vec4f,
  dusk:vec4f,
  lampRect:vec4f,
  probeRect:vec4f,
  options:vec4f,
  beamAt:array<vec4f,6>,
  beamTo:array<vec4f,6>,
  gearWorld:mat4x4f,
  gearOffset:vec2f,
}
@group(0) @binding(0) var<uniform> params:ReflectionView;
@group(0) @binding(1) var surfaces:texture_2d<f32>;
@group(0) @binding(2) var occlusion:texture_depth_2d;
@group(0) @binding(3) var nearSun:texture_depth_2d;
@group(0) @binding(4) var farSun:texture_depth_2d;
@group(0) @binding(5) var blockersMap:texture_2d<f32>;
@group(0) @binding(6) var probes:texture_2d<f32>;
@group(0) @binding(7) var lamps:texture_2d<f32>;
@group(0) @binding(8) var shadowSampler:sampler_comparison;
@group(0) @binding(9) var linearSampler:sampler;
@group(0) @binding(10) var result:texture_storage_2d<rgba8unorm,write>;

fn bounceLight(p:vec3f,n:vec3f)->vec3f{
  if(params.probeRect.z==0.){return vec3f(1.);}
  let grid=(p.xz+n.xz*1.75-params.probeRect.xy)*params.probeRect.zw;
  let uv=clamp(grid,vec2f(.0008),vec2f(.9992))*vec2f(1.,.5);
  let low=textureSampleLevel(probes,linearSampler,uv,0.);
  let height=max(0.,p.y-low.a*63.75);
  var fill=low.rgb;
  if(height>1.24){
    let raised=textureSampleLevel(probes,linearSampler,uv+vec2f(0,.5),0.).rgb;
    fill=mix(fill,raised,smoothstep(1.23,10.8,height));
  }
  return mix(fill*(255./192.),vec3f(1.),smoothstep(10.8,29.,height));
}
fn artificial(p:vec3f,n:vec3f)->vec3f{
  var light=vec3f(0.);
  if(params.lampRect.z>0.){
    let st=(p.xz-params.lampRect.xy)*params.lampRect.zw;
    let f=textureSampleLevel(lamps,linearSampler,st,0.);
    let power=f.g*f.g*1.6*(1.-smoothstep(4.5,10.5,p.y-f.a*63.75));
    let l=f.rb*2.-1.;
    let toward=vec3f(l.x,sqrt(max(.04,1.-dot(l,l))),l.y);
    light=power*(.3+.8*max(0.,dot(n,toward)))*vec3f(1.,.79,.55);
  }
  var sum=0.;
  if(params.beamAt[0].w>0.){
    for(var i=0;i<6;i++){
      let offset=p-params.beamAt[i].xyz;
      let d=length(offset)+.05;
      let ray=offset/d;
      let cone=saturate(dot(ray,params.beamTo[i].xyz)*6.9-5.8)*(1.-.8*saturate(ray.y*7.7));
      let face=.7-.3*dot(n,ray);
      sum+=params.beamAt[i].w*cone*cone*face*saturate(1.44-d*.0313)/(1.+.0045*d*d);
    }
  }
  return light+sum*vec3f(1.05,.98,.84);
}
fn grain(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}
fn driftNoise(p:vec2f)->f32{
  let i=floor(p);
  let a=fract(p);
  let f=a*a*(3.-2.*a);
  return mix(mix(grain(i),grain(i+vec2f(1,0)),f.x),
    mix(grain(i+vec2f(0,1)),grain(i+1.),f.x),f.y);
}
fn surfaceColor(h:RayHit,p:vec3f,ray:vec3f,eye:vec3f,viewEye:vec3f)->vec3f{
  let sun=params.sun.xyz;
  let n=h.normal;
  let face=dot(n,sun);
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-params.key.z);
  let power=1.-params.key.x;
  let climate=params.climate;
  var shade=power;
  if(face>0.&&power>0.){
    shade*=surveyVisibility(p,n,viewEye,sun,params.sun.w,params.options.y,params.options.z,
      params.sunVP,params.outsideVP,nearSun,shadowSampler,blockersMap,farSun,shadowSampler);
  }
  var pigment=h.diffuse;
  if(h.layer>.5&&params.season.y>=.004){
    let value=dot(pigment,vec3f(.38,.52,.1));
    let green=mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),params.season.z);
    pigment=mix(pigment,green*value,params.season.y);
  }
  var base=pigment*(1.-.24*climate.w*smoothstep(-.1,.75,n.y));
  if(climate.z>=.004&&n.y>.299){
    let drift=driftNoise(p.xz*.73)*.62+driftNoise(p.xz*3.9+p.y)*.38;
    let level=smoothstep(.42,.77,n.y+.24*(drift-.5));
    let depth=smoothstep(.0,.3,climate.z*1.32-drift);
    base=mix(base,vec3f(.902,.921,.951),level*depth*smoothstep(1.05,1.62,distance(viewEye,p)));
  }
  let fill=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),late)*(.91+.131*n.y+.061*face);
  let direct=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),late)*pow(max(0.,face),.683)*shade;
  var color=base*(fill*sqrt(bounceLight(p,n))+direct);
  if(h.layer>.5){
    let through=pow(max(0.,dot(ray,sun)),3.);
    color+=pigment*(through*.345+.087)*power*vec3f(1.,.861,.605);
  }
  let tone=mix(vec3f(1.),vec3f(1.21,1.23,1.25),climate.x)
    *mix(vec3f(1.),mix(vec3f(.5,.515,.585),vec3f(.565,.52,.485),climate.x),climate.y);
  var lit=color*tone;
  if(climate.y>.004){lit+=climate.y*color*artificial(p+viewEye-eye,n);}
  let offset=p-eye;
  let dir=offset/max(.001,length(offset));
  let side=pow(max(0.,dot(dir,sun)),5.);
  let sky=mix(mix(vec3f(.805,.867,.918),vec3f(1.,.92,.77),side*.72),
    mix(vec3f(.746,.779,.801),vec3f(.988,.782,.579),.25+.75*side),late);
  var air=mix(mix(sky,vec3f(.702,.735,.768),climate.x),
    mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),climate.x),climate.y);
  if(params.dusk.z>.001){
    let lobe=dot(normalize(dir.xz+vec2f(.00001)),params.dusk.xy)*.5+.5;
    let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),lobe*lobe);
    air=mix(air,glow,params.dusk.z*exp(-max(0.,dir.y)*4.6)*(.18+.62*lobe*lobe)*(1.-.45*climate.y));
  }
  return mix(lit,air,saturate(1.-exp(-max(0.,length(offset)-7.)*(params.options.x+params.key.w))));
}
// Erode opaque depth by one pixel before rejection to preserve all four
// reconstruction taps at silhouettes. Evaluate only at valid ray origins.
fn hidden(cell:vec2i,size:vec2i,z:f32)->bool{
  let depth=-params.depth.z+params.depth.w/z;
  for(var y=-1;y<=1;y++){
    for(var x=-1;x<=1;x++){
      let p=clamp(cell+vec2i(x,y),vec2i(0),size-1);
      if(depth<=textureLoad(occlusion,p,0)+.0001){return false;}
    }
  }
  return true;
}
fn turn(p:vec3f)->vec3f{
  let a=params.gear.zw;
  return vec3f(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
fn traceSurface(cell:vec2i,size:vec2i)->vec4f{
  let surface=textureLoad(surfaces,cell,0);
  if(surface.w<=0.){return vec4f(0.);}
  let id=i32(round(length(surface.xyz)));
  if(id<1||id>5){return vec4f(0.);}
  if(id!=5&&params.options.w>.5&&hidden(cell,size,surface.w)){return vec4f(0.);}
  let ndc=(vec2f(cell)+.5)/vec2f(size)*vec2f(2,-2)+vec2f(-1,1);
  var eye=params.world[3].xyz;
  var viewEye=eye;
  var n=normalize(surface.xyz);
  var v=vec3f((ndc+params.depth.xy)*params.projection.zw,-1.)*surface.w;
  if(id==5){
    let local=vec3f((ndc+params.gearOffset)*params.gear.xy,-1.)*surface.w;
    v=turn((params.gearWorld*vec4f(local,1.)).xyz);
    n=turn(n);
    eye=params.rider.xyz;
    viewEye=params.gearWorld[3].xyz;
  }else{v=(params.world*vec4f(v,0.)).xyz;}
  let bounds=array<vec2f,5>(vec2f(.024,24.),vec2f(.064,44.),vec2f(.047,16.),vec2f(.109,30.),vec2f(.027,23.))[id-1];
  let incident=normalize(v);
  let ray=reflect(incident,n);
  let source=eye+v+faceForward(n,incident,n)*.021;
  let h=rayTrace(source,ray,bounds.x,bounds.y,false);
  if(h.range>=bounds.y){return vec4f(0.);}
  let color=surfaceColor(h,source+ray*h.range,ray,eye,viewEye);
  return vec4f(color,log2(1.+length(v))*.166666667+.042);
}
@compute @workgroup_size(8,8)
fn reflections(@builtin(global_invocation_id) gid:vec3u){
  let size=vec2i(params.projection.xy);
  let p=vec2i(gid.xy);
  if(any(p>=size)){return;}
  textureStore(result,p,traceSurface(p,size));
}`;

// Three r188 retains a render object after geometry.dispose(). Each ray
// pass has its own draw mesh, so disposing the campus source alone cannot
// release these records. A shared geometry must not keep the owner alive.
function registerProxy(cache,retirements,source,proxy){
  const release=()=>{
    const mesh=source.deref();
    if(mesh){
      mesh.removeEventListener('dispose',release);
      cache.delete(mesh)
    }
    proxy.geometry.removeEventListener('dispose',release);
    retirements.delete(release);
    proxy.removeFromParent();
    proxy.dispose()
  };
  proxy.release=release;
  proxy.geometry.addEventListener('dispose',release);
  source.deref().addEventListener('dispose',release);
  retirements.add(release)
}

export class RayReflections{
  constructor(optics){
    this.optics=optics;
    this.u=optics.light.u;
    this.device=optics.renderer.backend.device;
    this.scene=new T.Scene();
    this.gearScene=new T.Scene();
    this.opaque=new T.Scene();
    this.wall=occluder('wall');
    this.solid=occluder('solid');
    this.ground=occluder('ground');
    this.cache=new WeakMap();
    this.proxies=new WeakMap();
    this.solids=new WeakMap();
    this.retirements=new Set();
    this.frame=0;
    this.params=new Float32Array(164);
    // Materials can compile before the worker returns the first field.
    // Keep a stable texture object while toggling the feature and resizing.
    const result=this.u.rayReflection.value=new T.StorageTexture(1,1);
    result.name='Local ray reflections';
    result.generateMipmaps=false;
    result.minFilter=result.magFilter=T.NearestFilter
  }
  material(mesh,base,kind){
    let paints=this.cache.get(base);
    if(!paints){
      this.cache.set(base,paints=new Map());
      base.addEventListener('dispose',()=>{for(const m of paints.values())m.dispose();paints.clear()})
    }
    const variant=kind==='glass'&&mesh.geometry.attributes.opening?'framed':kind;
    const key=variant+base.uniforms.palette.value.id;
    if(!paints.has(key))paints.set(key,facet(mesh,base,kind));
    return paints.get(key)
  }
  attach(scene,mesh,material,cache=this.proxies,prepared=false){
    let proxy=cache.get(mesh);
    if(!prepared){
      prepareGeometry(mesh.geometry);
      mesh.updateWorldMatrix(true,false)
    }
    if(!proxy||proxy.geometry!==mesh.geometry||proxy.material!==material){
      proxy?.release();
      cache.set(mesh,proxy=new T.Mesh(mesh.geometry,material));
      registerProxy(cache,this.retirements,new WeakRef(mesh),proxy);
      proxy.matrixAutoUpdate=false
    }
    proxy.frustumCulled=mesh.frustumCulled;
    proxy.matrix.copy(mesh.matrixWorld);
    proxy.matrixWorldNeedsUpdate=true;
    scene.add(proxy)
  }
  classify(mesh,eye){
    if(!mesh.isMesh)return;
    const base=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
    if(!base)return;
    const kind=base.userData?.raySurface;
    const wall=kind==='glass'||base===this.optics.light.solid;
    const ground=base.uniforms?.groundMap;
    if(!kind&&!wall&&!ground)return;
    const g=mesh.geometry,a=g.attributes;
    const d=g.boundingSphere?.distanceToPoint(eye)??0;
    let solid;
    if((wall||ground)&&d<=45&&!mesh.isInstancedMesh&&!mesh.isSkinnedMesh&&(mesh.layers.mask&1)&&
      !base.transparent&&!base.alphaToCoverage&&!a.joint&&!a.leafOrigin&&!a.actor&&!a.who){
      if(wall&&a.tile)solid=this.wall;
      else if(ground)solid=base.defines?.GROUND_CLIP?this.ground:this.solid;
      if(solid)this.attach(this.opaque,mesh,solid,this.solids)
    }
    if(!kind)return;
    if(kind==='traffic'){
      if(base.uniforms.shape.value.y<.5||mesh.position.distanceTo(eye)>28)return
    }else if(kind==='water'){
      if(eye.y>15||eye.z>140)return;
      // Maintain the active viewport on a dry tile: other reflected
      // materials still rely on the zero-coverage texture in this case.
      if(dryShore(base.uniforms,eye)){this.dry=true;return}
    }else if(d>(kind==='glass'?42:14))return;
    this.attach(this.scene,mesh,this.material(mesh,base,kind),this.proxies,!!solid)
  }
  allocate(w,h,reuse){
    const result=this.u.rayReflection.value;
    if(!this.target){
      const filter={minFilter:T.NearestFilter,magFilter:T.NearestFilter};
      this.target=new T.RenderTarget(w,h,{...filter,type:T.FloatType});
      this.target.texture.name='Reflection surfaces';
      this.occluder=new T.RenderTarget(w,h,{...filter,format:T.RedFormat,
        depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
      result.setSize(w,h)
    }else if(!reuse||this.target.width<w||this.target.height<h){
      this.target.setSize(w,h);this.occluder.setSize(w,h);
      result.setSize(w,h)
    }
    for(const target of [this.target,this.occluder]){
      target.viewport.set(0,0,w,h);
      target.scissor.copy(target.viewport);
      target.scissorTest=w<target.width||h<target.height
    }
  }
  release(){
    this.u.rayViewport.value.set(0,0,0,0);
    this.scene.clear();this.opaque.clear();this.gearScene.clear();
    if(this.retirements.size)for(const release of this.retirements)release();
    if(!this.target)return;
    this.target.dispose();this.occluder.dispose();
    this.target=this.occluder=this.source=this.binding=null;
    this.u.rayReflection.value.setSize(1,1)
  }
  render(world,cam,quality,still=-1){
    const {renderer:r,software,compact,image,rayBudget,field}=this.optics,u=this.u;
    u.rayViewport.value.x=0;
    if(!u.rayHeader.value.x||!field.atlas){this.release();return}
    this.scene.clear();this.opaque.clear();this.gearScene.clear();
    this.dry=false;
    world.traverseVisible(mesh=>this.classify(mesh,cam.position));
    const boat=this.boat;
    if(boat?.afloat){
      boat.scene.traverseVisible(mesh=>{
        // Sleeves and character arms don't use reflective material IDs.
        if(mesh.isMesh&&mesh.material===boat.mat)this.attach(this.gearScene,mesh,this.material(mesh,boat.mat,'gear'))
      })
    }
    const photo=still>=0||this.optics.capturing;
    const reuse=!photo&&this.source===image&&this.level===rayBudget.level;
    if(!this.scene.children.length&&!this.gearScene.children.length&&!this.dry){
      if(!reuse)this.release();
      return
    }
    const quota=rayBudget.reflection(quality,compact,software,photo);
    const scale=Math.min(1,Math.sqrt(quota/(image.width*image.height)));
    const w=Math.max(1,Math.round(image.width*scale)),h=Math.max(1,Math.round(image.height*scale));
    this.allocate(w,h,reuse);
    this.source=photo?null:image;
    this.level=rayBudget.level;
    const occluded=this.scene.children.length>0&&this.opaque.children.length>0;
    const target=r.getRenderTarget(),alpha=r.getClearAlpha(),clear=r.autoClear;
    try{
      r.autoClear=true;
      r.setClearAlpha(0);
      if(occluded){
        r.setRenderTarget(this.occluder);
        r.render(this.opaque,cam)
      }
      r.setRenderTarget(this.target);
      r.render(this.scene,cam);
      if(this.gearScene.children.length){
        r.autoClear=false;
        r.clearDepth();
        r.render(this.gearScene,boat.cam)
      }
      this.trace(cam,w,h,occluded);
      u.rayViewport.value.set(w/image.width,h/image.height,w,h);
      this.frame++
    }finally{
      r.autoClear=clear;
      r.setClearAlpha(alpha);
      r.setRenderTarget(target)
    }
  }
  reflectionPipeline(async){
    return computePipeline(this.device,'Trace campus reflections',reflectionShader,'reflections',async)
  }
  warmup(){return prepareCompute(this,'pipeline',async=>this.reflectionPipeline(async))}
  init(){
    const {device}=this;
    this.pipeline??=this.reflectionPipeline();
    this.uniform=device.createBuffer({label:'Reflection parameters',size:this.params.byteLength,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.sampler=device.createSampler({magFilter:'linear',minFilter:'linear'});
    this.comparison=device.createSampler({magFilter:'linear',minFilter:'linear',compare:'less-equal'})
  }
  trace(camera,w,h,occluded){
    if(!this.uniform)this.init();
    const {device,u,params:a,boat,pipeline}=this;
    const {renderer:r,field}=this.optics;
    camera.matrixWorld.toArray(a);
    u.sunVP.value.toArray(a,16);
    u.outsideVP.value.toArray(a,32);
    const projection=camera.projectionMatrix.elements;
    a[48]=w;a[49]=h;a[50]=1/projection[0];a[51]=1/projection[5];
    a[52]=projection[8];a[53]=projection[9];a[54]=projection[10];a[55]=projection[14];
    if(boat?.afloat){
      boat.cam.matrixWorld.toArray(a,144);
      const g=boat.cam.projectionMatrix.elements;
      a[56]=1/g[0];a[57]=1/g[5];a[160]=g[8];a[161]=g[9];
      boat.mat.uniforms.direction.value.toArray(a,58);
      boat.mat.uniforms.rider.value.toArray(a,60);a[61]-=.2
    }
    u.sun.value.toArray(a,64);a[67]=u.time.value;
    u.climate.value.toArray(a,68);u.keyLight.value.toArray(a,72);
    u.foliageYear.value.toArray(a,76);u.dusk.value.toArray(a,80);
    u.lampRect.value.toArray(a,84);u.probeRect.value.toArray(a,88);
    a[92]=u.haze.value;a[93]=u.highQuality.value;a[94]=u.shadeOn.value;a[95]=+occluded;
    for(let i=0;i<6;i++){
      u.beamAt.value[i].toArray(a,96+i*4);
      u.beamTo.value[i].toArray(a,120+i*4)
    }
    device.queue.writeBuffer(this.uniform,0,a);
    r.initTexture(u.rayReflection.value);
    if(u.skyField.value)r.initTexture(u.skyField.value);
    if(u.lampMap.value)r.initTexture(u.lampMap.value);
    const get=t=>t&&r.backend.get(t).texture;
    const near=get(u.shadows.value),blockers=get(u.blockers.value);
    const resources=[get(this.target.texture),occluded?get(this.occluder.depthTexture):near,near,
      get(u.outsideMap.value)||near,blockers,get(u.skyField.value)||blockers,get(u.lampMap.value)||blockers,
      this.comparison,this.sampler,get(u.rayReflection.value)];
    if(!this.binding||resources.some((v,i)=>this.binding.resources[i]!==v)){
      const entries=[{binding:0,resource:{buffer:this.uniform}}];
      resources.forEach((v,i)=>entries.push({binding:i+1,resource:v.createView?v.createView():v}));
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
      this.binding={resources,bind}
    }
    const encoder=device.createCommandEncoder({label:'Reflecting surfaces'});
    const pass=encoder.beginComputePass({label:'Trace closest surface'});
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,this.binding.bind);
    pass.setBindGroup(1,field.bind(pipeline));
    pass.dispatchWorkgroups(Math.ceil(w/8),Math.ceil(h/8));
    pass.end();
    device.queue.submit([encoder.finish()])
  }
  dispose(){
    this.disposed=true;
    this.release();
    this.uniform?.destroy();
    this.wall.dispose();this.solid.dispose();this.ground.dispose();
    this.u.rayReflection.value.dispose()
  }
}
