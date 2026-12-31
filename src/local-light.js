// Short, view-dependent lighting close to the receiving surface. The
// landscape probes and the two daylight shadow maps remain the sources of
// light outside this band. Both additions use the existing AO depth taps.
export const gatherLocal=`
#ifdef LOCAL_LIGHT
layout(location=1) out vec4 nearLighting;

// Trace towards the actual sun, in metres. Test the receiving tangent
// plane as well as camera depth so a grazing lawn cannot shadow itself.
float contactWithSun(vec3 p,vec3 N,float seed){
  float distance=-p.z;
  float facing=dot(N,keyInEye);
  if(distance>31.||facing<.061)return 0.;
  float footprint=distance*max(pixel.x*plane.x,pixel.y*plane.y)*2.;
  float bias=clamp(footprint*1.67,.0019,.036);
  float stop=clamp(.213+.031*distance,.216,.617);
  vec3 anchor=p+N*bias;
  vec3 q=(eyeToLight*vec4(anchor+keyInEye*.079,1.)).xyz*.5+.5;
  // Do not apply a second shadow in a building or tree's umbra.
  float exposed=1.;
  if(all(greaterThan(q,vec3(.01)))&&all(lessThan(q,vec3(.99)))){
    exposed=texture(shaftDepth,q);
    if(exposed<.044)return 0.;
  }
  int n=quality>1.5?10:6;
  float peak=0.;
  for(int j=0;j<10;j++){
    if(j>=n)break;
    float s=(float(j)+.517+.38*seed)/float(n);
    float r=.009+stop*s*(.22+.78*s);
    vec3 point=anchor+keyInEye*r;
    if(point.z>-.051)break;
    vec2 t=(point.xy/max(.001,-point.z))/plane*.5+.5;
    if(any(lessThan(t,pixel))||any(greaterThan(t,1.-pixel)))break;
    vec3 obstacle=P(t);
    float delta=obstacle.z-point.z;
    if(delta<=bias*.18)continue;
    float thickness=.024+3.1*footprint+.123*r;
    float match=1.-smoothstep(thickness*.23,thickness,delta);
    float facingHit=dot(obstacle-p,N);
    float h=smoothstep(.51*bias,1.59*bias,facingHit);
    peak=max(peak,match*h*(1.-smoothstep(.24,1.,s)));
    if(peak>.944)break;
  }
  return peak*exposed*smoothstep(.061,.277,facing)*(1.-smoothstep(13.,31.,distance));
}
#endif
`;

// Apply diffuse light before tone mapping. The estimate is multiplied by
// receiver colour to keep dark materials dark. Stored channels contain
// approximate linear light and use an expanded range for 8-bit buffers.
export const applyLocal=`
#ifdef LOCAL_LIGHT
  vec4 sampleLight=ambient/total;
  vec3 incoming=sampleLight.rgb*.25;
  float shortShadow=sampleLight.a*mix(.413,1.,center.a);
  vec3 remove=mix(vec3(.316,.298,.247),vec3(.378,.312,.212),afternoon);
  vec3 indirect=1.193*incoming/(vec3(.205)+color*color);
  color*=mix(vec3(1.),(vec3(1.)-remove*shortShadow)*sqrt(vec3(1.)+indirect),localStrength);
#endif
`;
