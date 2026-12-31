import * as T from 'three';
import {common,material} from './light.js';

const DROPS=[1300,2700,4400];
const RAIN=0,SNOW=1;
// A box of drops travels with the camera. Each one wraps to the far side,
// so they stay fixed in the world while the player walks through them.
const vertex=`
attribute vec4 seed;
uniform float time,falling;
varying vec2 st;
varying vec3 point;
varying float fade;
const vec3 room=vec3(26.,15.,26.);
void main(){
  bool snow=falling>.5;
  st=position.xy*2.;
  vec3 wind=snow?vec3(.62,-1.25-.5*seed.w,.31):vec3(1.15,-8.6-1.7*seed.w,.52);
  vec3 p=seed.xyz*room+wind*time;
  if(snow)p.xz+=.27*vec2(sin(time*1.3+seed.w*41.),cos(time*1.07+seed.w*67.));
  p=mod(p-cameraPosition,room)-room*.5+cameraPosition;
  vec3 view=cameraPosition-p;
  float d=length(view);
  vec3 along=snow?normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])):normalize(wind);
  vec3 across=normalize(cross(along,view));
  vec2 size=snow?vec2(.017+.019*seed.w):vec2(.0031+.0007*d,.3+.2*seed.w);
  fade=smoothstep(.5,1.6,d)*(1.-smoothstep(8.5,12.8,d));
  p+=across*st.x*size.x+along*st.y*size.y;
  point=p;
  // The lake mirror looks up from below the surface.
  gl_Position=cameraPosition.y<0.||p.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fragment=common+`
uniform float falling;
varying vec2 st;
varying vec3 point;
varying float fade;
void main(){
  bool snow=falling>.5;
  float shape=snow?1.-smoothstep(.25,1.,length(st)):(1.-abs(st.x))*(1.-st.y*st.y);
  vec3 color=snow?vec3(.8,.82,.85):vec3(.66,.71,.76);
  gl_FragColor=vec4(climateLit(color,point),shape*fade*(snow?.93:.44));
}`;

export class Precipitation{
  constructor(scene,light){
    const count=DROPS.at(-1),seeds=new Float32Array(count*4).map(()=>Math.random());
    const quad=new T.PlaneGeometry(1,1),geometry=this.geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',quad.attributes.position);geometry.setIndex(quad.index);
    geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
    this.kind={value:RAIN};
    // Alpha in the picture holds each surface's share of contact shadow.
    const mat=material({...light.u,falling:this.kind},vertex,fragment,{transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});
    const mesh=this.mesh=new T.Mesh(geometry,mat);
    mesh.name='Rain and snow';mesh.frustumCulled=false;mesh.renderOrder=98;mesh.visible=false;
    scene.add(mesh)
  }
  update(falling,quality){
    this.mesh.visible=!!falling;
    this.kind.value=falling==='snow'?SNOW:RAIN;
    this.geometry.instanceCount=DROPS[quality]
  }
}
