import * as T from 'three';
export function probeUniforms(){
  return {localCube:{value:null},probeCentre:{value:new T.Vector3()},probeWeight:{value:0}}
}
// An approximate 24 m box corrects parallax in nearby street furniture.
// Let facade projections and reflected sky take over outside this box.
export const probeShader=`
uniform samplerCube localCube;
uniform vec3 probeCentre;
uniform float probeWeight;
vec3 nearEnvironment(vec3 fallback,vec3 p,vec3 ray,float roughness){
  if(probeWeight<=0.)return fallback;
  vec3 delta=p-probeCentre;
  float fade=1.-smoothstep(4.,14.,length(delta));
  if(fade<=0.)return fallback;
  vec3 signRay=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray));
  vec3 t=(vec3(14.)-delta*signRay)/max(vec3(.0001),abs(ray));
  vec3 corrected=delta+ray*min(t.x,min(t.y,t.z));
  vec3 local=textureLod(localCube,corrected,clamp(.4+roughness*4.,.4,5.)).rgb;
  // Capture already contains weather tint. Estimate ungraded incident
  // radiance before the receiving surface applies it once more.
  vec3 gain=mix(vec3(1.),vec3(.19,.265,.41),twilight)*mix(vec3(1.),vec3(1.04,.81,.65),dusk);
  return mix(fallback,min(vec3(2.),local/gain),fade*probeWeight);
}
`;

export class ReflectionProbe{
  constructor(compact){
    this.side=compact?64:128;
    this.face=0;this.frames=0;this.last=-Infinity;this.lastFace=-Infinity;
    this.origin=new T.Vector3()
  }
  update(g,defer=false){
    const {renderer:r,camera,scene,light:{u},time}=g;
    u.probeWeight.value=0;
    if(g.q<2)return;
    if(!this.capture){
      const cube=()=>new T.WebGLCubeRenderTarget(this.side,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      this.capture=cube();this.spare=cube();
      this.cam=new T.CubeCamera(.22,52,this.capture);
      this.cam.coordinateSystem=r.coordinateSystem;this.cam.updateCoordinateSystem()
    }
    const eye=camera.position;
    const key=[Math.round(u.dayHour.value*4),Math.round(u.cloudCover.value*6),Math.round(u.twilight.value*8)].join('/');
    const valid=key===this.committed;
    const drift=eye.distanceTo(u.probeCentre.value);
    const previous=valid?.68*(1-T.MathUtils.smoothstep(drift,4,10)):0;
    u.probeWeight.value=previous;
    if(this.face&&(this.origin.distanceTo(eye)>9||this.pending!==key))this.face=0;
    // Skip a costly capture on a mirror / point-shadow frame. Limit
    // deferral on slow phones so a cube is never starved by the mirror.
    if(defer&&time-this.lastFace<.24)return;
    if(!this.face){
      if(valid&&drift<4&&Math.abs(time-this.last)<(g.compact?35:15))return;
      this.origin.copy(eye);this.pending=key;
      this.cam.position.copy(eye);this.cam.updateMatrixWorld(true)
    }
    // A separate read cube stays complete throughout a six-frame refresh.
    // Never recursively sample the probe or copy the screen-space sky cache.
    const prev=r.getRenderTarget(),face=r.getActiveCubeFace(),lod=r.getActiveMipmapLevel();
    u.probeWeight.value=0;
    try{
      this.capture.texture.mipmapsAutoUpdate=this.face===5;
      r.setRenderTarget(this.capture,this.face);
      r.render(scene,this.cam.children[this.face]);
      this.frames++;this.lastFace=time
    }finally{
      r.setRenderTarget(prev,face,lod);
      u.probeWeight.value=previous
    }
    if(++this.face===6){
      this.face=0;this.last=time;this.committed=key;
      u.probeCentre.value.copy(this.origin);
      u.localCube.value=this.capture.texture;
      u.probeWeight.value=.68;
      [this.capture,this.spare]=[this.spare,this.capture]
    }
  }
}
