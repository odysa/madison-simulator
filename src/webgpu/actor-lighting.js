// The simulation continues to drive the original material uniforms. Keep
// a reference to each owner, including uniforms replaced by a new rider.
import {DataTexture,LightingModel,LinearFilter,MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,cameraViewMatrix,diffuseColor,float,mix,screenCoordinate,screenSize,texture,vec2,vec3,wgslFn} from 'three/tsl';
import {campusShadow} from './campus-daylight.js';

import {live} from './campus-uniforms.js';
export {live,liveArray} from './campus-uniforms.js';

export const linear=color=>color.max(0).pow(2.2);
export function actorSurface(src){
  const m=new MeshBasicNodeMaterial({fog:false,toneMapped:false});
  for(const key of ['name','transparent','side','shadowSide','depthWrite','depthTest','depthFunc',
    'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','forceSinglePass','blending']){
    if(src[key]!==undefined)m[key]=src[key]
  }
  m.lights=false;
  return m
}

// light.js hash12(). Use screen-door fading so fading figures still
// participate in depth testing and do not need sorting with their hair.
const noise=wgslFn(`
fn actorHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
export function visible(alpha,pixel=false){
  // Preserve the exact screen-door pattern in mirrors as well as the
  // main image. gl_FragCoord has its origin on the bottom left.
  const coords=vec2(screenCoordinate.x,screenSize.y.sub(screenCoordinate.y));
  return alpha.greaterThanEqual(.998).or(noise(pixel?coords.floor():coords).lessThanEqual(alpha))
}

// Visibility is a lighting input. The materials have their own models for
// indirect light, specular lobes, interior lights and emissive surfaces.
class ActorLighting extends LightingModel{
  constructor(u,n,shade,rgba,p,eye){
    super();
    Object.assign(this,{u,n,shade,rgba,p,eye,visibility:float(1)})
  }
  direct({lightNode}){
    if(lightNode.light.isDirectionalLight){
      this.visibility=campusShadow(lightNode,this.u,this.n,this.p,this.eye)
    }
  }
  indirect(builder){
    const value=this.shade(this.visibility).toVar();
    if(this.rgba)diffuseColor.a.assign(value.a);
    builder.context.reflectedLight.directDiffuse.assign(this.rgba?value.rgb:value)
  }
}
export function litActor(m,u,n,shade,rgba=false,p,eye){
  const power=live(u.keyLight).x.oneMinus();
  const evaluate=visibility=>shade(visibility.mul(power));
  // A cockpit's scene has only a hemisphere; its world lighting comes
  // directly from the same custom cascades as the outdoor geometry.
  if(u.shadows?.value&&u.sunVP?.value&&u.blockers?.value&&u.outsideMap?.value){
    const value=evaluate(campusShadow(null,u,n,p,eye)).toVar();
    m.colorNode=rgba?value.rgb:value;
    if(rgba)m.opacityNode=value.a;
    return m
  }
  m.lights=true;
  m.setupNormal=()=>n.transformDirection(cameraViewMatrix);
  m.setupLightingModel=()=>new ActorLighting(u,n,evaluate,rgba,p,eye);
  m.setupOutgoingLight=()=>Fn(()=>{
    const clear=evaluate(float(1)).toVar();
    if(rgba)diffuseColor.a.assign(clear.a);
    return rgba?clear.rgb:clear
  })();
  m.colorNode=vec3(1);
  return m
}

// Distinct placeholders prevent asynchronous texture slots from aliasing
// when the plate and sign canvases are both absent on the first draw.
const pending=new Map();
export function atlas(u,key,coords){
  const slot=u[key];
  let blank=pending.get(key);
  if(!blank){
    blank=new DataTexture(new Uint8Array(4),1,1);
    blank.magFilter=blank.minFilter=LinearFilter;
    blank.needsUpdate=true;
    pending.set(key,blank)
  }
  const t=texture(slot?.value??blank,coords).onRenderUpdate(()=>slot?.value??blank);
  t.mergeable=false;
  return t
}

// Same wrapped diffuse terms as light.js. litAt adds weather and the
// irradiance grid, while first-person surfaces use the simpler lit().
export function lowSun(u){
  return live(u.sun).y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus())
}
export function lit(u,base,n,sh,field=vec3(1)){
  const face=n.dot(live(u.sun)),late=lowSun(u);
  const fill=mix(vec3(.505,.554,.64),vec3(.481,.518,.578),late).mul(n.y.mul(.131).add(.91).add(face.mul(.061)));
  const direct=mix(vec3(.68,.59,.475),vec3(.795,.589,.354),late).mul(face.max(0).pow(.683)).mul(sh);
  return base.mul(fill.mul(field).add(direct))
}
