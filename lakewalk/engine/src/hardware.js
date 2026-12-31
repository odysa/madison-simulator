import {physicallyBased} from './surface.js';

// Share the dielectric GGX helpers with masonry. Hardware takes a world-space
// view explicitly because the cockpit camera is separate from the world eye.
// The linear conductor reflectance comes from the authored metal tint, while
// an enamel topcoat reflects the illuminant independently of the paint colour.
export const hardware=physicallyBased+`
vec3 hardwareBeam(vec3 n,vec3 v,vec3 l,vec3 diffuse,vec3 f0,float rough){
  float nl=sat(dot(n,l));
  if(nl<=0.)return vec3(0.);
  float nv=max(.045,dot(n,v));
  vec3 h=normalize(v+l);
  float vh=sat(dot(v,h)),a=rough*rough;
  vec3 F=mix(f0,vec3(1.),pow5(1.-vh));
  float spec=3.141593*distribution(sat(dot(n,h)),a)*smith(nv,nl,a);
  // Keep the hue of subpixel glints when limiting their peak energy.
  return nl*(diffuse*(1.-F)*roughDiffuse(nv,nl,vh,rough,0.)+F*min(spec,2.2/max(.18,max(F.r,max(F.g,F.b)))));
}
vec3 finishHardware(vec3 base,vec3 n,vec3 v,vec3 p,float sh,float metal,float rough,vec3 env){
  env=nearEnvironment(env,p,reflect(-v,n),rough);
  vec3 tint=clamp(sceneLinear(base),vec3(0.),vec3(1.));
  vec3 f0=mix(vec3(.04),tint,metal);
  vec3 diffuse=tint*(1.-metal);
  float edge=pow5(1.-sat(dot(n,v)));
  vec3 reflectance=mix(f0,vec3(1.),edge*(1.-rough*.65));
  float up=sat(n.y*.5+.5);
  vec3 fill=mix(vec3(.119,.102,.093),vec3(.344,.407,.51),up*up);
  vec3 ambient=diffuse*fill*indirectLight(p,n)+reflectance*sceneLinear(env)*(1.-.34*rough);
  vec3 lux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),lowSun());
  vec3 day=ambient+lux*keyStrength()*sh*hardwareBeam(n,v,sun,diffuse,f0,rough);
  vec3 c=airTint(displayRGB(day));
  if(twilight<=0.)return c;
  vec3 energy=vec3(0.);
  for(int i=0;i<8;i++){
    if(i>=lampCount)break;
    vec3 delta=pathLights[i].xyz-p;
    float d2=dot(delta,delta);
    if(d2>=144.)continue;
    vec3 l=delta*inversesqrt(max(.0001,d2));
    float nl=dot(n,l);
    if(nl<=0.)continue;
    float fall=1.-d2/144.;
    float power=pathLights[i].w*localVisibility(i,delta,nl)*fall*fall*min(1.,32./(d2+6.))*smoothstep(-.3,1.2,delta.y);
    energy+=power*hardwareBeam(n,v,l,diffuse,f0,max(.3,rough));
  }
  return displayRGB(sceneLinear(c)+twilight*vec3(1.45,.78,.29)*energy)+(.18+base*(1.-metal))*lampBounce(p);
}
`;

// IDs belong to the cockpit meshes only. Painted tubing and dark anodized
// parts retain their own diffuse response. Thin spokes use a broad lobe.
export const cockpitFinish=`
vec3 cockpitHardware(float id,vec3 base,vec3 n,vec3 v,vec3 p,float sh){
  bool paint=id==3.||id==14.||id==26.;
  float metal=paint?0.:id==4.?.36:1.;
  float rough=paint?.34:id==1.?.235:id==2.?.31:id==7.?.47:id==4.?.53:id==13.?.56:.42;
  vec3 env=reflected(reflect(-v,n),sh,rough);
  return finishHardware(base,n,v,p,sh,metal,rough,env);
}
`;
