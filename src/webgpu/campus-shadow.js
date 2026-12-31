// The same two sun cameras, packed caster distance and wind flag as
// light.js/penumbra.js. A hardware comparison sampler provides the final
// bilinear coverage. All UVs enter as clip coordinates with +Y up.
import {DoubleSide,MeshBasicNodeMaterial,WebGPUCoordinateSystem} from 'three/webgpu';
import {attribute,cameraPosition,depth,float,positionWorld,samplerComparison,texture,uniform,uv,vec4,wgslFn} from 'three/tsl';
import {followSun} from '../light-grid.js';

// Use one WGSL dependency graph for TSL, including materials with both
// local shadowing and distant sash highlights. The compute reflection
// kernel consumes the same three declarations as standalone WGSL.
const ringWGSL=`
fn solarRing(tex:texture_depth_2d,s:sampler_comparison,st:vec2f,z:f32,v:vec2f)->f32{
  let w=vec2f(-v.y,v.x);
  return textureSampleCompareLevel(tex,s,st+v,z)+textureSampleCompareLevel(tex,s,st-v,z)
    +textureSampleCompareLevel(tex,s,st+w,z)+textureSampleCompareLevel(tex,s,st-w,z);
}`;
const outerWGSL=`
fn outerVisibility(pos:vec3f,n:vec3f,sun:vec3f,quality:f32,on:f32,farMatrix:mat4x4f,
    distant:texture_depth_2d,farCmp:sampler_comparison)->f32{
  if(on<.5){return 1.;}
  let b=(farMatrix*vec4f(pos+n*.154,1)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  let edge=abs(b.xy-.5);
  let fade=smoothstep(.377,.498,max(edge.x,edge.y));
  if(fade>=1.||b.z<0.||b.z>1.){return 1.;}
  let bias=1.-max(0.,dot(n,sun));
  let referenceDepth=b.z-.00029-.00052*bias;
  var cover=textureSampleCompareLevel(distant,farCmp,b.xy,referenceDepth);
  if(quality>.5){
    let v=vec2f(1.15,-.42)/f32(textureDimensions(distant).x);
    cover=(cover+solarRing(distant,farCmp,b.xy,referenceDepth,v))*.2;
  }
  return mix(.04+.96*cover,1.,fade);
}`;
const localWGSL=`
fn surveyVisibility(pos:vec3f,n:vec3f,eye:vec3f,sun:vec3f,time:f32,quality:f32,on:f32,
  matrix:mat4x4f,farMatrix:mat4x4f,local:texture_depth_2d,cmp:sampler_comparison,blockers:texture_2d<f32>,
  distant:texture_depth_2d,farCmp:sampler_comparison)->f32{
  if(on<.5){return 1.;}
  var q=(matrix*vec4f(pos+n*.023,1)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  let high=quality>.5;
  let bias=1.-max(0.,dot(n,sun));
  let edges=abs(q.xy-.5);
  let box=smoothstep(select(.338,.43,high),.495,max(edges.x,edges.y));
  let fade=max(box,select(0.,smoothstep(42.,58.,distance(pos.xz,eye.xz)),high));
  var far=1.;
  if(fade>0. || q.z<0. || q.z>1.){
    far=outerVisibility(pos,n,sun,quality,on,farMatrix,distant,farCmp);
    if(fade>=1. || q.z<0. || q.z>1.){return far;}
  }
  q.z-=.000109+.000241*bias;
  if(!high){return mix(textureSampleCompareLevel(local,cmp,q.xy,q.z),far,fade);}
  let pixel=1./f32(textureDimensions(local).x);
  let search=vec2f(1.51,-.587)*pixel;
  let values=vec3f(caster(blockers,q.xy),caster(blockers,q.xy+search),caster(blockers,q.xy-search));
  let plant=step(vec3f(.5),values);
  let gaps=clamp((q.z+plant-2.*values)*269.,vec3f(0.),vec3f(19.))*step(vec3f(.001),values);
  let gap=max(gaps.x,max(gaps.y,gaps.z));
  let leaf=dot(plant,smoothstep(vec3f(.91),vec3f(4.),gaps))*.33333;
  if(leaf>.01){
    let phase=dot(pos.xz,vec2f(.67,.39))+time*1.51;
    let stir=sin(phase)+.54*cos(time*1.89+pos.z*1.17);
    q.x+=.000372*stir*leaf;
    q.y-=.000189*sin(phase*1.61)*leaf;
  }
  let spread=.00465*max(0.,gap-.106)/128.;
  let fine=quality>1.5;
  let r=pixel*select(.743,.861,fine)+spread*select(.827,.631,fine);
  var k=solarRing(local,cmp,q.xy,q.z,vec2f(.813,-.309)*r);
  if(fine){k=(k+solarRing(local,cmp,q.xy,q.z,vec2f(-.571,-1.388)*r))*.5;}
  return mix(k*.25,far,fade);
}
fn caster(tex:texture_2d<f32>,uv:vec2f)->f32{
  let size=vec2i(textureDimensions(tex));
  let digits=textureLoad(tex,clamp(vec2i(uv*vec2f(size)),vec2i(0),size-1),0).rg;
  return dot(digits,vec2f(1.,1./255.));
}`;
const ring=wgslFn(ringWGSL);
const outer=wgslFn(outerWGSL,[ring]);
const shadow=wgslFn(localWGSL,[ring,outer]);
export const surveyWGSL=ringWGSL+outerWGSL+localWGSL;

export function outsideShadow(u,n,p=positionWorld){
  if(!u.outsideMap?.value?.isDepthTexture||!u.outsideVP)return float(1);
  const far=image(u.outsideMap);
  return outer(p,n,dynamic(u.sun),dynamic(u.highQuality),dynamic(u.shadeOn),dynamic(u.outsideVP),far,samplerComparison(far))
}


const dynamic=w=>uniform(w.value).onRenderUpdate(()=>w.value);
// A glazed facade reads the same outer map directly and through the
// combined cascade. Share its binding by uniform slot across both paths,
// without merging initially identical textures with separate lifetimes.
const images=new WeakMap();
function image(w){
  let t=images.get(w);
  if(!t){
    t=texture(w.value).onRenderUpdate(()=>w.value);
    t.mergeable=false;
    images.set(w,t)
  }
  return t
}
export function surveyShadow(u,n,p=positionWorld,eye=cameraPosition){
  const near=image(u.shadows),far=image(u.outsideMap);
  return shadow(p,n,eye,dynamic(u.sun),dynamic(u.time),dynamic(u.highQuality),dynamic(u.shadeOn),
    dynamic(u.sunVP),dynamic(u.outsideVP),near,samplerComparison(near),image(u.blockers),far,samplerComparison(far))
}

function blocker(moving=float(0)){
  const m=new MeshBasicNodeMaterial({side:DoubleSide,fog:false,toneMapped:false});
  const z=depth.add(moving).mul(127.5);
  m.outputNode=vec4(z.floor().div(255),z.fract(),0,1);
  return m
}
export function shadowMaterials(translate){
  const plain=blocker(),seen=new WeakMap();
  return (object,source)=>{
    const caster=object.userData.depth;
    if(!caster||!source.uniforms)return plain;
    const paint=translate(object,source,true);
    let m=seen.get(paint);
    if(m)return m;
    const u=source.uniforms,tile=attribute('tile','float');
    const moving=u.trees?tile.greaterThanEqual(61).or(tile.greaterThan(31.5).and(tile.lessThan(36))):null;
    m=blocker(moving?moving.select(float(1),float(0)):float(0));
    m.positionNode=paint.castShadowPositionNode??paint.positionNode;
    m.maskNode=paint.maskShadowNode;
    if(!m.maskNode&&caster.uniforms?.palette?.value&&object.geometry.attributes.tile){
      const id=tile.round(),sample=texture(caster.uniforms.palette.value,uv()).depth(id.clamp(0,75).toInt());
      if(caster.fragmentShader.includes('vIvy')){
        const ivy=id.equal(33).or(id.equal(34)).or(id.equal(41));
        m.maskNode=ivy.not().or(sample.a.greaterThanEqual(.4))
      }else{
        m.maskNode=id.lessThan(40).or(sample.a.greaterThanEqual(.39))
      }
    }
    m.uniforms=source.uniforms;
    seen.set(paint,m);
    paint.addEventListener('dispose',()=>m.dispose());
    return m
  }
}

export function updateShadow(scene,light,pos,force){
  const {renderer,shadowCamera:camera,distant,target,sun,u}=light;
  const step=u.highQuality.value>.5?8:9;
  const x=Math.round(pos.x/step)*step,z=Math.round(pos.z/step)*step,y=Math.round(pos.y/6)*6;
  const key=x+','+y+','+z;
  if(!force&&light.last===key)return;
  for(const cam of [camera,distant.camera]){
    if(cam.coordinateSystem!==WebGPUCoordinateSystem){
      cam.coordinateSystem=WebGPUCoordinateSystem;
      cam.updateProjectionMatrix()
    }
  }
  camera.userData.campusSun=true;
  followSun(camera,target,sun,x,y,z,140);
  u.sunVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const previous=renderer.getRenderTarget();
  try{
    distant.update(renderer,pos,sun,light.plants?.uniforms.trees.value);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    light.last=key
  }finally{renderer.setRenderTarget(previous)}
}
