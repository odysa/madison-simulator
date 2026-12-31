import {stampProfile} from './stamp.js';

// Intersections operate in the game's actual east/up/south metre space.
// The primary depth buffer supplies origins for diffuse rays only. Nothing
// here queries camera visibility, screen depth or the current colour image.
// Requires a highp palette sampler (the same array used for rasterization).
export const rayKernel=stampProfile+`
uniform highp sampler2D rayAtlas;
uniform vec2 rayMoving;
uniform vec4 rayHeader;
struct RayHit{
  float range;
  vec3 normal;
  vec3 diffuse;
  float layer;
};
vec4 rayRead(int i){
  return texelFetch(rayAtlas,ivec2(i&1023,i>>10),0);
}
vec2 rayCoord(float f){
  int bits=int(f);
  return vec2(bits>>12,bits&4095)/4095.;
}
vec3 rayColor(float f){
  int bits=int(f);
  return vec3(bits>>16,(bits>>8)&255,bits&255)/255.;
}
vec3 rayWall(vec3 col,vec3 p,vec3 n,vec2 sub,float id,float mip){
  float layer=id>=100.?floor((id-100.)*.25):id;
  if(layer<1.||layer>15.)return col;
  vec2 m=abs(n.y)>.82?p.xz:vec2(dot(p.xz,vec2(n.z,-n.x)),p.y);
  vec2 uv=m/(layer==7.?1.04:3.3);
  vec3 base=textureLod(palette,vec3(uv,layer),mip).rgb;
  if(layer==7.)base*=vec3(.971,.86,.82);
  if(layer==8.||layer==9.)base=mix(base,textureLod(palette,vec3(uv,46.),mip).rgb,.451);
  if(id>=100.){
    vec4 bay=textureLod(palette,vec3((sub-.5)*48.,16.+mod(id-100.,4.)),mip);
    base=mix(base,bay.rgb,bay.a);
  }
  return col*base;
}
RayHit rayTrace(vec3 origin,vec3 dir,float start,float farLimit,bool shadow){
  RayHit closest;
  closest.range=farLimit;
  closest.normal=vec3(0.,1.,0.);
  closest.diffuse=vec3(0.);
  closest.layer=0.;
  vec3 recip=mix(vec3(-1.),vec3(1.),greaterThanEqual(dir,vec3(0.)))/max(abs(dir),vec3(1.e-8));
  // The small moving trees and the static tree share one threaded
  // layout. Compare distances across them, retaining the nearest hit.
  int node=int(rayMoving.x),stationary=int(rayHeader.x);
  int end=rayMoving.y>.5?int(rayMoving.y):stationary;
  float wall=-1.;
  vec2 wallUV=vec2(0.);
  // The budget bounds the worst case along a dense floor of fallen twigs.
  // Branches are threaded, so the shader needs no large per-fragment stack.
  for(int visit=0;visit<384;visit++){
    if(node>=end){
      if(end==stationary||stationary==0)break;
      node=0;end=stationary;
    }
    vec4 lo=rayRead(node),hi=rayRead(node+1);
    // Subtract before scaling to preserve small offsets on near-parallel rays.
    vec3 a=(lo.xyz-origin)*recip,b=(hi.xyz-origin)*recip;
    vec3 t0=min(a,b),t1=max(a,b);
    float enter=max(start,max(t0.x,max(t0.y,t0.z)));
    float leave=min(closest.range,min(t1.x,min(t1.y,t1.z)));
    if(enter>leave){node=int(lo.w);continue;}
    if(hi.w==0.){node+=2;continue;}
    node=int(lo.w);
    int f=int(hi.w),count=f&7,first=end+4*(f>>3);
    for(int k=0;k<5;k++){
      if(k>=count)break;
      int o=first+4*k;
      vec4 v0=rayRead(o),edge1=rayRead(o+1),edge2=rayRead(o+2);
      // Two-sided Möller–Trumbore with coordinates for foliage coverage.
      vec3 pv=cross(dir,edge2.xyz);
      float det=dot(edge1.xyz,pv);
      if(abs(det)<.00000016)continue;
      vec3 delta=origin-v0.xyz;
      float u=dot(delta,pv)/det;
      if(u<0.||u>1.)continue;
      vec3 qv=cross(delta,edge1.xyz);
      float v=dot(dir,qv)/det;
      if(v<0.||u+v>1.)continue;
      float t=dot(edge2.xyz,qv)/det;
      if(t<start||t>=closest.range)continue;
      // Sun rays need the nearest distance and layer, including gaps in
      // leaves and punched metal. Opaque faces need no fourth atlas read.
      if(shadow&&edge1.w==0.){
        closest.range=t;
        closest.layer=0.;
        continue;
      }
      vec4 meta=rayRead(o+3);
      vec3 n=normalize(cross(edge1.xyz,edge2.xyz))*sign(det);
      vec3 col=rayColor(v0.w);
      float mip=clamp(log2(max(1.,t*1.05)),.81,3.48);
      if(meta.z==1.&&meta.y>0.){
        vec3 ground=(1.-u-v)*col+u*rayColor(edge2.w)+v*rayColor(meta.x);
        col=mix(ground,rayColor(meta.y),2.456*min(1.-u-v,min(u,v)));
      }else if(abs(edge1.w)>.5||meta.z==2.){
        vec2 uv=(1.-u-v)*rayCoord(edge2.w)+u*rayCoord(meta.x)+v*rayCoord(meta.y);
        if(edge1.w<-.5){
          if(stampEdge(-edge1.w,uv,t*.00056)<0.)continue;
        }else if(edge1.w>.5){
          vec4 sprig=textureLod(palette,vec3(uv,edge1.w),mip);
          if(sprig.a<.37)continue;
          float cut=edge1.w>=48.||(edge1.w>=32.&&edge1.w<=35.)||
            (edge1.w>=40.&&edge1.w<=43.)?sprig.a:1.;
          col*=sprig.rgb/cut;
        }else wallUV=uv;
      }
      wall=meta.z==2.?meta.w:-1.;
      closest.range=t;
      closest.normal=n;
      closest.diffuse=min(col,vec3(1.));
      closest.layer=edge1.w;
    }
  }
  if(!shadow&&wall>=1.){
    float t=closest.range;
    closest.diffuse=rayWall(closest.diffuse,origin+dir*t,closest.normal,wallUV,wall,
      clamp(log2(max(1.,t*1.05)),.81,3.48));
  }
  return closest;
}
`;

// Only reflective surface fragments need the texture lookup. The ray
// traversal itself is compiled into a small dedicated pass, never into the
// complex stone, furniture or water materials used for the primary image.
export function raySurface(light,m,kind){
  m.userData.raySurface=kind;
  return m
}
export const specular=`
uniform sampler2D rayReflection;
uniform vec4 rayViewport;
uniform vec4 rayHeader;
float rayInfluence(vec3 p,float detail){
  if(rayHeader.x<.5||rayViewport.x<.0000001||cameraPosition.y<=0.)return 0.;
  float radius=distance(p,rayHeader.yzw);
  return smoothstep(.24,.46,detail)*(1.-smoothstep(21.,34.,radius));
}
vec3 traceReflection(vec3 fallback,vec3 p,vec3 n,vec3 ray,float amount,float bottom,float reach){
  if(amount<.009||dot(ray,n)<.001)return fallback;
  vec2 grid=gl_FragCoord.xy*rayViewport.xy-.5;
  vec2 fraction=fract(grid);
  // Keep nearest taps inside the active viewport on a larger target.
  // The sampler clamps the lower edge at zero as before.
  vec2 scale=1./vec2(textureSize(rayReflection,0));
  vec2 last=rayViewport.zw-.5;
  float z=log2(1.+distance(p,cameraPosition))*.166666667+.042;
  vec3 result=vec3(0.);
  float coverage=0.;
  for(int i=0;i<4;i++){
    vec2 cell=vec2(i&1,i>>1);
    vec2 w=1.-abs(fraction-cell);
    vec4 s=texture2D(rayReflection,min(floor(grid)+cell+.5,last)*scale);
    float confidence=1.-smoothstep(.007,.037,abs(z-s.a));
    float weight=w.x*w.y*confidence;
    result+=s.rgb*weight;
    coverage+=weight;
  }
  return fallback+amount*.954*(result-fallback*coverage);
}
`;
