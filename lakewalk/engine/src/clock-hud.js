// A single native control supports touch, pointer, keyboard and screen readers.
// Scrubbing freezes game time of day, not movement or animation.
const controls=new WeakMap();
export function installClockHUD(game,hud,persist){
  const box=document.createElement('div');
  box.className='day-clock glass';
  box.role='group';
  box.setAttribute('aria-label','Time of day');
  box.innerHTML=`
    <button type="button">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M4 2 14 8 4 14Z"/><path d="M3 2h4v12H3zM9 2h4v12H9z"/>
      </svg>
      <span></span>
    </button>
    <input aria-label="Time of day" title="Drag to set time of day" type="range" min="0" max="1439" step="1">`;
  hud.append(box);
  const range=box.querySelector('input'),toggle=box.querySelector('button');
  const {settings}=game;
  const ui={range,toggle,box,label:toggle.querySelector('span')};
  controls.set(game,ui);
  function setTime(hour,running){
    settings.hour=hour;
    settings.clock=running?'cycle':'manual';
    if(running)settings.clockOffset=hour-16-(game.time-12)/50;
    game.force=true;
    updateClockHUD(game,hour)
  }
  range.addEventListener('input',()=>setTime(range.valueAsNumber/60,false));
  range.addEventListener('change',()=>persist('clock'));
  range.addEventListener('pointerup',()=>range.blur());
  toggle.addEventListener('click',()=>{
    setTime(ui.hour,settings.clock!=='cycle');
    persist('clock')
  });
  updateClockHUD(game,settings.hour)
}

export function updateClockHUD(game,hour){
  const ui=controls.get(game);
  if(!ui)return;
  ui.hour=hour;
  const running=game.settings.clock==='cycle';
  if(ui.running!==running){
    ui.running=running;
    ui.box.classList.toggle('cycling',running);
    ui.toggle.title=running?'Pause time of day':'Start 20-minute day and night cycle';
    ui.toggle.setAttribute('aria-label',ui.toggle.title)
  }
  const minutes=Math.floor(hour*60+1e-6)%1440;
  if(ui.minutes===minutes)return;
  ui.minutes=minutes;
  const pad=n=>String(n).padStart(2,'0');
  const text=pad(Math.floor(minutes/60))+':'+pad(minutes%60);
  ui.label.textContent=text;
  ui.range.value=minutes;
  ui.range.setAttribute('aria-valuetext',text)
}
