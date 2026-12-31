// Ray march only at arm's reach. The intersection moves with the eye,
// resolving fissures in mature bark and occlusion between blades of grass.
// Derivatives are taken at the undisplaced UV for stable mip selection.
export const closeSurface=`
uniform sampler2DArray closeTex;
uniform float microContrast;
vec4 closeSample(float id,inout vec2 st,vec3 p,vec3 n,float depth){
  vec2 sx=dFdx(st),sy=dFdy(st);
  vec3 toward=cameraPosition-p;
  float dist=length(toward);
  vec3 v=normalize(toward);
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 S=cross(dy,n),T=cross(n,dx);
  float det=dot(dx,S);
  vec2 shift=(sx*dot(S,v)+sy*dot(T,v))*sign(det)/max(abs(det),1.e-10);
  float fade=1.-smoothstep(2.6,8.5,dist);
  if(highQuality>.5&&fade>.01){
    shift*=depth*fade/max(.29,dot(v,n));
    shift*=min(1.,.032/max(length(shift),1.e-6));
    float steps=highQuality>1.5?9.:5.;
    float dz=1./steps;
    float z=1.,diff=0.,prev=0.;
    vec2 probe=st+shift*.47,du=shift*dz;
    for(int j=0;j<10;j++){
      float h=textureGrad(closeTex,vec3(probe,id),sx,sy).a*1.27-.257;
      diff=z-clamp(h,0.,1.);
      if(diff<=0.||z<.0001)break;
      prev=diff;probe-=du;z-=dz;
    }
    st=probe+du*clamp(-diff/max(.0001,prev-diff),0.,1.);
  }
  vec4 hit=textureGrad(closeTex,vec3(st,id),sx,sy);
  // The physical scan can be magnified several times through the 8x
  // lens. Extract a fine band from the same material, keeping the actual
  // grain direction of timber and the colour of larger stones. Fade it
  // out once the primary albedo already fills a screen pixel per texel.
  float texels=max(length(sx),length(sy))*float(textureSize(closeTex,0).x);
  float close=microContrast*(1.-smoothstep(.342,1.174,texels));
  if(close>.002&&id<6.5){
    mat2 rate=id<1.5?mat2(5.,0.,0.,4.):mat2(4.91,2.89,-2.89,4.91);
    vec2 at=rate*st+vec2(.548,.217);
    vec4 grit=textureGrad(closeTex,vec3(at,id),rate*sx,rate*sy);
    vec4 smoothGrit=textureLod(closeTex,vec3(at,id),4.17);
    vec4 band=grit-smoothGrit;
    float micro=dot(band,vec4(.329,.57,.101,.327));
    float strength=id<1.5?.381:id==6.?.533:id==5.?.349:.186;
    hit.rgb*=1.+clamp(micro,-.322,.303)*strength*close;
    hit.a=clamp(hit.a+.163*band.a*close,.005,.996);
  }
  return hit;
}
`;
