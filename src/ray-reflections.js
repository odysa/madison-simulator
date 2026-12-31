import * as T from 'three';
import {rayKernel} from './ray-shader.js';
import {apertureVertex,paneField} from './building-glazing.js';
import {trafficMotion} from './life-traffic-surface.js';
import {sashShadow} from './landmark-reflections.js';
import {common,material,relief} from './light.js';
import {shoreLookup,waterSlope} from './weather.js';

// Render only the geometry capable of reflecting the scene. The acceleration
// structure still contains opaque objects in every direction, behind the
// player as well as in front. The secondary image covers a limited number
// of pixels regardless of the resolution of the primary image.
const header=common+rayKernel+`
float rayShade(vec3 pos,vec3 normal){
  if(shadeOn<.5)return 1.;
  vec3 q=(sunVP*vec4(pos+normal*.023,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>=.485||q.z<0.||q.z>1.)return outsideShadow(pos,normal);
  q.z-=.00014+.00028*(1.-max(0.,dot(normal,sun)));
  return texture(shadows,q);
}
vec4 surfaceFrom(vec3 viewPoint,vec3 p,vec3 n,float start,float reach){
  vec3 incident=normalize(p-viewPoint);
  vec3 ray=reflect(incident,n);
  n=faceforward(n,incident,n);
  vec3 eye=p+n*.021;
  RayHit h=rayTrace(eye,ray,start,reach,false);
  if(h.range>=reach) return vec4(0.);
  vec3 meet=eye+ray*h.range;
  // litAt multiplies the shadow by clamped N·L. Use a 1-tap shadow compare
  // inside secondary reflections instead of full 11-tap PCSS.
  float shade=dot(h.normal,sun)>0.?rayShade(meet,h.normal):1.;
  vec3 color=litAt(h.diffuse,h.normal,shade,meet);
  if(h.layer>.5){
    float through=pow(max(0.,dot(ray,sun)),3.);
    color+=h.diffuse*(through*.345+.087)*vec3(1.,.861,.605);
  }
  // A fractional alpha carries logarithmic eye distance. Rejecting a
  // different surface in the primary shader keeps the reflected roof out
  // of the foreground rail or the lake beyond a chair.
  float depth=log2(1.+distance(p,viewPoint))*.166666667+.042;
  return vec4(fogged(color,meet+(cameraPosition-viewPoint)),depth);
}
vec4 surfaceRay(vec3 p,vec3 n,float start,float reach){
  return surfaceFrom(cameraPosition,p,n,start,reach);
}
`;

const geometry=`
attribute float tile;
varying vec3 vP,vN;
varying vec2 vUv;
varying float vTile;
void main(){
  vTile=tile;
  #ifdef RAY_PANES
    float tag=floor(vTile+.5);
    if(!(tag==-1.||tag==-13.||tag==-14.||tag==-26.||
       (vTile>=16.&&vTile<=19.)||vTile>=100.)){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
  #endif
  vec4 p=modelMatrix*vec4(position,1.);
  vUv=uv;vP=p.xyz;vN=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const varyings=`
varying vec3 vP,vN;
varying vec2 vUv;
varying float vTile;
`;
const glass=header+varyings+sashShadow+paneField+`
void main(){
  if(distance(rayHeader.yzw,vP)>34.)discard;
  vec3 n=normalize(vN),V=normalize(cameraPosition-vP);
  vec2 shape,pane;vec4 paint;vec3 smudge;
  float height,seed,blind,shade;
  if(!paneOpening(floor(vTile+.5),n,V,shape,height,seed,blind,shade,paint))discard;
  if(paint.a>.995)discard;
  n=paneNormal(n,shape,seed,height,pane,smudge);
  gl_FragColor=surfaceRay(vP,n,.064,44.);
}`;

const enamel=header+varyings+relief+`
void main(){
  if(distance(cameraPosition,vP)>14.||vTile>=48.)discard;
  float chamfer=0.;
  if(vTile>29.5){
    float rim=stampEdge(vTile,vUv,max(length(dFdx(vUv)),length(dFdy(vUv))));
    if(rim<0.)discard;
    chamfer=1.-smoothstep(.001,.007,rim);
  }
  vec3 n=normalize(vN);
  n=faceforward(n,vP-cameraPosition,n);
  vec2 mark=vP.xz*3.56+vP.y*vec2(.357,2.88);
  float dust=tex(37.,mark).r;
  vec3 micro=surfaceNormal(vP,n,.14*dust-chamfer,.00107);
  n=normalize(n+clamp(micro-n,vec3(-.273),vec3(.273)));
  gl_FragColor=surfaceRay(vP,n,.047,16.);
}`;

const traffic=header+trafficMotion+`
void main(){
  float id=floor(code+.5);
  bool glazing=id==1.||id==8.||id==13.||id==19.;
  bool body=id==2.||id==9.||id==10.||id==12.;
  if((!glazing&&!body)||ride.z<.42||shape.y<.5||distance(vP,cameraPosition)>20.)discard;
  gl_FragColor=surfaceRay(vP,normalize(normalWS),.109,30.);
}`;

// The first-person camera has a different field of view. Project the
// gelcoat and blades with that camera, then trace the ray in world space.
const gear=header+varyings+`
uniform vec2 direction;
uniform vec3 rider;
vec3 turn(vec3 p){
  vec2 a=direction;
  return vec3(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
void main(){
  if(vTile!=3.&&vTile!=18.&&vTile!=1.)discard;
  vec3 eye=rider-vec3(0.,.20,0.);
  gl_FragColor=surfaceFrom(eye,eye+turn(vP),normalize(turn(vN)),.027,23.);
}`;

// The reflection shader only accepts water within 19 m in 3D. If every
// shore texel in the enclosing XZ square (including bilinear neighbors)
// is zero, shoal() returns zero there regardless of waves, wakes or boats.
function dryShore({shore,shoreUV}={},p){
  const map=shore?.value?.image,uv=shoreUV?.value;
  if(!map?.data||!uv)return false;
  // Retain the analytic seating edge and the blend outside the map.
  if(p.x>=-44&&p.x<=164&&p.z>=-40&&p.z<=26)return false;
  const {width,height,data}=map;
  if(data.length!==width*height||Math.abs(uv.x*width-.5)>.000001||
     Math.abs(uv.y*height-.5)>.000001)return false;
  const i=Math.floor((p.x*uv.x+uv.z)*width),j=Math.floor((p.z*uv.y+uv.w)*height);
  // At 2 m per texel, allow 11 cells for 19 m plus filtering, and
  // another 11 cells of inset for the 22 m map-edge blend.
  if(i<22||j<22||i>=width-22||j>=height-22)return false;
  for(let row=j-11;row<=j+11;row++){
    const mid=row*width+i;
    for(let k=mid-11;k<=mid+11;k++)if(data[k])return false;
  }
  return true
}

const water=header+shoreLookup+`
void main(){
  if(distance(p,cameraPosition)>19.)discard;
  float t=time;
  vec2 q=p.xz;
  float bank=shoal(q);
  bool atBow=boatState.x>.5&&distance(p,cameraPosition)<5.1;
  if(bank<=.0||(bank>12.&&!atBow&&sailRadius(q)<=0.))discard;
  ${waterSlope}
  vec3 dir=reflect(normalize(p-cameraPosition),n);
  if(dir.y<-.023)discard;
  gl_FragColor=surfaceRay(p,n,.024,24.);
}`;

export class RayReflections{
  constructor(optics){
    this.optics=optics;
    this.u=optics.light.u;
    this.scene=new T.Scene();
    this.proxies=new WeakMap();
    this.materials=new WeakMap();
    this.frame=0
  }
  shader(base,kind){
    if(!this.materials.has(base)){
      const vert=kind==='water'||kind==='traffic'?base.vertexShader:kind==='glass'?apertureVertex(geometry):geometry;
      const frag=kind==='water'?water:kind==='glass'?glass:kind==='traffic'?traffic:kind==='gear'?gear:enamel;
      const m=material(base.uniforms,vert,frag);
      if(kind==='gear')m.side=T.FrontSide;
      if(kind==='glass'){
        m.defines.RAY_PANES=1;
        m.defaultAttributeValues.opening=[0,0,0,0]
      }
      base.addEventListener('dispose',()=>m.dispose());
      m.name='Ray reflection · '+kind;
      this.materials.set(base,m)
    }
    return this.materials.get(base)
  }
  release(){
    this.target?.dispose();
    this.target=this.source=null;
    this.u.rayReflection.value=null
  }
  render(world,cam,quality,still){
    const {renderer,software,compact,image,rayBudget}=this.optics,u=this.u;
    u.rayViewport.value.x=0;
    this.scene.clear();
    if(!u.rayHeader.value.x){
      this.release();
      return
    }
    world.traverseVisible(mesh=>{
      const base=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
      const kind=base?.userData?.raySurface;
      if(!kind||!mesh.isMesh)return;
      if(kind==='traffic'){
        if(base.uniforms.shape.value.y<.5||mesh.position.distanceTo(cam.position)>28)return
      }else if(kind!=='water'){
        const ball=mesh.geometry.boundingSphere;
        if(ball&&ball.distanceToPoint(cam.position)>(kind==='glass'?42:14))return
      }else if(cam.position.y>15||cam.position.z>140)return;
      let proxy=this.proxies.get(mesh);
      if(!proxy||proxy.geometry!==mesh.geometry){
        proxy=new T.Mesh(mesh.geometry,this.shader(base,kind));
        proxy.frustumCulled=mesh.frustumCulled;
        proxy.matrixAutoUpdate=false;
        this.proxies.set(mesh,proxy)
      }
      // Still clear and publish the reflection target if this is the
      // only proxy. Other materials depend on the active ray viewport.
      if(kind==='water')proxy.visible=!dryShore(base.uniforms,cam.position);
      mesh.updateWorldMatrix(true,false);
      proxy.matrix.copy(mesh.matrixWorld);
      proxy.matrixWorldNeedsUpdate=true;
      this.scene.add(proxy)
    });
    // Keep a settled target while moving. Optics replaces the primary
    // image on resolution or quality changes. Never retain a photo buffer.
    const photo=still>=0||this.optics.capturing;
    const reuse=!photo&&this.source===image&&this.level===rayBudget.level;
    if(!this.scene.children.length&&!this.boat?.afloat){
      if(!reuse)this.release();
      return
    }
    const quota=rayBudget.reflection(quality,compact,software,photo);
    const k=Math.min(1,Math.sqrt(quota/(image.width*image.height)));
    const w=Math.max(1,Math.round(image.width*k)),h=Math.max(1,Math.round(image.height*k));
    if(!this.target)this.target=new T.WebGLRenderTarget(w,h,{
      minFilter:T.NearestFilter,magFilter:T.NearestFilter
    });
    else if(!reuse||w>this.target.width||h>this.target.height)this.target.setSize(w,h);
    this.source=photo?null:image;
    this.level=rayBudget.level;
    this.target.viewport.set(0,0,w,h);
    this.target.scissor.copy(this.target.viewport);
    this.target.scissorTest=w<this.target.width||h<this.target.height;
    const alpha=renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    try{
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene,cam);
      const boat=this.boat;
      if(boat?.afloat){
        const clear=renderer.autoClear,override=boat.scene.overrideMaterial;
        try{
          boat.scene.overrideMaterial=this.shader(boat.mat,'gear');
          renderer.autoClear=false;
          renderer.clearDepth();
          renderer.render(boat.scene,boat.cam)
        }finally{renderer.autoClear=clear;boat.scene.overrideMaterial=override}
      }
      u.rayViewport.value.set(w/image.width,h/image.height,w,h);
      u.rayReflection.value=this.target.texture;
      this.frame++
    }finally{renderer.setClearAlpha(alpha)}
  }
}
