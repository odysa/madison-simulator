import {clamp} from './geo.js';
import {madisonDate,madisonParts,sunAt,sunTimes,later} from './madison-time.js';
import {SEASONS,seasonOf,snowCover} from './seasons.js';

export const ENABLE_SEASON_WEATHER=false;
export const DEFAULT_CLIMATE={season:'fall',weather:'clear',time:'auto'};
export const WEATHERS={
  clear:{label:'Clear',cloud:0,fog:0,wet:0,wind:1},
  cloudy:{label:'Cloudy',cloud:.92,fog:.0002,wet:0,wind:.91},
  rain:{label:'Rain',cloud:1,fog:.0011,wet:1,wind:1.51},
  snow:{label:'Snow',cloud:.96,fog:.0026,wet:0,wind:1.22},
  fog:{label:'Fog',cloud:.9,fog:.012,wet:.3,wind:.24}
};
export const TIMES={
  sunrise:{label:'Sunrise',at:t=>later(t.sunrise,.45)},
  morning:{label:'Morning',at:t=>later(t.noon,-2.5)},
  noon:{label:'Noon',at:t=>t.noon},
  afternoon:{label:'Late afternoon',at:t=>later(t.sunset,-1.7)},
  sunset:{label:'Sunset',at:t=>later(t.sunset,-.25)},
  night:{label:'Night',at:t=>later(t.sunset,3.5)}
};
// The campus light was baked and photographed for these two fall suns.
export const BAKED_SUN={morning:[.654203,.601815,.458079],afternoon:[-.86397629,.27563736,.42138939]};
// Halfway between them, the other set of baked light fits better.
const LOW_SUN=.4386;
// Lower rays would stretch shadows past the edge of the shadow map.
const LOWEST_KEY=.14;
const MOONLIGHT=.42,CLOUDED=.94,FRESH_SNOW=.92,DUSTING=.35;
// This much snow hides fallen leaves.
const BURIED=.4;

const step=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const choice=(options,value,fallback)=>value==='auto'||Object.hasOwn(options,value)?value:fallback;
export function resolveSeason(linkValue,savedSeason,enabled=ENABLE_SEASON_WEATHER,devOptIn=false){
  if(enabled)return choice(SEASONS,linkValue,savedSeason);
  if(devOptIn&&linkValue!=null)return choice(SEASONS,linkValue,DEFAULT_CLIMATE.season);
  return DEFAULT_CLIMATE.season
}
export function savedTimeChoice(stored={}){
  // Saves from when morning was the default wrote time:'morning' on any persist.
  // Migrate unmarked morning saves to live Madison time unless explicitly chosen.
  const raw=stored?.time??(stored?.afternoon===true?'afternoon':undefined);
  if(raw==='morning'&&stored?.timePicked!==true)return DEFAULT_CLIMATE.time;
  return choice(TIMES,raw,DEFAULT_CLIMATE.time);
}

function moment(time,season,now){
  if(time==='auto'&&season==='auto')return now;
  const {year,...today}=madisonParts(now);
  const [month,day]=season==='auto'?[today.month,today.day]:SEASONS[season].day;
  if(time==='auto')return madisonDate(year,month,day,today.hour+today.minute/60);
  return TIMES[time].at(sunTimes(year,month,day))
}
function sunFor(time,season,now){
  const baked=season==='fall'&&BAKED_SUN[time];
  if(baked)return {direction:baked,altitude:Math.asin(baked[1])*180/Math.PI};
  return sunAt(moment(time,season,now))
}
// A full moon stands opposite the sun, high in winter and low in summer.
function keyLight({direction,altitude},cloud){
  const moonlit=altitude< -3;
  const [x,y,z]=moonlit?direction.map(v=>-v):direction;
  const power=(moonlit?MOONLIGHT*step(-3,-9,altitude):step(-.5,6,altitude))*(1-CLOUDED*cloud);
  const up=Math.max(LOWEST_KEY,y),level=Math.sqrt(1-up*up)/Math.hypot(x,z);
  return {key:up===y?[x,y,z]:[x*level,up,z*level],power,moonlit}
}
function cloudCover(weather,report){
  const {cloud}=WEATHERS[weather];
  return report&&weather==='clear'?report.cloud*.75:cloud
}
function fogDensity(weather,report){
  const {fog}=WEATHERS[weather];
  return weather==='fog'&&report?.visibility?clamp(3/report.visibility,.004,.02):fog
}
function groundSnow(season,weather,choices,report){
  const measured=choices.season==='auto'&&report?.snowDepth!=null;
  const settled=measured?snowCover(report.snowDepth):SEASONS[season].snow;
  if(weather!=='snow')return settled;
  return Math.max(settled,measured?DUSTING:FRESH_SNOW)
}

// Everything the renderer needs to know about one moment on campus.
export function conditions(choices,now=new Date(),report=null){
  const season=choices.season==='auto'?seasonOf(now):choices.season;
  const live=choices.weather==='auto'?report:null;
  const weather=choices.weather==='auto'?live?.weather??'clear':choices.weather;
  const sun=sunFor(choices.time,choices.season,now);
  const cloud=cloudCover(weather,live),{key,power,moonlit}=keyLight(sun,cloud);
  const {bare,green,fresh,litter}=SEASONS[season];
  const snow=groundSnow(season,weather,choices,report);
  const [x,,z]=sun.direction,level=Math.hypot(x,z)||1;
  const night=step(3,-8,sun.altitude);
  // Aurora Borealis appears over Lake Mendota on winter nights, dimming under cloud.
  const aurora=season==='winter'?step(.25,.95,night)*(1-.85*cloud):0;
  // The sky needs the true sun even below the horizon. The shadow key
  // is clamped at low angles and points the other way on moonlit nights.
  return {season,weather,frozen:season==='winter',solarDirection:sun.direction,key,power,moonlit,cloud,bare,green,fresh,snow,
    litter:snow>BURIED?0:litter,
    night,aurora,
    dusk:{x:x/level,z:z/level,strength:step(9,-1,sun.altitude)*step(-12,-2,sun.altitude)*(1-.85*cloud)},
    wet:WEATHERS[weather].wet,wind:WEATHERS[weather].wind,fog:fogDensity(weather,live),
    falling:weather==='rain'||weather==='snow'?weather:null,
    afternoon:sun.direction[1]<LOW_SUN}
}
