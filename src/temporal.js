import * as T from 'three';

// Each axis visits eight distinct subpixel positions with zero mean.
// Pair opposite offsets early to keep narrow foreground details stable.
const offsets=[[0,0],[1,-3],[-1,3],[5,1],[-7,-1],[3,7],[-3,-5],[-5,5],[7,-7]]
  .map(([x,y])=>[x/16,y/16]);
// A four-sample rotated grid for a still, with zero mean displacement.
const photoOffsets=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];
export const frameHistory=`
uniform sampler2D previous;
uniform mat4 reprojection;
uniform float historyMix;
float packDepth(float d){return log2(max(d+.25,.25))*.0625+.125;}
struct Neighbors{vec3 west,east,north,south;};
Neighbors neighbors(vec2 v){
  vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
  return Neighbors(texture2D(colorBuffer,v-x).rgb,texture2D(colorBuffer,v+x).rgb,
                   texture2D(colorBuffer,v+y).rgb,texture2D(colorBuffer,v-y).rgb);
}
#ifdef INDOOR
vec3 resolve(vec3 current,float rawDepth){
#else
vec3 resolve(vec3 current,float rawDepth,vec3 center,Neighbors taps){
#endif
  if(historyMix<0.){
    vec3 lastColor=texture2D(previous,st).rgb;
    return sqrt(mix(current*current,lastColor*lastColor,-historyMix));
  }
  if(historyMix<.01)return current;
  float depthClip=rawDepth*2.-1.;
  vec4 back=reprojection*vec4(st*2.-1.,depthClip,1.);
  vec2 uv=back.xy/max(back.w,.000001)*.5+.5;
  if(back.w<=0.||any(lessThan(uv,pixel))||any(greaterThan(uv,1.-pixel)))return current;
  // A five-tap cubic reconstruction avoids the repeated bilinear blur
  // that would otherwise erase vein, lettering and window detail.
  vec2 base=(floor(uv/pixel-.5)+.5)*pixel;
  vec2 s=(uv-base)/pixel;
  vec2 w0=-.5*s*(1.-s)*(1.-s);
  vec2 w3=-.5*s*s*(1.-s);
  vec2 w2=s*(.5+s*(2.-1.5*s));
  vec2 w12=1.-w0-w3;
  vec2 mid=base+pixel*w2/w12;
  vec4 last=texture2D(previous,mid)*w12.x*w12.y;
  last+=texture2D(previous,vec2(base.x-pixel.x,mid.y))*w0.x*w12.y;
  last+=texture2D(previous,vec2(base.x+2.*pixel.x,mid.y))*w3.x*w12.y;
  last+=texture2D(previous,vec2(mid.x,base.y-pixel.y))*w12.x*w0.y;
  last+=texture2D(previous,vec2(mid.x,base.y+2.*pixel.y))*w12.x*w3.y;
  last/=1.-(w0.x+w3.x)*(w0.y+w3.y);
  float old=clip.x/(1.-(.5+.5*back.z/back.w)*(1.-clip.x/clip.y));
  float drift=abs(last.a-packDepth(old));
  float speed=length((uv-st)/pixel);
  // Bound history using this neighbourhood, even at subpixel edges.
  #ifdef INDOOR
    // Rooms skip lowpass. Fetch adjacent colors only for valid history.
    vec3 center=current;
    Neighbors taps=neighbors(st);
  #endif
  vec3 a=taps.east,b=taps.west,c=taps.north,e=taps.south;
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
  float amount=historyMix*mix(mix(.862,.122,moving),1.,confidence);
  // Thin spokes and branches mix transmitted light with the sky behind
  // them. Resolve energy, matching the half-pixel still-photo samples.
  vec3 positive=max(valid,vec3(0.));
  return sqrt(mix(current*current,positive*positive,amount*(1.-.287*moving)));
}
`;
export const present=`
uniform sampler2D result;
uniform vec2 pixel;
varying vec2 st;
void main(){
  vec3 c=texture2D(result,st).rgb;
  vec3 neighbours=texture2D(result,st+vec2(pixel.x,0.)).rgb+
    texture2D(result,st-vec2(pixel.x,0.)).rgb+
    texture2D(result,st+vec2(0.,pixel.y)).rgb+
    texture2D(result,st-vec2(0.,pixel.y)).rgb;
  vec3 diff=clamp(c-neighbours*.25,vec3(-.107),vec3(.107));
  gl_FragColor=vec4(c+.328*diff,1.);
}
`;
export class Temporal{
  constructor(uniforms){
    this.u=uniforms;
    uniforms.result={value:null};
    uniforms.previous={value:null};
    uniforms.reprojection={value:new T.Matrix4()};
    uniforms.historyMix={value:0};
    this.lastVP=new T.Matrix4();
    this.pos=new T.Vector3();
    this.look=new T.Quaternion();
    this.reset()
  }
  reset(){
    this.frames=0;
    this.u.historyMix.value=0
  }
  resize(w,h,on){
    this.reset();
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
    p.elements[8]+=sample[0]*2/w;p.elements[9]+=sample[1]*2/h;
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
