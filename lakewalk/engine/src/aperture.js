// Optional thin-lens effect for the camera. This pass is only bound while
// focus is enabled. A full-depth frame never pays for the extra samples.
export const aperture=`
uniform sampler2D result,zBuffer;
uniform vec2 pixel,clip,plane,focusPoint;
uniform float photoTaps;
varying vec2 st;
float distanceAt(vec2 uv){
  return clip.x/max(clip.x/clip.y,1.-texture2D(zBuffer,uv).r*(1.-clip.x/clip.y));
}
float middle(float a,float b,float c){return max(min(a,b),min(max(a,b),c));}
float subject(){
  // A fine twig moving across the target should not send the distant
  // scenery in and out of focus. Use the median of each short axis.
  vec2 x=vec2(pixel.x,0.)*1.88,y=vec2(0.,pixel.y)*1.88;
  float c=distanceAt(focusPoint);
  float h=middle(c,distanceAt(focusPoint+x),distanceAt(focusPoint-x));
  float v=middle(c,distanceAt(focusPoint+y),distanceAt(focusPoint-y));
  return middle(c,h,v);
}
void main(){
  float d=distanceAt(st);
  // 36 x 24 mm sensor. Use the longer edge on portrait screens. A
  // circle's signed radius in pixels distinguishes nearer occluders.
  float F=.018/max(plane.x,plane.y),focal=max(F+.048,subject());
  float radius=F*F/(2.*1.8*.036*min(pixel.x,pixel.y)*(focal-F));
  float cap=min(26.,.016/min(pixel.x,pixel.y));
  float circle=clamp(radius*(1.-focal/d),-cap,cap);
  float extent=abs(circle);
  vec3 c=texture2D(result,st).rgb;
  vec3 around=texture2D(result,st+vec2(pixel.x,0.)).rgb+
    texture2D(result,st-vec2(pixel.x,0.)).rgb+
    texture2D(result,st+vec2(0.,pixel.y)).rgb+
    texture2D(result,st-vec2(0.,pixel.y)).rgb;
  vec3 sharp=c+.328*clamp(c-around*.25,vec3(-.107),vec3(.107));
  if(extent<.46){gl_FragColor=vec4(sharp,1.);return;}
  vec2 dir=vec2(.887,.462);
  float weight=1.;
  vec3 sum=c*c;
  // Vogel disk in scene radiance, with occlusion tests at each tap.
  // Reject sharp foreground pixels that would streak into the bokeh.
  for(int j=0;j<52;j++){
    if(float(j)>=photoTaps)break;
    float r=sqrt((.58+float(j))/photoTaps)*extent;
    vec2 uv=st+dir*r*pixel;
    float z=distanceAt(uv);
    float disk=clamp(radius*(1.-focal/z),-cap,cap);
    float w=smoothstep(r-.74,r+.63,abs(disk));
    if(circle<0.)w*=1.-smoothstep(.036,.228,(z-d)/max(.1,d));
    else if(disk<-.15)w*=.384;
    vec3 col=texture2D(result,uv).rgb;
    w*=1.+1.14*smoothstep(.825,1.,max(col.r,max(col.g,col.b)));
    sum+=w*col*col;weight+=w;
    dir=mat2(-.7373689,.6754903,-.6754903,-.7373689)*dir;
  }
  vec3 soft=sqrt(sum/weight);
  gl_FragColor=vec4(mix(sharp,soft,smoothstep(.46,1.44,extent)),1.);
}
`;
