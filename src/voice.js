// Proximity voice session controller for Friend Rooms (WebRTC) and
// Public Campus (server-enforced 16 kHz mu-law binary WebSocket).
// Listens automatically on join; microphone is never requested until the player opens their mic.
import {
  SpatialVoiceMixer,
  VOICE_CODEC_HOTDOG_PA,
  VOICE_CODEC_RADIO,
  VOICE_CODEC_ULAW,
  VOICE_FRAME_SAMPLES,
  VOICE_RATE,
  RADIO_HOTDOG_FULL,
  RADIO_HOTDOG_RANGE,
  RADIO_VEHICLE_FULL,
  RADIO_VEHICLE_RANGE,
  encodeUlaw,
  packVoiceFrame,
  radioRangeFor
} from './voice-spatial.js';

const VAD_FLOOR_INIT=0.0025;
const VAD_FLOOR_MIN=0.0008;
const VAD_FLOOR_MAX=0.012;
const VAD_FLOOR_DOWN=0.12;
const VAD_FLOOR_UP=0.025;
const VAD_ON_MIN=0.0055;
const VAD_ON_RATIO=2.4;
const VAD_OFF_MIN=0.0032;
const VAD_OFF_RATIO=1.6;
const VAD_HOLD_MS=650;
const PREROLL_FRAMES=2;
const PROBE_SAMPLES=1024;
const hidden=()=>typeof document!=='undefined'&&document.hidden;
const MIC_ON_TOAST='Mic on · Only people nearby (within 35 m) can hear you';
const MIC_ON_TEAM_TOAST='Mic on · Team voice only (outsiders cannot hear you)';
const MIC_ON_ALL_TOAST='Mic on · Team + nearby players (within 35 m) can hear you';
export const TEAM_INVITE_MS=20000;
export const TEAM_MAX_SIZE=8;

const WORKLET_NAME='madverse-voice-capture';
const WORKLET_CODE=`
class VoiceCaptureProcessor extends AudioWorkletProcessor {
  constructor(options){
    super();
    const rate=options?.processorOptions?.targetRate||${VOICE_RATE};
    this.step=sampleRate/rate;
    this.pos=0;
    this.buf=new Float32Array(${VOICE_FRAME_SAMPLES});
    this.idx=0;
  }
  process(inputs){
    const ch=inputs[0]?.[0];
    if(!ch||!ch.length)return true;
    let pos=this.pos;
    const step=this.step,buf=this.buf;
    let idx=this.idx;
    while(pos<ch.length){
      const i=pos|0,frac=pos-i;
      const a=ch[i],b=i+1<ch.length?ch[i+1]:a;
      buf[idx++]=a+(b-a)*frac;
      if(idx===buf.length){
        const copy=new Float32Array(buf);
        this.port.postMessage(copy,[copy.buffer]);
        idx=0
      }
      pos+=step
    }
    this.pos=pos-ch.length;
    this.idx=idx;
    return true
  }
}
registerProcessor('${WORKLET_NAME}',VoiceCaptureProcessor);
`;

const loadedWorklets=new WeakMap();
async function loadWorklet(ctx){
  if(!ctx?.audioWorklet||typeof Blob==='undefined'||typeof URL?.createObjectURL!=='function')return false;
  let pending=loadedWorklets.get(ctx);
  if(!pending){
    pending=(async()=>{
      const url=URL.createObjectURL(new Blob([WORKLET_CODE],{type:'application/javascript'}));
      try{await ctx.audioWorklet.addModule(url);return true}
      catch{return false}
      finally{URL.revokeObjectURL(url)}
    })();
    loadedWorklets.set(ctx,pending)
  }
  return pending
}

function rmsOf(samples){
  let sum=0;
  for(let i=0;i<samples.length;i++)sum+=samples[i]*samples[i];
  return samples.length?Math.sqrt(sum/samples.length):0
}

export class VoiceController{
  constructor({audio,toast,onChange,volume=1,backgroundVoice=true}={}){
    this.backgroundVoice=backgroundVoice;
    this.backgroundListen=false;
    this.backgroundTrack=null;
    this.audio=audio||null;
    this.toast=toast||(()=>{});
    this.onChange=onChange||(()=>{});
    this.mixer=new SpatialVoiceMixer(audio,volume);
    this.room=null;
    this.mode='off'; // 'off' | 'listen' | 'open'
    this.deafened=false;
    this.micUnavailable=false;
    this.speaking=false;
    this.vadUntil=0;
    this.noiseFloor=VAD_FLOOR_INIT;
    this.preRoll=[];
    this.seq=0;
    this.stream=null;
    this.micTrack=null;
    this.rtcTrack=null;
    this.rtcGate=null;
    this.rtcDest=null;
    this.micSource=null;
    this.micAnalyser=null;
    this.captureNode=null;
    this.silentSink=null;
    this.probe=new Float32Array(PROBE_SAMPLES);
    this.mutedPeers=new Set();
    this.speakingPeers=new Set();
    this.pendingStreams=new Map();
    this.enabling=null;
    this.listenInit=null;
    this.listenTried=false;
    this.listenAudioCtx=null;
    this.unlockBound=null;
    this.teamId=0;
    this.teamMembers=new Map();
    this.voiceScope='team';
    this.pendingInvites=[];
    this.outgoingInvites=new Map();
    this.remoteScopes=new Map();
    this.remoteRadioModes=new Map();
    this.remoteRadioPos=new Map();
    this.remoteRadioAt=new Map();
    this.remoteHotdogPaAt=new Map();
    this.hotdogRadioPeers=new Set();
    this.radioNode=null;
    this.radioActive=false;
    this.radioMode='';
    this.radioRange=0;
    this.radioPos=null;
    this.radioSeq=0;
    this.radioCaptureNode=null;
    this.radioSilentSink=null;
    this.radioRtcDest=null;
    this.radioRtcTrack=null;
    this.radioRtcGate=null;
    this.radioCapturing=null;
    this.onMuteSync=null;
  }
  get hotdogRadioActive(){
    return this.enabled&&!this.deafened&&this.hotdogRadioPeers.size>0
  }
  get enabled(){return this.mode!=='off'}
  get micOpen(){return this.mode==='open'&&!this.deafened}
  get volume(){return this.mixer.volume}
  get active(){return !!this.room&&!this.room.closed}
  get unsupported(){return !!(this.room?.public&&this.room.voiceSupported===false)}
  get supported(){
    if(!this.active)return false;
    return this.room.public?this.room.voiceSupported!==false:typeof RTCPeerConnection==='function'
  }
  get teamSupported(){
    if(!this.active)return false;
    return this.room.public?this.room.teamSupported===true:this.room.teamSupported!==false
  }
  get inTeam(){return this.teamMembers.size>=2}
  get currentInvite(){
    this.pruneExpiredInvites(performance.now(),false);
    return this.pendingInvites[0]||null
  }
  get backgroundMicSupported(){
    return !this.room?.public||!this.inTeam||this.room.voiceGuard===true
  }
  get micOnToast(){
    const notice=!this.inTeam?MIC_ON_TOAST:this.voiceScope==='all'?MIC_ON_ALL_TOAST:MIC_ON_TEAM_TOAST;
    if(!this.backgroundVoice)return notice;
    return notice+(this.backgroundMicSupported?' · Mic stays on across tabs':' · Mic pauses in other tabs')
  }
  isTeammate(id){
    const key=String(id);
    if(!this.inTeam)return false;
    if(this.room?.id!==undefined&&key===String(this.room.id))return false;
    return this.teamMembers.has(key)
  }
  syncCampusInvites(){
    const roster=this.room.roster,previous=this.inviteRoster;
    this.inviteRoster=roster;
    const offline=this.room.status!=='live';
    if(!offline&&(!roster||!previous||roster===previous))return;
    const gone=id=>offline||previous.has(id)&&!roster.has(id);
    this.pendingInvites=this.pendingInvites.filter(inv=>!gone(inv.from));
    for(const id of this.outgoingInvites.keys())if(gone(id))this.outgoingInvites.delete(id)
  }
  isInvitePending(id){
    const exp=this.outgoingInvites.get(String(id));
    return !!exp&&performance.now()<exp
  }
  pruneExpiredInvites(now=performance.now(),notifyOnChange=true){
    let changed=false;
    if(this.pendingInvites.length){
      const next=this.pendingInvites.filter(inv=>now<inv.expiresAt);
      if(next.length!==this.pendingInvites.length){
        this.pendingInvites=next;
        changed=true
      }
    }
    if(this.outgoingInvites.size){
      for(const [id,exp] of this.outgoingInvites){
        if(now>=exp){this.outgoingInvites.delete(id);changed=true}
      }
    }
    if(changed&&notifyOnChange)this.notify();
    return changed
  }
  handleTeamEvent(event){
    if(!event||!this.active)return;
    const now=performance.now();
    this.pruneExpiredInvites(now,false);
    if(event.teamEvent==='invite'){
      const from=String(event.from);
      if(this.isTeammate(from))return;
      const durationMs=Math.max(1000,Math.min(60000,Number(event.expiresMs)||TEAM_INVITE_MS));
      const existing=this.pendingInvites.find(inv=>inv.from===from);
      if(existing){
        existing.name=event.name||existing.name;
        existing.receivedAt=now;
        existing.expiresAt=now+durationMs;
        existing.durationMs=durationMs;
      }else{
        this.pendingInvites.push({
          from,
          name:event.name||'Player '+from,
          receivedAt:now,
          expiresAt:now+durationMs,
          durationMs
        })
      }
      this.notify();
      return
    }
    if(event.teamEvent==='inviteResult'){
      const target=String(event.target);
      const name=this.room?.peers?.get(target)?.name||this.room?.roster?.get(target)||('Player '+target);
      if(event.status==='sent'){
        this.outgoingInvites.set(target,now+TEAM_INVITE_MS);
        this.toast('Team invite sent to '+name,2200,'UsersRound');
      }else{
        this.outgoingInvites.delete(target);
        if(event.status==='declined')this.toast(name+' declined your team invite',2400,'UsersRound');
        else if(event.status==='full')this.toast('Team is full (max '+TEAM_MAX_SIZE+')',2400,'UsersRound');
        else if(event.status==='offline')this.toast(name+' is no longer available',2200,'UsersRound');
        else if(event.status==='expired'){
          this.pendingInvites=this.pendingInvites.filter(inv=>inv.from!==target);
        }
      }
      this.notify();
      return
    }
    if(event.teamEvent==='peerScope'){
      const id=String(event.id);
      if(event.scope==='team'||event.scope==='all')this.remoteScopes.set(id,event.scope);
      else this.remoteScopes.delete(id);
      this.mixHiddenPeer(id);
      return
    }
    if(event.teamEvent==='peerRadio'){
      const id=String(event.id);
      if(event.mode==='hotdog'||event.mode==='car'||event.mode==='moto'){
        this.remoteRadioModes.set(id,event.mode);
        if(event.pos)this.remoteRadioPos.set(id,event.pos);
        else this.remoteRadioPos.delete(id);
      }else{
        this.remoteRadioModes.delete(id);
        this.remoteRadioPos.delete(id);
      }
      this.mixHiddenPeer(id);
      return
    }
    if(event.teamEvent==='state'){
      const wasInTeam=this.inTeam;
      const prevSize=this.teamMembers.size;
      const nextMembers=new Map();
      if(Array.isArray(event.members)&&event.members.length>=2){
        for(const m of event.members){
          const id=String(m.id);
          nextMembers.set(id,{id,name:m.name||this.room?.peers?.get(id)?.name||('Player '+id)})
        }
      }
      // Never let a private mic fall back to nearby players. Friend Room
      // links recompute their routes synchronously after this callback.
      const changed=prevSize!==nextMembers.size||[...nextMembers.keys()].some(id=>!this.teamMembers.has(id))||
        (wasInTeam&&this.teamId!==event.teamId);
      const pausedMic=(changed||this.voiceScope!==event.scope)&&(this.mode==='open'||this.enabling?.mode==='open');
      if(pausedMic)this.silenceMic();
      this.teamMembers=nextMembers;
      this.teamId=nextMembers.size>=2?event.teamId:0;
      this.voiceScope=event.scope==='all'?'all':'team';
      // Clear any pending invites involving current teammates.
      for(const id of nextMembers.keys()){
        this.outgoingInvites.delete(id);
        this.pendingInvites=this.pendingInvites.filter(inv=>inv.from!==id)
      }
      if(pausedMic){
        this.toast('Voice audience changed · Mic off',2800,'MicOff');
      }else if(!wasInTeam&&this.inTeam){
        this.toast('Teamed up · Private team voice on',2800,'Lock');
      }else if(wasInTeam&&!this.inTeam&&prevSize>=2){
        this.toast('Returned to nearby proximity voice',2400,'UsersRound');
      }
      this.notify()
    }
  }
  sendTeamInvite(targetId){
    if(!this.teamSupported)return false;
    const key=String(targetId);
    if(!key||this.isTeammate(key)||this.isInvitePending(key))return false;
    const ok=this.room.sendTeamInvite?.(key)??false;
    if(ok&&!this.outgoingInvites.has(key)){
      this.outgoingInvites.set(key,performance.now()+TEAM_INVITE_MS);
      this.notify()
    }
    return ok
  }
  acceptInvite(fromId){
    const inv=fromId?this.pendingInvites.find(i=>i.from===String(fromId)):this.currentInvite;
    if(!inv)return false;
    this.pendingInvites=this.pendingInvites.filter(i=>i!==inv);
    const ok=this.room?.respondTeamInvite?.(inv.from,true)??false;
    this.notify();
    return ok
  }
  declineInvite(fromId){
    const inv=fromId?this.pendingInvites.find(i=>i.from===String(fromId)):this.currentInvite;
    if(!inv)return false;
    this.pendingInvites=this.pendingInvites.filter(i=>i!==inv);
    const ok=this.room?.respondTeamInvite?.(inv.from,false)??false;
    this.notify();
    return ok
  }
  leaveTeam(){
    if(!this.inTeam)return false;
    const ok=this.room?.leaveTeam?.()??false;
    this.notify();
    return ok
  }
  setVoiceScope(scope){
    if(!this.active||hidden())return false;
    const next=scope==='all'?'all':'team';
    if(next===this.voiceScope&&this.inTeam)return true;
    this.voiceScope=next;
    this.room?.setVoiceScope?.(next);
    if(this.inTeam){
      this.toast(
        next==='all'
          ?'Team + Nearby · People within 35 m can also hear you'
          :'Team voice only · Outsiders cannot hear you',
        2600,
        next==='all'?'Globe':'Lock'
      );
    }
    this.notify();
    return true
  }
  toggleScope(){
    if(!this.inTeam)return false;
    return this.setVoiceScope(this.voiceScope==='all'?'team':'all')
  }
  installUnlockListeners(){
    if(this.unlockBound||typeof window==='undefined'||typeof window.addEventListener!=='function')return;
    const onGesture=()=>this.unlockAudio();
    this.unlockBound=onGesture;
    window.addEventListener('pointerdown',onGesture,{passive:true,capture:true});
    window.addEventListener('keydown',onGesture,{passive:true,capture:true});
  }
  removeUnlockListeners(){
    if(!this.unlockBound||typeof window==='undefined'||typeof window.removeEventListener!=='function')return;
    window.removeEventListener('pointerdown',this.unlockBound,{capture:true});
    window.removeEventListener('keydown',this.unlockBound,{capture:true});
    this.unlockBound=null;
  }
  unlockAudio(){
    if(!this.active||this.mode==='off'||this.deafened||this.audio?.enabled===false){
      this.removeUnlockListeners();
      return
    }
    const ctx=this.mixer.ctx;
    if(ctx&&ctx.state==='suspended'){
      ctx.resume().then(()=>{
        if(this.mixer.ctx?.state==='running')this.removeUnlockListeners();
      }).catch(()=>{});
    }
    for(const entry of this.mixer.peers.values()){
      entry.sink?.play?.().catch(()=>{});
    }
    if(!ctx||ctx.state==='running')this.removeUnlockListeners();
  }
  flushPendingStreams(){
    if(!this.pendingStreams.size||!this.mixer.ctx)return;
    for(const [id,stream] of this.pendingStreams){
      if(this.mixer.peers.get(id)?.stream!==stream){
        this.mixer.attachStream(id,stream);
      }
    }
  }
  activateListen(){
    if(!this.active||this.mode==='off'||this.deafened||this.audio?.enabled===false||this.unsupported)return;
    const room=this.room;
    if(!this.mixer.ctx){
      const audioCtx=this.audio?.ctx||null;
      if(this.listenInit&&this.listenAudioCtx===audioCtx)return;
      if(this.listenTried&&this.listenAudioCtx===audioCtx)return;
      this.listenAudioCtx=audioCtx;
      this.listenTried=true;
      const pending=this.listenInit=Promise.resolve(this.mixer.ensureContext()).then(ctx=>{
        if(this.listenInit===pending)this.listenInit=null;
        if(!ctx||this.room!==room||!this.active||this.mode==='off'||this.deafened||this.audio?.enabled===false)return;
        this.flushPendingStreams();
        if(ctx.state==='suspended')this.installUnlockListeners();
        else this.removeUnlockListeners();
        this.mixer.setMuted(false);
      }).catch(()=>{
        if(this.listenInit===pending)this.listenInit=null;
      });
      if(this.mixer.ctx){
        this.flushPendingStreams();
        if(this.mixer.ctx.state==='suspended')this.installUnlockListeners();
      }
      return
    }
    this.flushPendingStreams();
    if(this.mixer.ctx.state==='suspended'){
      this.mixer.resume();
      if(this.mixer.ctx.state==='suspended')this.installUnlockListeners();
      else this.removeUnlockListeners();
    }else{
      this.removeUnlockListeners();
    }
  }
  attach(room){
    if(this.room===room)return;
    this.detach();
    if(!room||room.closed)return;
    this.room=room;
    this.mode='listen';
    this.micUnavailable=false;
    this.listenInit=null;
    this.listenTried=false;
    this.listenAudioCtx=null;
    room.onTeamEvent=event=>this.handleTeamEvent(event);
    if(room.public){
      room.onVoice=(senderId,seq,payload,codec)=>this.receiveWorldVoice(senderId,seq,payload,codec);
    }else{
      room.onAudioTrack=(id,stream)=>{
        if(stream){
          this.pendingStreams.set(String(id),stream);
          if(this.mode!=='off'&&this.audio?.enabled!==false)this.mixer.attachStream(id,stream);
        }else{
          this.pendingStreams.delete(String(id));
          this.mixer.removePeer(id);
          this.speakingPeers.delete(String(id));
        }
      };
    }
    this.syncAudioState();
    this.syncRadioBroadcast();
    this.notify()
  }
  detach(){
    const room=this.room;
    this.room=null;
    this.listenerPose=this.listenerRoom=null;
    this.backgroundListen=false;this.backgroundTrack=null;
    this.enabling=null;
    this.listenInit=null;
    this.listenTried=false;
    this.listenAudioCtx=null;
    this.removeUnlockListeners();
    this.stopRadioCapture();
    this.radioActive=false;
    this.radioMode='';
    this.radioRange=0;
    this.radioNode=null;
    this.stopMic();
    this.speaking=false;
    this.vadUntil=0;
    this.noiseFloor=VAD_FLOOR_INIT;
    this.preRoll.length=0;
    this.mode='off';
    this.deafened=false;
    this.micUnavailable=false;
    this.mutedPeers.clear();
    this.speakingPeers.clear();
    this.pendingStreams.clear();
    this.teamId=0;
    this.teamMembers.clear();
    this.voiceScope='team';
    this.pendingInvites=[];
    this.inviteRoster=undefined;
    this.outgoingInvites.clear();
    this.remoteScopes.clear();
    this.remoteRadioModes.clear();
    this.remoteRadioPos.clear();
    this.remoteRadioAt.clear();
    this.remoteHotdogPaAt.clear();
    this.hotdogRadioPeers.clear();
    if(room){
      room.onTeamEvent=null;
      if(room.public){
        room.onVoice=null;
        room.setVoiceListen?.(false);
      }else{
        room.onAudioTrack=null;
        if(room.setAudioRoute)room.setAudioRoute();
        else{
          room.setLocalAudioTrack?.(null);
          room.setRadioState?.('',0);
          room.setMicActive?.(false)
        }
      }
    }
    this.mixer.prune(new Set());
    this.mixer.setDeafened(false);
    this.mixer.setMuted(true);
    this.audio?.setVoiceDuck?.(false);
    this.notify()
  }
  silenceMic(){
    this.enabling=null;
    this.backgroundTrack=null;
    this.stopMic();
    this.mode='listen';
    this.speaking=false;
    this.vadUntil=0;
    this.syncAudioState();
    this.notify()
  }
  setBackgroundVoice(value){
    this.backgroundVoice=!!value;
    if(!value){this.backgroundListen=false;this.backgroundTrack=null}
    this.syncAudioState();
    this.notify()
  }
  visibilityChanged(){
    // Only carry an existing voice session and the exact live track across
    // a tab switch. A pending permission grant cannot opt itself in.
    const away=hidden();
    this.backgroundListen=away&&this.backgroundVoice&&this.active&&this.enabled&&
      !this.deafened&&this.audio?.enabled!==false&&!this.unsupported;
    this.backgroundTrack=this.backgroundListen&&this.micOpen&&this.micTrack?.enabled&&
      this.backgroundMicSupported?this.micTrack:null;
    if(away&&this.enabling?.mode==='open')this.silenceMic();
    this.syncAudioState()
  }
  mixHiddenPeer(key){
    if(!hidden()||!this.listenerPose||!this.backgroundListen)return;
    const teammate=this.isTeammate(key);
    const muted=this.mutedPeers.has(key)||this.remoteRadioModes.has(key)||
      (!teammate&&this.remoteScopes.get(key)==='team');
    this.mixer.updatePeer(key,this.listenerPose,this.room.peers?.get(key)?.motion?.samples?.at(-1),{
      teammate,muted,room:this.listenerRoom
    })
  }
  canTransmit(){
    return this.active&&
      this.mode==='open'&&
      !this.deafened&&
      !!this.micTrack&&
      this.audio?.enabled!==false&&
      this.micTrack.readyState!=='ended'&&
      (!hidden()||this.backgroundVoice&&this.backgroundTrack===this.micTrack)
  }
  peerWantsDirect(){
    const peers=this.room?.peers;
    if(!peers)return false;
    for(const peer of peers.values()){
      if(peer?.direct)return true
    }
    return false
  }
  syncAudioState(){
    const hidden=typeof document!=='undefined'&&document.hidden;
    const soundOff=this.audio?.enabled===false;
    const unsupported=this.unsupported;
    if(this.room?.status&&this.room.status!=='live'&&(this.micTrack||this.enabling?.mode==='open')){
      this.silenceMic();
      return
    }
    if(hidden&&(this.mode!=='open'||this.deafened||soundOff||unsupported))this.backgroundTrack=null;
    if(hidden&&(this.mode==='off'||this.deafened||soundOff||unsupported))this.backgroundListen=false;
    const receiveMuted=this.mode==='off'||this.deafened||soundOff||(hidden&&!this.backgroundListen);
    const listening=this.active&&!receiveMuted&&!unsupported;
    this.mixer.setDeafened(this.deafened);
    this.mixer.setMuted(receiveMuted||unsupported);
    this.audio?.setVoiceDuck?.(listening);
    if(this.room?.public){
      this.room.setVoiceListen?.(!receiveMuted);
    }else if(listening&&!this.room.direct&&this.peerWantsDirect()){
      this.room.enableDirect?.();
    }
    if(listening){
      this.activateListen();
    }else{
      this.removeUnlockListeners();
    }
    if(hidden&&listening&&!this.room.public){
      for(const id of this.pendingStreams.keys())this.mixHiddenPeer(id)
    }
    const open=this.canTransmit();
    if(!open)this.preRoll.length=0;
    const nextSpeaking=this.computeLocalSpeaking(performance.now());
    if(this.micTrack){
      this.micTrack.enabled=open;
    }
    if(this.rtcGate&&this.mixer.ctx){
      this.rtcGate.gain.setTargetAtTime(open?1:0,this.mixer.ctx.currentTime,0.015)
    }
    this.syncRadioBroadcast();
    if(nextSpeaking!==this.speaking){
      this.speaking=nextSpeaking;
      this.notify()
    }
  }
  setRadioSource({node=null,active=false,mode='',range=0,pos=null}={}){
    const nextMode=mode==='hotdog'||mode==='car'||mode==='moto'?mode:'';
    const nextRange=nextMode?(range||radioRangeFor(nextMode)):0;
    const nextActive=!!(active&&node&&nextRange>0);
    const nodeChanged=this.radioNode!==node;
    if(nodeChanged)this.stopRadioCapture();
    this.radioNode=node||null;
    this.radioActive=nextActive;
    this.radioMode=nextActive?nextMode:'';
    this.radioRange=nextActive?nextRange:0;
    this.radioPos=nextActive&&pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.z)
      ?{x:pos.x,y:Number.isFinite(pos.y)?pos.y:0,z:pos.z,interior:0}:null;
    this.syncRadioBroadcast()
  }
  canBroadcastRadio(){
    if(!this.active||!this.enabled||!this.radioActive||!this.radioNode||this.radioRange<=0||
      this.deafened||this.audio?.enabled===false||(typeof document!=='undefined'&&document.hidden)){
      return false
    }
    if(this.room.public){
      if(this.room.radioSupported!==true)return false;
      if(this.radioPos){
        return this.room.parkedRadioSupported===true&&this.radioMode==='hotdog'
      }
    }
    return true
  }
  syncRadioBroadcast(){
    const tx=this.canBroadcastRadio();
    if(!this.active)return;
    if(this.room.public){
      if(!tx||this.room.voiceSupported===false){
        this.stopRadioCapture();
        return
      }
      if(!this.radioCaptureNode&&!this.radioCapturing){
        const ctx=this.audio?.ctx||this.mixer.ctx;
        if(ctx&&ctx.state!=='closed')this.startRadioCapture(ctx)
      }
      return
    }
    // Friend Rooms (WebRTC): fail closed on simultaneous mic + PA so team-only
    // microphone audio can never share a MediaStreamTrack with public PA routing.
    const micOpen=this.canTransmit();
    const radioOnly=tx&&!micOpen;
    const ctx=this.audio?.ctx||this.mixer.ctx;
    if(radioOnly&&ctx&&ctx.state!=='closed'&&typeof ctx.createMediaStreamDestination==='function'){
      if(!this.radioRtcDest){
        this.radioRtcDest=ctx.createMediaStreamDestination();
        this.radioRtcTrack=this.radioRtcDest.stream.getAudioTracks()[0]||null;
      }
      if(!this.radioRtcGate){
        try{
          const gate=ctx.createGain();
          gate.gain.value=1;
          this.radioNode.connect(gate);
          gate.connect(this.radioRtcDest);
          this.radioRtcGate=gate
        }catch{}
      }else{
        this.radioRtcGate.gain.setTargetAtTime(1,ctx.currentTime,0.015)
      }
      if(this.room.setAudioRoute){
        this.room.setAudioRoute({
          track:this.radioRtcTrack||null,
          micActive:false,
          radioMode:this.radioMode,
          radioRange:this.radioRange,
          radioPos:this.radioPos
        })
      }else{
        this.room.setLocalAudioTrack?.(null);
        this.room.setMicActive?.(false);
        this.room.setRadioState?.(this.radioMode,this.radioRange);
        if(this.radioRtcTrack)this.room.setLocalAudioTrack?.(this.radioRtcTrack)
      }
    }else{
      if(this.radioRtcGate&&ctx&&ctx.state!=='closed'){
        this.radioRtcGate.gain.setTargetAtTime(0,ctx.currentTime,0.015)
      }
      const micTrack=micOpen?(this.rtcTrack||this.micTrack):null;
      if(this.room.setAudioRoute){
        this.room.setAudioRoute({
          track:micTrack,
          micActive:micOpen,
          radioMode:'',
          radioRange:0
        })
      }else{
        this.room.setLocalAudioTrack?.(null);
        this.room.setRadioState?.('',0);
        this.room.setMicActive?.(micOpen);
        if(micTrack)this.room.setLocalAudioTrack?.(micTrack)
      }
    }
  }
  async startRadioCapture(ctx){
    const source=this.radioNode,room=this.room;
    if(!source||!room?.public)return;
    const token=this.radioCapturing={source,room};
    const stillValid=()=>this.radioCapturing===token&&this.radioNode===source&&this.room===room&&this.canBroadcastRadio();
    const handleFrame=(node,samples)=>{
      if(this.radioCaptureNode!==node||this.room!==room||!this.canBroadcastRadio())return;
      this.radioSeq=(this.radioSeq+1)&0xffff;
      const codec=this.radioPos&&this.radioMode==='hotdog'?VOICE_CODEC_HOTDOG_PA:VOICE_CODEC_RADIO;
      const packet=packVoiceFrame(this.radioSeq,encodeUlaw(samples),codec);
      if(packet)this.room.sendVoice(packet)
    };
    const ok=await loadWorklet(ctx);
    if(!stillValid())return;
    this.radioCapturing=null;
    if(ok&&typeof AudioWorkletNode==='function'){
      try{
        const node=new AudioWorkletNode(ctx,WORKLET_NAME,{
          numberOfInputs:1,numberOfOutputs:1,channelCount:1,
          processorOptions:{targetRate:VOICE_RATE}
        });
        const sink=ctx.createGain();
        sink.gain.value=0;
        node.port.onmessage=e=>{if(e.data instanceof Float32Array)handleFrame(node,e.data)};
        source.connect(node);
        node.connect(sink);
        sink.connect(ctx.destination);
        this.radioCaptureNode=node;
        this.radioSilentSink=sink;
        return
      }catch{}
    }
    if(typeof ctx.createScriptProcessor==='function'){
      const node=ctx.createScriptProcessor(2048,1,1);
      const sink=ctx.createGain();
      sink.gain.value=0;
      const step=ctx.sampleRate/VOICE_RATE;
      let pos=0,idx=0;
      const buf=new Float32Array(VOICE_FRAME_SAMPLES);
      node.onaudioprocess=e=>{
        const ch=e.inputBuffer.getChannelData(0);
        while(pos<ch.length){
          const i=pos|0,frac=pos-i;
          const a=ch[i],b=i+1<ch.length?ch[i+1]:a;
          buf[idx++]=a+(b-a)*frac;
          if(idx===buf.length){handleFrame(node,buf);idx=0}
          pos+=step
        }
        pos-=ch.length
      };
      source.connect(node);
      node.connect(sink);
      sink.connect(ctx.destination);
      this.radioCaptureNode=node;
      this.radioSilentSink=sink
    }
  }
  stopRadioCapture(){
    this.radioCapturing=null;
    if(this.radioCaptureNode){
      try{this.radioNode?.disconnect(this.radioCaptureNode)}catch{}
      try{
        if(this.radioCaptureNode.port)this.radioCaptureNode.port.onmessage=null;
        this.radioCaptureNode.onaudioprocess=null;
        this.radioCaptureNode.disconnect()
      }catch{}
      this.radioCaptureNode=null
    }
    if(this.radioSilentSink){try{this.radioSilentSink.disconnect()}catch{}this.radioSilentSink=null}
    if(this.radioRtcGate){
      try{this.radioNode?.disconnect(this.radioRtcGate)}catch{}
      try{this.radioRtcGate.disconnect()}catch{}
      this.radioRtcGate=null
    }
    if(this.radioRtcDest){
      for(const track of this.radioRtcDest.stream.getTracks()){try{track.stop()}catch{}}
      this.radioRtcDest=null
    }
    this.radioRtcTrack=null
  }
  computeLocalSpeaking(now){
    return this.canTransmit()&&now<this.vadUntil
  }
  updateVad(rms,now){
    const vadOn=Math.max(VAD_ON_MIN,this.noiseFloor*VAD_ON_RATIO);
    const vadOff=Math.max(VAD_OFF_MIN,this.noiseFloor*VAD_OFF_RATIO);
    const active=now<this.vadUntil;
    const triggered=rms>=vadOn||(rms>=vadOff&&active);
    if(triggered){
      this.vadUntil=now+VAD_HOLD_MS;
    }
    if(rms<this.noiseFloor){
      this.noiseFloor+=(rms-this.noiseFloor)*VAD_FLOOR_DOWN;
    }else if(!triggered||rms<=VAD_FLOOR_MAX){
      this.noiseFloor+=(Math.min(rms,VAD_FLOOR_MAX)-this.noiseFloor)*VAD_FLOOR_UP;
    }
    if(this.noiseFloor<VAD_FLOOR_MIN)this.noiseFloor=VAD_FLOOR_MIN;
    else if(this.noiseFloor>VAD_FLOOR_MAX)this.noiseFloor=VAD_FLOOR_MAX;
    return this.computeLocalSpeaking(now)
  }
  async setMode(next){
    if(!this.active)return false;
    if(next==='open'&&hidden())return false;
    if(next!=='off'&&next!=='listen'&&next!=='open')return false;
    if(next==='off'){
      this.enabling=null;
      this.mode='off';
      this.micUnavailable=false;
      this.deafened=false;
      this.speaking=false;
      this.vadUntil=0;
      this.stopMic();
      if(this.room.public)this.room.setVoiceListen?.(false);
      else this.room.setLocalAudioTrack?.(null);
      this.speakingPeers.clear();
      this.syncAudioState();
      this.notify();
      return true
    }
    if(this.room.public&&this.room.voiceSupported===false){
      this.toast('Proximity voice is unavailable on this server',2600,'MicOff');
      return false
    }
    // Switching between Mic on ('open') and Mic off while connected ('listen')
    // silences or re-enables the existing mic track immediately without re-prompting.
    if(!this.enabling&&this.micTrack){
      const wasOpen=this.mode==='open'&&!this.deafened;
      this.mode=next;
      this.deafened=false;
      if(next==='listen'){
        this.speaking=false;
        this.vadUntil=0;
        this.preRoll.length=0
      }
      this.syncAudioState();
      if(next==='open'&&!wasOpen)this.toast(this.micOnToast,2800,'Mic');
      this.notify();
      return true
    }
    if(!this.enabling&&next==='listen'&&this.mode==='listen'){
      this.deafened=false;
      this.syncAudioState();
      this.notify();
      return true
    }
    // A browser permission prompt can outlive Off, a mode change or a rejoin.
    // Only the latest request may install a stream or publish its state.
    if(this.enabling?.mode===next)return this.enabling.promise;
    if(this.enabling)this.stopMic();
    const targetRoom=this.room;
    const request=this.enabling={mode:next};
    const current=()=>this.enabling===request&&this.room===targetRoom&&this.active;
    request.promise=(async()=>{
      const ctx=await this.mixer.ensureContext();
      if(!current())return false;
      if(!ctx){
        this.toast('Voice requires Web Audio support',2600,'MicOff');
        return false
      }
      // Attach any pending remote WebRTC streams that arrived before voice was enabled.
      for(const [id,stream] of this.pendingStreams)this.mixer.attachStream(id,stream);
      const hasMic=next==='open'&&await this.startMic(ctx,targetRoom,current);
      if(!current())return false;
      if(hasMic){
        this.mode='open';
        this.micUnavailable=false;
        this.deafened=false;
        this.toast(this.micOnToast,2800,'Mic');
      }else{
        this.mode='listen';
        this.deafened=false;
        if(!targetRoom.public&&this.audio?.enabled!==false)targetRoom.enableDirect?.();
        if(next==='open'){
          this.micUnavailable=true;
          this.toast('Microphone unavailable · Listening to nearby voice',2800,'Headphones');
        }else{
          this.micUnavailable=false;
        }
      }
      this.syncAudioState();
      this.notify();
      return true
    })();
    try{return await request.promise}
    finally{
      if(this.enabling===request){
        this.enabling=null;
        if(!this.active)this.stopMic()
      }
    }
  }
  async toggle(){
    if(!this.active)return false;
    if(this.enabling?.mode==='open')return this.setMode(this.mode==='listen'?'listen':'off');
    if(this.mode==='open'&&!this.deafened)return this.setMode('listen');
    return this.setMode('open')
  }
  setVolume(volume){
    const next=this.mixer.setVolume(volume);
    this.notify();
    return next
  }
  setDeafened(deafened){
    if(this.mode==='off')return;
    const next=!!deafened;
    if(next===this.deafened)return;
    this.deafened=next;
    if(next){
      this.speaking=false;
      this.vadUntil=0;
      this.preRoll.length=0;
      this.speakingPeers.clear();
    }
    this.syncAudioState();
    this.notify()
  }
  togglePeerMute(id){
    const key=String(id);
    const muted=!this.mutedPeers.has(key);
    this.setPeerMuted(key,muted,true);
    return muted
  }
  setPeerMuted(id,muted,syncChat=false){
    const key=String(id);
    if(muted){
      this.mutedPeers.add(key);
      this.speakingPeers.delete(key);
    }else{
      this.mutedPeers.delete(key);
    }
    this.mixHiddenPeer(key);
    if(syncChat)this.onMuteSync?.(key,muted);
    this.notify()
  }
  isPeerMuted(id){return this.mutedPeers.has(String(id))}
  isPeerSpeaking(id){return this.speakingPeers.has(String(id))}
  async startMic(ctx,targetRoom,current){
    if(typeof navigator==='undefined'||!navigator.mediaDevices?.getUserMedia)return false;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({
        audio:{
          echoCancellation:true,
          noiseSuppression:true,
          autoGainControl:true,
          channelCount:1
        }
      });
      if(!current()){
        for(const t of stream.getTracks())t.stop();
        return false
      }
      const track=stream.getAudioTracks()[0];
      if(!track){
        for(const t of stream.getTracks())t.stop();
        return false
      }
      track.enabled=false;
      this.stream=stream;
      this.micTrack=track;
      this.micSource=ctx.createMediaStreamSource(stream);
      this.micAnalyser=ctx.createAnalyser();
      this.micAnalyser.fftSize=PROBE_SAMPLES;
      this.micSource.connect(this.micAnalyser);
      if(!targetRoom.public&&typeof ctx.createMediaStreamDestination==='function'){
        const gate=ctx.createGain();
        gate.gain.value=0;
        const dest=ctx.createMediaStreamDestination();
        this.rtcGate=gate;
        this.rtcDest=dest;
        this.micSource.connect(gate);
        gate.connect(dest);
        this.rtcTrack=dest.stream.getAudioTracks()[0]||track
      }else{
        this.rtcTrack=track
      }
      if(targetRoom.public){
        await this.startWorldCapture(ctx,current);
        if(!current())return false;
        if(!this.captureNode){
          this.stopMic();
          return false
        }
      }
      return true
    }catch{
      if(current())this.stopMic();
      return false
    }
  }
  async startWorldCapture(ctx,current){
    const source=this.micSource;
    const handleFrame=samples=>{
      if(this.micSource===source)this.onCapturedFrame(samples)
    };
    const ok=await loadWorklet(ctx);
    if(!current())return;
    if(ok&&typeof AudioWorkletNode==='function'){
      try{
        const node=new AudioWorkletNode(ctx,WORKLET_NAME,{
          numberOfInputs:1,numberOfOutputs:1,channelCount:1,
          processorOptions:{targetRate:VOICE_RATE}
        });
        // Connect through a 0-gain sink so Chromium actively pulls the worklet.
        const sink=ctx.createGain();
        sink.gain.value=0;
        node.port.onmessage=e=>{if(e.data instanceof Float32Array)handleFrame(e.data)};
        this.micSource.connect(node);
        node.connect(sink);
        sink.connect(ctx.destination);
        this.captureNode=node;
        this.silentSink=sink;
        return
      }catch{}
    }
    // Fallback for environments without AudioWorklet.
    if(typeof ctx.createScriptProcessor==='function'){
      const node=ctx.createScriptProcessor(2048,1,1);
      const sink=ctx.createGain();
      sink.gain.value=0;
      const step=ctx.sampleRate/VOICE_RATE;
      let pos=0,idx=0;
      const buf=new Float32Array(VOICE_FRAME_SAMPLES);
      node.onaudioprocess=e=>{
        const ch=e.inputBuffer.getChannelData(0);
        while(pos<ch.length){
          const i=pos|0,frac=pos-i;
          const a=ch[i],b=i+1<ch.length?ch[i+1]:a;
          buf[idx++]=a+(b-a)*frac;
          if(idx===buf.length){
            handleFrame(buf);
            idx=0
          }
          pos+=step
        }
        pos-=ch.length
      };
      this.micSource.connect(node);
      node.connect(sink);
      sink.connect(ctx.destination);
      this.captureNode=node;
      this.silentSink=sink
    }
  }
  onCapturedFrame(samples){
    if(!this.room?.public||!this.canTransmit()){
      this.preRoll.length=0;
      return
    }
    const now=performance.now();
    const wasTx=this.speaking;
    const tx=this.updateVad(rmsOf(samples),now);
    if(tx!==this.speaking){
      this.speaking=tx;
      this.notify()
    }
    if(!tx){
      this.preRoll.push(new Float32Array(samples));
      if(this.preRoll.length>PREROLL_FRAMES)this.preRoll.shift();
      return
    }
    if(!wasTx&&this.preRoll.length){
      const buffered=this.preRoll.splice(0);
      for(const frame of buffered)this.sendCapturedFrame(frame);
    }
    this.sendCapturedFrame(samples)
  }
  sendCapturedFrame(samples){
    this.seq=(this.seq+1)&0xffff;
    const packet=packVoiceFrame(this.seq,encodeUlaw(samples));
    if(packet)this.room.sendVoice(packet,this.room.voiceGuard?{
      team:this.teamId,ids:[...this.teamMembers.keys()],all:this.voiceScope==='all'
    }:null)
  }
  receiveWorldVoice(senderId,seq,payload,codec=VOICE_CODEC_ULAW){
    if(this.mode==='off'||this.deafened||this.audio?.enabled===false)return;
    if(hidden()&&(!this.backgroundListen||codec!==VOICE_CODEC_ULAW))return;
    const key=String(senderId);
    if(this.mutedPeers.has(key))return;
    if(!this.mixer.ctx)this.activateListen();
    if(codec===VOICE_CODEC_RADIO||codec===VOICE_CODEC_HOTDOG_PA){
      const now=performance.now();
      if(codec===VOICE_CODEC_HOTDOG_PA){
        this.remoteHotdogPaAt.set(key,now);
        this.remoteRadioAt.delete(key);
      }else{
        this.remoteRadioAt.set(key,now);
        this.remoteHotdogPaAt.delete(key);
      }
      this.mixer.pushPacket('radio:'+key,seq,payload);
      return
    }
    this.mixer.pushPacket(key,seq,payload);
    // Hidden tabs have no render tick to initialize a newly audible peer.
    this.mixHiddenPeer(key)
  }
  stopMic(){
    if(this.captureNode){
      try{
        if(this.captureNode.port)this.captureNode.port.onmessage=null;
        this.captureNode.onaudioprocess=null;
        this.captureNode.disconnect()
      }catch{}
      this.captureNode=null
    }
    if(this.silentSink){try{this.silentSink.disconnect()}catch{}this.silentSink=null}
    if(this.rtcGate){try{this.rtcGate.disconnect()}catch{}this.rtcGate=null}
    if(this.rtcDest){
      for(const track of this.rtcDest.stream.getTracks()){try{track.stop()}catch{}}
      this.rtcDest=null
    }
    this.rtcTrack=null;
    if(this.micAnalyser){try{this.micAnalyser.disconnect()}catch{}this.micAnalyser=null}
    if(this.micSource){try{this.micSource.disconnect()}catch{}this.micSource=null}
    if(this.stream){
      for(const track of this.stream.getTracks()){
        try{track.stop()}catch{}
      }
      this.stream=null
    }
    this.micTrack=null;
    this.preRoll.length=0;
    this.noiseFloor=VAD_FLOOR_INIT
  }
  update(listenerPose,peerPoses,roomObj=null,hotdogPos=null){
    if(!this.active)return;
    const now=performance.now();
    this.pruneExpiredInvites(now,true);
    // In Friend Rooms, run Open Mic VAD from the mic AnalyserNode each frame.
    if(!this.room.public&&this.mode==='open'&&this.micAnalyser&&this.canTransmit()){
      this.micAnalyser.getFloatTimeDomainData(this.probe);
      this.updateVad(rmsOf(this.probe),now);
    }
    this.syncAudioState();
    if(this.mode==='off'){
      if(this.speakingPeers.size){this.speakingPeers.clear();this.notify()}
      return
    }
    this.listenerPose=listenerPose;
    this.listenerRoom=roomObj;
    this.mixer.setListener(listenerPose);
    const seen=new Set();
    let changed=false;
    const selfId=this.room?.id!==undefined?String(this.room.id):null;
    const updateOne=(key,pose,teammate)=>{
      seen.add(key);
      const rMode=!this.room.public?this.remoteRadioModes.get(key):'';
      const rPos=rMode?this.remoteRadioPos.get(key):null;
      const privateOutsider=!teammate&&!this.room.public&&!rMode&&this.remoteScopes.get(key)==='team';
      const range=rMode==='hotdog'?RADIO_HOTDOG_RANGE:(rMode?RADIO_VEHICLE_RANGE:undefined);
      const fullRange=rMode==='hotdog'?RADIO_HOTDOG_FULL:(rMode?RADIO_VEHICLE_FULL:undefined);
      const res=this.mixer.updatePeer(key,listenerPose,rPos||pose,{
        muted:this.mutedPeers.has(key)||privateOutsider,
        deafened:this.deafened,
        room:roomObj,
        teammate:rMode?false:teammate,
        isRadio:!!rMode,
        range,
        fullRange
      });
      if(rMode==='hotdog'&&res.audible)this.hotdogRadioPeers.add(key);
      const was=this.speakingPeers.has(key);
      if(res.speaking&&!was){this.speakingPeers.add(key);changed=true}
      else if(!res.speaking&&was){this.speakingPeers.delete(key);changed=true}
    };
    this.hotdogRadioPeers.clear();
    if(peerPoses){
      for(const [id,pose] of peerPoses){
        const key=String(id);
        updateOne(key,pose,this.isTeammate(key));
        const radioAt=this.remoteRadioAt.get(key);
        if(radioAt&&now-radioAt<650){
          const isHotdog=pose?.mode==='hotdog';
          const radioKey='radio:'+key;
          seen.add(radioKey);
          const mix=this.mixer.updatePeer(radioKey,listenerPose,pose,{
            muted:this.mutedPeers.has(key),
            deafened:this.deafened,
            room:roomObj,
            range:isHotdog?RADIO_HOTDOG_RANGE:RADIO_VEHICLE_RANGE,
            fullRange:isHotdog?RADIO_HOTDOG_FULL:RADIO_VEHICLE_FULL,
            isRadio:true
          });
          if(isHotdog&&mix.audible)this.hotdogRadioPeers.add(key);
        }else if(radioAt){
          this.remoteRadioAt.delete(key)
        }
      }
    }
    for(const key of this.remoteRadioAt.keys())if(!seen.has(key))this.remoteRadioAt.delete(key);
    // Parked / unmanned Hot Dog Mobile PA on Public Campus (server-stamped VOICE_CODEC_HOTDOG_PA).
    // Works even if the owner walked far away and is no longer in peerPoses.
    for(const [key,at] of this.remoteHotdogPaAt){
      if(now-at<650&&hotdogPos&&Number.isFinite(hotdogPos.x)&&Number.isFinite(hotdogPos.z)){
        const radioKey='radio:'+key;
        seen.add(radioKey);
        const mix=this.mixer.updatePeer(radioKey,listenerPose,{x:hotdogPos.x,y:hotdogPos.y||0,z:hotdogPos.z,interior:0},{
          muted:this.mutedPeers.has(key),
          deafened:this.deafened,
          room:roomObj,
          range:RADIO_HOTDOG_RANGE,
          fullRange:RADIO_HOTDOG_FULL,
          isRadio:true
        });
        if(mix.audible)this.hotdogRadioPeers.add(key);
      }else if(now-at>=650){
        this.remoteHotdogPaAt.delete(key)
      }
    }
    // Always keep distant or indoor teammates active in the mixer even outside peerPoses.
    if(this.inTeam){
      for(const key of this.teamMembers.keys()){
        if(key===selfId||seen.has(key))continue;
        updateOne(key,null,true)
      }
    }
    for(const id of [...this.speakingPeers]){
      if(!seen.has(id)){this.speakingPeers.delete(id);changed=true}
    }
    this.mixer.prune(seen);
    if(changed)this.notify()
  }
  notify(){
    this.onChange(this)
  }
  dispose(){
    this.detach();
    this.mixer.dispose()
  }
}
