import {track} from './posthog.js';
import './room-ui.css';
import * as T from 'three';
import {FriendRoom,identities,roomEndpoint} from './friend-room.js';
import {Gestures} from './gestures.js';
import {beside,seatOf} from './car-shape.js';
import {PropHunt,disguised} from './prop-hunt.js';
import './prop-hunt.css';
import {WorldChat} from './world-chat.js';
import {World,worldEndpoint,worldIdentity,WORLD_NEARBY} from './world.js';
import {roomCode,humanCode,ROOM_SIZE,TIMEOUT} from './room-wire.js';
import {invitation,inviteURL,meetingPoint,closestPlace,pierMismatch} from './room-meet.js';
import {grounded,together} from './indoor-level.js';
import {occupiedChair} from './indoor-chair.js';
import {Company} from './room-avatars.js';
import {isAfloat} from './sailing-rules.js';
import {forFriends} from './ride.js';
import {characterPanel,mountProfile} from './character-panel.js';
import {icon,worldPrivacy} from './interface.js';
import {VoiceController} from './voice.js';
import {VoiceHUD,voicePanelMarkup} from './voice-ui.js';

const action=(what,title,symbol,extra='')=>`<button type="button" data-room="${what}" class="${extra}">${icon(symbol,17)}${title}</button>`;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function setText(node,text){
  if(node.textContent!==text)node.textContent=text
}
const titles={walk:'On foot',bike:'Bike',recumbent:'Recumbent',kayak:'Kayak',sail:'Sailboat'};
const units=m=>m>999?(m*.001).toFixed(1)+' km':Math.max(1,Math.round(m))+' m';
const teamButton=()=>`<button type="button" data-room="team-invite" class="voice-team-btn" data-team-state="idle">${icon('UsersRound',14)}<span>Team up</span></button>`;
function updateTeamButton(item,voice,id,name,live){
  const teamBtn=item.querySelector?.('[data-room="team-invite"]');
  if(teamBtn?.setAttribute){
    const isMate=voice.isTeammate(id);
    const pending=!isMate&&voice.isInvitePending(id);
    const state=isMate?'member':pending?'pending':'idle';
    if(teamBtn.dataset.teamState!==state){
      teamBtn.dataset.teamState=state;
      const span=teamBtn.querySelector?.('span');
      if(span)span.textContent=isMate?'In team':pending?'Invited…':'Team up'
    }
    teamBtn.disabled=!live||isMate||pending;
    const tLabel=isMate?name+' is in your team':pending?'Team invite sent to '+name:'Invite '+name+' to team';
    if(teamBtn.getAttribute('aria-label')!==tLabel){
      teamBtn.setAttribute('aria-label',tLabel);
      teamBtn.title=tLabel
    }
  }
}
function rosterCard(id,person,canMeet=false,canTeam=false){
  // Insert player-chosen text separately. IDs and palette colors are fixed.
  const actions=id?`<div class="friend-actions">
    <button type="button" data-room="mute-voice" class="voice-peer-mute" aria-pressed="false" aria-label="Mute voice">${icon('Volume2',15)}</button>
    ${canTeam?teamButton():''}
    ${canMeet?`<button type="button" data-room="meet">Meet${icon('Navigation',14)}</button>`:''}
  </div>`:'';
  return `<li data-member="${id}"><span class="friend-disc" style="background:${person.color};color:${person.ink}">${icon('Bird',20)}</span>
    <div><strong dir="auto"></strong><small></small></div>
    ${actions}</li>`
}
const worldPage=`<strong>Public campus</strong>
  <p class="note room-privacy">${worldPrivacy}</p>
  ${action('world','Play online','UsersRound','primary')}`;
const sharing=`<p class="note room-privacy">Anyone with the invitation can join. Players see your nickname, character, location, gestures and anything you hold. Use a nickname you’re happy to share.</p>
  <label class="rtc-option"><input type="checkbox" name="direct">
    <span><strong>Direct connection</strong><small>Optional. Faster movement when both friends enable it. WebRTC may reveal your network address to peers and Cloudflare’s connection service.</small></span>
  </label>`;
const joinField=`<form id="friend-code">
    <label for="room-code">Have an invitation?</label>
    <div><input type="text" autocomplete="off" spellcheck="false" autocapitalize="characters" id="room-code" maxlength="600"
      placeholder="Paste a link or a code" enterkeyhint="go"><button>Join ${icon('ArrowRight',16)}</button></div>
  </form>`;
const invitePage=`<p>Join your friends on campus. Each room has space for four people.</p>${sharing}
  ${action('create','Create a room','UsersRound','primary')}
  ${joinField}`;
const linkedPage=`<p>You’re invited to explore campus together. Join the room or keep exploring on your own.</p>
  ${sharing}${action('join','Join your friends','UsersRound','primary')}
  ${action('cancel','Play solo','Footprints','room-plain')}`;
const inviteControls=`<div class="room-share">
    <label>Invitation code</label><button type="button" data-room="copy-code" aria-label="Copy room code"><span></span>${icon('Copy',16)}</button>
  </div>
  ${action('copy-link','Copy invite link','Link2','primary')}
  <input hidden id="friend-link" aria-label="Invitation link" readonly>`;
const activePage=isPublic=>`${isPublic?'<strong>Public campus</strong>':inviteControls}
  <button class="room-plain edit-profile" data-do="character">${icon("Shirt",16)} Edit nickname and character</button>
  <div id="voice-panel-slot"></div>
  <p class="room-status" role="status"></p>
  ${isPublic?action('chat','Campus chat','MessageCircle','room-chat'):''}
  <div class="room-size"><b></b><small></small></div>
  <ul id="friend-roster"${isPublic?' class="world-roster"':''}></ul>
  <div class="room-row">${action('leave',isPublic?'Go offline':'Leave room','LogOut','room-plain')}
    <button data-do="gestures" aria-haspopup="dialog" class="show-gestures">Gestures</button>
    ${action('wave','Wave','Hand','room-wave')}</div>
  <button data-do="dismiss" class="room-resume">Continue exploring ${icon('ArrowRight',16)}</button>`;
const position=new T.Vector3();
const spot=(person,mode)=>mode==='walk'?2.06:mode==='bike'?2.13:mode==='recumbent'?1.56:mode==='sail'?2.73:1.58;
// Fast travel can place several people at one position. Group their
// centimetre samples once per snapshot. Keep every pin and roster
// entry but draw one avatar. Show the freshest wave first, then someone
// dancing or holding a snack. Break ties by seat rather than packet order.
const actionRank=(peer,entry)=>entry.wave<2.2?entry.wave:peer.dance?3:peer.snack?4:5;
function groupArrivals(peers,records){
  const groups=new Map();
  for(const [id,p] of peers){
    const e=records.get(id),at=p.motion.samples.at(-1);
    e.crowd=0;
    if(p.age>=19000)continue;
    const key=[at.x,at.y,at.z,at.interior].join('/');
    const other=groups.get(key);
    if(other){
      const current=records.get(other.id);
      const rank=actionRank(p,e),prior=actionRank(other,current);
      if(prior<rank||prior===rank&&other.seat<p.seat){current.crowd++;continue}
      e.crowd=current.crowd;current.crowd=0
    }
    e.crowd++;
    groups.set(key,p)
  }
}
export class Friends{
  constructor({game,read,ready=()=>true,atlas,travel,toast,dismiss,popup,view,saveName,activity,voiceVolume=1,backgroundVoice=true,onVolumeChange}){
    Object.assign(this,{game,read,ready,atlas,travel,toast,dismiss,popup,view,saveName,onVolumeChange});
    this.endpoint=roomEndpoint(location);
    this.worldEndpoint=worldEndpoint(location);
    this.invite=invitation(location.hash);
    this.records=new Map();
    this.button=document.querySelector('[data-do="friends"]');
    this.panel=document.getElementById('panel');
    this.hud=document.getElementById('hud');
    this.button.title='Friends (V)';
    this.gestures=new Gestures(this,activity);
    this.voice=new VoiceController({
      audio:game?.audio,
      volume:voiceVolume,backgroundVoice,
      toast:toast||(()=>{}),
      onChange:()=>this.voiceChanged()
    });
    this.voice.onMuteSync=(id,muted)=>{this.chat?.setMuted(id,muted)};
    this.voiceHud=new VoiceHUD(this.voice,this.hud);
    this.voicePanelKey='';
    this.panel.addEventListener('click',e=>{
      if(!this.open)return;
      const va=e.target.closest('[data-voice-action]');
      if(va?.dataset.voiceAction==='toggle-mic'){this.voice.toggle();return}
      if(va?.dataset.voiceAction==='leave'){this.voice.setMode('off');return}
      if(va?.dataset.voiceAction==='listen'){this.voice.setMode('listen');return}
      if(va?.dataset.voiceAction==='toggle-scope'){this.voice.toggleScope();return}
      if(va?.dataset.voiceAction==='leave-team'){this.voice.leaveTeam();return}
      const b=e.target.closest('[data-room]');
      if(!b)return;
      this.action(b.dataset.room,b)
    });
    const handleMix=(e,commit)=>{
      if(!this.open)return;
      const el=e.target;
      if(el?.matches?.('[data-voice-volume]')){
        const v=Number(el.value)/100;
        const out=this.query('[data-voice-vol-out]');
        if(out)out.textContent=Math.round(v*100)+'%';
        this.voice.setVolume(v);
        this.onVolumeChange?.({voice:this.voice.volume,commit});
        return
      }
      if(el?.matches?.('[data-bg-volume]')){
        const v=Number(el.value)/100;
        const out=this.query('[data-bg-vol-out]');
        if(out)out.textContent=Math.round(v*100)+'%';
        this.game?.audio?.setVolume?.(v);
        this.onVolumeChange?.({bg:this.game?.audio?.volume??v,commit})
      }
    };
    this.panel.addEventListener('input',e=>handleMix(e,false));
    this.panel.addEventListener('change',e=>handleMix(e,true));
    this.panel.addEventListener('submit',e=>{
      if(e.target.id!=='friend-code')return;
      e.preventDefault();this.action('join')
    })
  }
  get open(){return this.panel.open&&this.panel.dataset.name==='friends'}
  query(q){return this.panel.querySelector(q)}
  // Let the person read the invitation. The hash never joins by itself.
  welcome(){
    if(this.invite)this.invite=invitation(location.hash);
    if(this.invite&&this.endpoint&&!this.room)this.popup('friends')
  }
  clearInvite(){
    const code=this.invite;
    if(!code)return;
    this.invite=null;
    try{
      const url=new URL(location.href);
      if(invitation(url.hash)!==code)return;
      url.hash='';
      // After the room code is gone, a reload would treat the host's
      // choices as the guest's own. Keep unrelated fields byte-for-byte.
      const scene=['start','mode','light','piers'];
      url.search=url.search.slice(1).split('&').filter(part=>{
        const params=new URLSearchParams(part);
        return !scene.some(key=>params.has(key))
      }).join('&');
      history.replaceState(history.state,'',url)
    }catch{}
  }
  updateButton(){
    const room=this.room;
    this.button.classList.toggle('in-room',!!room&&!room.closed);
    const size=this.button.querySelector('span');
    const live=room?.status==='live';
    const badge=live?String(room.public?room.online:room.peers.size+1):room&&!room.closed?'…':'';
    if(size.textContent!==badge)size.textContent=badge;
    this.button.setAttribute('aria-label',badge?'Friends, '+(live?badge+(room.public?' online':' in room'):room.status):'Friends')
  }
  mount(){
    const box=this.query('#friends');
    if(!box)return;
    const room=this.room;
    this.waiting=null;this.noticeUntil=0;this.rosterKey='';this.voicePanelKey='';
    if(!this.endpoint&&!this.worldEndpoint){
      box.innerHTML='<p>This edition is for solo play. Use the online game to meet friends.</p><a class="room-online" href="https://odysa.github.io/madverse/" target="_blank" rel="noopener noreferrer">Open the online game</a>';
      return
    }
    if(room&&!room.closed){
      box.innerHTML=activePage(room.public);
      if(!room.public)this.query('.room-share span').textContent=humanCode(room.code);
      this.refresh();
      this.query('.room-resume').focus({preventScroll:true});
      return
    }
    const options=(this.worldEndpoint?worldPage:'')+
      (this.worldEndpoint&&this.endpoint?'<strong class="room-private">Private room</strong>':'')+
      (this.endpoint?invitePage:'');
    const settings=this.game.settings;
    box.innerHTML=characterPanel(settings.character,true)+
      (this.invite&&this.endpoint?linkedPage:options+'<p class="room-status" role="status"></p>');
    mountProfile(box,settings);
    if(room?.status==='full')this.note(room.public?'The public campus is full. Try again soon.':'That room is full. Try again when someone leaves.');
    if(room?.status==='unavailable')this.note('Not available');
    box.querySelector('.primary')?.focus({preventScroll:true})
  }
  note(text,ms=4500){
    if(!this.open)return;
    const node=this.query('.room-status');
    if(node){node.textContent=text;this.noticeUntil=performance.now()+ms}
  }
  start(code,onUnavailable){
    if(this.room&&!this.room.closed)return;
    if(this.open&&!this.saveName())return;
    if(!this.ready()){this.note('Drive to an open spot first, then join.');return}
    this.onUnavailable=onUnavailable;
    const direct=this.query('[name="direct"]')?.checked===true;
    this.clearInvite();
    const callbacks={read:()=>forFriends(this.read()),change:room=>this.changed(room)};
    this.room=code?new FriendRoom({...callbacks,code,endpoint:this.endpoint,direct}):
      new World({...callbacks,endpoint:this.worldEndpoint});
    this.room.onTeamMap=()=>this.updateMap(performance.now());
    this.lastStatus=this.room.status;
    if(this.room.public){
      this.chat=new WorldChat(this.room);
      this.chat.onMuteChange=(id,muted)=>this.voice.setPeerMuted(id,muted,false)
    }
    this.voice.attach(this.room);
    this.mount();this.updateButton();
    this.room.start()
  }
  async copy(link){
    const room=this.room;
    if(!room)return;
    const text=link?inviteURL(room.code,{...this.read().state,summerPiers:this.game.world.summerPiers}):humanCode(room.code);
    const input=this.query('#friend-link');
    try{
      await navigator.clipboard.writeText(text);
      if(this.room===room&&input?.isConnected){input.hidden=true;this.note(link?'Invite link copied':'Room code copied')}
    }catch{
      if(!input?.isConnected)return;
      input.hidden=false;input.value=text;input.focus();input.select();
      this.note('Copy the selected invitation.')
    }
  }
  async action(what,b){
    switch(what){
      case 'chat':this.popup('chat');break;
      case 'world':this.start();break;
      case 'create':this.start(roomCode());break;
      case 'join':{
        // A fragment-only navigation can change rooms without a reload.
        // Never join the previous invitation from a stale dialog.
        if(this.invite&&this.invite!==invitation(location.hash)){
          this.invite=null;this.mount();
          this.note('The invitation changed. Paste the current link to join.');
          break
        }
        const code=this.invite||invitation(this.query('#room-code')?.value);
        if(code)this.start(code);
        else{this.note('Enter the 16 letters and digits, or paste an invite link.');this.query('#room-code')?.focus()}
        break
      }
      case 'cancel':this.clearInvite();this.dismiss();break;
      case 'copy-link':case 'copy-code':await this.copy(what==='copy-link');break;
      case 'wave':this.dismiss();this.gestures.play('wave');break;
      case 'mute-voice':{
        const id=b.closest('li')?.dataset.member;
        if(id){this.voice.togglePeerMute(id);this.refresh()}
        break
      }
      case 'team-invite':{
        const {member,online}=b.closest('li').dataset;
        if(member||online&&this.room.public&&this.room.roster?.has(online)){
          this.voice.sendTeamInvite(member||online);this.refresh()
        }
        break
      }
      case 'meet':await this.meet(b.closest('li').dataset.member);break;
      case 'leave':{
        const message=this.room.public?'You’re offline':'You left the room';
        this.leave();this.dismiss();this.toast(message,2300,'LogOut');break
      }
    }
  }
  async meet(id,retry=false){
    this.waiting=null;
    const r=this.room,p=r?.peers.get(id);
    // A public map pin opens the roster, without moving the visitor.
    if(r?.public){
      const row=this.query(`#friend-roster [data-online="${id}"],#friend-roster [data-member="${id}"]`);
      row?.scrollIntoView({block:'nearest'});
      row?.querySelector('[data-room="team-invite"]')?.focus({preventScroll:true});
      return
    }
    if(!p){this.note('Your friend has left the room.');return}
    const time=performance.now(),s=p.motion.read(time,this.game.interior??this.game.outdoorChairs);
    // Map pins are retained briefly across dropped packets. If a person
    // clicks during that gap, use the next fresh location exactly once.
    if(!s||p.age>10500||r.status!=='live'){
      if(!retry&&this.open){
        this.waiting={id,until:time+6500};
        this.note('Checking your friend’s location…',6500);
        if(r.status==='live')r.schedule(0)
      }else this.note('Waiting for a recent location. Try Meet again.');
      return
    }
    const {state}=this.read();
    const others=[...r.peers.values()].filter(v=>v!==p).map(v=>v.motion.read(time,this.game.interior??this.game.outdoorChairs));
    if(s.interior){
      if(this.enterRoom&&await this.enterRoom(s.interior,s,others))return;
      this.note('Your friend is indoors. Meet them when they step outside.');return
    }
    const world=this.game.world,destination=meetingPoint(world,state,s,others);
    if(!destination){
      // Prediction can briefly carry a moving peer past the edge of a dock.
      const last=p.motion.samples?.at(-1)??s;
      if(pierMismatch(world,last))this.note('Your seasonal pier layout differs from this friend’s link · Open their invite link to match docks.',7000);
      else this.note('No clear spot nearby. Ask your friend to move a few steps.');
      return
    }
    destination.name='Meet '+p.name;
    await this.travel(destination);
    if(this.view()==='game')this.toast('Near '+p.name,2100,'Navigation')
  }
  voiceChanged(){
    const key=[...this.voice.teamMembers.keys()].join(',');
    if(this.teamKey!==key&&this.room){
      this.teamKey=key;
      this.updateMap(performance.now())
    }
    this.voiceHud?.render();
    if(this.open)this.refresh()
  }
  refreshVoicePanel(r){
    const slot=this.query('#voice-panel-slot');
    if(!slot)return;
    const teamKey=[
      this.voice.teamSupported,this.voice.inTeam,this.voice.voiceScope,
      [...this.voice.teamMembers.values()].map(m=>m.id+':'+m.name+':'+(this.voice.isPeerSpeaking(m.id)?1:0)).join(','),
      this.voice.micOpen&&this.voice.speaking?1:0
    ].join('|');
    const key=[this.voice.backgroundVoice,this.voice.mode,!!this.voice.micTrack,!!this.voice.micUnavailable,this.voice.deafened,this.game?.audio?.enabled!==false,r.public,r.voiceSupported,r.peers.size>0,r.fast>0,teamKey].join(':');
    if(key!==this.voicePanelKey){
      this.voicePanelKey=key;
      slot.innerHTML=voicePanelMarkup(this.voice,r);
      return
    }
    const vInput=slot.querySelector('[data-voice-volume]');
    if(vInput&&document.activeElement!==vInput){
      const pct=String(Math.round(this.voice.volume*100));
      if(vInput.value!==pct)vInput.value=pct;
      const out=slot.querySelector('[data-voice-vol-out]');
      if(out&&out.textContent!==pct+'%')out.textContent=pct+'%'
    }
    const bInput=slot.querySelector('[data-bg-volume]');
    if(bInput&&document.activeElement!==bInput){
      const pct=String(Math.round((this.game?.audio?.volume??1)*100));
      if(bInput.value!==pct)bInput.value=pct;
      const out=slot.querySelector('[data-bg-vol-out]');
      if(out&&out.textContent!==pct+'%')out.textContent=pct+'%'
    }
  }
  refresh(){
    if(!this.open)return;
    const r=this.room,list=this.query('#friend-roster');
    if(!list||!r||r.closed)return;
    this.refreshVoicePanel(r);
    const live=r.status==='live';
    const self=r.public?worldIdentity(r.seat):identities[r.seat];
    const count=r.peers.size;
    const size=this.query('.room-size');
    const total=r.public?(live?r.online+' online':'Online play'):self?(count+1)+' of '+ROOM_SIZE+' exploring':'Friends';
    const detail=r.public?count+' nearby':r.fast?r.fast+' direct':count?'Via server':'Connected';
    setText(size.querySelector('b'),total);
    setText(size.querySelector('small'),live?detail:r.status==='reconnecting'?'Reconnecting…':'Connecting…');
    const canTeam=this.voice.teamSupported;
    const peers=[...r.peers.values()].sort((a,b)=>a.seat-b.seat);
    // The total can change several frames before the next complete directory.
    // Keep the last roster until its replacement arrives instead of emptying
    // the scroller between packets. Disconnect clears both snapshots.
    const directory=live&&r.public?r.roster:null;
    const remoteState=directory&&canTeam?[...this.voice.teamMembers.keys(),'pending',...this.voice.outgoingInvites.keys()].join(','):'';
    const signature=[r.id,r.seat,canTeam?1:0,remoteState,...peers.map(p=>p.id+'-'+p.seat)].join('/');
    let anchor,offset;
    if(signature!==this.rosterKey||this.directory!==directory){
      // Keep a visible player in place when rows above move or disappear.
      const top=directory&&list.scrollTop;
      anchor=top&&Array.from(list.children).find(row=>row.offsetTop>=top);
      offset=anchor&&anchor.offsetTop-top;
      list.innerHTML=(self?rosterCard('',self):'')+peers.map(p=>rosterCard(p.id,p,!r.public,canTeam)).join('');
      // Direct invites use server IDs. Distant rows have no proximity controls.
      if(directory){
        const extra=[];
        for(const [id,name] of directory){
          if(id===r.id||r.peers.has(id))continue;
          const person=worldIdentity(+id);
          const item=document.createElement('li');
          item.dataset.online=id;
          item.innerHTML=`<span class="friend-disc" style="background:${person.color};color:${person.ink}">${icon('Bird',20)}</span>
            <div><strong dir="auto"></strong><small>Online</small></div>
            ${canTeam?`<div class="friend-actions">${teamButton()}</div>`:''}`;
          item.querySelector('strong').textContent=name;
          if(canTeam)updateTeamButton(item,this.voice,id,name,live);
          extra.push(item)
        }
        list.append(...extra)
      }
      this.directory=directory;
      this.rosterKey=signature
    }
    const time=performance.now(),{state}=this.read();
    for(const item of list.children){
      if(item.dataset.online)break;
      const p=r.peers.get(item.dataset.member);
      const small=item.querySelector('small'),name=p?.name||r.profile?.name||self?.name;
      setText(item.querySelector('strong'),p?name:name+' · You');
      if(p){
        const speaking=this.voice.isPeerSpeaking(p.id);
        item.classList?.toggle('speaking',speaking);
        const muteBtn=item.querySelector?.('[data-room="mute-voice"]');
        if(muteBtn?.getAttribute){
          const muted=this.voice.isPeerMuted(p.id);
          if(muteBtn.getAttribute('aria-pressed')!==String(muted)){
            muteBtn.setAttribute('aria-pressed',String(muted));
            muteBtn.innerHTML=icon(muted?'VolumeX':'Volume2',15)
          }
          const label=(muted?'Unmute ':'Mute ')+name;
          if(muteBtn.getAttribute('aria-label')!==label){
            muteBtn.setAttribute('aria-label',label);
            muteBtn.title=label
          }
        }
        updateTeamButton(item,this.voice,p.id,name,live)
      }
      const meetBtn=p&&!r.public?item.querySelector('[data-room="meet"]'):null;
      if(meetBtn)meetBtn.setAttribute('aria-label','Meet '+name);
      if(!p){setText(small,this.game.interior?.name||closestPlace(state).name);continue}
      const s=p.motion.read(time,this.game.interior??this.game.outdoorChairs);
      if(!s)continue;
      if(disguised(r.hunt,p.id)){setText(small,'Hidden prop');continue}
      const paused=s.paused?' · Paused':'';
      setText(small,p.age>10500?'Waiting for location':s.interior?(this.roomName?.(s.interior)||'Indoors')+paused:
        r.public&&pierMismatch(this.game.world,p.motion.samples.at(-1))?'Different pier layout':
        (r.cars?.[p.id]?.[4]?'Driving':s.fishing?'Fishing':(()=>{const c=occupiedChair(this.game.outdoorChairs,s);return c?(c.label||'Seated on the Terrace'):titles[s.mode]})())+' · '+units(distance(s,state))+paused);
      if(meetBtn)meetBtn.disabled=!live||p.age>10500;
    }
    if(anchor){
      const {member,online}=anchor.dataset;
      const row=online?list.querySelector(`[data-online="${online}"]`):
        member&&list.querySelector(`[data-member="${member}"]`);
      if(row)list.scrollTop=row.offsetTop-offset
    }
    this.query('[data-room="wave"]').disabled=!live||!count;
    if(time>=this.noticeUntil)setText(this.query('.room-status'),!live?
      (r.status==='reconnecting'?'Trying again. Solo play is still available.':'Connecting…'):
      r.public&&!directory&&r.online>count+1?'This server only shows nearby names. A server update is needed for the full list.':
      r.public&&r.campusMapSupported?'Your in-game location is public on the map.':
      r.public?'Campus-wide pins need the updated server.':
      !count?'Share the link with someone you trust.':'Pick Meet to travel to a friend.')
  }
  changed(room){
    if(room!==this.room)return;
    if(room.status!=='live')this.gestures.reset();
    this.updateButton();
    if(room.hunt&&!this.hunt)this.hunt=new PropHunt(this);
    this.hunt?.render();
    if(room.closed){
      this.cleanup();
      if(this.open)this.mount();
      else if(room.status==='unavailable'){
        if(this.onUnavailable&&this.view()==='game')this.onUnavailable();
        else this.toast('Not available',3200,'UsersRound')
      }
      else if(room.status==='full')this.toast(room.public?'The public campus is full':'The room is full',3200,'UsersRound');
      return
    }
    if(room.public&&room.status==='live'&&this.lastStatus==='joining')track('online_world_joined');
    if(room.public&&room.status!==this.lastStatus&&this.view()==='game'){
      if(room.status==='live')this.toast('Joined public campus · '+room.online+' online',2800,'UsersRound');
      if(room.status==='reconnecting')this.toast('Reconnecting… You can keep exploring.',3200,'UsersRound')
    }
    this.lastStatus=room.status;
    if(this.voice.room!==room)this.voice.attach(room);
    else this.voice.syncAudioState();
    if(room.public)this.voice.syncCampusInvites();
    this.voiceHud?.render();
    this.chat?.sync();
    const live=room.status==='live',now=performance.now();
    if(live){
      // The room forgets anyone silent for 30 s. After a long outage friends
      // return one by one, so wait before saying that someone left.
      if(now-this.liveAt>TIMEOUT/2)this.patience=now+10000;
      this.liveAt=now;this.told=false
    }
    // Our own dropout hides friends. They have not left the room.
    const certain=room.public||live&&!(now<this.patience);
    for(const [id,entry] of this.records)if(!room.peers.has(id)){
      if(this.gestures.source===entry)this.gestures.clearReply();
      this.company?.remove(id);
      if(!certain){entry.label.hidden=true;entry.missed||=now;continue}
      entry.label.remove();this.records.delete(id);
      // A friend who reloaded meanwhile is back under a new id. Someone who
      // was here before with the same nickname is another friend.
      if(entry.missed&&[...room.peers].some(([id,p])=>p.name===entry.name&&!(this.records.get(id)?.since<entry.missed)))continue;
      if(!room.public&&this.view()==='game')this.toast(entry.name+' left',2100,'UsersRound')
    }
    this.lost();
    for(const [id,p] of room.peers)if(!this.records.has(id)){
      const label=document.createElement('span');
      label.className='friend-label';label.hidden=true;
      label.dir='auto';label.textContent=p.name;this.hud.append(label);
      this.records.set(id,{label,since:now,name:p.name,greeting:p.motion.samples.at(-1)?.greeting??0,wave:Infinity,lastPose:-Infinity});
      if(!room.public&&this.view()==='game')this.toast(p.name+' joined',2300,'UsersRound')
    }
    // The transport can receive the greeting while the GPU is still
    // drawing. Notify the visitor now and keep the pose for the next view.
    for(const [id,p] of room.peers){
      const record=this.records.get(id);
      if(record.name!==p.name){
        record.name=p.name;record.label.textContent=p.name
      }
      // After a long outage a friend can have another seat.
      if(record.color!==p.color)record.label.style.setProperty('--friend',record.color=p.color);
      const event=p.motion.samples.at(-1);
      // A wave missed in a long outage is old news.
      if(event&&record.missed&&now<this.patience)record.greeting=event.greeting;
      record.missed=0;
      const {state,interior}=this.game;
      record.near=event&&distance(event,state)<20&&(event.interior||0)===(interior?.id||0)&&
        (!interior||grounded(interior,event)&&together(interior,state,event));
      if(this.gestures.source===record&&(!record.near||!p.dance&&this.gestures.reply!=='wave'))this.gestures.clearReply();
      if(record.near&&p.dance&&p.dance!==record.lastDance)this.gestures.offer(p.dance.kind,4200,record);
      record.lastDance=p.dance;
      if(event)this.greet(this.records.get(id),event.greeting,performance.now())
    }
    if(room.public)groupArrivals(room.peers,this.records);
    if(this.open)this.refresh();
    if(this.waiting){
      const {id,until}=this.waiting,p=room.peers.get(id);
      if(!this.open||now>until||!p&&certain){
        this.waiting=null;
        if(this.open)this.note(!p&&certain?'Your friend has left the room.':'Still waiting for a location. Try Meet again.')
      }else if(live&&p?.age<=10500){
        this.meet(id,true).catch(()=>this.note('Could not reach this spot.'))
      }
    }
    this.updateMap(now)
  }
  // Friends vanish after three failed requests. Say so once. A menu, the map,
  // photo mode or another tab can be open then, so frame() asks again.
  lost(){
    const r=this.room;
    if(r.public||!(r.attempts>2)||this.told||!this.records.size||this.view()!=='game'||document.hidden)return;
    this.told=true;
    this.toast('Connection lost · Reconnecting…',2600,'UsersRound')
  }
  greet(entry,greeting,now){
    if(!entry||entry.greeting===greeting)return;
    const back=(greeting-entry.greeting+256)%256;
    if(back>=128)return;
    entry.greeting=greeting;entry.wave=0;entry.fresh=now;
    if(this.view()==='game'){
      if(entry.near)this.gestures.offer('wave',4800,entry);
      this.toast(entry.name+' waved',1830,'Hand');
      if(!entry.label.hidden)entry.label.textContent=entry.name+' · Waving'
    }
  }
  // Friends outdoors and on land, for a motorcycle that must not ride into them.
  around(){
    const now=performance.now(),list=[];
    for(const p of this.room?.peers.values()||[]){
      const s=p.age<19000&&p.motion.read(now,this.game.outdoorChairs);
      if(s&&!s.interior&&!isAfloat(s.mode))list.push(s)
    }
    return list
  }
  updateMap(now){
    const room=this.room,peers=[],team=[];
    for(const [id,p] of room?.peers||[]){
      const s=p.motion.read(now,this.game.interior??this.game.outdoorChairs);
      if(!s||p.age>=19000||disguised(room.hunt,id))continue;
      const mate=room.status==='live'&&this.voice.isTeammate(id);
      (mate?team:peers).push({id,name:p.name,color:p.color,x:s.x,z:s.z,yaw:s.yaw,team:mate,campus:room.public})
    }
    // The far feed never enters room.peers, voice, collisions or the avatar renderer.
    // Prefer interpolated nearby poses. A team member gets exactly one pin.
    if(room?.status==='live')for(const [id,s] of room.teamPositions||[]){
      if(!this.voice.isTeammate(id)||disguised(room.hunt,id)||team.some(p=>p.id===id))continue;
      team.push({id,...s,name:this.voice.teamMembers.get(id).name,color:worldIdentity(+id).color,team:true})
    }
    if(room?.public&&room.status==='live'&&room.roster&&room.campusPositions?.size){
      const shown=new Set([...team,...peers].map(p=>p.id));
      for(const [id,s] of room.campusPositions){
        if(shown.has(id)||!room.roster.has(id)||disguised(room.hunt,id))continue;
        const mate=this.voice.isTeammate(id);
        (mate?team:peers).push({id,...s,name:room.roster.get(id),color:worldIdentity(+id).color,team:mate,campus:true})
      }
    }
    this.teamPins=team;
    this.atlas.setPeers?.(team.length?team.concat(peers):peers)
  }
  projectChat(labels,camera,photo){
    if(!this.chat)return;
    const {state,pilot,player}=this.game;
    // The drone and gesture previews use the animated head. The boat
    // chase camera has its own pilot and an independent anchor.
    if(!photo&&!disguised(this.room.hunt,this.room.id)&&(pilot?.head||state.mode==='sail'&&player.sail.chase)){
      if(pilot?.head)position.copy(pilot.head);
      else position.set(state.x,player.eye+.28,state.z);
      const d=position.distanceTo(camera.position);
      position.project(camera);
      if(d>.7&&d<86&&position.z>0&&position.z<1&&Math.abs(position.x)<.89&&Math.abs(position.y)<.84){
        labels.push({id:String(this.room.seat),self:true,
          x:Math.round((position.x+1)*.5*innerWidth),y:Math.round((1-position.y)*.5*innerHeight)})
      }
    }
    this.chat.project(labels)
  }
  frame(camera,dt,time,q,photo){
    const r=this.room;
    if(!r||r.closed)return;
    const now=performance.now();
    const {state,interior}=this.read(),room=this.game.interior;
    this.hunt?.frame(now);
    const listenerPose={
      x:state.x,
      y:state.foot??state.y??0,
      z:state.z,
      yaw:state.mode==='sail'?(this.game.player?.sail?.viewYaw??state.yaw):state.yaw,
      interior:interior||0
    };
    const hotdogPos=this.game.hotdog?.sourcePosition?.()||null;
    if(!r.peers.size){
      this.voice.update(listenerPose,null,room,hotdogPos);
      this.lost();
      if(this.chat)this.projectChat([],camera,photo);
      return
    }
    this.company??=new Company(this.game,r.public?WORLD_NEARBY:ROOM_SIZE);
    this.company.begin();
    const labels=r.public?[]:null;
    const voicePoses=new Map();
    for(const [id,p] of r.peers){
      const entry=this.records.get(id);
      if(!entry)continue;
      const label=entry.label;
      const s=p.motion.read(now,this.game.interior??this.game.outdoorChairs);
      if(s&&p.age<19000)voicePoses.set(id,s);
      const visible=s&&p.age<19000&&(s.interior||0)===(interior||0)&&
        (!interior||s.mode==='walk'&&!s.fishing&&grounded(room,s)&&together(room,state,s)&&room.visibleAt?.(s.x,s.z,s.y)!==false);
      if(!visible||disguised(r.hunt,id)){this.company.hide(id);label.hidden=true;continue}
      // A long frame during a meetup can otherwise skip every pose
      // between a lowered hand and the end of the gesture.
      const step=(now-entry.lastPose)*.001;
      entry.lastPose=now;
      entry.wave=step>7?Infinity:entry.wave+Math.min(.36,step);
      this.greet(entry,s.greeting,now);
      if(entry.fresh!=null){
        entry.wave=now-entry.fresh<7000?Math.min(.14,step*.5):Infinity;
        entry.fresh=null
      }
      // Prediction can drift past a dock edge. Check the reported pose
      // against the local Summer piers setting, which can change mid-visit.
      if(r.public&&(!entry.crowd||!interior&&pierMismatch(this.game.world,p.motion.samples.at(-1)))){
        this.company.hide(id);label.hidden=true;continue
      }
      const since=entry.wave;
      const d=distance(state,s);
      const car=this.game.cars?.shared?.remote.get(id);
      if(d<.58||d>185)this.company.hide(id);
      else if(car){
        const seat=seatOf(car);
        this.company.draw(p,{...s,...beside(car,seat.left,seat.ahead),mode:'car',car},Infinity,time,dt,d,q)
      }else this.company.draw(p,s,since,time,dt,d,q);
      const chair=occupiedChair(this.game.interior??this.game.outdoorChairs,s);
      position.set(s.x,(chair?chair.y+.954:s.y+spot(p,s.mode)),s.z).project(camera);
      const shown=!photo&&d>1&&d<86&&position.z>0&&position.z<1&&Math.abs(position.x)<.89&&Math.abs(position.y)<.84;
      if(!shown){if(!label.hidden)label.hidden=true;continue}
      const X=Math.round((position.x+1)*.5*innerWidth),Y=Math.round((1-position.y)*.5*innerHeight);
      let name=p.name;
      if(entry.crowd>1)name+=' +'+(entry.crowd-1);
      if(since<2.2)name+=' · Waving';
      else if(p.dance)name+=' · Dancing';
      // Give closer players priority without measuring DOM widths every frame.
      if(r.public){
        const half=20+4*name.length+2*(name.match(/[^\x00-\x7F]/g)?.length||0);
        if(labels.some(l=>Math.abs(X-l.x)<half+l.half&&Math.abs(Y-l.y)<28)){
          if(!label.hidden)label.hidden=true;
          continue
        }
        labels.push({id,x:X,y:Y,half})
      }
      if(label.hidden)label.hidden=false;
      label.style.transform='translate('+X+'px,'+Y+'px) translate(-50%,-100%)';
      setText(label,name)
    }
    this.company.end();
    this.voice.update(listenerPose,voicePoses,room,hotdogPos);
    for(const [id,entry] of this.records){
      entry.label.classList?.toggle('speaking',this.voice.isPeerSpeaking(id))
    }
    if(r.public)this.projectChat(labels,camera,photo);
    if(now-(this.lastMap||0)>128){this.lastMap=now;this.updateMap(now)}
  }
  cleanup(){
    this.directory=null;
    this.hunt?.dispose();this.hunt=null;
    this.voice.detach();
    this.gestures.reset();
    this.chat?.dispose();this.chat=null;
    this.waiting=null;this.told=false;this.liveAt=this.patience=undefined;
    for(const {label} of this.records.values())label.remove();
    this.records.clear();
    this.company?.dispose();this.company=null;
    this.teamPins=[];
    this.atlas.setPeers?.([])
  }
  leave(){
    const r=this.room;
    if(!r)return;
    this.room=null;
    r.leave();this.cleanup();this.updateButton()
  }
}
