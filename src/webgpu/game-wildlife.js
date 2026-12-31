// The same InstancedMesh serves all visible birds of a species and detail
// level. Keep the articulated pose ahead of the per-instance transform,
// including in the reflected view. See wildlife.js and woodland.js.
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,If,attribute,cameraPosition,float,fwidth,instanceColor,mix,modelWorldMatrix,
  normalWorldGeometry,output,positionGeometry,positionWorld,referenceAttribute,
  screenCoordinate,screenSize,texture,uniform,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {marineLight,reflectionSky} from './game-lake.js';
import {litAt,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);

const pose=wgslFn(`
fn birdPose(position:vec3f,normal:vec3f,joint:f32,motion:vec4f)->mat3x3f{
  var p=position;var n=normal;
  if(joint>1.5){
    let side=sign(p.x);
    let span=abs(p.x)-.032;
    let a=motion.x;let b=motion.y;
    let wrist=smoothstep(.188,.344,span);
    let elbow=birdSpin(a)*vec2f(span,0.);
    let tip=birdSpin(a)*vec2f(.265,0.)+birdSpin(b)*vec2f(span-.265,0.);
    let tilt=mix(a,b,wrist);
    let arm=mix(elbow,tip,wrist)+birdSpin(tilt)*vec2f(0.,p.y-.026);
    p=vec3f(side*(.032+arm.x),.026+arm.y,p.z);
    n=vec3f(birdSpin(side*tilt)*n.xy,n.z);
  }else if(joint>.5){
    let neck=vec3f(0.,.137,.138);
    p=birdHead(p-neck,motion.xy)+neck+vec3f(0.,-.057,.026)*motion.z;
    n=birdHead(n,motion.xy);
  }else if(joint>.1){
    let reach=smoothstep(.10,.191,p.y)*motion.z;
    p+=vec3f(0.,-.076,.099)*reach;
    n=vec3f(n.x,birdSpin(motion.z)*n.yz);
  }
  return mat3x3f(p,n,vec3f(0.));
}
fn birdSpin(a:f32)->mat2x2f{
  let s=sin(a);let c=cos(a);
  return mat2x2f(c,s,-s,c);
}
fn birdHead(p:vec3f,angles:vec2f)->vec3f{
  let q=vec3f(p.x,birdSpin(angles.y)*p.yz);
  let xz=birdSpin(angles.x)*q.xz;
  return vec3f(xz.x,q.y,xz.y);
}`);

function plumage(m,u){
  const joint=attribute('joint','float'),motion=attribute('motion','vec4');
  const local=pose(positionGeometry,attribute('normal','vec3'),joint,motion);
  const matrix=referenceAttribute('instanceMatrix','mat4');
  m.positionNode=matrix.mul(vec4(local.element(0),1)).xyz;
  const normal=modelWorldMatrix.mul(matrix).mul(vec4(local.element(1),0)).xyz;
  const facing=normal.dot(cameraPosition.sub(positionWorld));
  const underside=joint.greaterThan(1.5).and(facing.lessThan(0));
  const n=varying(underside.select(normal.negate(),normal)).normalize();
  // Preserve the bottom-left gl_FragCoord orientation of the LOD dither.
  const pixel=vec2(screenCoordinate.x,screenSize.y.sub(screenCoordinate.y));
  const a=pixel.xyx.mul(vec3(.1031,.103,.0973)).fract(),b=a.add(a.dot(a.yzx.add(33.33)));
  const hash=b.x.add(b.y).mul(b.z).fract();
  m.maskNode=motion.w.greaterThanEqual(.999).or(hash.lessThanEqual(motion.w));
  marineLight(m,u,n,shade=>fogged(u,litAt(u,attribute('tint','vec3'),n,shade),n))
}

const ripple=wgslFn(`
fn mallardRipple(w:vec4f)->vec4f{
  let u=abs(w.x);let v=w.y;
  let wobble=sin(18.*v+3.1*w.z+4.*u)*.009;
  let r=u-.084-.33*v+wobble;
  let d=length(vec2f(u*1.52,v*.72));
  let feather=clamp(fwidth(r)*.4,.012,.043);
  var foam=1.-smoothstep(.007,feather+.017,abs(r));
  foam+=.47*(1.-smoothstep(0.,feather+.029,abs(r+.108)));
  let trailing=smoothstep(-.04,.21,v)*(1.-smoothstep(.29,1.65,v));
  let pulse=.78+.22*cos(20.*v+2.*w.z);
  var wave=foam*trailing*pulse;
  wave+=.55*(1.-smoothstep(.003,.026,abs(d-.181)))*(1.-smoothstep(.02,.23,v));
  let dark=.44*(1.-smoothstep(.09,.28,d))+.21*trailing*(1.-smoothstep(.01,.059,abs(r-.027)));
  let col=mix(vec3f(.013,.078,.116),vec3f(.79,.93,1.),saturate(1.7*wave));
  return vec4f(col,w.w*max(dark,.47*wave));
}`);
function ripples(m){
  const foam=ripple(attribute('flow','vec4'));
  m.maskNode=cameraPosition.y.greaterThanEqual(0);
  m.opacityNode=foam.a;
  m.colorNode=foam.rgb.pow(2.2)
}

// Fade the outer 5.5 m of the draw range relative to the instance origin.
// Smoothstep's bounds are ordered for WGSL. Motion uses the unscaled height.
const grow=wgslFn(`
fn shoreGrowth(local:vec3f,tile:f32,m:mat4x4f,eye:vec3f,reach:vec2f,t:f32)->vec3f{
  let scale=length(m[0].xyz);
  let cap=select(select(min(reach.y,9.+scale*22.),reach.y+5.,abs(tile-6.)<.5),reach.x,tile<2.5);
  let dist=length(m[3].xz-eye.xz);
  let amount=1.-smoothstep(max(3.,cap-5.5),cap,dist);
  var p=(m*vec4f(local*amount,1.)).xyz;
  if((tile>=3.&&tile<6.)||tile>6.5){
    let lean=sin(p.x*.93+p.z*.79+t*1.461)+.54*sin(p.z*1.83-t*2.637);
    p+=vec3f(.043*local.y,0.,.027)*lean*local.y*amount;
  }
  return p;
}`);
// surface.js texturedNormal, including the handedness of mirrored UVs.
const relief=wgslFn(`
fn shoreRelief(p:vec3f,n:vec3f,st:vec2f,xy:vec2f,strength:f32)->vec3f{
  let x=dpdx(st);let y=dpdy(st);
  let dx=dpdx(p);let dy=dpdy(p);
  let orientation=sign(x.x*y.y-x.y*y.x);
  let t=shoreTangent(dx*y.y-dy*x.y,n,orientation);
  let b=shoreTangent(dy*x.x-dx*y.x,n,orientation);
  let offset=(xy-vec2f(.5))*2.;
  let z=sqrt(max(.157,1.-dot(offset,offset)));
  return normalize(n*z+(t*offset.x+b*offset.y)*strength);
}
fn shoreTangent(raw:vec3f,n:vec3f,orientation:f32)->vec3f{
  let v=raw-n*dot(raw,n);
  return v*orientation*inverseSqrt(max(1.e-17,dot(v,v)));
}`);
function woodland(m,u){
  const source=attribute('source','float'),index=source.add(.5).floor();
  const matrix=referenceAttribute('instanceMatrix','mat4');
  m.positionNode=grow(positionGeometry,source,matrix,cameraPosition,live(u.woodReach),live(u.time));
  const plant=index.greaterThanEqual(3).and(index.lessThanEqual(5)).or(index.equal(7));
  const st=uv(),layer=index.mul(2).toInt();
  const albedo=texture(u.nature.value,st).depth(layer);
  const micro=texture(u.nature.value,st).depth(layer.add(1).toInt());
  const w=fwidth(albedo.a).mul(.461).clamp(.055,.32);
  const alpha=live(u.coverageOn).greaterThanEqual(.5).select(
    albedo.a.smoothstep(float(.366).sub(w).max(.018),w.add(.366)),albedo.a.step(.366));
  m.maskNode=alpha.greaterThanEqual(.018);
  m.maskShadowNode=albedo.a.greaterThanEqual(.43);
  m.alphaToCoverage=true;
  m.outputNode=vec4(output.rgb,alpha);
  const base=albedo.rgb.mul(instanceColor),season=live(u.foliageYear);
  const value=base.dot(vec3(.33,.56,.11));
  const lush=mix(vec3(.62,1.12,.36),vec3(.7,1.19,.37),season.z).mul(value);
  const turf=mix(mix(base,lush,season.y.mul(.62)),vec3(1.12,1,.7).mul(value),season.x.mul(.85));
  const raw=normalWorldGeometry;
  const n=plant.select(vec3(raw.x,raw.y.abs().add(.56),raw.z).normalize(),raw);
  const p=positionWorld,view=p.sub(cameraPosition);
  const power=view.length().smoothstep(9,29).oneMinus().mul(plant.select(float(.541),float(.912)));
  const normal=relief(p,n,st,vec2(micro.x,micro.y.oneMinus()),power);
  const mark=p.x.mul(3.41).add(p.z.mul(.914)).sin().mul(.036);
  const wet=p.y.add(base.r.sub(.56).mul(.077)).add(mark).smoothstep(.041,.217).oneMinus();
  const stone=base.mul(mix(vec3(1),vec3(.577,.651,.623),wet));
  const color=plant.select(turf.div(albedo.a.max(.119)),stone);
  const blade=index.equal(4).or(index.equal(7)).select(float(1),float(.39));
  const level=varying(positionGeometry.y);
  const depth=plant.select(level.smoothstep(0,blade.mul(.68)).mul(.524).add(.476),
    level.smoothstep(.05,.319).mul(.386).add(.614));
  const cavity=micro.a.mul(.522).add(.478).mul(depth);
  const grains=plant.select(micro.b.max(.71),mix(micro.b,float(.247),wet));
  const gloss=plant.select(float(.29),float(.628));
  marineLight(m,u,n,shade=>Fn(()=>{
    const lit=surfaceLight(u,color,normal,shade,grains,cavity,gloss).toVar();
    const ray=view.normalize(),sun=live(u.sun);
    If(plant,()=>{
      lit.addAssign(color.mul(shade).mul(.121).mul(sun.dot(ray).saturate()))
    }).ElseIf(wet.greaterThan(.1),()=>{
      // Only the damp band on the rocks samples the sky panorama.
      const sky=reflectionSky(u,ray.reflect(normal));
      const glint=ray.negate().dot(normal).saturate().oneMinus().pow(4).mul(.78).add(.22);
      lit.addAssign(sky.mul(wet).mul(.191).mul(glint))
    });
    return fogged(u,lit,normal)
  })())
}

export function wildlifeMaterial(mesh,src){
  const a=mesh.geometry.attributes,u=src.uniforms;
  const setup=mesh.isInstancedMesh&&a.motion&&a.joint&&a.tint?plumage:
    mesh.name==='Mallard ripples'&&a.flow?ripples:
    a.source&&u.nature?.value&&u.woodReach&&u.coverageOn?woodland:null;
  if(!setup)return null;
  const m=new MeshBasicNodeMaterial({fog:false});
  for(const key of ['side','transparent','depthWrite','depthTest','forceSinglePass',
    'polygonOffset','polygonOffsetFactor','polygonOffsetUnits'])m[key]=src[key];
  setup(m,u);
  return m
}
