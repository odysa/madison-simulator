/** Derive the tangent basis from the metre-scale mesh and material UVs.
 * Use this for terrain, retaining walls, bark and masonry. Light intensities
 * and BRDF terms are evaluated in linear space. The rest of the pipeline
 * currently exchanges display-referred colours. */
export const physicallyBased=`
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
// Burley rough diffuse in units of Lambertian reflectance. The direct
// light intensities already include the diffuse 1/pi factor.
float roughDiffuse(float nv,float nl,float vh,float rough,float F){
  float grazing=2.*rough*vh*vh-.5;
  return (1.-F)*(1.+grazing*pow5(1.-nl))*(1.+grazing*pow5(1.-nv));
}
// Retain the sampled material for local lighting. Keep the reflected
// lamp energy separate from daytime shadows and the diffuse probe term.
vec3 lampSurface(vec3 day,vec3 base,vec3 n,vec3 p,float rough,float gloss){
  if(twilight<=0.)return airTint(day);
  if(highQuality<.5)return afterDark(day,p);
  vec3 ambient=airTint(mix(day,base*.79,twilight*.68));
  if(distance(cameraPosition,p)>80.)return ambient;
  vec3 view=normalize(cameraPosition-p);
  float nv=max(.04,dot(view,n)),a=clamp(rough,.28,.99);
  a*=a;
  vec3 energy=vec3(0.),diffuseColor=sceneLinear(base);
  for(int i=0;i<8;i++){
    if(i>=lampCount)break;
    vec3 delta=pathLights[i].xyz-p;
    float d2=dot(delta,delta);
    if(d2>=144.)continue;
    vec3 l=delta*inversesqrt(max(.0001,d2));
    float nl=dot(n,l);
    if(nl<=0.)continue;
    float fall=1.-d2/144.;
    float attenuation=pathLights[i].w*localVisibility(i,delta,nl)*fall*fall*min(1.,32./(d2+6.))*smoothstep(-.3,1.2,delta.y);
    vec3 h=normalize(l+view);
    float F=.04+.96*pow5(1.-sat(dot(view,h)));
    float spec=distribution(sat(dot(n,h)),a)*smith(nv,nl,a)*F;
    energy+=attenuation*nl*(diffuseColor*roughDiffuse(nv,nl,sat(dot(view,h)),sqrt(a),F)+gloss*min(.62,3.141593*spec));
  }
  vec3 bounce=(.18+base)*lampBounce(p);
  return displayRGB(sceneLinear(ambient)+twilight*vec3(1.45,.78,.29)*energy+sceneLinear(bounce));
}
vec3 transferredDaylight(vec3 base,vec3 n,vec3 p,float shade,float rough,float cavity,float gloss,vec3 localTransfer){
  vec3 v=normalize(cameraPosition-p);
  vec3 h=normalize(v+sun);
  float nv=max(.033,dot(n,v)),nl=max(0.,dot(n,sun)),nh=max(0.,dot(n,h));
  float vh=max(0.,dot(v,h));
  float r=clamp(rough,.21,.99);
  float a=r*r;
  float fresnel=.04+.96*pow5(1.-vh);
  float specular=distribution(nh,a)*smith(nv,nl,a)*fresnel;
  vec3 albedo=sceneLinear(base);
  float lateDay=lowSun();
  // Accumulate in approximate linear light, preserving the warmer spectrum
  // of raking sunlight and cool blue illumination from the open sky.
  vec3 sunLux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),lateDay);
  float beam=keyStrength();
  sunLux*=beam;
  float skyUp=sat(n.y*.5+.5);
  vec3 skyIrradiance=mix(vec3(.102,.105,.115),vec3(.346,.407,.513),skyUp*skyUp);
  skyIrradiance*=mix(vec3(1.),vec3(.809,.818,.879),lateDay);
  vec3 groundLight=mix(vec3(.069,.046,.026),vec3(.084,.048,.023),lateDay)*(1.-skyUp)*(.48+.52*shade);
  vec3 diffuseProbe=indirectLight(p,n);
  vec3 ambient=(skyIrradiance*diffuseProbe+groundLight)*cavity;
  // Diffuse interreflection from lower sun-facing walls, shadowed by
  // the same cavities as the skylight.
  ambient+=vec3(.058,.041,.024)*sat(nl)*cavity*beam;
  vec3 diffuse=albedo*(ambient*localTransfer+sunLux*nl*shade*roughDiffuse(nv,nl,vh,r,fresnel));
  vec3 highlight=gloss*sunLux*min(.79,specular*3.141593)*nl*shade;
  vec3 reflected=reflect(-v,n);
  float fView=.038+(1.-r*.75)*pow5(1.-nv);
  float skyAmount=smoothstep(-.05-.54*r,.08+.56*r,reflected.y);
  vec3 envSky=vec3(.457,.538,.633);
  if(highQuality>.5&&gloss>.12){
    vec3 field=filteredSky(reflected,r*(5.8-1.2*r));
    envSky=sceneLinear(field);
  }
  vec3 horizon=mix(vec3(.108,.073,.048),envSky,skyAmount);
  horizon*=mix(vec3(1.),vec3(1.064,.943,.886),lateDay);
  vec3 env=gloss*horizon*mix(vec3(1.),diffuseProbe,.626)*fView*(.89-.57*r)*cavity;
  return displayRGB(diffuse+highlight+env*localTransfer);
}
vec3 daylight(vec3 base,vec3 n,vec3 p,float shade,float rough,float cavity,float gloss){
  return transferredDaylight(base,n,p,shade,rough,cavity,gloss,vec3(1.));
}
vec3 surfaceShading(vec3 base,vec3 n,vec3 p,float shade,vec2 uv,float id,float strength,float gloss){
  float d=distance(cameraPosition,p);
  float amount=1.-smoothstep(13.,84.,d);
  vec4 data=properties(id,uv);
  vec3 bumped=texturedNormal(p,n,uv,data.xy,strength*amount);
  return daylight(base,bumped,p,shade,data.b,.4+.6*data.a,gloss);
}
`;
