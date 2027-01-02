// Proximity voice HUD mic + team channel toggle pills, floating 20s team invite
// popup, and Friends panel voice / team roster controls.
import './voice-ui.css';
import {MIC_LABEL} from './voice-keys.js';
import {TEAM_MAX_SIZE} from './voice.js';
import {icon} from './interface.js';

function escapeHtml(text){
  return String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
}

export function voicePanelMarkup(voice,room){
  const mode=voice?.mode||'off';
  const open=!!voice?.micOpen;
  const active=mode!=='off';
  const soundOff=voice?.audio?.enabled===false;
  const unsupported=room?.public&&room.voiceSupported===false;
  const inTeam=!!voice?.inTeam;
  const scope=voice?.voiceScope==='all'?'all':'team';
  const teamSupported=!!voice?.teamSupported;
  const waitingDirect=!room?.public&&active&&!soundOff&&room?.peers?.size>0&&!room.fast;
  const note=unsupported
    ?'Proximity voice is not enabled on this server.'
    :soundOff&&active
      ?'Sound is off · Turn sound on to hear nearby players or use your mic.'
      :open
        ?waitingDirect
          ?'Connecting direct audio with friends…'
          :inTeam
            ?scope==='all'
              ?`Mic on · Team + nearby players (within 35 m) can hear you. Press ${MIC_LABEL} to mute.`
              :`Mic on · Private team voice only. Outsiders cannot hear you. Press ${MIC_LABEL} to mute.`
            :`Mic on · Only people nearby (within 35 m) can hear you. Press ${MIC_LABEL} anytime to mute.`
        :mode==='listen'
          ?voice?.micUnavailable
            ?'Microphone unavailable · Hearing nearby players within 35 m.'
            :inTeam
              ?`Mic off · Always hearing teammates anywhere on campus. Press ${MIC_LABEL} to open mic.`
              :`Mic off · Hearing nearby players within 35 m. Press ${MIC_LABEL} to open mic.`
          :'Voice disconnected · Click Listen or open your mic to hear nearby players within 35 m.';
  let teamSection='';
  if(!unsupported&&teamSupported){
    if(inTeam){
      const selfId=room?.id!==undefined?String(room.id):null;
      const members=[...voice.teamMembers.values()];
      const maxSize=room?.public?TEAM_MAX_SIZE:4;
      const chips=members.map(m=>{
        const isSelf=selfId!==null&&m.id===selfId;
        const speaking=isSelf?voice.micOpen&&voice.speaking:voice.isPeerSpeaking(m.id);
        const suffix=isSelf&&m.name!=='You'?' · You':'';
        return `<span class="team-chip${speaking?' speaking':''}" dir="auto">${escapeHtml(m.name)}${suffix}</span>`
      }).join('');
      teamSection=`<div class="team-section" data-team-roster>
        <div class="team-section-head">
          <strong>${icon('UsersRound',15)}Team (${members.length}/${maxSize})</strong>
          <button type="button" class="team-leave-btn" data-voice-action="leave-team">Leave team</button>
        </div>
        <div class="team-scope-row">
          <button type="button" class="team-scope-btn" data-voice-action="toggle-scope" data-scope="${scope}"
            aria-pressed="${scope==='all'}"
            title="${scope==='all'?'Switch to private team voice only':'Also speak to nearby players within 35 m'}">
            ${icon(scope==='all'?'Globe':'Lock',15)}
            <span>${scope==='all'?'Team + Nearby':'Team only (private)'}</span>
          </button>
        </div>
        <small>${room?.public?'Only teammates appear on your compass.':'Teammates share in-game locations even with the mic off.'}</small>
        <div class="team-chips">${chips}</div>
      </div>`
    }else{
      teamSection=`<div class="team-hint">${icon('UsersRound',14)}<span>Team up for private voice and teammate markers on the map and compass.</span></div>`
    }
  }
  return `<div class="voice-card" data-voice-panel>
    <div class="voice-card-head">
      <strong>${icon(open?'Mic':'MicOff',16)}Proximity voice</strong>
      ${!unsupported?(active
        ?`<button type="button" class="voice-leave-btn" data-voice-action="leave"
            title="Disconnect voice audio completely">Leave voice</button>`
        :`<button type="button" class="voice-leave-btn" data-voice-action="listen"
            title="Hear nearby players without opening your mic">Listen</button>`):''}
    </div>
    <div class="voice-controls">
      <button type="button" class="voice-mic-btn" data-voice-action="toggle-mic"
        aria-pressed="${open}" ${unsupported?'disabled':''}
        title="${open?`Close mic (${MIC_LABEL})`:`Open mic (${MIC_LABEL})`}">
        ${icon(open?'Mic':'MicOff',16)}<span>${open?'Mic on':'Mic off'}</span><kbd>${MIC_LABEL}</kbd>
      </button>
    </div>
    ${unsupported?'':`<button type="button" class="option voice-background" role="switch" data-do="background-voice"
      aria-checked="${voice?.backgroundVoice!==false}"><span>Voice across tabs<small>${voice?.backgroundMicSupported===false?
        'This server pauses team mics in other tabs.':'Keep listening and keep an open mic live when switching tabs.'}</small></span><i></i></button>`}
    ${teamSection}
    <small class="voice-card-note">${note}</small>
    ${unsupported?'':`<div class="voice-mix">
      <label><span>Voice chat<output data-voice-vol-out>${Math.round((voice?.volume??1)*100)}%</output></span>
        <input type="range" data-voice-volume min="0" max="200" step="5" value="${Math.round((voice?.volume??1)*100)}" aria-label="Voice chat volume" aria-description="Other players’ voices only. Your microphone stays unchanged."></label>
      <label><span>Game sounds<output data-bg-vol-out>${Math.round((voice?.audio?.volume??1)*100)}%</output></span>
        <input type="range" data-bg-volume min="0" max="100" step="5" value="${Math.round((voice?.audio?.volume??1)*100)}" aria-label="Game sounds volume" aria-description="Lake, birds, footsteps and vehicles."></label>
    </div>`}
  </div>`
}

export class VoiceHUD{
  constructor(voice,hud){
    this.voice=voice;
    this.hud=hud||document.getElementById('hud');
    const root=this.root=document.createElement('div');
    if(typeof root?.setAttribute!=='function'||typeof root?.querySelector!=='function'){
      this.mounted=false;
      return
    }
    this.mounted=true;
    root.id='voice-hud';
    root.hidden=true;
    root.innerHTML=`
      <button type="button" class="glass voice-scope-pill" data-voice="scope" data-scope="team" aria-pressed="false" hidden>
        <span class="voice-scope-icon"></span>
        <span class="voice-scope-label">Team</span>
      </button>
      <button type="button" class="glass voice-pill" data-voice="mic" aria-pressed="false" aria-keyshortcuts="${MIC_LABEL}">
        <span class="voice-icon"></span><span class="voice-label">Mic off</span>
      </button>`;
    this.scopeBtn=root.querySelector('[data-voice="scope"]');
    this.scopeIcon=root.querySelector('.voice-scope-icon');
    this.scopeLabel=root.querySelector('.voice-scope-label');
    this.main=root.querySelector('[data-voice="mic"]');
    this.iconBox=root.querySelector('.voice-icon');
    this.label=root.querySelector('.voice-label');

    // Non-blocking floating 20-second team invite popup.
    const inviteEl=this.inviteEl=document.createElement('div');
    inviteEl.id='team-invite';
    inviteEl.setAttribute('role','status');
    inviteEl.setAttribute('aria-live','polite');
    inviteEl.hidden=true;
    inviteEl.innerHTML=`
      <div class="team-invite-head">
        <span class="team-invite-icon">${icon('UsersRound',16)}</span>
        <div class="team-invite-copy">
          <strong class="team-invite-title"></strong>
          <small>Private team voice · Teammate markers on map and compass</small>
        </div>
        <span class="team-invite-timer" data-invite-timer>20s</span>
      </div>
      <div class="team-invite-bar" aria-hidden="true"><div class="team-invite-bar-fill"></div></div>
      <div class="team-invite-actions">
        <button type="button" class="team-invite-accept" data-team-invite="accept">${icon('Check',15)}Accept</button>
        <button type="button" class="team-invite-decline" data-team-invite="decline">${icon('X',15)}Decline</button>
        <span class="team-invite-queue" hidden></span>
      </div>`;
    this.inviteTitle=inviteEl.querySelector('.team-invite-title');
    this.inviteTimer=inviteEl.querySelector('[data-invite-timer]');
    this.inviteFill=inviteEl.querySelector('.team-invite-bar-fill');
    this.inviteQueue=inviteEl.querySelector('.team-invite-queue');
    this.inviteClock=0;

    this.installEvents();
    this.hud?.append?.(root);
    this.hud?.append?.(inviteEl);
    this.render()
  }
  installEvents(){
    if(!this.mounted||!this.main)return;
    this.main.addEventListener('click',()=>{
      this.voice.toggle()
    });
    this.scopeBtn?.addEventListener('click',()=>{
      this.voice.toggleScope()
    });
    this.inviteEl?.addEventListener('click',e=>{
      const btn=e.target.closest('[data-team-invite]');
      if(!btn)return;
      if(btn.dataset.teamInvite==='accept')this.voice.acceptInvite();
      else if(btn.dataset.teamInvite==='decline')this.voice.declineInvite()
    })
  }
  syncInviteClock(){
    if(!this.mounted||!this.inviteEl)return;
    const inv=this.voice.currentInvite;
    if(!inv||!this.voice.active){
      this.inviteEl.hidden=true;
      if(this.inviteClock){clearInterval(this.inviteClock);this.inviteClock=0}
      return
    }
    const now=performance.now();
    const remain=Math.max(0,inv.expiresAt-now);
    if(remain<=0){
      this.voice.pruneExpiredInvites(now,true);
      return
    }
    this.inviteEl.hidden=false;
    const title=inv.name+' wants to team up';
    if(this.inviteTitle.textContent!==title)this.inviteTitle.textContent=title;
    const secs=Math.max(1,Math.ceil(remain/1000));
    const secText=secs+'s';
    if(this.inviteTimer.textContent!==secText)this.inviteTimer.textContent=secText;
    const ratio=Math.max(0,Math.min(1,remain/inv.durationMs));
    this.inviteFill.style.transform=`scaleX(${ratio.toFixed(4)})`;
    const extra=this.voice.pendingInvites.length-1;
    this.inviteQueue.hidden=extra<=0;
    if(extra>0){
      const qText=`+${extra} more`;
      if(this.inviteQueue.textContent!==qText)this.inviteQueue.textContent=qText
    }
    if(!this.inviteClock){
      this.inviteClock=setInterval(()=>this.syncInviteClock(),100)
    }
  }
  render(){
    if(!this.mounted)return;
    const v=this.voice;
    const show=v.active&&!(v.room?.public&&v.room.voiceSupported===false);
    this.root.hidden=!show;
    this.syncInviteClock();
    if(!show)return;
    const open=v.micOpen,talking=open&&v.speaking;
    const symbol=open?'Mic':'MicOff';
    const text=open?'Mic on':'Mic off';
    const title=open
      ?`Close mic (${MIC_LABEL}) · Keep hearing nearby players`
      :v.mode==='listen'
        ?v.micUnavailable
          ?`Retry microphone (${MIC_LABEL}) · Hearing nearby players`
          :`Open mic (${MIC_LABEL}) · Hearing nearby players`
        :`Open mic (${MIC_LABEL}) · Only people nearby (within 35 m) can hear you`;
    this.root.dataset.state=talking?'talking':open?'open':v.mode==='listen'?'muted':'off';
    this.main.setAttribute('aria-pressed',String(open));
    this.main.setAttribute('aria-label',open?'Close mic':'Open mic');
    this.main.title=title+(v.backgroundVoice&&v.backgroundMicSupported?' · Open mic stays live across tabs':'');
    if(this.lastSymbol!==symbol){
      this.lastSymbol=symbol;
      this.iconBox.innerHTML=icon(symbol,17)
    }
    if(this.label.textContent!==text)this.label.textContent=text;

    if(this.scopeBtn){
      const inTeam=v.inTeam;
      this.scopeBtn.hidden=!inTeam;
      if(inTeam){
        const all=v.voiceScope==='all';
        const scopeSymbol=all?'Globe':'Lock';
        const scopeText=all?'Team + Nearby':'Team';
        this.scopeBtn.dataset.scope=all?'all':'team';
        this.scopeBtn.setAttribute('aria-pressed',String(all));
        this.scopeBtn.setAttribute('aria-label',all?'Voice channel: Team and nearby players. Click for team only':'Voice channel: Team only. Click for team and nearby players');
        this.scopeBtn.title=all
          ?'Speaking to team + nearby players (35 m) · Click for private team voice only'
          :'Team voice only (private) · Click to also speak to nearby players (35 m)';
        if(this.lastScopeSymbol!==scopeSymbol){
          this.lastScopeSymbol=scopeSymbol;
          this.scopeIcon.innerHTML=icon(scopeSymbol,15)
        }
        if(this.scopeLabel.textContent!==scopeText)this.scopeLabel.textContent=scopeText
      }
    }
  }
  dispose(){
    if(this.inviteClock){clearInterval(this.inviteClock);this.inviteClock=0}
    this.root.remove();
    this.inviteEl?.remove()
  }
}
