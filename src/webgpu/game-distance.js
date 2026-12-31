// The precipitation quad has no per-model transform. Like precipitation.js,
// form each vertex in world space before projecting it into either camera.
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,positionGeometry,
  varying,vec3,vec4,wgslFn} from 'three/tsl';
import {climateLit} from './campus-climate.js';
import {live} from './campus-uniforms.js';
const drop=wgslFn(`
fn fallingVertex(seed:vec4f,st:vec2f,eye:vec3f,view:mat4x4f,time:f32,snow:bool)->vec4f{
  let room=vec3f(26.,15.,26.);
  let wind=select(vec3f(1.15,-8.6-1.7*seed.w,.52),vec3f(.62,-1.25-.5*seed.w,.31),snow);
  var p=seed.xyz*room+wind*time;
  if(snow){
    p+=.27*vec3f(sin(time*1.3+seed.w*41.),0.,cos(time*1.07+seed.w*67.));
  }
  // GLSL mod, including negative coordinates and large accumulated times.
  let offset=p-eye;
  p=offset-room*floor(offset/room)-room*.5+eye;
  let ray=eye-p;
  let d=length(ray);
  let vertical=vec3f(view[0].y,view[1].y,view[2].y);
  let along=normalize(select(wind,vertical,snow));
  let across=normalize(cross(along,ray));
  let size=select(vec2f(.0031+.0007*d,.3+.2*seed.w),vec2f(.017+.019*seed.w),snow);
  let fade=smoothstep(.5,1.6,d)*(1.-smoothstep(8.5,12.8,d));
  p+=across*st.x*size.x+along*st.y*size.y;
  return vec4f(p,fade);
}`);

export function precipitation(m,u){
  const snow=live(u.falling).greaterThan(.5),uv=positionGeometry.xy.mul(2);
  const point=drop(attribute('seed','vec4'),uv,cameraPosition,cameraViewMatrix,live(u.time),snow);
  const clip=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(point.xyz,1));
  // A drop crossing lake level is clipped per vertex, just like the GL
  // shader. Convert its out-of-frustum sentinel from [-w,w] to [0,w]
  // depth so a partially submerged streak clips at the same point.
  m.vertexNode=cameraPosition.y.lessThan(0).or(point.y.lessThan(0)).select(vec4(2,2,1.5,1),clip);
  const st=varying(uv),world=varying(point);
  const shape=snow.select(st.length().smoothstep(.25,1).oneMinus(),
    st.x.abs().oneMinus().mul(st.y.mul(st.y).oneMinus()));
  m.opacityNode=shape.mul(world.w).mul(snow.select(float(.93),float(.44)));
  // Preserve the underlying AO receiver alpha through the source material's
  // custom blend. The original shader applies lamp/beam light without fog.
  return climateLit(u,snow.select(vec3(.8,.82,.85),vec3(.66,.71,.76)),vec3(0),vec3(0),world.xyz)
}
