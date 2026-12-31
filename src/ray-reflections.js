import * as T from 'three';
import {rayKernel} from './ray-shader.js';
import {apertureVertex,paneField} from './building-glazing.js';
import {trafficMotion} from './life-traffic-surface.js';
import {common,material,relief} from './light.js';
import {stampProfile} from './stamp.js';
import {shoreLookup,waterSlope} from './weather.js';

// Render only the geometry capable of reflecting the scene. The acceleration
// structure still contains opaque objects in every direction, behind the
// player as well as in front. The secondary image covers a limited number
// of pixels regardless of the resolution of the primary image.
const header=common+rayKernel+`
vec4 surfaceFrom(vec3 viewPoint,vec3 p,vec3 n,float start,float reach){
  vec3 incident=normalize(p-viewPoint);
  vec3 ray=reflect(incident,n);
  n=faceforward(n,incident,n);
  vec3 eye=p+n*.021;
  RayHit h=rayTrace(eye,ray,start,reach,false);
  if(h.range>=reach) return vec4(0.);
  vec3 meet=eye+ray*h.range;
  // litAt multiplies the shadow by clamped N·L. On the unlit side it
  // contributes exactly zero, including on backlit leaves.
  float shade=dot(h.normal,sun)>0.?visibility(meet,h.normal):1.;
  if(h.layer>.5)h.diffuse=seasonLeaf(h.diffuse);
  vec3 color=litAt(h.diffuse,h.normal,shade,meet);
  if(h.layer>.5){
    float through=pow(max(0.,dot(ray,sun)),3.);
    color+=h.diffuse*(through*.345+.087)*directPower()*vec3(1.,.861,.605);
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
  #ifdef RAY_ENAMEL
    if(vTile>=48.){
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
const glass=header+varyings+paneField+`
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

const glassDepth=`
uniform vec4 rayHeader;
`+varyings+paneField+`
void main(){
  if(distance(rayHeader.yzw,vP)>34.)discard;
  vec3 n=normalize(vN),V=normalize(cameraPosition-vP);
  vec2 shape;vec4 paint;
  float height,seed,blind,shade;
  if(!paneOpening(floor(vTile+.5),n,V,shape,height,seed,blind,shade,paint))discard;
  if(paint.a>.995)discard;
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

const enamelDepth=stampProfile+varyings+`
void main(){
  if(distance(cameraPosition,vP)>14.||vTile>=48.)discard;
  if(vTile>29.5&&stampEdge(vTile,vUv,max(length(dFdx(vUv)),length(dFdy(vUv))))<0.)discard;
}`;

const traffic=header+trafficMotion+`
void main(){
  float id=floor(code+.5);
  bool glazing=id==1.||id==8.||id==13.||id==19.;
  bool body=id==2.||id==9.||id==10.||id==12.;
  if((!glazing&&!body)||ride.z<.42||shape.y<.5||distance(vP,cameraPosition)>20.)discard;
  gl_FragColor=surfaceRay(vP,normalize(normalWS),.109,30.);
}`;

const trafficDepth=trafficMotion+`
void main(){
  float id=floor(code+.5);
  bool glazing=id==1.||id==8.||id==13.||id==19.;
  bool body=id==2.||id==9.||id==10.||id==12.;
  if((!glazing&&!body)||ride.z<.42||shape.y<.5||distance(vP,cameraPosition)>20.)discard;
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

const waterDepth=`
uniform float time;
`+shoreLookup+`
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
}`;

// Opaque occluder depth shaders. Keep only tiles guaranteed solid in the
// primary shader (no glass, letters, reliefs, pickets, cutouts or window-wall
// bays). A 3x3 max erosion + small bias preserves every bilinear tap along
// visible silhouettes while letting early-Z reject occluded back walls.
const wallDepthVert=`
attribute float tile;
void main(){
  float tag=floor(tile+.5);
  if(tag==-1.||tag==-13.||tag==-14.||tag==-15.||tag==-26.||tag==-56.||tag==-12.||
     (tag<=-16.&&tag>=-29.)||tag==-50.||tag>=16.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const solidDepthVert=`
void main(){
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const groundClipVert=`
varying vec3 vP;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vP=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const groundClipFrag=`
varying vec3 vP;
void main(){
  if(vP.y<.001)discard;
  if(vP.x>=-24.&&vP.x<=144.&&vP.z>=-20.){
    float end=vP.x>64.?10.22:40.;
    if(vP.z<end)discard;
  }
}`;
const erodeVert=`
void main(){
  gl_Position=vec4(position.xy,0.,1.);
}`;
const erodeFrag=`
uniform sampler2D occDepth;
uniform vec2 invSize,minUv,maxUv;
void main(){
  vec2 c=gl_FragCoord.xy*invSize;
  float z=0.;
  for(int dy=-1;dy<=1;dy++){
    for(int dx=-1;dx<=1;dx++){
      vec2 uv=clamp(c+vec2(float(dx),float(dy))*invSize,minUv,maxUv);
      z=max(z,texture2D(occDepth,uv).r);
    }
  }
  gl_FragDepth=min(1.,z+.0001);
}`;

export class RayReflections{
  constructor(optics){
    this.optics=optics;
    this.u=optics.light.u;
    this.scene=new T.Scene();
    this.occluderScene=new T.Scene();
    this.proxies=new WeakMap();
    this.occluderProxies=new WeakMap();
    this.materials=new WeakMap();
    this.depthMaterials=new WeakMap();
    this.wallDepthMat=new T.ShaderMaterial({
      vertexShader:wallDepthVert,fragmentShader:'void main(){}',
      colorWrite:false,depthWrite:true,side:T.DoubleSide
    });
    this.solidDepthMat=new T.ShaderMaterial({
      vertexShader:solidDepthVert,fragmentShader:'void main(){}',
      colorWrite:false,depthWrite:true,side:T.DoubleSide
    });
    this.groundClipDepthMat=new T.ShaderMaterial({
      vertexShader:groundClipVert,fragmentShader:groundClipFrag,
      colorWrite:false,depthWrite:true,side:T.DoubleSide
    });
    this.erodeUniforms={
      occDepth:{value:null},
      invSize:{value:new T.Vector2()},
      minUv:{value:new T.Vector2()},
      maxUv:{value:new T.Vector2()}
    };
    this.erodeMat=new T.ShaderMaterial({
      uniforms:this.erodeUniforms,
      vertexShader:erodeVert,fragmentShader:erodeFrag,
      colorWrite:false,depthWrite:true,depthTest:true,depthFunc:T.AlwaysDepth
    });
    const quad=new T.BufferGeometry();
    quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const erodeMesh=new T.Mesh(quad,this.erodeMat);
    erodeMesh.frustumCulled=false;
    this.erodeScene=new T.Scene();
    this.erodeScene.add(erodeMesh);
    this.flatCam=new T.Camera();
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
        m.defines.RAY_MASK=1;
        m.defaultAttributeValues.opening=[0,0,0,0]
      }else if(kind==='enamel'){
        m.defines.RAY_ENAMEL=1
      }
      base.addEventListener('dispose',()=>m.dispose());
      m.name='Ray reflection · '+kind;
      this.materials.set(base,m)
    }
    return this.materials.get(base)
  }
  depthShader(base,kind){
    if(!this.depthMaterials.has(base)){
      const vert=kind==='water'||kind==='traffic'?base.vertexShader:kind==='glass'?apertureVertex(geometry):geometry;
      const frag=kind==='water'?waterDepth:kind==='glass'?glassDepth:kind==='traffic'?trafficDepth:enamelDepth;
      const m=material(base.uniforms,vert,frag,{colorWrite:false,depthWrite:true});
      if(kind==='glass'){
        m.defines.RAY_PANES=1;
        m.defines.RAY_MASK=1;
        m.defines.RAY_DEPTH=1;
        m.defaultAttributeValues.opening=[0,0,0,0]
      }else if(kind==='enamel'){
        m.defines.RAY_ENAMEL=1
      }
      base.addEventListener('dispose',()=>m.dispose());
      m.name='Ray reflection depth · '+kind;
      this.depthMaterials.set(base,m)
    }
    return this.depthMaterials.get(base)
  }
  occluderMaterial(mesh,base,kind){
    if(mesh.isInstancedMesh||mesh.isSkinnedMesh||!(mesh.layers.mask&1))return null;
    if(base.transparent||base.alphaToCoverage)return null;
    const geo=mesh.geometry,a=geo?.attributes;
    if(!a?.position||a.joint||a.leafOrigin||a.actor||a.who)return null;
    const ball=geo.boundingSphere;
    if(ball&&ball.distanceToPoint(this.camPos)>45)return null;
    if(kind==='glass'||base===this.optics.light.solid)return a.tile?this.wallDepthMat:null;
    if(base.uniforms?.groundMap)return base.defines?.GROUND_CLIP?this.groundClipDepthMat:this.solidDepthMat;
    return null
  }
  release(){
    this.target?.dispose();
    this.occluder?.dispose();
    this.target=this.occluder=this.source=null;
    this.erodeUniforms.occDepth.value=null;
    this.u.rayReflection.value=null
  }
  render(world,cam,quality,still){
    const {renderer,software,compact,image,rayBudget}=this.optics,u=this.u;
    u.rayViewport.value.x=0;
    this.scene.clear();
    this.occluderScene.clear();
    if(!u.rayHeader.value.x){
      this.release();
      return
    }
    const canPrepass=typeof renderer.clear==='function';
    this.camPos=cam.position;
    world.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const base=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
      if(!base)return;
      const kind=base.userData?.raySurface;
      let worldMatrixUpdated=false;
      if(canPrepass){
        const occMat=this.occluderMaterial(mesh,base,kind);
        if(occMat){
          let occ=this.occluderProxies.get(mesh);
          if(!occ||occ.geometry!==mesh.geometry||occ.material!==occMat){
            occ=new T.Mesh(mesh.geometry,occMat);
            occ.frustumCulled=mesh.frustumCulled;
            occ.matrixAutoUpdate=false;
            this.occluderProxies.set(mesh,occ)
          }
          mesh.updateWorldMatrix(true,false);
          worldMatrixUpdated=true;
          occ.matrix.copy(mesh.matrixWorld);
          occ.matrixWorldNeedsUpdate=true;
          this.occluderScene.add(occ)
        }
      }
      if(!kind)return;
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
        proxy.userData={base,kind};
        this.proxies.set(mesh,proxy)
      }
      // Still clear and publish the reflection target if this is the
      // only proxy. Other materials depend on the active ray viewport.
      if(kind==='water')proxy.visible=!dryShore(base.uniforms,cam.position);
      if(!worldMatrixUpdated)mesh.updateWorldMatrix(true,false);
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
    if(!this.target){
      this.target=new T.WebGLRenderTarget(w,h,{
        minFilter:T.NearestFilter,magFilter:T.NearestFilter
      });
    }else if(!reuse||w>this.target.width||h>this.target.height){
      this.target.setSize(w,h);
    }
    const usePrepass=canPrepass&&this.scene.children.length>0;
    const useOccluders=usePrepass&&this.occluderScene.children.length>0;
    if(useOccluders){
      if(!this.occluder){
        this.occluder=new T.WebGLRenderTarget(this.target.width,this.target.height,{
          format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
          depthTexture:new T.DepthTexture(this.target.width,this.target.height,T.UnsignedIntType)
        });
      }else if(this.occluder.width!==this.target.width||this.occluder.height!==this.target.height){
        this.occluder.setSize(this.target.width,this.target.height);
      }
      this.occluder.viewport.set(0,0,w,h);
      this.occluder.scissor.copy(this.occluder.viewport);
      this.occluder.scissorTest=w<this.occluder.width||h<this.occluder.height;
    }else if(!reuse&&this.occluder){
      this.occluder.dispose();
      this.occluder=null;
      this.erodeUniforms.occDepth.value=null
    }
    this.source=photo?null:image;
    this.level=rayBudget.level;
    this.target.viewport.set(0,0,w,h);
    this.target.scissor.copy(this.target.viewport);
    this.target.scissorTest=w<this.target.width||h<this.target.height;
    const alpha=renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    try{
      if(usePrepass){
        const autoClear=renderer.autoClear;
        try{
          renderer.autoClear=false;
          if(useOccluders){
            renderer.setRenderTarget(this.occluder);
            renderer.clear(false,true,false);
            renderer.render(this.occluderScene,cam);
          }
          renderer.setRenderTarget(this.target);
          renderer.clear(true,true,false);
          if(useOccluders){
            const tw=this.occluder.width,th=this.occluder.height;
            this.erodeUniforms.occDepth.value=this.occluder.depthTexture;
            this.erodeUniforms.invSize.value.set(1/tw,1/th);
            this.erodeUniforms.minUv.value.set(.5/tw,.5/th);
            this.erodeUniforms.maxUv.value.set((w-.5)/tw,(h-.5)/th);
            renderer.render(this.erodeScene,this.flatCam);
          }
          // Resolve reflective depth against eroded opaque depth first so
          // early-Z rejects occluded back walls and multi-layer overdraw.
          for(const proxy of this.scene.children){
            const {base,kind}=proxy.userData;
            proxy.material=this.depthShader(base,kind);
          }
          renderer.render(this.scene,cam);
          for(const proxy of this.scene.children){
            const {base,kind}=proxy.userData;
            const m=this.shader(base,kind);
            m.depthWrite=false;
            m.depthFunc=T.EqualDepth;
            proxy.material=m;
          }
          renderer.render(this.scene,cam);
        }finally{
          for(const proxy of this.scene.children){
            const {base,kind}=proxy.userData;
            const m=this.shader(base,kind);
            m.depthWrite=true;
            m.depthFunc=T.LessEqualDepth;
            proxy.material=m;
          }
          renderer.autoClear=autoClear;
        }
      }else{
        renderer.setRenderTarget(this.target);
        renderer.render(this.scene,cam);
      }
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
