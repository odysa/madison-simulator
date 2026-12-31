import {SEASONS,seasonOf} from './seasons.js';
import {ENABLE_SEASON_WEATHER,DEFAULT_CLIMATE,TIMES,WEATHERS,conditions} from './climate.js';
import {clockText,dateText} from './madison-time.js';

const select=(label,id,options,value)=>`
  <label class="quality">${label}
    <select aria-label="${label}" id="${id}">${Object.entries({auto:{label:'Auto (Madison now)'},...options}).map(([key,o])=>
      `<option value="${key}" ${key===value?'selected':''}>${o.label}</option>`).join('')}</select>
  </label>`;
export function climateOptions({season,weather,time}){
  return `<div class="climate">${ENABLE_SEASON_WEATHER?`${select('Season','season',SEASONS,season)}
    ${select('Weather','weather',WEATHERS,weather)}`:''}
    ${select('Time of day','sunlight',TIMES,time)}
    <small id="climate-note"></small></div>`
}
const POPOVER_GROUPS=[
  ['time','Time of day',[['auto','Auto'],...Object.entries(TIMES).map(([k,o])=>[k,o.label])]],
  ['weather','Weather',[['clear',WEATHERS.clear.label],['auto','Auto'],
    ...Object.entries(WEATHERS).filter(([k])=>k!=='clear').map(([k,o])=>[k,o.label])]],
  ['season','Season',[['fall',SEASONS.fall.label],['auto','Auto'],
    ...Object.entries(SEASONS).filter(([k])=>k!=='fall').map(([k,o])=>[k,o.label])]]
];
export function climatePopover(settings){
  return POPOVER_GROUPS.filter(([field])=>ENABLE_SEASON_WEATHER||field==='time').map(([field,label,items])=>`
    <div class="climate-group">
      <div class="climate-group-label">${label}</div>
      <div class="climate-pills" role="group" aria-label="${label}">${items.map(([key,text])=>
        `<button type="button" class="climate-pill" data-climate-field="${field}" data-climate-value="${key}" aria-pressed="${key===settings[field]}">${text}</button>`).join('')}
      </div>
    </div>`).join('')+
    '<small class="climate-popover-status" id="hud-climate-status" role="status"></small>'+
    '<small class="climate-popover-note" id="hud-climate-note"></small>'
}
const outside=report=>[WEATHERS[report.weather].label.toLowerCase(),
  report.temperature==null?'':Math.round(report.temperature)+'°F'].filter(Boolean).join(', ');
export function climateNote({live,follows},now=new Date()){
  const time=`It’s ${clockText(now)} on ${dateText(now)} in Madison`;
  if(!follows)return time+'.';
  if(live.report)return `${time}: ${outside(live.report)}. Live weather by Open-Meteo.`;
  return time+(live.failed?'. Live weather isn’t available right now.':'. Checking the weather…')
}
export function clockLabel({settings,live},now=new Date()){
  const time=settings.time==='auto'?clockText(now):TIMES[settings.time].label;
  const season=SEASONS[settings.season==='auto'?seasonOf(now):settings.season].label;
  const weather=settings.weather==='auto'?(live.report?outside(live.report):'Auto'):WEATHERS[settings.weather].label;
  return `${time} · ${season} · ${weather}`
}
export function clockIcon({settings,live,follows},now=new Date()){
  const scene=conditions(settings,now,follows?live?.report:null);
  return scene.moonlit||scene.night>.5?'moon':'sun'
}
// What a shared link says about the scene. Without a choice it stays on the defaults.
export function sceneryLink({season,weather,time}){
  return {light:time,...(season!==DEFAULT_CLIMATE.season&&{season}),...(weather!==DEFAULT_CLIMATE.weather&&{weather})}
}
