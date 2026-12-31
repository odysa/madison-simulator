// Proximity voice session controller for Friend Rooms (WebRTC) and
// Public Campus (server-enforced 16 kHz mu-law binary WebSocket).
// Strictly opt-in: microphone is never requested until the player enables voice.
import {
  SpatialVoiceMixer,
  VOICE_FRAME_SAMPLES,
  VOICE_RATE,
  encodeUlaw,
  packVoiceFrame
} from './voice-spatial.js';
import {TALK_LABEL} from './voice-keys.js';

const VAD_ON=0.018;
const VAD_OFF=0.011;
const VAD_HOLD_MS=320;
const MODE_KEY='madverse.voiceMode';

function savedVoiceMode(){
  try{
    return globalThis.localStorage?.getItem(MODE_KEY)==='open'?'open':'ptt'
  }catch{return 'ptt'}
}
function saveVoiceMode(mode){
  try{globalThis.localStorage?.setItem(MODE_KEY,mode)}catch{}
}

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
  constructor({audio,toast,onChange,volume=1}={}){
    this.audio=audio||null;
    this.toast=toast||(()=>{});
    this.onChange=onChange||(()=>{});
    this.mixer=new SpatialVoiceMixer(audio,volume);
    this.room=null;
    this.mode='off'; // 'off' | 'ptt' | 'open' | 'listen'
    this.preferredMode=savedVoiceMode();
    this.deafened=false;
    this.pttHeld=false;
    this.speaking=false;
    this.vadUntil=0;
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
    this.probe=new Float32Array(256);
    this.mutedPeers=new Set();
    this.speakingPeers=new Set();
    this.pendingStreams=new Map();
    this.seen=new Set();
    this.enabling=null;
    this.onMuteSync=null;
  }
  get enabled(){return this.mode!=='off'}
  get volume(){return this.mixer.volume}
  get active(){return !!this.room&&!this.room.closed}
  get pttReady(){return this.active&&this.mode==='ptt'&&!this.deafened}
  get supported(){
    if(!this.active)return false;
    return this.room.public?this.room.voiceSupported!==false:typeof RTCPeerConnection==='function'
  }
  attach(room){
    if(this.room===room)return;
    this.detach();
    if(!room||room.closed)return;
    this.room=room;
    if(room.public){
      room.onVoice=(senderId,seq,payload)=>this.receiveWorldVoice(senderId,seq,payload);
    }else{
      room.onAudioTrack=(id,stream)=>{
        if(stream){
          this.pendingStreams.set(String(id),stream);
          if(this.mode!=='off')this.mixer.attachStream(id,stream);
        }else{
          this.pendingStreams.delete(String(id));
          this.mixer.removePeer(id);
          this.speakingPeers.delete(String(id));
        }
      };
    }
    this.notify()
  }
  detach(){
    const room=this.room;
    this.room=null;
    this.enabling=null;
    this.stopMic();
    this.pttHeld=false;
    this.speaking=false;
    this.vadUntil=0;
    this.mode='off';
    this.deafened=false;
    this.mutedPeers.clear();
    this.speakingPeers.clear();
    this.pendingStreams.clear();
    if(room){
      if(room.public){
        room.onVoice=null;
        room.setVoiceListen?.(false);
      }else{
        room.onAudioTrack=null;
        room.setLocalAudioTrack?.(null);
      }
    }
    this.mixer.prune(new Set());
    this.mixer.setDeafened(false);
    this.mixer.setMuted(true);
    this.audio?.setVoiceDuck?.(false);
    this.notify()
  }
  canTransmit(){
    return this.active&&
      (this.mode==='ptt'||this.mode==='open')&&
      !this.deafened&&
      !!this.micTrack&&
      this.audio?.enabled!==false&&
      (typeof document==='undefined'||!document.hidden)
  }
  syncAudioState(){
    const hidden=typeof document!=='undefined'&&document.hidden;
    const soundOff=this.audio?.enabled===false;
    if(hidden||soundOff||this.deafened||this.mode!=='ptt')this.pttHeld=false;
    const receiveMuted=this.mode==='off'||this.deafened||soundOff||hidden;
    this.mixer.setDeafened(this.deafened);
    this.mixer.setMuted(receiveMuted);
    this.audio?.setVoiceDuck?.(!receiveMuted);
    if(this.room?.public){
      this.room.setVoiceListen?.(!receiveMuted);
    }
    const nextSpeaking=this.computeLocalSpeaking(performance.now());
    if(this.micTrack){
      const enabled=this.mode==='open'?this.canTransmit():nextSpeaking;
      if(this.micTrack.enabled!==enabled)this.micTrack.enabled=enabled;
    }
    if(this.rtcGate&&this.mixer.ctx&&this.gateOpen!==nextSpeaking){
      this.gateOpen=nextSpeaking;
      this.rtcGate.gain.setTargetAtTime(nextSpeaking?1:0,this.mixer.ctx.currentTime,0.01)
    }
    if(nextSpeaking!==this.speaking){
      this.speaking=nextSpeaking;
      this.notify()
    }
  }
  computeLocalSpeaking(now){
    if(!this.canTransmit())return false;
    if(this.mode==='ptt')return this.pttHeld;
    if(this.mode==='open')return now<this.vadUntil;
    return false
  }
  async setMode(next){
    if(!this.active)return false;
    if(next==='off'){
      this.enabling=null;
      this.mode='off';
      this.deafened=false;
      this.pttHeld=false;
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
    if(next==='ptt'||next==='open'){
      this.preferredMode=next;
      saveVoiceMode(next)
    }
    if(this.room.public&&this.room.voiceSupported===false){
      this.toast('Proximity voice is unavailable on this server',2600,'MicOff');
      return false
    }
    // In particular, switching an active open mic to push-to-talk must
    // silence the track immediately, even if the audio context is suspended.
    if(!this.enabling&&this.micTrack&&(next==='ptt'||next==='open')){
      this.mode=next;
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
      const hasMic=(next==='ptt'||next==='open')&&await this.startMic(ctx,targetRoom,current);
      if(!current())return false;
      if(hasMic){
        this.mode=next==='open'?'open':'ptt';
        this.deafened=false;
        if(!targetRoom.public){
          targetRoom.setLocalAudioTrack?.(this.rtcTrack||this.micTrack);
        }
      }else{
        this.mode='listen';
        this.deafened=false;
        if(!targetRoom.public)targetRoom.enableDirect?.();
        this.toast('Microphone unavailable · Listen-only voice',2800,'Headphones');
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
    if(this.mode==='off')return this.setMode(this.preferredMode);
    if(this.deafened){this.setDeafened(false);return true}
    return this.setMode('off')
  }
  toggleTalkMode(){
    if(!this.active||this.deafened||(this.mode!=='ptt'&&this.mode!=='open'))return false;
    const next=this.mode==='open'?'ptt':'open';
    this.setMode(next);
    this.toast(next==='open'
      ?'Open mic active · Speak freely'
      :`Push-to-Talk · Hold ${TALK_LABEL} to talk`,2200,'Mic');
    return true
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
      this.pttHeld=false;
      this.speakingPeers.clear();
    }
    this.syncAudioState();
    this.notify()
  }
  setPtt(held){
    if(this.mode!=='ptt'||this.deafened)return false;
    const next=!!held&&this.canTransmit();
    if(next===this.pttHeld)return next;
    this.pttHeld=next;
    this.syncAudioState();
    this.notify();
    return next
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
      this.micAnalyser.fftSize=256;
      this.micSource.connect(this.micAnalyser);
      if(!targetRoom.public&&typeof ctx.createMediaStreamDestination==='function'){
        const gate=ctx.createGain();
        gate.gain.value=0;
        const dest=ctx.createMediaStreamDestination();
        this.rtcGate=gate;this.gateOpen=false;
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
    if(!this.room?.public||!this.canTransmit())return;
    const now=performance.now();
    if(this.mode==='open'){
      const rms=rmsOf(samples);
      if(rms>=VAD_ON||(rms>=VAD_OFF&&now<this.vadUntil)){
        this.vadUntil=now+VAD_HOLD_MS;
      }
    }
    const tx=this.computeLocalSpeaking(now);
    if(tx!==this.speaking){
      this.speaking=tx;
      this.notify()
    }
    if(!tx)return;
    this.seq=(this.seq+1)&0xffff;
    const packet=packVoiceFrame(this.seq,encodeUlaw(samples));
    if(packet)this.room.sendVoice(packet)
  }
  receiveWorldVoice(senderId,seq,payload){
    if(this.mode==='off'||this.deafened||this.audio?.enabled===false)return;
    if(typeof document!=='undefined'&&document.hidden)return;
    const key=String(senderId);
    if(this.mutedPeers.has(key))return;
    this.mixer.pushPacket(key,seq,payload)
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
    this.micTrack=null
  }
  update(listenerPose,peerPoses,roomObj=null){
    if(!this.active)return;
    const now=performance.now();
    // In Friend Rooms, run Open Mic VAD from the mic AnalyserNode each frame.
    if(!this.room.public&&this.mode==='open'&&this.micAnalyser&&this.canTransmit()){
      this.micAnalyser.getFloatTimeDomainData(this.probe);
      const rms=rmsOf(this.probe);
      if(rms>=VAD_ON||(rms>=VAD_OFF&&now<this.vadUntil)){
        this.vadUntil=now+VAD_HOLD_MS;
      }
    }
    this.syncAudioState();
    if(this.mode==='off'){
      if(this.speakingPeers.size){this.speakingPeers.clear();this.notify()}
      return
    }
    this.mixer.setListener(listenerPose);
    const seen=this.seen;seen.clear();
    let changed=false;
    if(peerPoses){
      for(const [id,pose] of peerPoses){
        const key=String(id);
        seen.add(key);
        const res=this.mixer.updatePeer(key,listenerPose,pose,{
          muted:this.mutedPeers.has(key),
          deafened:this.deafened,
          room:roomObj
        });
        const was=this.speakingPeers.has(key);
        if(res.speaking&&!was){this.speakingPeers.add(key);changed=true}
        else if(!res.speaking&&was){this.speakingPeers.delete(key);changed=true}
      }
    }
    for(const id of this.speakingPeers){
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
