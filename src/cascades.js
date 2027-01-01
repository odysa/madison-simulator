import * as T from 'three';
import {followSun} from './light-grid.js';

export function splits(near=.065,far=500,weight=.9){
  return [1,2,3,4].map(i=>weight*near*(far/near)**(i/4)+(1-weight)*(near+(far-near)*i/4))
}
export const ranges=splits();
const steps=[1,2,6,32];
const radii=ranges.map((end,i)=>Math.ceil(end*1.012+steps[i]));
// Target texels per world metre. Align to 128 px and stack the first
// two maps so we keep a single atlas and the same sampler count.
const highSides=[25,11,5.5,1.4].map((density,i)=>128*Math.ceil(2*radii[i]*density/128));
export function shadowLayout(quality,maxSize=Infinity){
  if(quality===2){
    const [a,b,c,d]=highSides,stack=Math.max(a,b);
    const width=stack+c+d,height=Math.max(a+b,c,d);
    if(Math.max(width,height)<=maxSize)return {
      width,height,tiles:[[0,0,a],[0,a,b],[stack,0,c],[stack+c,0,d]]
    }
  }
  const s=quality===0?512:Math.min(1024,Math.floor(maxSize/2));
  return {width:2*s,height:2*s,tiles:[[0,0,s],[s,0,s],[0,s,s],[s,s,s]]}
}
// Keep transitions in world space. The two close intervals cover a few
// metres of travel even at cycling speed without growing the atlas.
export const fadeStarts=ranges.map((end,i)=>end-(end-(ranges[i-1]||0))*[.24,.20,.13,.05][i]);
export function shadowUniforms(){
  return {
    cascadeTile:{value:shadowLayout(1).tiles.map(t=>new T.Vector3(...t))},
    cascadeEnd:{value:new T.Vector4(...ranges)},
    cascadeVP:{value:ranges.map(()=>new T.Matrix4())},
    shadowOrigin:{value:new T.Vector3()}
  }
}

// Camera-centred spheres also cover reflections and off-axis views.
// Reserve room for a snapped centre and the filter footprint.
// Reuse an old projection while its actual light-space rectangle still
// covers the entire receiver sphere, normal offset and PCF support. This
// avoids redraws while oscillating across a snap boundary on a bicycle.
function covers(vp,pos,radius,end,side){
  const e=vp.elements,{x,y,z}=pos;
  const u=e[0]*x+e[4]*y+e[8]*z+e[12];
  const v=e[1]*x+e[5]*y+e[9]*z+e[13];
  const d=e[2]*x+e[6]*y+e[10]*z+e[14];
  return Math.max(Math.abs(u),Math.abs(v))+end/radius+5/side<=1&&
    Math.abs(d)*(radius+150)<Math.min(radius,12)
}
export function drawCascades(light,scene,pos,force){
  const {renderer:r,target,shadowCamera:cam,u,sun,distant}=light;
  light.shadowDraws=0;
  u.shadowOrigin.value.copy(pos);
  const previous=r.getRenderTarget(),auto=r.autoClear,touched=[];
  r.autoClear=false;
  try{
    radii.forEach((radius,i)=>{
      const step=steps[i],snap=v=>Math.round(v/step)*step;
      const x=snap(pos.x),y=snap(pos.y),z=snap(pos.z);
      const last=light.last?.[i];
      if((!force||i===3)&&last&&last.sun.equals(sun)&&
        (last.x===x&&last.y===y&&last.z===z||
          covers(u.cascadeVP.value[i],pos,radius,ranges[i],u.cascadeTile.value[i].z)))return;
      const tile=u.cascadeTile.value[i],side=tile.z;
      const range=radius+150;
      cam.left=cam.bottom=-radius;cam.right=cam.top=radius;
      cam.far=range*2;cam.updateProjectionMatrix();
      followSun(cam,{width:side,height:side},sun,x,y,z,range);
      u.cascadeVP.value[i].multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
      if(!i)u.sunVP.value.copy(u.cascadeVP.value[0]);
      target.viewport.set(tile.x,tile.y,side,side);
      target.scissor.copy(target.viewport);target.scissorTest=true;
      r.setRenderTarget(target);r.clear(false,true,false);
      if(i===3){
        distant.rebuild(x,z,sun,light.plants?.uniforms.trees.value);
        distant.scene.children.forEach(o=>o.layers.enable(1));
        r.render(distant.scene,cam)
      }else{
        if(!touched.length)scene.traverseVisible(o=>{
          if(!o.isMesh||!cam.layers.test(o.layers))return;
          touched.push([o,o.material,o.geometry]);o.material=o.userData.depth||light.depth;
        });
        // Slices run from near to far. The first may be cached, so
        // only swap after collecting the original geometry above.
        if(i>0)for(const [o] of touched)if(o.userData.shadowProxy)o.geometry=o.userData.shadowProxy;
        r.render(scene,cam)
      }
      light.shadowDraws++;
      (light.last??=[])[i]={x,y,z,sun:sun.clone()}
    })
  }finally{
    for(const [o,m,g] of touched){o.material=m;o.geometry=g}
    target.scissorTest=false;target.viewport.set(0,0,target.width,target.height);
    r.autoClear=auto;r.setRenderTarget(previous)
  }
}

export const cascadeShader=`
uniform vec3 cascadeTile[4];
uniform mat4 cascadeVP[4];
uniform vec4 cascadeEnd;
uniform vec3 shadowOrigin;
// Quadratic B-spline weights for the nearest texel centre and its two
// neighbours. The outer weight reaches zero exactly when the centre changes.
vec3 shadowWeights(float f){
  vec2 a=vec2(.5-f,.5+f);
  return vec3(.5*a.x*a.x,.75-f*f,.5*a.y*a.y);
}
float sampleSlice(int i,vec3 p,vec3 n){
  float facing=clamp(dot(n,sun),-1.,1.);
  float slope=1.-abs(facing);
  mat4 vp=cascadeVP[i];
  vec3 tile=cascadeTile[i];
  float radius=vec4(${radii.map(r=>r+'.').join(',')})[i];
  float width=2.*radius/tile.z;
  float dz=width/(2.*radius+299.);
  vec3 offsetNormal=facing<0.?-n:n;
  vec3 q=(vp*vec4(p+offsetNormal*width*(.09+.36*slope),1.)).xyz*.5+.5;
  vec2 pixel=tile.xy+clamp(q.xy*tile.z,2.,tile.z-2.);
  q.xy=pixel*texel;
  // For an orthographic light, the receiver depth gradient in shadow
  // texels follows directly from its normal in the light's basis. Bound
  // the gradient at grazing angles and on nearly edge-on leaf cards.
  vec2 gradient=(mat3(vp)*offsetNormal).xy*radius/max(abs(facing),.22);
  if(highQuality<.5||(i>=2&&highQuality<1.5)){
    // A hardware comparison covers four neighbours with one reference.
    q.z-=dz*(.13+.92*dot(abs(gradient),vec2(1.)));
    return texture(shadows,q);
  }
  // Compare at actual texel centres. A common depth across the 3x3
  // footprint would make a sloped, fully lit plane shadow itself.
  vec2 f=fract(pixel)-.5;
  vec3 wx=shadowWeights(f.x),wy=shadowWeights(f.y);
  if(i>=2){
    // Collapse the three quadratic weights onto two bilinear comparisons
    // per axis. Match the close filter as the shadow texel grows. Correct
    // each footprint centre for slope and guard its bilinear support.
    vec2 left=vec2(wx.x,wy.x),right=vec2(wx.z,wy.z);
    vec2 mass=left+.5*vec2(wx.y,wy.y);
    vec2 low=-left/mass-f,high=right/(1.-mass)-f;
    q.z-=dz*(.105+.94*dot(abs(gradient),vec2(1.)));
    float result=0.;
    for(int y=0;y<2;y++)for(int x=0;x<2;x++){
      vec2 t=vec2(x,y);
      vec2 tap=mix(low,high,t),weight=mix(mass,1.-mass,t);
      result+=weight.x*weight.y*texture(shadows,q+vec3(tap*texel,dot(gradient,tap)*dz));
    }
    return result;
  }
  q.z-=dz*(.09+.16*slope);
  float sum=0.;
  for(int y=0;y<3;y++)for(int x=0;x<3;x++){
    vec2 tap=vec2(x-1,y-1)-f;
    vec3 delta=vec3(tap*texel,dot(gradient,tap)*dz);
    sum+=wx[x]*wy[y]*texture(shadows,q+delta);
  }
  return sum;
}
float visibility(vec3 pos,vec3 normal){
  if(shadeOn<.5)return 1.;
  float d=distance(pos,shadowOrigin);
  if(d>=cascadeEnd.w)return 1.;
  int i=d<cascadeEnd.x?0:d<cascadeEnd.y?1:d<cascadeEnd.z?2:3;
  float edge=cascadeEnd[i];
  float fade=smoothstep(vec4(${fadeStarts.join(",")})[i],edge,d);
  float a=sampleSlice(i,pos,normal);
  if(fade<=0.)return a;
  if(i==3)return mix(a,1.,fade);
  return mix(a,sampleSlice(i+1,pos,normal),fade);
}
float outsideShadow(vec3 p,vec3 n){return visibility(p,n);}
`;

// A single filtered tap for low-resolution volumetrics, contact checks
// and secondary hits. These passes use the same radial partitions.
export const atlasLookup=`
uniform vec3 cascadeTile[4];
uniform mat4 cascadeVP[4];
uniform vec3 shadowOrigin;
uniform vec4 cascadeEnd;
float atlasSun(vec3 point,float bias){
  float r=distance(point,shadowOrigin);
  if(r>=cascadeEnd.w)return 1.;
  int i=r<cascadeEnd.x?0:r<cascadeEnd.y?1:r<cascadeEnd.z?2:3;
  vec3 q=(cascadeVP[i]*vec4(point,1.)).xyz*.5+.5;
  vec3 tile=cascadeTile[i];
  vec2 pixel=tile.xy+clamp(q.xy*tile.z,.6,tile.z-.6);
  return texture(shaftDepth,vec3(pixel/vec2(textureSize(shaftDepth,0)),q.z-bias));
}
`;
