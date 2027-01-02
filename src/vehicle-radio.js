import {icon} from './interface.js';
import {radioRangeFor,radioMix} from './voice-spatial.js';
import './vehicle-radio.css';

// One fictional station shares a private queue across all three vehicles.
const station='Lake Drive',frequency='88.7 FM';
const titleOf=name=>name.replace(/\.[^.]+$/,'')||name;

function tuner(){
  return `<div class="radio-header">
      ${icon('Radio',17)}<strong>Madison radio</strong>
      <button id="radio-power" title="Radio power" aria-label="Radio power">${icon('Power',18)}</button>
      <button id="radio-close" aria-label="Close radio" title="Close (8)">${icon('X',19)}</button>
    </div>
    <div class="radio-display">
      <svg class="radio-cover" aria-hidden="true" viewBox="0 0 64 64">
        <rect width="64" height="64" fill="currentColor"/>
        <g fill="#162c29">
          <circle cx="43" cy="24" r="12" fill="#fff1b8"/>
          <path d="M0 38l15-3 10 4 28-6 11 2v29H0zM9 36l7-15 7 15zM4 36l5-10 6 10z"/>
          <path stroke="currentColor" stroke-width="2" d="M0 43h34m4 0h12m-31 5h45M3 53h25m5 0h12m-21 5h34"/>
        </g>
      </svg>
      <div class="radio-info" aria-live="polite">
        <div id="radio-status"></div><strong id="radio-name"></strong><div id="radio-title" dir="auto"></div>
      </div>
    </div>
    <ol id="radio-tracks" aria-label="Station playlist" hidden></ol>
    <div class="radio-transport">
      <button id="radio-back" aria-label="Previous song" title="Previous song">${icon('SkipBack',18)}</button>
      <button id="radio-next" aria-label="Next song" title="Next song">${icon('SkipForward',18)}</button>
      ${icon('Volume2',17)}
      <input type="range" id="radio-volume" min="0" max="100" value="50" aria-label="Music volume">
    </div>
    <div class="radio-library">
      <button id="radio-add" title="Choose files or drop them on the tuner">${icon('Plus',16)}Add music</button>
      <button id="radio-clear" title="Clear playlist" hidden>Clear</button>
      <button id="radio-broadcast" aria-pressed="false" title="Broadcast radio music to nearby players">Private</button>
      <button id="radio-queue" aria-controls="radio-tracks" aria-expanded="false" hidden>Queue</button>
    </div>
    <input id="radio-files" type="file" multiple accept=".mp3,.m4a,.ogg,.wav,.flac" hidden>
    <audio id="radio-audio" preload="none" hidden></audio>`
}

export class VehicleRadio{
  constructor(hud,sound,canvas,onOpen,onBroadcastChange){
    this.sound=sound;
    this.onOpen=onOpen;
    this.onBroadcastChange=onBroadcastChange;
    // Private offline copies can include audio. Defer playback until requested.
    this.tracks=(globalThis.MENDOTA_RADIO||[]).filter(t=>t.src.startsWith('data:audio/'));
    this.index=0;
    this.on=false;
    this.broadcast=false;
    this.paAvailable=false;
    this.paMicPriority=false;
    this.parkedSupported='none';
    this.viewHidden=false;
    this.vehicleMode='';
    this.inVehicle=false;
    this.parked=null;
    const button=this.button=document.createElement('button');
    button.id='radio-button';button.className='glass';button.hidden=true;
    button.setAttribute('aria-label','Vehicle radio');
    button.setAttribute('aria-keyshortcuts','8');
    button.setAttribute('aria-controls','radio-panel');
    button.setAttribute('aria-expanded','false');
    button.innerHTML=icon('Radio',19)+'<span>Radio</span><kbd>8</kbd><small aria-live="polite"></small>';
    const panel=this.panel=document.createElement('section');
    panel.id='radio-panel';panel.hidden=true;panel.setAttribute('aria-label','Vehicle radio');
    panel.innerHTML=tuner();
    hud.append(button,panel);
    const get=name=>panel.querySelector('#radio-'+name);
    const files=get('files'),volume=this.volume=get('volume'),media=this.media=get('audio');
    this.list=get('tracks');
    this.focus=()=>canvas.focus({preventScroll:true});
    button.onclick=()=>{this.open(panel.hidden);this.focus()};
    get('close').onclick=()=>this.open(false);
    get('add').onclick=()=>files.click();
    get('queue').onclick=()=>this.queue(this.list.hidden);
    get('clear').onclick=()=>{
      this.unload();
      this.tracks.length=0;this.index=0;this.broadcast=false;
      this.on=false;this.queue(false);this.sync()
    };
    get('power').onclick=()=>{
      if(!this.track)return files.click();
      this.on=!this.on;this.sync()
    };
    get('broadcast').onclick=()=>{
      if(!this.paAvailable||!this.track)return;
      if(this.broadcast&&!this.inVehicle&&this.parked){
        this.stopParked();
        return
      }
      this.broadcast=!this.broadcast;
      this.notifyBroadcast();
      this.render()
    };
    files.onchange=()=>{
      this.add(files.files);files.value=''
    };
    panel.ondragover=e=>{
      if(e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}
    };
    panel.ondrop=e=>{
      e.preventDefault();this.add(e.dataTransfer.files)
    };
    get('back').onclick=()=>this.skip(-1);
    get('next').onclick=()=>this.skip(1);
    panel.addEventListener('click',e=>{if(e.target.closest('button'))this.focus()});
    volume.oninput=()=>this.level();
    // Tapping the current value won't dispatch a change event. Hand the
    // steering keys back on release, but keep keyboard slider edits usable.
    volume.onpointerup=volume.onpointercancel=()=>this.focus();
    media.onplaying=()=>{
      if(media.paused||!this.track)return;
      this.track.bad=false;
      this.list.children[this.index]?.classList.remove('bad');
      this.level();this.announce()
    };
    media.onended=()=>{if(this.on&&media.ended)this.skip(1)};
    media.onerror=()=>{if(media.error)this.failed()};
    this.render()
  }
  get track(){return this.tracks[this.index]}
  add(files){
    // Exclude streaming playlists, which can reference remote resources.
    const songs=Array.from(files).filter(f=>/\.(mp3|m4a|ogg|wav|flac)$/i.test(f.name));
    if(!songs.length)return this.render('Unsupported file');
    const first=this.tracks.length;
    for(const file of songs)this.tracks.push({file,title:titleOf(file.name)});
    // Adding to an existing queue must not interrupt the current song.
    if(!first||this.track.bad)this.select(first);
    if(!this.list.hidden)this.queue(true);else this.render();
    this.focus()
  }
  queue(show){
    const {panel,list}=this;
    list.hidden=!show;
    panel.querySelector('#radio-clear').hidden=!show;
    panel.querySelector('#radio-queue').setAttribute('aria-expanded',String(show));
    list.replaceChildren();
    if(show){
      for(const [i,track] of this.tracks.entries()){
        const row=document.createElement('li');
        row.classList.toggle('bad',!!track.bad);
        row.innerHTML='<button><bdi></bdi></button><button>'+icon('X',15)+'</button>';
        const [play,remove]=row.children;
        play.firstChild.textContent=track.title;
        play.title=track.title;
        play.onclick=()=>this.select(i);
        remove.setAttribute('aria-label','Remove '+track.title);
        remove.onclick=()=>this.remove(i);
        list.append(row)
      }
    }
    this.render()
  }
  remove(i){
    const current=i===this.index;
    if(current)this.unload();
    this.tracks.splice(i,1);
    if(i<this.index)this.index--;
    if(current){
      if(this.index===this.tracks.length)this.index=0;
      if(!this.track){this.on=false;this.broadcast=false}
      this.sync()
    }
    this.queue(!!this.track)
  }
  canPark(mode){
    if(this.parkedSupported==='all')return mode==='hotdog'||mode==='car'||mode==='moto';
    if(this.parkedSupported==='hotdog')return mode==='hotdog';
    return false
  }
  setViewHidden(hidden){
    const next=!!hidden;
    if(next===this.viewHidden)return;
    this.viewHidden=next;
    if(next){
      this.open(false);
      this.button.hidden=true;
    }else{
      this.button.hidden=!(this.inVehicle||this.parked);
    }
    this.sync()
  }
  setPAAvailable(available,micPriority=false,parkedSupported='none'){
    if(this.paAvailable===available&&this.paMicPriority===micPriority&&this.parkedSupported===parkedSupported)return;
    this.paAvailable=available;
    this.paMicPriority=micPriority;
    this.parkedSupported=parkedSupported;
    if(this.parked&&(!available||!this.canPark(this.parked.mode))){
      this.stopParked();
      return
    }
    if(!available&&this.broadcast){
      this.broadcast=false;
      this.notifyBroadcast()
    }
    this.render()
  }
  get broadcastRange(){return radioRangeFor(this.vehicleMode)}
  get broadcasting(){return !!(this.sound.zone==='game'&&this.broadcast&&this.sound.radioPlaying&&this.broadcastRange>0&&this.gain)}
  get hotdogPlaying(){return !!(this.sound.radioPlaying&&this.vehicleMode==='hotdog')}
  notifyBroadcast(){
    this.onBroadcastChange?.({
      node:this.gain||null,
      active:this.broadcasting,
      mode:this.vehicleMode,
      range:this.broadcastRange,
      pos:this.parked?{x:this.parked.x,y:this.parked.y,z:this.parked.z,interior:0}:null
    })
  }
  stopParked(){
    if(!this.parked)return;
    this.parked=null;
    this.broadcast=false;
    this.vehicleMode='';
    this.inVehicle=false;
    this.button.hidden=true;
    this.open(false);
    this.sync()
  }
  updateListener(listenerPose){
    const ctx=this.sound.ctx;
    if(!this.localGain||!ctx)return;
    const now=ctx.currentTime;
    if(!this.parked||this.inVehicle){
      this.localGain.gain.setTargetAtTime(1,now,.04);
      if(this.localPanner)this.localPanner.pan.setTargetAtTime(0,now,.04);
      return
    }
    const mix=radioMix(listenerPose,this.parked,this.parked.mode);
    this.localGain.gain.setTargetAtTime(mix.gain,now,.04);
    if(this.localPanner)this.localPanner.pan.setTargetAtTime(mix.pan,now,.04)
  }
  vehicle(mode,pos=null,forceStop=false){
    const isVeh=mode==='car'||mode==='moto'||mode==='hotdog';
    if(isVeh){
      if(this.parked&&this.parked.mode===mode){
        // Re-entered the same parked vehicle: seamlessly resume in-cab playback & PA.
        this.parked=null;
        this.inVehicle=true;
        this.button.hidden=this.viewHidden;
        this.notifyBroadcast();
        this.render();
        return
      }
      const modeChanged=mode!==this.vehicleMode;
      if(modeChanged){this.broadcast=false;this.parked=null}
      this.vehicleMode=mode;
      this.inVehicle=true;
      if(!this.button.hidden||this.viewHidden){
        if(modeChanged){this.notifyBroadcast();this.render()}
        return
      }
      this.button.hidden=false;
      this.sync();
      return
    }
    // Exiting a vehicle (real exit only): keep playing & broadcasting if PA is active and supported.
    if(!forceStop&&!this.viewHidden&&this.broadcast&&this.on&&this.track&&this.vehicleMode&&
      this.canPark(this.vehicleMode)&&pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.z)){
      const wasParked=!!this.parked;
      const wasInVehicle=this.inVehicle;
      if(!this.parked){
        this.parked={
          mode:this.vehicleMode,
          x:pos.x,
          y:Number.isFinite(pos.y)?pos.y:0,
          z:pos.z,
          interior:0,
          parkedAt:performance.now()
        };
      }
      this.inVehicle=false;
      const wasHidden=this.button.hidden;
      this.button.hidden=false;
      if(!wasParked||wasInVehicle||wasHidden){
        this.notifyBroadcast();
        this.render()
      }
      return
    }
    const changed=!!this.vehicleMode||!!this.parked||this.broadcast||this.inVehicle;
    this.broadcast=false;
    this.parked=null;
    this.vehicleMode='';
    this.inVehicle=false;
    if(this.button.hidden){
      if(changed){this.notifyBroadcast();this.render()}
      return
    }
    this.button.hidden=true;
    this.open(false);
    this.sync()
  }
  open(show){
    this.panel.hidden=!show;this.button.setAttribute('aria-expanded',String(show));
    if(show)this.onOpen?.();
    if(!show&&!this.list.hidden)this.queue(false);
    if(show&&document.pointerLockElement)document.exitPointerLock();
  }
  announce(){
    if(!this.panel.hidden||this.button.hidden||!this.track||!this.sound.radioPlaying)return;
    const label=this.button.querySelector('small');
    label.textContent=station+' · '+this.track.title;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{label.textContent=''},3500)
  }
  key(e){
    if(this.button.hidden||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||
       e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement&&e.target!==this.volume)return false;
    const k=e.code;
    if(k!=='Digit8'&&k!=='BracketLeft'&&k!=='BracketRight'&&(k!=='Escape'||this.panel.hidden))return false;
    e.preventDefault();
    if(!e.repeat){
      if(k==='Digit8'||k==='Escape')this.open(this.panel.hidden);
      else if(!this.track)this.open(true);
      else if(this.tracks.length>1)this.skip(k==='BracketLeft'?-1:1);
      this.focus()
    }
    return true
  }
  skip(step){
    const {tracks,index}=this;
    for(let n=1;n<=tracks.length;n++){
      const i=(index+step*n+tracks.length)%tracks.length;
      if(!tracks[i].bad)return this.select(i)
    }
    this.on=false;this.render('Can’t play file')
  }
  select(i){
    this.unload();
    this.index=i;
    this.track.bad=false;
    this.on=true;this.sync()
  }
  unload(){
    const m=this.media;
    if(!m.hasAttribute('src'))return;
    m.pause();
    if(this.objectURL)URL.revokeObjectURL(this.objectURL);
    this.objectURL=null;
    m.removeAttribute('src');m.load();
    this.sound.radioPlaying=false;
    this.notifyBroadcast()
  }
  get playbackGain(){return (this.volume.valueAsNumber/100)**2*(this.track?.gain??1)}
  level(){
    const v=this.volume.valueAsNumber/100;
    this.volume.style.setProperty('--level',this.volume.value+'%');
    if(this.gain)this.gain.gain.setTargetAtTime(this.playbackGain,this.sound.ctx.currentTime,.025);
    this.sound.radioPlaying=v>0&&!this.media.paused&&this.media.readyState>=2;
    this.notifyBroadcast();
    this.render()
  }
  failed(){
    // A bad file must not silence a whole station or create a retry loop.
    if(!this.track)return;
    this.unload();this.track.bad=true;
    this.list.children[this.index]?.classList.add('bad');
    if(this.on)this.skip(1)
  }
  sync(){
    const {sound,media:m}=this;
    if(!this.on||this.button.hidden||!sound.enabled||!sound.listening){
      m.pause();sound.radioPlaying=false;this.notifyBroadcast();this.render();return
    }
    if(!document.hidden&&sound.ctx?.state!=='running')sound.init();
    if(!m.paused&&m.hasAttribute('src'))return;
    if(!sound.ctx){this.on=false;this.render('Audio unavailable');return}
    if(!this.gain){
      this.gain=sound.ctx.createGain();
      this.localGain=sound.ctx.createGain();
      this.localGain.gain.value=1;
      sound.ctx.createMediaElementSource(m).connect(this.gain);
      if(typeof sound.ctx.createStereoPanner==='function'){
        this.localPanner=sound.ctx.createStereoPanner();
        this.gain.connect(this.localPanner);
        this.localPanner.connect(this.localGain);
      }else{
        this.gain.connect(this.localGain);
      }
      this.localGain.connect(sound.mix)
    }
    if(!m.hasAttribute('src')){
      this.gain.gain.setValueAtTime(this.playbackGain,sound.ctx.currentTime);
      if(this.track.file)this.objectURL=URL.createObjectURL(this.track.file);
      m.src=this.objectURL||this.track.src
    }
    const track=this.track;
    m.play().catch(err=>{
      // Changing songs or leaving while play() is pending cancels that request.
      if(this.track!==track||!this.on||err.name==='AbortError')return;
      if(err.name==='NotAllowedError'){this.on=false;this.render('Tap power to play')}
      else this.failed()
    });
    this.render()
  }
  render(message){
    const {tracks,index,button,panel,on,track}=this;
    const get=name=>panel.querySelector('#radio-'+name);
    const muted=!this.sound.enabled||!this.volume.valueAsNumber;
    if(!on||muted||button.hidden)button.querySelector('small').textContent='';
    button.title=(on?track.title:'Vehicle radio')+' (8) · Change song ([ / ])';
    get('name').textContent=station;
    get('title').textContent=track?.title||'Add music to this station';
    get('title').title=track?.title||'';
    const status=message||(on?(muted?'Muted':(index+1)+' / '+tracks.length):'Off');
    get('status').textContent=frequency+' · '+status;
    get('power').setAttribute('aria-pressed',String(on));
    get('back').disabled=get('next').disabled=tracks.length<2;
    const queue=get('queue');
    queue.hidden=!track;
    queue.textContent=this.list.hidden?'Queue · '+tracks.length:'Player';
    const pa=get('broadcast');
    pa.disabled=!this.paAvailable||!track;
    const range=this.broadcastRange||5;
    pa.setAttribute('aria-pressed',String(this.broadcast));
    pa.textContent=this.broadcast&&this.paMicPriority?'PA paused':this.broadcast?`PA · ${range} m`:'Private';
    pa.title=!this.paAvailable?'PA requires an active voice connection and a compatible room'
      :!track?'Add a track to enable PA'
      :this.broadcast&&this.paMicPriority?'Friend Room mic in use. Close your mic to resume PA or click to cancel.'
      :this.broadcast&&this.parked
      ?`Parked vehicle broadcasting within ${range} m (click to stop)`
      :this.broadcast
      ?`Broadcasting to nearby players within ${range} m (click for private)`
      :`Private to your tab (click to broadcast within ${range} m)`;
    if(!this.list.hidden){
      const current=this.list.children[index];
      if(current&&!current.firstChild.hasAttribute('aria-current')){
        this.list.querySelector('[aria-current]')?.removeAttribute('aria-current');
        current.firstChild.setAttribute('aria-current','true');
        current.scrollIntoView({block:'nearest'})
      }
    }
    button.querySelector('span').textContent=this.parked?`PA · ${range} m`:(on?frequency:'Radio');
    button.classList.toggle('tuned',on&&!muted);
  }
}
