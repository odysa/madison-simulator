// Bridge the scene used by the live city to the native sky, terrain and
// lights. Both renderers follow the same local clock and climate session.
import {Vector2,Vector4} from 'three';
import {drawCascades,shadowLayout,shadowUniforms} from './cascades.js';
import {skyUniforms} from './cloud-layers.js';
import {lampUniforms,updateLampGI} from './lamp-gi.js';
import {LampAtlas,lampShadowUniforms} from './lamp-shadows.js';
import {windUniforms,windAt} from './wind.js';
import {cruiseWind} from './sailing-rules.js';

export function nativeEnvironment(game){
  const {light}=game,u=light.u;
  Object.assign(u,shadowUniforms(),skyUniforms(),lampUniforms(),lampShadowUniforms(),windUniforms(),{
    celestialDir:{value:light.sun.clone()},dayHour:{value:9},cloudCover:{value:0},precipitation:{value:new Vector2()},
    twilight:{value:0},weatherTime:{value:0},clearSky:{value:1},lampCount:{value:0},
    pathLights:{value:Array.from({length:8},()=>new Vector4())}
  });
  game.lampAtlas=new LampAtlas(game.compact);
}

export function nativeWeather(game){
  const {light,camera,settings,time,outlook}=game,{u}=light;
  const climate=u.climate.value;
  if(outlook?.solarDirection)u.celestialDir.value.fromArray(outlook.solarDirection);
  else u.celestialDir.value.copy(light.sun);
  u.cloudCover.value=climate.x;u.twilight.value=climate.y;
  u.dayHour.value=Number.isFinite(settings.hour)?settings.hour:climate.y>.5?22:light.afternoon?17:9;
  u.clearSky.value=1-climate.x;
  u.precipitation.value.set(+(outlook?.falling==='rain'),+(outlook?.falling==='snow'));
  // Integrate speed so changing weather never teleports the clouds.
  const wind=outlook?.wind??1;
  const last=game.weatherTick;
  u.weatherTime.value=last==null||time<last?time:u.weatherTime.value+(time-last)*wind;
  game.weatherTick=time;
  const eye=camera.position;
  const w=game.wind=windAt(time,eye.x,eye.z,game.wind),scale=settings.reduce?0:1/cruiseWind;
  w.x*=wind;w.z*=wind;w.speed*=wind;
  u.plantWind.value.set(w.x*scale,w.z*scale,w.speed*scale);
}

// CameraFrame is shared by the scene, the sky and the lake reflection.
// Falling precipitation is separate from persistent ground conditions.
export function writeNativeWeather(data,j,light){
  const {u}=light;
  u.celestialDir.value.toArray(data,j+36);
  data[j+39]=1-u.keyLight.value.x;
  data.set([u.cloudCover.value,u.precipitation.value.x,u.precipitation.value.y,u.twilight.value],j+40);
  light.sun.toArray(data,j+48);data[j+51]=u.dayHour.value;
  u.plantWind.value.toArray(data,j+136);
  u.foliageYear.value.toArray(data,j+144);
  data.set([u.climate.value.w,u.climate.value.z,u.keyLight.value.w,u.keyLight.value.y],j+148);
}

// Light.setQuality replaces the render target. WebGPU owns the actual
// depth texture, and uses the target's scissor and viewport as the tile key.
export function updateEnvironment(game){
  const {light,camera}=game,{u,target}=light;
  if(game.native.sunTarget!==target){
    const {width,height,tiles}=shadowLayout(game.q,game.native.capabilities.maxTextureSize);
    target.setSize(width,height);
    tiles.forEach((t,i)=>u.cascadeTile.value[i].set(...t));
    game.native.sunTarget=target;light.last=null
  }
  if(game.interior||game.weatherTick!==game.time)nativeWeather(game);
  const eye=camera.position,climate=u.climate.value;
  light.lampEye=eye;
  const lamps=game.nightLights?.still;
  let count=0;
  if(!game.interior&&climate.y>.01&&lamps)for(const [x,y,z,,,gain] of lamps){
    if(count===8||Math.hypot(x-eye.x,z-eye.z)>65)break;
    u.pathLights.value[count++].set(x,y,z,gain*climate.y)
  }
  u.lampCount.value=count;
  updateLampGI(game)
}

export function nativeShadows(game,pos,force){
  drawCascades(game.light,game.scene,pos,force);
  game.lampAtlas.update(game.light,game.scene,game.time)
}
