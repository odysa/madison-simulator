/** Derive the tangent basis from the metre-scale mesh and material UVs.
 * Use this for terrain, retaining walls, bark and masonry. Light intensities
 * and BRDF terms are evaluated in linear space. The rest of the pipeline
 * currently exchanges display-referred colours. */
export const physicallyBased=`
#ifndef VIEW_EYE
#define VIEW_EYE cameraPosition
#endif
uniform sampler2DArray reliefMap;
vec4 properties(float id,vec2 uv){
  return texture(reliefMap,vec3(uv,id));
}
vec3 texturedNormal(vec3 p,vec3 n,vec2 uv,vec2 mapN,float strength){
  vec2 stx=dFdx(uv),sty=dFdy(uv);
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 t=dx*sty.y-dy*stx.y;
  vec3 b=dy*stx.x-dx*sty.x;
  float orientation=sign(stx.x*sty.y-stx.y*sty.x);
  t-=n*dot(t,n);b-=n*dot(b,n);
  t*=orientation*inversesqrt(max(1.e-17,dot(t,t)));
  b*=orientation*inversesqrt(max(1.e-17,dot(b,b)));
  vec2 offset=(mapN-.5)*2.;
  float z=sqrt(max(.157,1.-dot(offset,offset)));
  return normalize(n*z+(t*offset.x+b*offset.y)*strength);
}
float pow5(float x){float v=x*x;return v*v*x;}
float distribution(float nh,float a){
  float a2=a*a;
  float d=nh*nh*(a2-1.)+1.;
  return a2/(3.14159265*d*d+.00001);
}
float smith(float nv,float nl,float a){
  float a2=a*a;
  return .5/max(.00001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
}
vec3 daylight(vec3 base,vec3 n,vec3 p,float shade,float rough,float cavity,float gloss){
  lampSide=n;
  float damp=dampness(n);
  base=snowed(base*(1.-.27*damp),n,p);
  rough=mix(rough,.3,.72*damp);gloss=mix(gloss,.92,.7*damp);
  vec3 v=normalize(VIEW_EYE-p);
  vec3 h=normalize(v+sun);
  float nv=max(.033,dot(n,v)),nl=max(0.,dot(n,sun)),nh=max(0.,dot(n,h));
  float vh=max(0.,dot(v,h));
  float r=clamp(rough,.21,.99);
  float a=r*r;
  float fresnel=.04+.96*pow5(1.-vh);
  float specular=distribution(nh,a)*smith(nv,nl,a)*fresnel;
  vec3 albedo=base*base;
  float lateDay=lowSun();
  // Accumulate in approximate linear light, preserving the warmer spectrum
  // of raking sunlight and cool blue illumination from the open sky.
  vec3 sunLux=mix(vec3(1.66,1.37,.99),vec3(2.04,1.18,.52),lateDay);
  float skyUp=sat(n.y*.5+.5);
  vec3 skyIrradiance=mix(vec3(.158,.175,.216),vec3(.272,.352,.498),skyUp);
  skyIrradiance*=mix(vec3(1.),vec3(.809,.818,.879),lateDay);
  vec3 groundLight=mix(vec3(.054,.037,.022),vec3(.070,.039,.019),lateDay)*(1.-skyUp)*(.48+.52*shade);
  vec3 diffuseProbe=indirectLight(p,n);
  vec3 ambient=(skyIrradiance*diffuseProbe+groundLight)*cavity;
  // Diffuse interreflection from lower sun-facing walls, shadowed by
  // the same cavities as the skylight.
  ambient+=vec3(.052,.036,.021)*sat(nl)*cavity;
  vec3 diffuse=albedo*(ambient+sunLux*nl*shade*(.9+.10*cavity));
  vec3 highlight=gloss*sunLux*min(.92,specular*2.75)*nl*shade;
  vec3 reflected=reflect(-v,n);
  float fView=.038+(1.-r*.75)*pow5(1.-nv);
  float skyAmount=.23+.77*smoothstep(-.34,.81,reflected.y);
  vec3 horizon=mix(vec3(.102,.078,.054),vec3(.39,.49,.65),skyAmount);
  horizon*=mix(vec3(1.),vec3(1.064,.943,.886),lateDay);
  vec3 env=gloss*horizon*mix(vec3(1.),diffuseProbe,.626)*fView*(.72-.52*r)*(.38+.62*shade)*cavity;
  // Subtle grazing warm specular sheen on dark urban paving under streetlamps at night.
  #ifdef HAS_CLIMATE_FIELD
  if(climate.y>.004&&n.y>.45&&gloss>.12){
    float nightSheen=gloss*smoothstep(.45,.95,n.y)*(.08+.92*pow5(1.-nv))*max(0.,1.06-r)*cavity;
    nightGlow+=lampLight(p)*nightSheen*.34;
  }
  #endif
  return sqrt(max(vec3(0.),diffuse+highlight+env));
}
vec3 surfaceShading(vec3 base,vec3 n,vec3 p,float shade,vec2 uv,float id,float strength,float gloss){
  float d=distance(VIEW_EYE,p);
  float amount=1.-smoothstep(13.,84.,d);
  vec4 data=properties(id,uv);
  vec3 bumped=texturedNormal(p,n,uv,data.xy,strength*amount);
  return daylight(base,bumped,p,shade,data.b,.4+.6*data.a,gloss);
}
`;
