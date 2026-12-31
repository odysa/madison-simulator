import {beginRideProfile,showRide} from './ride-capture.js';
import {profiles,installWeatherBar} from './climate.js';
import {rideStart,rideFrame} from './ride-preview.js';
import {frameStats,fpsMeter} from './frame-stats.js';
import './style.css';
import './hud.css';
import {installClockHUD} from './clock-hud.js';
import './panels.css';
import './activities.css';
import {activityList} from './activities.js';
import './fishing.css';
import {Fishing} from './fishing.js';
import {decorate,icon,$,all,showPage} from './interface.js';
import {PLACES} from './places.js';
import {dist,closest} from './geo.js';
import {Friends} from './room-ui.js';
import {invitation,invitedPiers} from './room-meet.js';
import {standUp} from './indoor-chair.js';
import {Indoors} from './indoors.js';
import {findSite} from './indoor-sites.js';
import {Counters} from './counters.js';
import {VENUES} from './dining.js';
import {Pocket} from './pocket.js';
import {Runtime} from './runtime.js';
import {Outdoors} from './audio.js';
import {travelSpeed} from './travel-speeds.js';
import {isAfloat} from './sailing-rules.js';
import {SailingPanel} from './sailing-panel.js';
import {Guide} from './guide.js';
import {Atlas} from './atlas.js';
import {resolveDestination} from './destinations.js';
import {enableLook,enablePad,motionKeys} from './player.js';

import {PhotoSession} from './photo-session.js';
const photoSession=new PhotoSession();
const canvas=$('#game'),title=$('#title'),panel=$('#panel'),hud=$('#hud'),loading=$('#loading');
const action=name=>document.querySelector(`#tools [data-do="${name}"]`);
// Keep the label in the loaded game bundle. A cached client must keep
// showing its own build, even after a newer deployment goes live.
const release='v14';
for(const anchor of [$('#play'),hud.querySelector('.location span')]){
  const version=document.createElement('small');
  version.className='build-version';
  version.textContent=release;
  version.setAttribute('aria-hidden','true');
  anchor.append(version)
}
const isTouch=matchMedia('(pointer:coarse)').matches;
const place=id=>PLACES.find(p=>p.id===id);
const prefs='mendota.v1';
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
let stored={};
try{stored=JSON.parse(localStorage.getItem(prefs))||{}}catch{}
const link=new URLSearchParams(location.search);
let preview=link.get('ride')==='alumni'&&!location.hash;
const measuring=preview&&link.get('capture')==='1';
let riding=false,rideTime=0,capture,blocked=0;
const fps=link.get('stats')==='0'?null:fpsMeter(hud);
const stats=!measuring&&link.get('stats')==='1'?frameStats(hud):null;
function endRide(completed=false){
  if(!riding)return;
  if(capture){
    showRide(capture.finish(completed===true?null:'interrupted'));
    capture=null
  }
  riding=false;player.stop();state.speed=0;
  if(rideTime>=15)toast('Ride complete · Free play',2500,'Bike')
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,endRide,true);
const requestedLight=link.get('light');
// Let a visitor sample High from a direct link on one device without
// overwriting the quality they chose for subsequent ordinary visits.
let savedQuality=['auto','0','1','2'].includes(stored.quality)?stored.quality:'2';
const rayChoice=s=>['on','off','auto'].includes(s)?s:null;
let savedRays=rayChoice(stored.rays)||'auto';
// Joining a room can set the scene for this visit. Keep the guest's
// own defaults on autosaves until they make a choice for that field.
const guestDefaults={};
if(invitation(location.hash)){
  if(link.has('start'))guestDefaults.origin=stored.origin;
  if(link.has('mode'))guestDefaults.mode=stored.mode;
  if(link.has('light'))guestDefaults.afternoon=stored.afternoon===true;
  if(link.has('piers'))guestDefaults.summerPiers=stored.summerPiers===true
}
const requestQuality=new Map([['auto','auto'],['performance','0'],['balanced','1'],['high','2']]);
const settings={
  bloom:stored.bloom!==false,
  lampGI:stored.lampGI!==false,
  clock:stored.clock??'fixed',weather:stored.weather??'clear',
  hour:Number.isFinite(stored.hour)&&stored.hour>=0&&stored.hour<24?stored.hour:12,
  clockOffset:Number.isFinite(stored.clockOffset)?stored.clockOffset:0,
  afternoon:requestedLight==='afternoon'||(requestedLight!=='morning'&&stored.afternoon===true),
  summerPiers:invitedPiers(location)??(stored.summerPiers===true),
  reduce:stored.reduce??matchMedia('(prefers-reduced-motion:reduce)').matches,
  rays:rayChoice(link.get('rt'))??savedRays,
  quality:requestQuality.get(link.get('quality'))??savedQuality
};
const requestedWeather=link.get('weather');
if(profiles.some(p=>p.id===requestedWeather)){
  guestDefaults.weather=settings.weather;settings.weather=requestedWeather
}
if(measuring)Object.assign(settings,{clock:'manual',hour:9,weather:'sunny',reduce:false,
  quality:'2',rays:'off',bloom:true,lampGI:true,afternoon:false,summerPiers:false});
const bag=new Pocket(stored.pocket);
let origin=resolveDestination(link.get('start'),VENUES)||resolveDestination(stored.origin,VENUES)||PLACES[0];
const MODES=['walk','bike','recumbent','kayak','sail'];
const isWheeled=m=>m==='bike'||m==='recumbent';
let initialVisit=findSite(link.get('inside'));
let initialCast=!initialVisit&&link.get('fish')==='1';
let initialSeat=!initialVisit&&!initialCast&&origin.id==='terrace'&&link.get('sit')==='1';
const initialMode=initialVisit||initialSeat?'walk':MODES.includes(link.get('mode'))?link.get('mode'):initialCast?'walk':stored.mode;
const state={
  ...origin,speed:0,target:null,afternoon:settings.afternoon,mode:MODES.includes(initialMode)?initialMode:'walk',
  visited:new Set(Array.isArray(stored.visited)?stored.visited.filter(place):[])
};
const audio=new Outdoors(null,stored.sound!==false);
audio.listen();
function persist(changed){
  if(measuring)return;
  if(changed)delete guestDefaults[changed];
  try{
    localStorage.setItem(prefs,JSON.stringify({...settings,rays:savedRays,quality:savedQuality,
      origin:origin.id,mode:state.mode,...guestDefaults,
      sound:audio.enabled,pocket:bag.save(),visited:[...state.visited]}))
  }catch{/* exploration works even with site storage disabled */}
}
let view='title',panelName='',previous='',area=origin.name;
let game,player,atlas,guide,friends,helm,counters,indoors,booting,problem,zoom=1,showed=false,zoomDirty=false;
let lastDraw=0,lastTick=0,lastInfo=0,queued=0,toastTimer,hintTimer,touch=isTouch;
const active=()=>view==='game'||view==='photo';
const flash=$('#toast'),hint=$('#hint');
function toast(text,duration=2450,symbol=''){
  clearTimeout(toastTimer);flash.textContent=text;
  if(symbol)flash.insertAdjacentHTML('afterbegin',icon(symbol,19));
  flash.classList.add('visible');
  toastTimer=setTimeout(()=>flash.classList.remove('visible'),duration)
}
function hintOff(){clearTimeout(hintTimer);hint.classList.remove('visible')}
function activity(){
  cancelGuide();
  if(game)game.handling=.7;
  if(showed)hintOff()
}
function firstWalk(){
  if(showed)return;
  showed=true;
  hint.innerHTML=state.mode==='sail'?
    isTouch?'Set sail · Drag the stick to steer · Swipe to look':
      '<span><kbd>W</kbd> Set sail</span><span><kbd>A</kbd><kbd>D</kbd> Steer</span><span><kbd>C</kbd> View</span>':
    isTouch?'Drag the stick to move · Swipe to look':
    '<span><kbd>WASD</kbd> Move</span><span>'+icon('MousePointer2',16)+' Drag to look</span><span><kbd>H</kbd> Controls</span>';
  hint.classList.add('visible');
  hintTimer=setTimeout(hintOff,7400)
}
function sound(){
  const b=action('sound');b.setAttribute('aria-pressed',String(audio.enabled));
  b.title=audio.enabled?'Mute sound':'Enable sound';b.innerHTML=icon(audio.enabled?'Volume2':'VolumeX');
  panel.querySelector('[data-do="sound"]')?.setAttribute('aria-checked',String(audio.enabled))
}
function mode(to){
  if(game?.interior&&to!=='walk'){
    if(view==='game')toast('Step outside first',2100,'DoorOpen');return
  }
  const prev=state.mode,wheeled=isWheeled(to);
  if(prev!==to){
    if(wheeled&&player&&active()&&!isAfloat(prev)&&!player.makeRoomForCycle(to)){
      toast('Step into a wider space to ride',2400,'Footprints');return
    }
    if(player?.chair)standUp(player);
    game?.fishing?.stow();
    counters?.servings.pack();
    state.mode=to;
    if(player&&active()){
      if(isAfloat(to)||isAfloat(prev)){
        game.optics.temporal.reset();game.optics.rays.reset()
      }
      if(isAfloat(to)){
        cancelGuide();
        if(isAfloat(prev)){player.stop();state.speed=0}
        if(to==='kayak'&&prev==='sail'){player.eye=.86;state.pitch=-5}
        if(player.launchWater())toast(to==='sail'?'Ready to sail · Lake Mendota':'Launched onto Lake Mendota',2600,'Waves');
        if(state.target)atlas.routeTo(state.target,state);
        game.force=true
      }else{
        if(isAfloat(prev)){
          cancelGuide();
          player.landShore();
          if(prev==='sail')state.pitch=Math.max(-16,Math.min(9,state.pitch));
          game.force=true
        }
        const front=player.forward;
        const top=travelSpeed(to,true);
        player.forward=wheeled?Math.max(-top,Math.min(top,front)):Math.min(2.5,Math.max(-1.5,front));
        player.side=0;player.turn=0;player.gait=0;
        if(wheeled)audio.ring();
        if(state.target)atlas.routeTo(state.target,state)
      }
    }
    persist('mode')
  }
  for(const m of MODES)for(const b of all(`[data-do="${m}"]`))b.setAttribute('aria-pressed',String(m===to));
  $('#speed').hidden=to==='walk'||to==='sail';
  hud.classList.toggle('bike',wheeled||isAfloat(to));
  hud.classList.toggle('sail',to==='sail');
  if(to==='sail'&&active())helm?.update();
  hud.classList.toggle('kayak',to==='kayak')
}
function unlock(){if(document.pointerLockElement)document.exitPointerLock?.()}
function stop(){
  game?.snack?.quiet();
  game?.fishing?.suspend();
  cancelGuide();
  player?.stop();state.speed=0;
  unlock();cancelAnimationFrame(queued);queued=0;
  hintOff();flash.classList.remove('visible');
  audio.mode('pause')
}
function screen(to){
  photoSession.reset();
  view=to;title.hidden=to!=='title';hud.hidden=to!=='game';
  $('#photo').hidden=to!=='photo';$('#tools').hidden=to==='photo';
  action('friends').hidden=to!=='game';
  action('options').hidden=to!=='title';action('pause').hidden=to!=='game';
  document.body.classList.toggle('playing',to!=='title');
  if(to==='title'){counters?.servings.pack();game?.fishing?.stow();indoors?.leave();friends?.leave();audio.mode('title');return}
  lastTick=lastDraw=performance.now();lastInfo=0;fps?.(0);stats?.(game,0,lastTick);
  audio.mode('game');
  canvas.focus({preventScroll:true});
  if(to==='game')telemetry(true);
  if(!queued)queued=requestAnimationFrame(update)
}
async function prepare(startsInside=!!initialVisit){
  if(booting)return booting;
  booting=(async()=>{
    try{
      let native;
      const backend=link.get('renderer');
      if(navigator.gpu&&(backend==='native'||backend==='webgpu')){
        try{
          const {openNative}=await import('./native-renderer.js');
          native=await openNative(canvas,!!backend)
        }catch(error){console.warn('WebGPU unavailable',error)}
      }
      try{
        game=await new Runtime(canvas,state,settings,audio,toast,native).prepare(startsInside)
      }catch(error){
        if(!native)throw error;
        console.warn('Native initialization failed',error);
        native.device.destroy();
        if(native.context){native.recover(error);throw error}
        game=await new Runtime(canvas,state,settings,audio,toast).prepare(startsInside)
      }
      installClockHUD(game,hud,persist);
      installWeatherBar(game,hud,persist);
      player=game.player;
      atlas=new Atlas(game.world,{
        destinations:VENUES,onTravel:travel,
        onClose:()=>{if(view==='map')screen('game')},
        onTarget:p=>target(p),
        onPeer:peer=>{atlas.close();popup('friends');friends.meet(peer.id).catch(()=>friends.note('Could not reach this spot.'))}
      });
      friends=game.friends=new Friends({
        game,atlas,read:()=>({player,state,paused:view!=='game',interior:game.interior?.id,
          fishing:game.fishing?.pose?.()}),toast,dismiss,popup,view:()=>view,
        travel:destination=>travel(destination,destination.mode)
      });
      counters=new Counters({game,state,bag,persist,popup,dismiss,atlas,target,toast,
        travel:place=>travel(place,'walk')
      });
      guide=new Guide(player,atlas);
      helm=new SailingPanel({hud,player,guide,game,activity,active,
        focus:()=>canvas.focus({preventScroll:true}),dock:()=>mode('walk')});
      game.fishing=new Fishing(game,{view:()=>view,guide,activity,physics,travel,mode,unlock});
      $('#map-thumb').prepend(atlas.mini);
      indoors=new Indoors({game,hud,state,audio,atlas,friends,counters,guide});
      friends.roomName=id=>findSite(id)?.name;
      friends.enterRoom=(id,peer,others)=>enter(findSite(id),-1,peer,others);
      enableLook(canvas,player,{
        active,photo:()=>zoom,activity,
        moveTo:(x,y)=>{
          if(view==='game'&&!game.fishing.busy)player.moveToPoint(game.camera,x,y);
          else if(view==='photo')setFocus(x/innerWidth,1-y/innerHeight)
        }
      });
      enablePad($('#stick'),player,activity);
      rayOptions();
      if(import.meta.env.DEV)window.tour={game,state,player,atlas,guide,friends,counters,indoors,enter,travel,settings,audio,view:()=>view};
    }catch(err){problem=err;console.error(err)}
  })();
  return booting
}
let sunlightUpdate,lightChange=0;
async function changeSunlight(select){
  const change=++lightChange,enabled=select.value==='afternoon';
  const info=$('#sunlight-status');
  settings.afternoon=enabled;
  if(info)info.textContent='Changing light…';
  select.disabled=true;
  try{
    if(booting){
      await prepare();
      if(problem)throw problem;
      await game.setAfternoon(enabled)
    }
    if(change!==lightChange)return;
    settings.afternoon=state.afternoon=enabled;
    persist('afternoon');
    if(info)info.textContent=''
  }catch(error){
    if(change!==lightChange)return;
    settings.afternoon=state.afternoon=game?.light?.afternoon??false;
    select.value=state.afternoon?'afternoon':'morning';
    if(info)info.textContent='Could not load that sky. Check your connection and try again.';
    console.warn('Lighting change was cancelled.',error)
  }finally{select.disabled=false}
}
async function enter(site,i=-1,peer,others){
  if(!site||view==='loading')return false;
  const starting=view==='title';
  dismiss(true);stop();view='loading';
  loading.querySelector('strong').textContent=site.name;loading.hidden=false;
  loading.style.setProperty('--progress',.23);
  let arrived=false;
  try{
    await frame();
    if(sunlightUpdate)await sunlightUpdate;
    arrived=await indoors.enter(site,i,peer,others,()=>{
      game.apply();
      loading.style.setProperty('--progress',.82);
      game.render(0,{force:true});game.frames?.submit()
    });
    if(!arrived)return false;
    mode('walk');zoom=1;
    loading.style.setProperty('--progress',1);
    await frame();
    return true
  }catch(err){
    console.warn('Indoor visit unavailable',err);
    return false
  }finally{
    loading.hidden=true;loading.style.removeProperty('--progress');
    if(!starting||arrived)screen('game');
    if(!starting&&!arrived)toast(peer?'No clear spot nearby':'Could not open the door. Try again.',3200,'DoorOpen')
  }
}
function doorway(){
  if(view!=='game')return;
  const d=indoors.door();
  if(d?.leave)return travel(indoors.outside(),'walk');
  if(d)return enter(d.site,d.i)
}
async function startActivity(id){
  if(panelName!=='activities'||(view!=='title'&&view!=='pause'))return;
  const action=activityList.find(p=>p.id===id);
  if(!action)return;
  // In play the old room and chair must survive a failed interior load.
  if(view==='pause'&&action.inside)return enter(findSite(action.inside));
  const place=resolveDestination(action.start,VENUES);
  await travel(place,action.mode||'walk',action)
}
async function travel(destination=origin,to,activity){
  if(view==='loading')return;
  const launch=!activity&&view==='title';
  const ride=launch&&preview;
  if(launch&&!ride&&destination.id==='library'&&link.get('view')==='fountain')
    destination={...destination,x:76,z:186,yaw:37,pitch:-4};
  if(ride){
    destination={...destination,...rideStart,name:'Alumni Way'};
    to='recumbent';initialVisit=null;initialSeat=initialCast=false
  }
  const visit=activity?.inside?findSite(activity.inside):launch&&state.mode==='walk'&&initialVisit;
  const seating=activity?.seat||launch&&state.mode==='walk'&&initialSeat;
  const cast=activity?.cast||launch&&initialCast;
  initialSeat=initialCast=false;
  initialVisit=null;
  dismiss(true);stop();audio.init();view='loading';
  loading.querySelector('strong').textContent=destination.name;
  loading.hidden=false;await frame();await frame();
  try{
    await prepare(!!visit);
    if(sunlightUpdate)await sunlightUpdate;
    if(problem)throw problem;
    // If the outdoor textures failed to load, keep the previous room,
    // chair and route intact. The next exit attempt can retry.
    if(!visit&&game.interior&&game.prepareOutside){
      try{await game.prepareOutside()}
      catch(err){
        console.warn('Could not finish loading the outdoor scene.',err);
        screen('game');toast('Could not load the campus. Try stepping outside again.',3500,'DoorOpen');
        return
      }
    }
    indoors.leave();
    if(to)mode(to);
    state.target=null;atlas.routeTo(null,state);zoom=1;
    if(visit){
      // Direct interior links should not start a district build or spend
      // a frame compiling the outdoor scene just to cover it immediately.
      view='title';
      if(await enter(visit)){friends.welcome();return}
      view='loading';loading.hidden=false;
      loading.querySelector('strong').textContent=destination.name
    }
    // A clear aisle behind a green sunburst chair on the lower deck.
    const atLake=seating?{...destination,x:28.79,z:3.62,yaw:346.73,pitch:-14}:destination;
    await game.arrive(atLake,fraction=>{
      loading.style.setProperty('--progress',.12+.84*fraction)
    });
    loading.style.setProperty('--progress',1);
    await frame();
    screen('game');
    if(seating&&indoors.seat)indoors.sit();
    if(ride){
      preview=false;riding=true;rideTime=0;game.time=48;
      if(measuring)capture=beginRideProfile(game,release,link.get('renderer')==='webgl'?'webgl':'webgpu',performance.now())
    }
    else{firstWalk();friends.welcome()}
    if(visit)toast('The room is unavailable. Try the door again.',3200,'DoorOpen');
    if(view==='game'){
      if(cast&&(state.mode==='walk'||state.mode==='kayak'))game.fishing.toggle();
      else if(activity?.counter&&counters.here===destination)counters.show()
    }
  }catch(err){
    if(err!==problem)console.error(err);
    screen('title');popup('error',err.message||String(err))
  }finally{loading.hidden=true;loading.style.removeProperty('--progress')}
}
function openMap(){
  if(view==='map'){atlas.close();return}
  if(view!=='game'&&view!=='pause')return;
  dismiss(true);stop();view='map';
  atlas.open(game.interior?{...state,...indoors.outside()}:state)
}
function assistanceUI(){
  const b=$('[data-do="follow"]');
  const running=!!guide?.active;
  b.setAttribute('aria-pressed',String(running));
  b.title=running?'Take control (G)':'Follow route automatically (G)';
  b.setAttribute('aria-label',b.title);
  b.innerHTML=icon(running?'Pause':'Play',14)+(running?'<span>Stop</span>':'<span>Follow</span>')
}
function cancelGuide(){
  if(!guide?.active)return;
  guide.stop();assistanceUI()
}
function assist(){
  if(!state.target||view!=='game')return;
  game.fishing.stow();
  if(guide.active){cancelGuide();return}
  if(player.chair)standUp(player);
  if(guide.start())toast(isTouch?'Use the stick or touch the view to take control':'Move or drag to take control',2400,'Navigation');
  else toast('Use the map to choose another route');
  assistanceUI()
}
function target(p){
  if(p&&game.interior){
    travel(indoors.outside(),'walk').then(()=>{if(view==='game'&&!game.interior)target(p)});
    return
  }
  cancelGuide();
  state.target=p;
  atlas.routeTo(p,state);
  $('#nav').hidden=!p;
  if(p)toast('Follow the route to '+p.name,3000,'Navigation')
}
function areaName(nearest,distance){
  if(distance<Math.max(39,nearest.radius*1.51))return nearest.name;
  const {x,z}=state,w=game.world;
  if(isAfloat(state.mode)||w.deck(x,z))return 'Lake Mendota';
  let best=24,name='';
  for(const r of w.roadsGrid.get(x,z)){
    if(!r[3]||r[0]===7)continue;
    const d=closest(r[4],x,z).dist-r[1]*.5;
    if(d<best){best=d;name=r[3]}
  }
  if(name)return name;
  if(z<-410)return 'Lakeshore Nature Preserve';
  if(x<-1690)return 'West Campus';
  if(z<0)return 'Lakeshore';
  if(x>-340&&x<-92&&z>70&&z<310)return 'Bascom Hill';
  return 'Madison, Wisconsin'
}
function telemetry(start=false){
  game.fishing.refresh(start);
  const {x,z,visited}=state;
  let nearest=null,best=Infinity;
  if(!game.interior)for(const p of PLACES){
    const d=dist(x,z,p.x,p.z);
    if(d<best){nearest=p;best=d}
    if(d<=p.radius&&(!visited.has(p.id)||state.target===p)&&!(guide.active&&state.target===p)){
      const first=!visited.has(p.id);
      visited.add(p.id);bag.discover(p.id);persist();
      if(!start){
        if(first&&visited.size===PLACES.length)toast('All '+visited.size+' landmarks explored!',5400,'Trophy');
        else toast((first?'Discovered · ':'Arrived · ')+p.name,3500,first?p.icon:'Check')
      }
      if(state.target===p&&!isAfloat(state.mode))target(null)
    }
  }
  counters?.update();
  const room=indoors.update();
  const name=counters?.near?.name||room||(player.chair?'Memorial Union Terrace':areaName(nearest,best));
  if(area!==name||start){area=name;$('#area').textContent=name}
  $('#visited').textContent=room?'Campus map':visited.size+' / '+PLACES.length+' visited';
  const bearing=state.mode==='sail'?player.sail.viewYaw:state.yaw;
  $('#ribbon').style.transform='translateX('+(-2.4*bearing)+'px)';
  $('#speed b').textContent=(state.speed*2.23694).toFixed(state.speed<4?1:0);
  if(state.mode==='sail')helm.update();
  let nav=room?null:atlas.draw(state);
  if(nav?.landfall&&!guide.active){
    target(null);nav=null;
    toast(state.mode==='sail'?'Reached the landing · Dock to step ashore':'Reached the shore · Switch to Walk or Bike to continue',3700,'Waves')
  }else if(nav?.arrived&&!guide.active){
    const p=state.target;
    target(null);nav=null;
    toast('Arrived · '+p.name,3500,'Check')
  }
  $('#nav').hidden=!nav;
  if(nav){
    $('#turn').style.transform='rotate('+(nav.bearing-bearing)+'deg)';
    $('#nav-info').textContent=(nav.water?'Shore near ':'')+state.target.name+' · '+(nav.distance>1000?(nav.distance/1000).toFixed(1)+' km':Math.ceil(nav.distance)+' m')
  }
  audio.update(state,player.sail)
}
function physics(now){
  if(!active())return;
  // Keep the angler at the original bank or kayak while framing a catch.
  // Turning the camera still works. Walking away would discard the catch.
  if(view==='photo'&&game.fishing.line.phase==='landed'){lastTick=now;return}
  if(view==='photo'&&state.mode==='sail'&&!player.keys.size&&!player.goal){lastTick=now;return}
  const dt=Math.min(.38,(now-lastTick)/1000);
  if(dt>.0003){
    if(riding&&view==='game'){
      rideTime=capture?capture.seconds(now):rideTime+dt;
      if(!rideFrame(player,rideTime)&&!capture)endRide()
    }else if(view==='game'&&game.fishing.busy)game.fishing.tick(dt);
    else if(guide.active){
      guide.tick(dt);
      if(!guide.active){
        assistanceUI();
        if(guide.reason==='blocked')toast('Path obstructed · continue manually');
      }
    }else player.tick(dt);
    lastTick=now
  }
}
function update(){
  queued=0;
  if(!active()||document.hidden)return;
  const now=performance.now(),ms=now-lastDraw;
  physics(now);
  if(now-lastInfo>65){
    if(view==='game')telemetry();else audio.update(state,player.sail);
    lastInfo=now
  }
  // Environment and reflection changes must be visible on the first frame
  // on resume, even if the idle renderer is currently throttled.
  const still=game.software&&view==='game'&&!game.force&&!game.snack?.busy&&!zoomDirty&&game.handling<=0&&!player.keys.size&&!player.goal&&player.speed<.02;
  if(game.frames&&!game.frames.ready(now,still)){
    if(capture)blocked++;
    queued=requestAnimationFrame(update);
    return
  }
  if(view==='photo'){
    const rayChanged=photoSession.field!==game.rays.generation;
    const pose=state.mode==='sail'?{...state,yaw:state.yaw+player.sail.look}:state;
    const mode=photoSession.next(now,pose,player.eye,game.force||zoomDirty||rayChanged,game.software);
    photoSession.field=game.rays.generation;
    if(mode){
      lastDraw=now;zoomDirty=false;
      game.render(0,{...mode,zoom});
      game.frames?.submit(now)
    }
  }else if(game.force||zoomDirty||ms>=(still?136:9)){
    lastDraw=now;zoomDirty=false;
    const started=capture?performance.now():0;
    game.render(Math.min(ms*.001,.48));
    if(capture){
      capture.draw(now,performance.now()-started,blocked);blocked=0;
      if(rideTime>=15)endRide(true)
    }
    fps?.(ms);stats?.(game,ms,now);
    game.frames?.submit(now);
    atlas.projectLabels(game.camera,state,!game.interior)
  }
  queued=requestAnimationFrame(update)
}
// Show the effective automatic mode once the context has identified
// the device. A broken worker must never be presented as active.
function rayOptions(){
  const select=panel.querySelector('#rays');
  if(!select||!game?.rays)return;
  const {automatic,failed}=game.rays;
  select.querySelector('[value=auto]').textContent='Auto · '+(automatic&&!failed?'On':'Off');
  if(failed){
    select.value='off';
    select.disabled=true;
    select.querySelector('[value=off]').textContent='Unavailable'
  }
}
function popup(name,error){
  previous=panelName==='pause'&&name!=='pause'?'pause':'';
  if(view==='game'){view='pause';stop()}
  panelName=name;
  showPage(name,{origin,settings,audio,touch,area,error},!!previous);
  if(name==='friends')friends?.mount();
  if(name==='options')rayOptions()
}
function dismiss(silent=false,back=false){
  if(!panelName)return;
  if(previous&&back){popup(previous);return}
  if(panelName==='friends')friends?.clearInvite();
  panelName=previous='';panel.close();
  if(view==='pause'&&!silent)screen('game')
}
function photo(){
  if(!active())return;
  game.fishing.suspend();game.snack?.quiet();
  cancelGuide();player.stop();unlock();hintOff();flash.classList.remove('visible');
  const show=view==='game'&&game.fishing.line.phase==='landed';
  $('#net-button').hidden=!show;
  $('#net-button').setAttribute('aria-pressed',String(show));
  game.fishing.photoCatch=show;
  setZoom(1);setFocus();screen(view==='photo'?'game':'photo')
}
function setFocus(x,y){
  const on=x!==undefined&&y!==undefined;
  const mark=$('#focus-marker'),button=$('#focus-button');
  button.setAttribute('aria-pressed',String(on));
  button.querySelector('span').textContent=on?'ƒ/1.8':'Focus';
  mark.hidden=!on;
  if(on){
    mark.style.left=x*100+'%';mark.style.top=(1-y)*100+'%';
    if(!settings.reduce)mark.animate?.([{scale:'1.27',opacity:.4},{scale:'1',opacity:1}],{duration:212,easing:'ease-out'})
  }
  game.focus=on?{x,y}:null;
  zoomDirty=true
}
function changeFocus(){
  if(view!=='photo')return;
  if(game.focus)setFocus();
  else setFocus(.5,.5);
  toast(game.focus?(isTouch?'Tap a subject to focus':'Click a subject to focus'):'Full depth of field',1800,'Aperture')
}
function setZoom(value){
  zoomDirty=zoomDirty||zoom!==Number(value);
  zoom=Math.max(1,Math.min(Number($('#zoom').max),Number(value)));
  if(state.mode==='sail')player.sail.lens(zoom);
  $('#zoom').value=zoom;$('#camera-bar output').textContent=zoom.toFixed(1)+'×'
}
async function save(){
  if(view!=='photo'||save.busy)return;
  save.busy=true;
  try{
    if(game.rays.enabled)await game.rays.ready();
    if(view!=='photo')return;
    const line=game.fishing.line;
    const subject=game.fishing.photoCatch&&line.phase==='landed'?
      line.fish.species.name+'-'+line.fish.mm+'mm':area;
    game.render(0,{photo:true,save:true,zoom});
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('Capture unavailable');
    const a=document.createElement('a');
    const url=URL.createObjectURL(blob);
    a.href=url;a.download='Madverse-'+subject.replace(/[^a-z0-9]+/gi,'-')+'-'+new Date().toISOString().slice(11,19).replaceAll(':','')+'.png';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Photo captured',2100,'Camera')
  }catch{toast('This browser could not save the photo.')}
  finally{save.busy=false;photoSession.reset()}
}
function fullIcon(){
  const b=action('full');
  b.hidden=!document.fullscreenEnabled;
  b.title=document.fullscreenElement?'Exit fullscreen (F)':'Fullscreen (F)';
  b.innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize')
}
async function full(){
  if(!document.fullscreenEnabled)return;
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{toast('Fullscreen is unavailable in this window')}
}


function dispatch(what){
  if(view==='loading')return;
  if(what!=='sound'&&audio.enabled&&!audio.ctx)audio.init();
  switch(what){
    case 'play':travel();break;
    case 'door':doorway();break;
    case 'taste':if(view==='game')counters.servings.taste();break;
    case 'pack':if(view==='game')counters.servings.pack();break;
    case 'sit':if(view==='game')indoors.sit();break;
    case 'friends':if(friends&&(view==='game'||view==='pause'))popup('friends');break;
    case 'wave':friends?.wave();break;
    case 'market':if(counters&&(view==='game'||view==='pause'))counters.show();break;
    case 'home':dismiss(true);stop();screen('title');break;
    case 'help':case 'activities':case 'locations':case 'about':case 'options':case 'pause':popup(what);break;
    case 'touch':case 'keyboard':
      touch=what==='touch';showPage('help',{touch},!!previous);break;
    case 'piers':
      settings.summerPiers=!settings.summerPiers;
      panel.querySelector('[data-do="piers"]').setAttribute('aria-checked',String(settings.summerPiers));
      if(game?.ready){
        cancelGuide();
        game.setPiers(settings.summerPiers);atlas.updateDocks();
        if(state.target)atlas.routeTo(state.target,state)
      }
      persist('summerPiers');break;
    case 'bloom':
      settings.bloom=!settings.bloom;
      panel.querySelector('[data-do="bloom"]').setAttribute('aria-checked',String(settings.bloom));
      persist();break;
    case 'lampGI':
      settings.lampGI=!settings.lampGI;
      panel.querySelector('[data-do="lampGI"]').setAttribute('aria-checked',String(settings.lampGI));
      persist();break;
    case 'motion':
      settings.reduce=!settings.reduce;
      panel.querySelector('[data-do="motion"]').setAttribute('aria-checked',String(settings.reduce));
      document.body.classList.toggle('still',settings.reduce);persist();break;
    case 'dismiss':case 'resume':dismiss();break;
    case 'close':dismiss(false,true);break;
    case 'sound':audio.toggle();sound();persist();break;
    case 'full':full();break;
    case 'walk':case 'bike':case 'recumbent':case 'kayak':case 'sail':mode(what);break;
    case 'map':openMap();break;
    case 'photo':photo();break;
    case 'net':
      if(view==='photo'&&!$('#net-button').hidden){
        game.fishing.photoCatch=!game.fishing.photoCatch;
        $('#net-button').setAttribute('aria-pressed',String(game.fishing.photoCatch));
        game.force=true
      }
      break;
    case 'focus':changeFocus();break;
    case 'save':save();break;
    case 'bell':audio.ring();break;
    case 'follow':assist();break;
    case 'clear':target(null);break;
    case 'reload':location.reload();break
  }
  if(active()&&document.activeElement instanceof HTMLButtonElement)canvas.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.dataset.do)dispatch(b.dataset.do);
  if(b?.dataset.outing)startActivity(b.dataset.outing);
  if(b?.dataset.start){
    initialVisit=null;
    initialCast=false;initialSeat=false;
    origin=place(b.dataset.start);$('#origin').textContent=origin.name;
    persist('origin');dismiss()
  }
});
panel.addEventListener('click',e=>{
  if(e.target===panel){
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()
  }
});
panel.addEventListener('cancel',e=>{e.preventDefault();dismiss(false,true)});
panel.addEventListener('change',e=>{
  if(['clock','weather'].includes(e.target.id)){
    if(e.target.id==='clock'&&e.target.value==='cycle')settings.clockOffset=0;
    settings[e.target.id]=e.target.value;
    if(e.target.id==='weather')game?.syncWeather?.();
    if(game)game.force=true;
    persist(e.target.id)
  }
  if(e.target.id==='sunlight')sunlightUpdate=changeSunlight(e.target);
  if(e.target.id==='rays'){
    settings.rays=savedRays=e.target.value;persist();game?.apply()
  }
  if(e.target.id==='quality'){
    settings.quality=savedQuality=e.target.value;persist();game?.apply();rayOptions()
  }
});
$('#zoom').addEventListener('input',e=>setZoom(e.target.value));
canvas.addEventListener('wheel',e=>{
  if(view==='photo'){e.preventDefault();setZoom(zoom*Math.exp(-.00152*e.deltaY))}
},{passive:false});
document.addEventListener('fullscreenchange',fullIcon);
window.addEventListener('keydown',e=>{
  const key=e.code;
  if(e.ctrlKey||e.metaKey||e.altKey||view==='loading'||e.defaultPrevented)return;
  if(panelName){
    if((key==='KeyO'||key==='KeyI')&&panelName==='market'&&!e.repeat)dismiss(false,true);
    if(key==='KeyV'&&panelName==='friends'&&!e.repeat&&!(e.target instanceof HTMLInputElement))dismiss(false,true);
    if((key==='KeyH'||e.key==='?')&&panelName==='help'&&!e.repeat)dismiss(false,true);
    return
  }
  if(view==='map'){
    if(key==='Escape'||key==='KeyM'){e.preventDefault();atlas.close()}
    return
  }
  if(e.target instanceof HTMLInputElement&&key!=='Escape'&&key!=='KeyP'&&key!=='Enter')return;
  if(game?.fishing?.key(e))return;
  if((key==='Enter'||key==='Space')&&e.target.closest('button,a[href]'))return;
  if(view==='game'&&counters.servings.key&&(key==='Space'||key==='KeyK')){
    e.preventDefault();
    if(!e.repeat)dispatch(key==='Space'?'taste':'pack');
    return
  }
  const sailing=active()&&state.mode==='sail';
  if(active()&&(motionKeys.has(key)||sailing&&(key==='KeyZ'||key==='KeyX'))){
    e.preventDefault();
    if(!e.repeat){physics(performance.now());player.keys.add(key);activity()}
    return
  }
  if(e.repeat)return;
  if(sailing&&(view==='game'||key==='KeyC')&&helm.key(key)){e.preventDefault();return}
  if(key==='KeyF')return dispatch('full');
  if(key==='Escape'){
    e.preventDefault();
    if(document.pointerLockElement){unlock();return}
    if(view==='photo')photo();else if(view==='game')popup('pause');return
  }
  if(key==='KeyP'&&active())return photo();
  if(view==='photo'){if(key==='Enter')save();if(key==='KeyL')changeFocus();if(key==='KeyN')dispatch('net');return}
  if(key==='KeyH'||e.key==='?')return popup('help');
  if(key==='Digit1'||key==='Digit2'||key==='Digit3'||key==='Digit4'||key==='Digit5'||key==='KeyB'){
    hintOff();
    if(key==='Digit1')mode('walk');
    else if(key==='Digit2')mode('bike');
    else if(key==='Digit3')mode('recumbent');
    else if(key==='Digit4')mode('kayak');
    else if(key==='Digit5')mode('sail');
    else mode(MODES[(MODES.indexOf(state.mode)+1)%MODES.length]);
    return
  }
  if(view==='title'){
    if(['Enter','KeyW','Space','ArrowUp'].includes(key)){e.preventDefault();travel()}
  }else if(view==='game'){
    if(key==='Enter'){e.preventDefault();doorway()}
    if(key==='KeyO')dispatch('market');
    if(key==='KeyX'&&!e.repeat)dispatch('sit');
    if(key==='KeyI')counters.show(counters.here,true);
    if(key==='KeyV')dispatch('friends');
    if(key==='KeyY')dispatch('wave');
    if(key==='KeyG')assist();
    if(key==='KeyM')openMap();
    if(key==='KeyR'&&isWheeled(state.mode))audio.ring()
  }
});
window.addEventListener('keyup',e=>{
  game?.fishing?.keyUp(e);
  if(player?.keys.has(e.code)){physics(performance.now());player.keys.delete(e.code)}
});
window.addEventListener('blur',()=>{cancelGuide();player?.stop()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&capture)endRide();
  player?.stop();lastTick=lastDraw=performance.now();
  photoSession.reset();
  if(!document.hidden&&active()&&!queued)queued=requestAnimationFrame(update)
});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();stop();screen('title');
  popup('error','The graphics context was lost. Reload to continue with your saved discoveries.')
});

decorate();
$('#origin').textContent=origin.name;mode(state.mode);sound();fullIcon();
document.body.classList.toggle('still',settings.reduce);
if('requestIdleCallback' in window)requestIdleCallback(()=>prepare(),{timeout:1800});
else setTimeout(prepare,480);
