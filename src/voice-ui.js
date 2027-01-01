// Proximity voice HUD mic toggle pill and Friends panel voice controls.
import './voice-ui.css';
import {MIC_LABEL} from './voice-keys.js';
import {icon} from './interface.js';

export function voicePanelMarkup(voice,room){
  const mode=voice?.mode||'off';
  const open=!!voice?.micOpen;
  const active=mode!=='off';
  const soundOff=voice?.audio?.enabled===false;
  const unsupported=room?.public&&room.voiceSupported===false;
  const waitingDirect=!room?.public&&active&&!soundOff&&room?.peers?.size>0&&!room.fast;
  const note=unsupported
    ?'Proximity voice is not enabled on this server.'
    :soundOff&&active
      ?'Sound is off · Turn sound on to hear nearby players or use your mic.'
      :open
        ?waitingDirect
          ?'Connecting direct audio with friends…'
          :`Mic on · Only people nearby (within 35 m) can hear you. Press ${MIC_LABEL} anytime to mute.`
        :mode==='listen'
          ?voice?.micUnavailable
            ?'Microphone unavailable · Hearing nearby players within 35 m.'
            :`Mic off · Hearing nearby players within 35 m. Press ${MIC_LABEL} to open mic.`
          :'Voice disconnected · Click Listen or open your mic to hear nearby players within 35 m.';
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
      <button type="button" class="glass voice-pill" data-voice="mic" aria-pressed="false" aria-keyshortcuts="${MIC_LABEL}">
        <span class="voice-icon"></span><span class="voice-label">Mic off</span>
      </button>`;
    this.main=root.querySelector('[data-voice="mic"]');
    this.iconBox=root.querySelector('.voice-icon');
    this.label=root.querySelector('.voice-label');
    this.installEvents();
    this.hud?.append?.(root);
    this.render()
  }
  installEvents(){
    if(!this.mounted||!this.main)return;
    this.main.addEventListener('click',()=>{
      this.voice.toggle()
    })
  }
  render(){
    if(!this.mounted)return;
    const v=this.voice;
    const show=v.active&&!(v.room?.public&&v.room.voiceSupported===false);
    this.root.hidden=!show;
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
    this.main.title=title;
    if(this.lastSymbol!==symbol){
      this.lastSymbol=symbol;
      this.iconBox.innerHTML=icon(symbol,17)
    }
    if(this.label.textContent!==text)this.label.textContent=text
  }
  dispose(){
    this.root.remove()
  }
}
