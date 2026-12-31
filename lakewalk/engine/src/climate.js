// Artist-authored conditions for the campus, independent of the solar clock.
// Haze is an extinction coefficient per metre. Wind scales the sailing field.
export const profiles=[
  ['sunny','Bright sun',0,.00002,.68,0,0,1],
  ['clear','Fair',0,0,1,0,0,0],
  ['overcast','Overcast',.71,.00115,.91,0,0,0],
  ['mist','Mist',1,.007,.24,0,0,0],
  ['drizzle','Light rain',.8,.002,.81,.33,0,0],
  ['rain','Heavy rain',1,.0051,1.51,1,0,0],
  ['flurries','Light snow',.72,.0028,.57,0,.34,0],
  ['snow','Heavy snow',.98,.0083,1.22,0,1,0]
].map(([id,label,cloud,fog,wind,rain,snow,sun])=>({id,label,cloud,fog,wind,rain,snow,sun}));
const fields=['cloud','fog','wind','rain','snow','sun'];
export function weatherPosition(key){
  if(key==='variable')return 3;
  if(Number.isFinite(key))return Math.max(0,Math.min(profiles.length-1,key));
  const i=profiles.findIndex(p=>p.id===key);
  return i<0?1:i
}
export function weatherAt(key,seconds=0,out={}){
  const index=weatherPosition(key),a=profiles[Math.floor(index)],b=profiles[Math.ceil(index)];
  const f=index%1;
  for(const name of fields)out[name]=a[name]+f*(b[name]-a[name]);
  if(key==='variable'){
    const t=.5-.5*Math.cos(seconds*Math.PI/90);
    out.cloud=t;out.wind=1-.76*t;out.fog=.007*t
  }
  return out
}
// Approach each target coefficient directly. Jumping between presets in the
// menu must not cause an intermediate rain shower on the way to snow.
export function advanceClimate(game,dt){
  const next=weatherAt(game.settings.weather,game.time-12,game.weatherGoal??={});
  if(!game.climate)game.climate={...next};
  const t=1-Math.exp(-dt/.38);
  for(const name of fields){
    const delta=next[name]-game.climate[name];
    game.climate[name]+=Math.abs(delta)<.00001?delta:delta*t
  }
  return game.climate
}
export function installWeatherBar(game,hud,persist){
  const box=document.createElement('label');
  box.className='weather-bar glass';
  box.innerHTML='<span></span><input type="range" min="0" max="7" step=".01" aria-label="Weather" title="Drag between weather conditions">';
  const range=box.querySelector('input'),label=box.querySelector('span');
  const paint=()=>{
    const key=game.settings.weather,i=weatherPosition(key);
    range.value=i;
    label.textContent=key==='variable'?'Auto mist':profiles[Math.round(i)].label;
    range.setAttribute('aria-valuetext',key==='variable'||Number.isInteger(i)?label.textContent:
      profiles[Math.floor(i)].label+' to '+profiles[Math.ceil(i)].label+', '+Math.round(100*(i%1))+'%')
  };
  // Arrow keys advance a whole preset. Snapping would otherwise keep
  // resetting the native .01 keyboard increment to the same preset.
  range.addEventListener('keydown',e=>{
    const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
    if(!direction)return;
    e.preventDefault();
    const i=range.valueAsNumber;
    game.settings.weather=profiles[weatherPosition(direction>0?Math.floor(i)+1:Math.ceil(i)-1)].id;
    paint();persist('weather')
  });
  range.addEventListener('input',()=>{
    const value=range.valueAsNumber;
    game.settings.weather=Math.abs(Math.round(value)-value)<.075?profiles[Math.round(value)].id:value;
    paint()
  });
  range.addEventListener('change',()=>persist('weather'));
  range.addEventListener('pointerup',()=>range.blur());
  hud.append(box);game.syncWeather=paint;paint()
}
