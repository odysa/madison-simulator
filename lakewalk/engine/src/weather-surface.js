import {rippleShader} from './rain-ripples.js';
import {coverShader} from './rain-cover.js';
// Wetness is applied before lighting so the same film affects both sky
// reflections and local lamps. Use metre-space fields shared with the dry
// surface. No weather map or per-tile history is needed.
export const weatherSurface=coverShader+rippleShader+`
vec3 terrainMottle(vec2 p,vec2 coarse){
  return tex(31.,mat2(.864,.503,-.503,.864)*p*.186+coarse*.062).rgb-.5;
}
void surfaceWeather(vec3 position,vec2 p,vec3 up,float paving,float wheel,float hollow,float mottling,
    inout vec3 color,inout vec3 normal,inout float rough,inout float gloss){
  if(max(precipitation.x,precipitation.y)<=0.)return;
  float exposure=smoothstep(.29,.94,up.y)*skyExposure(position);
  float rain=precipitation.x*exposure;
  float low=smoothstep(-.113,.204,mottling+.092*hollow);
  float film=rain*paving*(.38+.62*low);
  float pool=film*smoothstep(.983,.999,up.y)*smoothstep(.31,.96,low)*rain;
  float snow=precipitation.y*exposure*mix(.80,.45,paving)*(1.-.62*wheel);
  snow*=mix(.38+.62*low,.84+.16*low,smoothstep(.34,1.,precipitation.y));

  // Water darkens pores while smoothing the small-scale normal in hollows.
  // Blades and loose gravel absorb rain without becoming mirrors.
  color*=1.-rain*mix(.092,.135+.16*low,paving);
  rough=mix(rough,.43-.246*pool,film);
  gloss=mix(gloss,.81+.15*pool,film);
  normal=normalize(mix(normal,up,.74*pool+.41*snow));

  // Two differently oriented impact fields, anchored to the pavement.
  // Shallow wet stone gets small crests. A puddle carries the full wave.
  vec2 dx=fwidth(p);
  float resolved=1.-smoothstep(.008,.046,max(dx.x,dx.y));
  float energy=resolved*(.31*film+.69*pool);
  if(energy>.012){
    vec3 ripple=rainRing(p*.29,time*1.73);
    if(highQuality>1.5&&rain>.28){
      mat2 turn=mat2(.8,.6,-.6,.8);
      vec3 second=rainRing(turn*p*.398+vec2(.39,.18),time*2.17);
      second.xy=second.xy*turn;
      ripple+=second*.79*smoothstep(.28,.88,rain);
    }
    normal=normalize(normal+vec3(ripple.x,0.,ripple.y)*(.39*energy));
    color+=vec3(.084,.10,.118)*ripple.z*energy;
  }
  color=mix(color,vec3(.828,.871,.932),snow);
  rough=mix(rough,.94,snow);
  gloss=mix(gloss,.13,snow);
}
`;
