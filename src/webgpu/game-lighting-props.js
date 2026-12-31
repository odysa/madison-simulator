// The night sources and the Bascom lawn ornaments are instanced. Each
// batch keeps its original buffers, draw count and per-frame uniforms.
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,fwidth,
  mix,modelWorldMatrix,modelWorldMatrixInverse,normalGeometry,positionGeometry,positionLocal,
  positionWorld,referenceAttribute,varying,vec2,vec3,vec4} from 'three/tsl';
import {actorSurface,linear,live} from './actor-lighting.js';
import {SurfaceLighting,litAt,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';

function nightGlow(src){
  const m=actorSurface(src),u=src.uniforms;
  for(const key of ['blendSrc','blendDst','blendSrcAlpha','blendDstAlpha','blendEquation','blendEquationAlpha']){
    if(src[key]!==undefined)m[key]=src[key]
  }
  const source=attribute('source','vec4'),tint=attribute('tint','vec3');
  const st=positionGeometry.xy.mul(2),key=live(u.keyLight);
  const toEye=cameraPosition.sub(source.xyz),d=toEye.length();
  const point=source.xyz.add(toEye.div(d.max(.01)).mul(d.mul(.3).min(.45)));
  const span=source.w.mul(key.w.mul(130).min(1.5).add(1)).max(d.mul(.007));
  const view=cameraViewMatrix.mul(vec4(point,1)).add(vec4(st.mul(span),0,0));
  m.vertexNode=cameraPosition.y.lessThan(0).select(vec4(2,2,2,1),cameraProjectionMatrix.mul(view));
  const color=varying(tint.mul(d.smoothstep(.5,2.4))),r=varying(st).length();
  const core=r.mul(r).mul(-95).exp(),halo=r.oneMinus().max(0).pow(3).mul(key.w.mul(11).min(.13).add(.15));
  const air=cameraPosition.sub(varying(point)).length().sub(7).max(0).mul(live(u.haze).add(key.w)).mul(-.62).exp();
  const radiance=color.mul(halo).add(mix(color,vec3(1),.45).mul(core)).mul(air).mul(live(u.climate).y);
  m.maskNode=r.lessThanEqual(1);
  m.colorNode=linear(radiance);
  // One/One for RGB and Zero/One for alpha preserves the underlying AO.
  m.opacityNode=float(0);
  return m
}

function flockContact(src){
  const m=actorSurface(src),v=varying(positionGeometry.xz);
  const field=v.mul(vec2(6.8,4.8));
  const a=v.sub(vec2(.021,.041)),b=v.add(vec2(.021,.041));
  const cloud=field.dot(field).negate().exp().mul(.16);
  const feet=a.dot(a).min(b.dot(b)).mul(-1680).exp().mul(.28);
  m.colorNode=linear(vec3(.051,.026,.024));
  m.opacityNode=cloud.add(feet);
  return m
}

function flock(src){
  const m=new MeshStandardNodeMaterial({side:src.side,fog:false,toneMapped:false}),u=src.uniforms;
  const tile=attribute('tile','float'),tint=attribute('tint','vec3');
  const plastic=tile.lessThan(.5),wire=tile.greaterThan(2.5);
  const pose=referenceAttribute('instanceMatrix','mat4');
  const world=modelWorldMatrix.mul(pose),origin=world.element(3).xyz;
  const at=pose.mul(vec4(positionGeometry,1)),p=modelWorldMatrix.mul(at);
  const normal=world.mul(vec4(normalGeometry,0)).xyz;
  const depth=cameraViewMatrix.mul(p).z.negate();
  const widen=depth.mul(live(u.wirePixel)).div(cameraProjectionMatrix.element(1).y).sub(.0027).clamp(0,.0085);
  const shift=modelWorldMatrixInverse.mul(vec4(normal.normalize().mul(wire.select(widen,float(0))),0)).xyz;
  const vertex=at.xyz.add(shift);
  m.positionNode=vertex;
  m.setupPosition=()=>{
    positionLocal.assign(vertex);
    return positionLocal
  };
  const blush=origin.x.mul(4.372).add(origin.z.mul(8.47)).fract();
  const rose=tint.add(mix(vec3(-.035,-.061,.008),vec3(.05,.103,.068),blush));
  const albedo=varying(plastic.select(rose,wire.select(tint.mul(widen.mul(26).oneMinus()),tint)));
  const seam=varying(wire.select(positionGeometry.y,positionGeometry.x));
  const n=varying(normal).normalize(),d=cameraPosition.sub(positionWorld),close=d.length().lessThan(13);
  const px=fwidth(seam).max(.00025);
  const ridge=seam.abs().smoothstep(.00023,px.add(.0006)).oneMinus().mul(.0008).div(px.add(.0008));
  const c=albedo.add(plastic.and(close).select(vec3(.092,.073,.059).mul(ridge),vec3(0)));
  m.colorNode=linear(c);
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(base,shade)=>{
    const rough=plastic.select(float(.335),tile.lessThan(1.5).select(float(.387),wire.select(float(.318),float(.245))));
    const gloss=wire.select(float(.88),float(.575)),cover=float(0);
    const varnish=surfaceLight(u,base,n,shade,rough,float(.93),gloss,positionWorld,cameraPosition,cover);
    const cap=wire.select(seam.smoothstep(0,.16).mul(.46).add(.54),float(1));
    const paint=close.select(varnish.mul(cap),litAt(u,base,n,shade,positionWorld,cover));
    const sun=live(u.sun),scatter=d.normalize().dot(sun.negate()).saturate().mul(.49).add(.51);
    const glow=vec3(.214,.034,.061).mul(shade).mul(scatter).mul(n.dot(sun).negate().add(.28).saturate());
    return fogged(u,paint.add(plastic.select(glow,vec3(0))),n)
  });
  return m
}

export function lightingProp(mesh,src){
  if(mesh.name==='Lights at night'&&mesh.geometry.attributes.source)return nightGlow(src);
  if(!mesh.isInstancedMesh)return null;
  if(src.uniforms.wirePixel)return flock(src);
  if(src.transparent&&mesh.parent?.name==='Bascom Hill · flamingos')return flockContact(src);
  return null
}
