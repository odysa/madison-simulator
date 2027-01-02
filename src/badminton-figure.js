// Turns a campus visitor into a skinned mesh that can hold a racket. The model
// and its images belong to the campus and stay loaded.
import * as T from 'three';
import {clamp} from './badminton-flight.js';
import {V,ease} from './badminton-strokes.js';

const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
export const jointsOf=asset=>Object.fromEntries(Object.entries(asset.joints).map(([k,v])=>[k,V(...v)]));
// See visitorTextures() for the layout of the atlas: clothes in the upper two
// thirds, head and hair along the bottom.
export function figure(asset){
  const a=asset.geometry.attributes,n=a.position.count,joints=jointsOf(asset);
  const source=a.uv.array,region=a.region.array,bones=a.jointIds.array,mimic=a.mimic.array;
  const position=a.position.array.slice();
  const normal=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    normal[i*3]=a.normal.getX(i);
    normal[i*3+1]=a.normal.getY(i);
    normal[i*3+2]=a.normal.getZ(i);
  }
  const uv=new Float32Array(n*2),trim=new Float32Array(n*4);
  const knuckle=joints['R Finger2'],p=V(),q=V(),m=V();
  const hinge=V(.068,.175,.982).normalize(),along=V(-.511,-.827,.224).normalize();
  for(let i=0;i<n;i++){
    const r=region[i],x=source[i*2],y=source[i*2+1];
    if(asset.hero){
      uv[i*2]=x;uv[i*2+1]=y;
    }else if(r<.5){
      uv[i*2]=x;uv[i*2+1]=(1+2*y)/3;
      if(mimic[i*4+3]>127)trim.set([...mimic.subarray(i*4,i*4+3)].map(linear).concat(1),i*4)
    }else{
      uv[i*2]=(r-1+clamp(x,.001,.999))*.5;uv[i*2+1]=clamp(y,.001,.999)/3
    }
    // Close the right hand around the grip and relax the left.
    const bone=bones[i*4];
    if(bone!==13&&bone!==14)continue;
    const curl=bone===13?1.12:.42,mirror=-Math.sign(position[i*3])||1;
    p.fromArray(position,i*3);p.x*=mirror;q.copy(p).sub(knuckle);
    const reach=q.dot(along),bend=(lo,hi)=>ease((reach-lo)/(hi-lo))*curl;
    const near=bend(-.004,.019),far=bend(.031,.051)*.72;
    q.addScaledVector(along,-.033).applyAxisAngle(hinge,far).addScaledVector(along,.033)
      .applyAxisAngle(hinge,near).add(knuckle);
    q.x*=mirror;q.toArray(position,i*3);
    m.fromArray(normal,i*3);m.x*=mirror;
    m.applyAxisAngle(hinge,near+far);m.x*=mirror;m.toArray(normal,i*3)
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(position,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('trim',new T.BufferAttribute(trim,4));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(bones),4));
  g.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from(a.weights.array,v=>v/255),4));
  const solid=[],hair=[],index=asset.geometry.index.array;
  for(let i=0;i<index.length;i+=3)
    (region[index[i]]>1.5?hair:solid).push(index[i],index[i+1],index[i+2]);
  g.setIndex([...solid,...hair]);
  g.addGroup(0,solid.length,0);
  if(hair.length)g.addGroup(solid.length,hair.length,1);
  g.boundingSphere=new T.Sphere(V(0,1,0),2.4);
  return g
}
// Campus images hold sRGB values without the tag, so decode them here. Jeans
// become dark track pants. They lie along both edges of the atlas, at the top
// for the men and below the sleeves for the women.
const trousers={
  m:'vMapUv.y>.688&&abs(vMapUv.x-.5)>.195',
  f:'vMapUv.y>.338&&vMapUv.y<.655&&abs(vMapUv.x-.5)>.2'
};
export function cloth(asset,hair){
  const m=new T.MeshStandardMaterial({map:asset.map,roughness:.82,metalness:0,
    side:hair?T.DoubleSide:T.FrontSide,alphaTest:hair?.42:0,envMapIntensity:.9});
  m.onBeforeCompile=s=>{
    s.uniforms.surfaceMap={value:asset.detail};
    s.vertexShader=s.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec4 trim;varying vec4 vTrim;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTrim=trim;');
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec4 vTrim;uniform sampler2D surfaceMap;')
      .replace('#include <map_fragment>',`
        vec2 sheetUV=${asset.hero?'vec2(vMapUv.x,1.-vMapUv.y)':'vMapUv'};
        vec4 dye=texture2D(map,sheetUV);
        if(${asset.hero?'false':trousers[asset.id[0]]}){
          float l=dot(dye.rgb,vec3(.3,.55,.15));
          dye.rgb=vec3(.133,.153,.204)*(.35+.75*l)+vec3(.031,.035,.047)*l;
        }
        diffuseColor.rgb*=mix(sRGBTransferEOTF(dye).rgb,vTrim.rgb,step(.5,vTrim.a));
        diffuseColor.a*=dye.a;`)
      .replace('#include <roughnessmap_fragment>',`
        vec3 weave=texture2D(surfaceMap,sheetUV).rgb;
        float roughnessFactor=clamp(mix(weave.b,.8,step(.5,vTrim.a))*.55+.36,.3,1.);`)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        {
          vec2 b=(weave.rg-.5)*${hair?'0.':'.5'}*(1.-step(.5,vTrim.a));
          vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);
          vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);
          vec3 a=cross(q1,normal),c=cross(normal,q0);
          vec3 t=a*s0.x+c*s1.x,u=a*s0.y+c*s1.y;
          float k=max(dot(t,t),dot(u,u));
          if(k>0.)normal=normalize(normal+(t*b.x+u*b.y)*inversesqrt(k));
        }`)
  };
  m.customProgramCacheKey=()=>'badminton cloth '+asset.id[0]+hair+!!asset.hero;
  return m
}
