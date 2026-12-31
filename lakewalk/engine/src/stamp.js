// Lance-shaped holes narrow at both ends. A signed distance field keeps
// them in the shadow pass, without adding thousands of triangles per set.
export const stampProfile=`
#ifndef STAMP_PROFILE
#define STAMP_PROFILE 1
float stampEdge(float id,vec2 uv,float footprint){
  vec2 q=uv-.5;
  float radius=length(q);
  if(id>31.5){
    vec2 net=abs(fract(vec2(q.x+q.y,q.x-q.y)*34.)-.5);
    float mesh=max(net.x,net.y)-.357;
    mesh+=smoothstep(.0032,.0088,footprint)*.373;
    if(radius>.454)mesh=1.;
    return min(mesh,.5-radius);
  }
  float count=id>30.5?16.:22.;
  float rays=atan(q.y,q.x+.000001)*.15915494*count;
  float d=abs(fract(rays+.5)-.5)*6.28318531/count*radius;
  float lo=id>30.5?.164:.151,hi=id>30.5?.427:.463;
  float t=clamp((radius-lo)/(hi-lo),0.,1.);
  float cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  float mask=max(d-cut,max(lo-radius,radius-hi));
  return min(min(.499-radius,radius-.006),mask);
}
#endif
`;
