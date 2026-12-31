import {profiles,weatherPosition} from './climate.js';
import {
  createElement,Footprints,Bike,ChevronDown,ArrowRight,MapPin,Gamepad2,Info,
  Volume2,VolumeX,Maximize,Minimize,Settings,Sun,Check,ArrowUp,X,Map,Keyboard,
  Camera,BellRing,Pause,ZoomIn,Play,House,ChevronRight,ChevronLeft,Armchair,
  Landmark,Trees,Sailboat,Castle,BookOpen,FlaskConical,Bell,Telescope,Flower2,
  Waves,TreePine,Coffee,Trophy,BusFront,MousePointer2,RotateCcw,Compass,Navigation,
  Smartphone,SlidersHorizontal,CircleHelp,Leaf,Aperture,Kayak,GitPullRequest,ArrowUpRight,
  DoorOpen,ShoppingBag,Utensils,Wallet,Plus,Minus,UsersRound,Copy,Link2,Bird,LogOut,Hand
} from 'lucide';
import {RecumbentIcon} from './ride-icons.js';
import {activityPanel,loadActivityPictures} from './activities.js';
import {PLACES} from './places.js';

const icons={Footprints,Bike,ChevronDown,ArrowRight,MapPin,Gamepad2,Info,
  Volume2,VolumeX,Maximize,Minimize,Settings,Sun,Check,ArrowUp,X,Map,Keyboard,
  Camera,BellRing,Pause,ZoomIn,Play,House,ChevronRight,ChevronLeft,Armchair,
  Landmark,Trees,Sailboat,Castle,BookOpen,FlaskConical,Bell,Telescope,Flower2,
  Waves,TreePine,Coffee,Trophy,BusFront,MousePointer2,RotateCcw,Compass,Navigation,
  Smartphone,SlidersHorizontal,CircleHelp,Leaf,Aperture,Kayak,GitPullRequest,ArrowUpRight,
  DoorOpen,ShoppingBag,Utensils,Wallet,Plus,Minus,UsersRound,Copy,Link2,Bird,LogOut,Hand,RecumbentIcon};
export const $=sel=>document.querySelector(sel),all=sel=>Array.from(document.querySelectorAll(sel));
export function icon(name,size=20,width=1.875){
  return createElement(icons[name],{width:size,height:size,'stroke-width':width,'aria-hidden':'true'}).outerHTML
}
const leaf=`<svg viewBox="0 0 100 108" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="gold" x1=".42" x2=".85" y1="1" y2=".17"><stop stop-color="#d9510c"/><stop offset=".5" stop-color="#ff9418"/><stop offset="1" stop-color="#ffce58"/></linearGradient></defs>
  <path fill="url(#gold)" d="M48 89 39 86 23 89 27 80 15 76 21 73 2 61 10 60 7 50 18 53 16 44 25 50 28 44 36 56 38 53 28 32 35 34 30 17 40 22 41 13 45 16 50 0 54 14 60 8 60 23 72 16 66 35 73 33 63 55 67 55 76 42 78 49 88 42 87 51 97 48 93 60 100 59 80 72 87 75 75 80 78 89 62 86 53 89 53 93 50 100 43 107 40 105 47 97Z"/>
  <path fill="#ffcd50" opacity=".7" d="M49 89 49 72 17 56 49 70 43 54 37 39 49 60 50 11 51 61 65 32 52 67 86 55 52 70 51 88Z"/>
</svg>`;
export function decorate(){
  for(const item of all('[data-icon]'))item.outerHTML=icon(item.dataset.icon);
  $('.maple').innerHTML=leaf;
  const compass=['N','NE','E','SE','S','SW','W','NW'];
  $('#ribbon').innerHTML=Array.from({length:61},(_,i)=>{
    const k=i-12,word=(k%6===0)?compass[((k/6)+8)%8]:'';
    return `<span style="left:${k*18}px" class="${word?'heading':k%3===0?'major':''}">${word}</span>`
  }).join('')
}

const key=(...keys)=>keys.map(k=>`<kbd>${k}</kbd>`).join('');
const line=(label,text)=>`<div><span>${label}</span><div>${text}</div></div>`;
function sailingHelp(touch){
  const keys=touch?`
    ${line('Start or stop','Tap Set sail or Stop')}
    ${line('Steer','Drag the stick left or right')}
    ${line('Change tack','Tap Tack')}
    ${line('Trim the sail','Slide the sheet control')}
    ${line('Restore automatic trim','Tap Auto')}
    ${line('Change camera','Tap View')}`:`
    ${line('Set sail / stop',key('W')+' / '+key('S','Space'))}
    ${line('Turn the boat',key('A','D')+' or '+key('Q','E'))}
    ${line('Tack through the wind',key('T'))}
    ${line('Sheet in / ease out',key('Z')+' / '+key('X'))}
    ${line('Restore automatic trim',key('R'))}
    ${line('Lean out to balance','Hold '+key('Shift'))}
    ${line('Helm / chase view',key('C'))}`;
  return `<details class="sailing-help" ${$('#hud')?.classList.contains('sail')?'open':''}>
    <summary>Sailing on Lake Mendota</summary>
    <p>The boat keeps sailing after you let go. The gold arrow points into the wind. Keep the bow outside the red sector or tack to sail upwind.</p>
    <div class="control-list">${keys}</div>
    <p class="note">Auto sets the sail angle. For manual trim, aim for the white marker. Tap the lake to steer to a point, or drag to look around. For a close-up, use View, zoom in with Photo and drag to frame your shot.</p>
    <p class="note">In shallow water the centerboard lifts and the boat slows. The depth reading is an estimate based on a 1981 chart. Dock appears near a safe landing.</p>
  </details>`
}
function controls(touch){
  const content=touch?`
    ${line('Move or steer','Drag the left stick')}
    ${line('Look around','Swipe the view')}
    ${line('Move to a point','Tap the ground')}
    ${line('Go faster','Drag past the stick')}
    ${line('Change mode','Tap a travel icon')}
    ${line('Find a landmark','Tap the minimap')}
    ${line('Invite friends','Tap the two people')}
    ${line('Enter or leave','Tap the door prompt')}
    ${line('Sit or stand','Tap the chair prompt')}
    ${line('Food & shops','Tap a counter or pause')}
    ${line('Eat or drink','Bag · Hold · Eat or Drink')}
    ${line('Fish / change lure','Tap Fish, then the lure')}
    ${line('Cast / reel','Hold Cast, release, then hold Reel')}
    ${line('Save a photo','Tap the camera')}
    ${line('Focus a photo','Tap the subject')}
    ${line('Pause or adjust settings','Tap pause')}`:`
    ${line('Move',key('W','A','S','D')+' or '+key('↑','←','↓','→'))}
    ${line('Look around','Drag the view or '+key('Q','E'))}
    ${line('Look up or down',key('PgUp','PgDn'))}
    ${line('Walk or ride to a point','Click the ground')}
    ${line('Free look','Double-click · Esc to release')}
    ${line('Move faster','Hold '+key('Shift'))}
    ${line('Switch travel mode',key('1','2','3','4','5')+' or '+key('B'))}
    ${line('Brake / bike bell',key('Space')+' / '+key('R'))}
    ${line('Map / photo',key('M')+' / '+key('P'))}
    ${line('Friends / wave',key('V')+' / '+key('Y'))}
    ${line('Enter or leave a building',key('Enter'))}
    ${line('Sit down or stand up',key('X'))}
    ${line('Food & shops / bag',key('O')+' / '+key('I'))}
    ${line('Bite or sip / put away',key('Space')+' / '+key('K'))}
    ${line('Fish / tackle box',key('J')+' / '+key('L'))}
    ${line('Cast, reel or strike',key('Space'))}
    ${line('Focus / save a photo',key('L')+' / '+key('Enter'))}
    ${line('Pause / controls',key('Esc')+' / '+key('H'))}`;
  return `<div class="tabs" role="group" aria-label="Input method">
    <button data-do="keyboard" aria-pressed="${!touch}">${icon('Keyboard')}Keyboard</button>
    <button data-do="touch" aria-pressed="${touch}">${icon('Smartphone',18)}Touch</button>
  </div>${sailingHelp(touch)}<div class="control-list">${content}</div>
  <p class="note">Visit all ${PLACES.length} landmarks at your own pace. Set a route on the map, then choose Follow to travel automatically. Your discoveries are saved in this browser.</p>`
}
function optionRow(name,sub,action,enabled){
  return `<button class="option" data-do="${action}" role="switch" aria-checked="${enabled}"><span>${name}<small>${sub}</small></span><i></i></button>`
}
function pauseRow(name,action,image){
  return `<button class="pause-item" data-do="${action}">${icon(image)}${name}${icon('ChevronRight',17)}</button>`
}
export function page(key,{origin,settings,audio,touch,area}){
  switch(key){
    case 'market':return ['Food & shops','<section id="market"></section>'];
    case 'friends':return ['Friends','<section id="friends"></section>'];
    case 'activities':return ['Activities',activityPanel()];
    case 'locations':return ['Starting point',`<div class="choices">${PLACES.map(p=>`
      <button data-start="${p.id}" aria-pressed="${p===origin}"><i>${icon(p.icon,21)}</i>${p.name}${p===origin?icon('Check',18,2.5):''}</button>`).join('')}</div>`];
    case 'help':return ['Controls',controls(touch)];
    case 'options':return ['Settings',`
      <label class="quality">Graphics
        <select aria-label="Graphics quality" id="quality">${['Auto','Performance','Balanced','High'].map((q,i)=>{
          const v=i===0?'auto':String(i-1);
          return `<option value="${v}" ${settings.quality===v?'selected':''}>${q}</option>`
        }).join('')}</select>
      </label>
      <label class="quality">Ray tracing
        <select aria-label="Ray tracing" id="rays">
          <option value="auto" ${settings.rays==='auto'?'selected':''}>Auto</option>
          <option value="on" ${settings.rays==='on'?'selected':''}>On</option>
          <option value="off" ${settings.rays==='off'?'selected':''}>Off</option>
        </select>
      </label>
      <label class="quality">Base sunlight
        <select aria-label="Sunlight" id="sunlight">
          <option value="morning" ${settings.afternoon?'':'selected'}>Morning</option>
          <option value="afternoon" ${settings.afternoon?'selected':''}>Late afternoon</option>
        </select>
      </label>
      <label class="quality">Outdoor time
        <select id="clock">
          <option value="fixed">Fixed daylight</option>
          <option value="manual" ${settings.clock==='manual'?'selected':''}>Manual · HUD slider</option>
          <option value="night" ${settings.clock==='night'?'selected':''}>Night</option>
          <option value="cycle" ${settings.clock==='cycle'?'selected':''}>Day / night · 20 min</option>
        </select>
      </label>
      <label class="quality">Weather
        <select id="weather">
          ${profiles.map((p,i)=>`<option value="${p.id}" ${settings.weather!=='variable'&&Math.round(weatherPosition(settings.weather))===i?'selected':''}>${p.label}</option>`).join('')}
          <option value="variable" ${settings.weather==='variable'?'selected':''}>Changing mist</option>
        </select>
      </label>
      <small id="sunlight-status" role="status"></small>
      ${optionRow('Bloom','Soft glow around outdoor highlights','bloom',settings.bloom)}
      ${optionRow('Lamp bounce','Indirect light from outdoor lamps at night','lampGI',settings.lampGI)}
      ${optionRow('Sound','Lake, birds, footsteps and bike','sound',audio.enabled)}
      ${optionRow('Summer piers','Add the swim platform and seasonal boat slips','piers',settings.summerPiers)}
      ${optionRow('Reduce motion','Steady camera and no falling leaves','motion',settings.reduce)}
      <button class="primary" data-do="close">Done</button>`];
    case 'pause':return ['Paused',`<p class="pauseloc">${icon('MapPin',17)}<span></span></p>
      <button class="primary" data-do="resume">${icon('Play',18)}Resume</button>
      ${pauseRow('Activities','activities','Compass')}
      ${pauseRow('Campus map','map','Map')}
      ${pauseRow('Food, shops & bag','market','ShoppingBag')}
      ${pauseRow('Friends','friends','UsersRound')}
      ${pauseRow('Controls','help','Gamepad2')}
      ${pauseRow('Settings','options','Settings')}
      ${pauseRow('About','about','Info')}
      ${pauseRow('Back to title','home','House')}`];
    case 'about':return ['Madverse',`<div class="about">
      <p>Madverse takes its name from Madison and metaverse. It’s a shared campus you can visit with friends, wherever you live now. <a target="_blank" rel="noopener noreferrer" href="https://odysa.github.io/madison-simulator/watch/">Watch 30 seconds of gameplay</a>.</p>
      <p>Remember a shortcut to class or a favorite seat by the lake? <a target="_blank" rel="noopener noreferrer" href="https://github.com/odysa/madison-simulator/issues/new?template=campus-detail.yaml">Share a campus detail</a> or <a target="_blank" rel="noopener noreferrer" href="https://github.com/odysa/madison-simulator">contribute on GitHub</a>.</p>
      <p>The outdoor world uses mapped streets, paths, shorelines and building footprints, together with elevation and tree data. Architecture, vegetation, people and weather are artistic reconstructions. The title image is an illustration.</p>
      <p class="note">An independent game, unaffiliated with the University of Wisconsin–Madison. Routes are for play only.</p>
      <div class="sources">Map data © <a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a target="_blank" rel="noopener noreferrer" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a><br>
      Elevation and lidar from USGS 3DEP · Materials from <a target="_blank" rel="noopener noreferrer" href="https://polyhaven.com/">Poly Haven</a> · Made with Three.js</div>
      </div>`];
    case 'error':return ['Couldn’t load campus',`<p class="problem"></p><button class="primary" data-do="reload">${icon('RotateCcw')}Try again</button>`];
  }
}
export function showPage(name,context,back=false){
  const panel=$('#panel'),[title,body]=page(name,context);
  panel.dataset.name=name;
  panel.innerHTML=`<div class="panel-inner"><header>${back?`<button class="panel-back" data-do="close" aria-label="Back">${icon('ChevronLeft')}</button>`:''}
    <h2 id="panel-title">${title}</h2>
    <button class="panel-x" data-do="dismiss" aria-label="Close">${icon('X')}</button>
    </header>${body}</div>`;
  if(name==='activities')loadActivityPictures(panel);
  if(name==='about'){
    const row=panel.querySelector('.sources');
    row.append(document.createElement('br'));
    const files=[['Credits & licenses','credits.txt'],['Campus data','world/campus.gz'],
      ['Height grid','world/height.gz'],['Horizon','world/backdrop.gz'],
      ['Shore trees','world/groves.gz'],['N Henry Street','world/henry.gz'],
      ['Morning light','world/light.gz'],['Afternoon light','world/afternoon.gz']];
    for(const [label,path] of files){
      if(path!=='credits.txt')row.append(' · ');
      const a=document.createElement('a');
      a.href=globalThis.MENDOTA_FILES?.[path]||'./'+path;
      a.download=path.split('/').at(-1);
      a.textContent=label;row.append(a)
    }
  }
  if(name==='pause')$('.pauseloc span').textContent=context.area;
  if(name==='error')$('.problem').textContent=context.error;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  const focus=panel.querySelector('[aria-pressed=true],.primary,.panel-x');
  focus?.focus({preventScroll:true})
}

