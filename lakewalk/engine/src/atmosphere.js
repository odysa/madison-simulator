import {weatherAt} from './climate.js';
import {lampCenter,lampWeight,liveRange,poolUniforms,poolShader,updateLampProxies} from './lamp-proxies.js';
import {probeUniforms,probeShader} from './reflection-probe.js';
import {lampShadowShader,lampShadowUniforms} from './lamp-shadows.js';
import {solarDirection,solarHour} from './solar.js';
import {skyUniforms} from './cloud-layers.js';
import {lampUniforms,lampShader} from './lamp-gi.js';
import * as T from 'three';
const limit=8;
export function atmosphereUniforms(){
  return {...poolUniforms(),...probeUniforms(),...lampShadowUniforms(),...lampUniforms(),...skyUniforms(),
    precipitation:{value:new T.Vector2()},clearSky:{value:0},weatherTime:{value:0},
    celestialDir:{value:new T.Vector3()},dayHour:{value:9},dusk:{value:0},twilight:{value:0},cloudCover:{value:0},lampCount:{value:0},
    pathLights:{value:Array.from({length:limit},()=>new T.Vector4())}}
}
export function conditions(mode,weather,seconds,manual,offset,afternoon,dir=new T.Vector3(),climate=weatherAt(weather,seconds)){
  const hour=solarHour(mode,seconds,manual,offset,afternoon);
  const altitude=solarDirection(hour,dir).y;
  const night=1-T.MathUtils.smoothstep(altitude,-.17,.09);
  const dusk=T.MathUtils.smoothstep(altitude,-.20,.02)*(1-T.MathUtils.smoothstep(altitude,.02,.36));
  const cloud=climate.cloud;
  return {night,cloud,hour,dusk}
}
export function updateAtmosphere(game){
  const {light,settings,time,camera}=game,u=light.u;
  const climate=game.climate||weatherAt(settings.weather,time-12);
  const {night,cloud,hour,dusk}=conditions(settings.clock,settings.weather,time-12,
    settings.hour,settings.clockOffset,settings.afternoon,u.celestialDir.value,climate);
  u.precipitation.value.set(climate.rain,climate.snow);
  u.clearSky.value=climate.sun;u.weatherTime.value=game.weatherTime??time;
  u.dayHour.value=hour;u.dusk.value=dusk;
  const sky=u.celestialDir.value;
  // Preserve the calibrated directions for the two photographed presets.
  // The moving sky is continuous. Cache shadow projections for two solar
  // minutes at a time, avoiding a full rebuild of four maps each frame.
  if(settings.clock==='fixed'&&light.orient){
    light.orient(!!settings.afternoon);sky.copy(light.sun)
  }else{
    solarDirection(Math.round(hour*30)/30,light.sun);
    if(light.sun.y<0)light.sun.negate();
    light.sun.y=Math.max(.16,light.sun.y);
    light.sun.normalize()
  }
  u.twilight.value=night;u.cloudCover.value=cloud;
  u.haze.value=(light.u.highQuality.value===0?.000887:.000578)+climate.fog;
  u.lampCount.value=0;light.lampEye=camera.position;
  const tiles=game.life?.street?.tiles;
  if(!night||!tiles){updateLampProxies(game);return}
  const {x,z}=camera.position;
  const nearby=[];
  for(const o of tiles.near(x,z,liveRange+2)){
    if(o.kind!=='street_lamp'&&o.kind!=='mall-light')continue;
    const lamp=lampCenter(o),d=Math.hypot(lamp.x-x,lamp.z-z);
    if(d<liveRange)nearby.push({o,d,lamp})
  }
  nearby.sort((a,b)=>a.d-b.d);
  const boundary=nearby[limit]?.d??liveRange;
  const live=new Map();
  for(const {o,d,lamp} of nearby.slice(0,limit)){
    const weight=lampWeight(d,boundary);
    const i=u.lampCount.value++;
    u.lampSlot.value[i].set(-1,lamp.spot?1:0,1);
    u.pathLights.value[i].set(lamp.x,lamp.y,lamp.z,weight);
    live.set(o,weight)
  }
  updateLampProxies(game,live)
}
export const atmosphereShader=`
${lampShader}
${lampShadowShader}
uniform float twilight,cloudCover,dayHour,dusk,clearSky,weatherTime;
uniform vec2 precipitation;
uniform vec3 celestialDir;
uniform int lampCount;
uniform vec4 pathLights[8];
${probeShader}
${poolShader}
vec3 airTint(vec3 c){
  vec3 gray=vec3(dot(c,vec3(.299,.587,.114)));
  return mix(c,gray*.87,.53*cloudCover)*mix(vec3(1.),vec3(.19,.265,.41),twilight)*mix(vec3(1.),vec3(1.04,.81,.65),dusk);
}
vec3 afterDark(vec3 c,vec3 p){
  vec3 base=airTint(c);
  if(twilight<=0.||distance(cameraPosition,p)>80.)return base;
  float lightSum=0.;
  for(int i=0;i<8;i++){
    if(i>=lampCount)break;
    vec3 delta=pathLights[i].xyz-p;
    float r2=dot(delta,delta);
    if(r2>=144.)continue;
    float fall=max(0.,1.-r2/144.);
    float pool=fall*fall*min(1.,32./(r2+6.))*smoothstep(-.3,1.2,delta.y);
    lightSum+=pathLights[i].w*(pool*localVisibility(i,delta,0.)+2.*exp(-14.*r2));
  }
  return base+(.18+c)*lampBounce(p)+twilight*vec3(1.,.71,.39)*(.12+c)*lightSum;
}
`;
