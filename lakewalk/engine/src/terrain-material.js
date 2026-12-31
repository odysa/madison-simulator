// Painted stripes and crosswalks inherit the asphalt response beneath
// them. Keep the two largest substrate weights, independent of decals.
export const terrainMaterial=`
void layerCandidate(inout vec4 pair,float w,float id){
  if(w>pair.x)pair=vec4(w,id,pair.xy);
  else if(w>pair.z)pair.zw=vec2(w,id);
}
// A filtered black lawn next to magenta brick raises red and blue
// together. Treating them as independent probabilities invents a pale
// gravel and concrete border at every brick path.
float pavingEdge(vec3 m){
  return (1.-smoothstep(.015,.16,abs(m.r-m.b)))*(1.-smoothstep(.01,.1,m.g));
}
vec4 groundPair(vec3 m,float drift){
  float dry=1.-m.z,soft=1.-m.x;
  vec4 pair=vec4(0.);
  float sharedEdge=pavingEdge(m)*min(dry*m.x,m.z*soft)*(1.-m.y);
  layerCandidate(pair,dry*(1.-m.y)*soft+sharedEdge,1.);
  layerCandidate(pair,dry*(1.-m.y)*m.x-sharedEdge,0.);
  layerCandidate(pair,m.y*(dry+m.z*m.x),3.);
  layerCandidate(pair,m.z*(1.-m.y)*soft-sharedEdge,5.);
  layerCandidate(pair,m.z*(1.-m.y)*m.x+sharedEdge,4.);
  layerCandidate(pair,m.z*m.y*soft+drift,6.);
  return pair;
}
vec2 groundUV(float id,vec2 p,vec2 uv,vec2 road,vec2 noise){
  if(id==1.)return p/2.863;
  if(id==0.)return p/1.94;
  if(id==3.)return road;
  if(id==5.)return p/2.489;
  if(id==4.)return uv/1.8;
  return p/1.75+noise.yx*.127;
}
float groundScale(float id){
  return id==1.?2.863:id==0.?1.94:id==3.?3.62:id==5.?2.489:id==4.?1.8:1.75;
}
`
