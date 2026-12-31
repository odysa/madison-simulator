// Analytic, front-on room card. Its UV, furniture placement, blind and
// occupancy all belong to the aperture. Neither camera position nor the
// current mesh LOD selects a different room. No image or sampler needed.
export const windowLOD=`
vec4 openingRect(float style){
  return style<.5?vec4(127.,90.,258.,312.):style<1.5?vec4(95.,72.,322.,337.):
    style<2.5?vec4(17.,54.,478.,360.):vec4(110.,48.,292.,381.);
}
float roomSchedule(float seed){
  float onset=.18+.57*fract(17.37*seed);
  return step(.58,seed)*smoothstep(onset,onset+.19,twilight);
}
float roomTransmission(vec3 room,float facing){
  float glow=dot(room,vec3(.2126,.7152,.0722));
  return min(1.67,glow*2.28)*facing;
}
vec3 windowWithFog(vec3 color,vec3 p,float lamp){
  // Include the emissive part in the SAME haze integral as the facade.
  // Fade before the last 875 m compact building cell can be released.
  float farFade=1.-smoothstep(460.,730.,distance(cameraPosition,p));
  return distanceFog(afterDark(color,p)+vec3(.73,.49,.235)*lamp*farFade,p);
}
vec3 roomCard(vec2 uv,float seed,vec2 footprint,float blinds){
  vec2 q=clamp(uv,0.,1.);
  float pixel=max(footprint.x,footprint.y);
  float resolve=1.-smoothstep(.09,.47,pixel);
  vec3 mean=mix(vec3(.219,.207,.181),vec3(.337,.313,.274),seed);
  if(resolve<=0.)return mean;
  float aa=clamp(pixel*.54,.006,.29);
  vec2 at=vec2(mix(q.x,1.-q.x,step(.5,fract(seed*7.1))),q.y);
  float bay=fract(seed*11.4);
  vec3 back=mix(vec3(.253,.24,.21),vec3(.391,.36,.316),seed);
  back*=.71+.32*smoothstep(0.,.26,min(q.x,1.-q.x));
  // One dark bookcase along a wall, a low desk, a ceiling light.
  float shelf=(1.-smoothstep(.21-aa,.21+aa,at.x))*
    smoothstep(.17-aa,.17+aa,at.y);
  float desk=smoothstep(.73-.11*bay-aa,.73-.11*bay+aa,at.y);
  vec2 bulb=abs(at-vec2(.48+.21*bay,.15));
  float fixture=1.-smoothstep(-aa,aa,max(bulb.x-.131,bulb.y-.032));
  vec3 room=back*(1.-.49*shelf)*(1.-.38*desk)+vec3(.46,.414,.312)*fixture;
  float cloth=blinds*blindMask(seed,q.y,aa);
  return mix(mean,mix(room,shadeCloth(seed),cloth*.91),resolve);
}
`;
