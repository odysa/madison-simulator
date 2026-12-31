import * as T from 'three';

// Each axis visits eight distinct subpixel positions with zero mean.
// Pair opposite offsets early to keep narrow foreground details stable.
const offsets=[[0,0],[1,-3],[-1,3],[5,1],[-7,-1],[3,7],[-3,-5],[-5,5],[7,-7]]
  .map(([x,y])=>[x/16,y/16]);
// A four-sample rotated grid for a still, with zero mean displacement.
const photoOffsets=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];
// Scene shading and the display history use independent grids. Restrict the
// override to the range where the eight phases cover every output pixel.
export function primaryScale(query=globalThis.location?.search){
  const value=Number(new URLSearchParams(query).get('scale'));
  return Number.isFinite(value)&&value>=.5&&value<=1?value:.8
}
export const frameHistory=`
uniform sampler2D previous;
uniform mat4 reprojection;
uniform float historyMix,photoTap;
uniform vec2 displayPixel,jitter;
// A jittered projection shifts a feature by -jitter in the source image.
// Interpolate towards the nearest measured colour, with continuous weights
// at cell boundaries. Photo accumulation integrates its own rotated taps.
vec2 sourceUV(){
  if(photoTap>.5)return st;
  vec2 uv=st-jitter;
  vec2 f=fract(uv/pixel-.5);
  return uv+(smoothstep(vec2(0.),vec2(1.),f)-f)*pixel*.64;
}
float packDepth(float d){return log2(max(d+.25,.25))*.0625+.125;}
vec3 resolve(vec3 current,vec2 v){
  if(historyMix<0.){
    vec3 lastColor=texture2D(previous,st).rgb;
    return sqrt(mix(current*current,lastColor*lastColor,-historyMix));
  }
  if(historyMix<.01)return current;
  float depthClip=texture2D(zBuffer,v).r*2.-1.;
  vec4 back=reprojection*vec4(st*2.-1.,depthClip,1.);
  vec2 uv=back.xy/max(back.w,.000001)*.5+.5;
  if(back.w<=0.||any(lessThan(uv,displayPixel))||any(greaterThan(uv,1.-displayPixel)))return current;
  // A five-tap cubic reconstruction avoids the repeated bilinear blur
  // that would otherwise erase vein, lettering and window detail.
  vec2 base=(floor(uv/displayPixel-.5)+.5)*displayPixel;
  vec2 s=(uv-base)/displayPixel;
  vec2 w0=-.5*s*(1.-s)*(1.-s);
  vec2 w3=-.5*s*s*(1.-s);
  vec2 w2=s*(.5+s*(2.-1.5*s));
  vec2 w12=1.-w0-w3;
  vec2 mid=base+displayPixel*w2/w12;
  vec4 last=texture2D(previous,mid)*w12.x*w12.y;
  last+=texture2D(previous,vec2(base.x-displayPixel.x,mid.y))*w0.x*w12.y;
  last+=texture2D(previous,vec2(base.x+2.*displayPixel.x,mid.y))*w3.x*w12.y;
  last+=texture2D(previous,vec2(mid.x,base.y-displayPixel.y))*w12.x*w0.y;
  last+=texture2D(previous,vec2(mid.x,base.y+2.*displayPixel.y))*w12.x*w3.y;
  last/=1.-(w0.x+w3.x)*(w0.y+w3.y);
  float old=clip.x/(1.-(.5+.5*back.z/back.w)*(1.-clip.x/clip.y));
  float drift=abs(last.a-packDepth(old));
  float speed=length((uv-st)/displayPixel);
  // Bound history using this neighbourhood, even at subpixel edges.
  vec3 a=texture2D(colorBuffer,v+vec2(pixel.x,0.)).rgb;
  vec3 b=texture2D(colorBuffer,v-vec2(pixel.x,0.)).rgb;
  vec3 c=texture2D(colorBuffer,v+vec2(0.,pixel.y)).rgb;
  vec3 e=texture2D(colorBuffer,v-vec2(0.,pixel.y)).rgb;
  vec3 center=texture2D(colorBuffer,v).rgb;
  vec3 hi=max(center,max(max(a,b),max(c,e)));
  vec3 lo=min(center,min(min(a,b),min(c,e)));
  vec3 average=(a+b+c+e+center)*.2;
  vec3 sigma=sqrt(abs((a*a+b*b+c*c+e*e+center*center)*.2-average*average));
  float moving=smoothstep(1.,11.,speed);
  vec3 envelope=sigma*mix(1.65,1.22,moving)+.032;
  vec3 bias=current-center;
  vec3 minimum=min(current,max(lo-.014,average-envelope)+bias*.59);
  vec3 maximum=max(current,min(hi+.014,average+envelope)+bias*.59);
  vec3 valid=clamp(last.rgb,minimum,maximum);
  float confidence=1.-smoothstep(.0035,.014,drift);
  // Reject disoccluded surfaces rather than carrying foreground silhouettes
  // into the background. Retain thin static geometry on native TAA.
  // Subpixel displacements on a roof, leaf or mullion can alternate
  // between foreground and sky. Keep only neighbourhood-clipped colour
  // for those slow edges, fading the allowance out in two pixels.
  float thin=.84*(1.-smoothstep(.25,2.,speed));
  float amount=historyMix*mix(thin,1.,confidence);
  // Thin spokes and branches mix transmitted light with the sky behind
  // them. Resolve energy, matching the half-pixel still-photo samples.
  vec3 positive=max(valid,vec3(0.));
  return sqrt(mix(current*current,positive*positive,amount*(1.-.287*moving)));
}
`;
export const present=`
uniform sampler2D result;
uniform vec2 displayPixel;
varying vec2 st;
void main(){
  vec3 c=texture2D(result,st).rgb;
  vec3 neighbours=texture2D(result,st+vec2(displayPixel.x,0.)).rgb+
    texture2D(result,st-vec2(displayPixel.x,0.)).rgb+
    texture2D(result,st+vec2(0.,displayPixel.y)).rgb+
    texture2D(result,st-vec2(0.,displayPixel.y)).rgb;
  vec3 diff=clamp(c-neighbours*.25,vec3(-.107),vec3(.107));
  gl_FragColor=vec4(c+.328*diff,1.);
}
`;
export class Temporal{
  constructor(uniforms){
    this.u=uniforms;
    uniforms.displayPixel={value:new T.Vector2()};
    uniforms.jitter={value:new T.Vector2()};
    uniforms.result={value:null};
    uniforms.previous={value:null};
    uniforms.reprojection={value:new T.Matrix4()};
    uniforms.historyMix={value:0};
    uniforms.photoTap={value:0};
    this.lastVP=new T.Matrix4();
    this.pos=new T.Vector3();
    this.look=new T.Quaternion();
    this.reset()
  }
  reset(){
    this.frames=this.quiet=0;
    this.u.photoTap.value=0;
    this.u.jitter.value.set(0,0);
    this.u.historyMix.value=0
  }
  resize(w,h,on){
    this.u.displayPixel.value.set(1/w,1/h);
    this.reset();
    if(on&&this.buffers?.[0].width===w&&this.buffers[0].height===h)return;
    for(const t of this.buffers||[])t.dispose();
    this.buffers=null;
    this.u.result.value=this.u.previous.value=null;
    if(!on)return;
    const make=()=>new T.WebGLRenderTarget(w,h,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    this.buffers=[make(),make()]
  }
  start(camera,w,h,still=-1){
    if(!this.buffers)return;
    const u=this.u;
    if(camera.position.distanceToSquared(this.pos)>6.25||
      Math.abs(camera.quaternion.dot(this.look))<.985||Math.abs(camera.fov-this.fov)>5||Math.abs(camera.near-this.near)>.0001)this.reset();
    const seq=this.frames===0?0:1+(this.frames-1)%8;
    const p=camera.projectionMatrix;
    // History represents the image at pixel centres. Transport those
    // centres between the two real camera positions before moving the
    // ray for this exposure. Using the jittered matrices here moves the
    // entire image, even when only the subpixel ray was meant to move.
    u.reprojection.value.copy(this.lastVP).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    this.lastVP.multiplyMatrices(p,camera.matrixWorldInverse);
    const sample=still>=0?photoOffsets[still]:offsets[seq];
    // Let one full sequence converge, then centre the projection. This
    // stops the repeating edge crawl even on rejected history. The scene
    // continues to render every frame for traffic, wind and precipitation.
    const idle=still<0&&this.frames>0&&camera.position.distanceToSquared(this.pos)<1e-9&&
      Math.abs(camera.quaternion.dot(this.look))>1-1e-11&&Math.abs(camera.fov-this.fov)<.0001;
    this.quiet=idle?Math.min(16,this.quiet+1):0;
    const strength=1-T.MathUtils.smoothstep(this.quiet,8,16);
    u.photoTap.value=+(still>=0);
    u.jitter.value.set(strength?sample[0]*strength/w:0,strength?sample[1]*strength/h:0);
    p.elements[8]+=u.jitter.value.x*2;p.elements[9]+=u.jitter.value.y*2;
    camera.projectionMatrixInverse.copy(p).invert();
    u.historyMix.value=still>=0?-still/(1.+still):Math.min(.844,this.frames/(1.+this.frames));
    u.previous.value=this.buffers[1].texture;
    u.result.value=this.buffers[0].texture;
    this.pos.copy(camera.position);this.look.copy(camera.quaternion);
    this.fov=camera.fov;this.near=camera.near;
    this.frames++
  }
  finish(camera){
    if(!this.buffers)return;
    camera.updateProjectionMatrix();
    this.buffers.reverse()
  }
}
