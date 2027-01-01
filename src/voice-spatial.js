// Pure deterministic 3D proximity voice attenuation, G.711 mu-law codec,
// binary packet framing, and WebAudio HRTF SpatialVoiceMixer.
import {clamp} from './geo.js';
import {together} from './indoor-level.js';

export const VOICE_RANGE=35;
export const VOICE_FULL=5;
export const VOICE_GAIN_BOOST=2.4;
export const VOICE_MAX_VOLUME=2;
export const VOICE_RATE=16000;
export const VOICE_FRAME_MS=40;
export const VOICE_FRAME_SAMPLES=VOICE_RATE*VOICE_FRAME_MS/1000; // 640
export const VOICE_VERSION=1;
export const VOICE_CODEC_ULAW=1;
export const VOICE_CLIENT_HEADER=4;
export const VOICE_SERVER_HEADER=8;
export const VOICE_MIN_PAYLOAD=160;
export const VOICE_MAX_PAYLOAD=960;

// Matches server/go/world.go (redGym = 3, levelGap = 454 cm) and indoor-level.js.
const RED_GYM_ID=3;
const RED_GYM_GAP=4.54;
const RAD=Math.PI/180;
const EAR_HEIGHT=1.65;
const SPEAK_RMS_THRESHOLD=0.007;
const SPEAK_HOLD_MS=450;
const PROBE_SAMPLES=1024;

const heightOf=p=>Number.isFinite(p?.y)?p.y:Number.isFinite(p?.foot)?p.foot:0;

/**
 * Pure deterministic PUBG-style proximity voice attenuation and stereo pan.
 * Audible within 35 m on the same interior and floor; full gain <= 5 m,
 * smooth perceptual rolloff (1 - (d - 5) / 30) ** 1.8 from 5..35 m, silent >= 35 m.
 */
export function voiceMix(listener,speaker,options={}){
  if(options.teammate){
    if(options.muted||options.deafened){
      return {audible:false,distance:Infinity,gain:0,pan:0}
    }
    if(!listener||!speaker||
      !Number.isFinite(listener.x)||!Number.isFinite(listener.z)||
      !Number.isFinite(speaker.x)||!Number.isFinite(speaker.z)){
      return {audible:true,distance:0,gain:1,pan:0}
    }
    const ly=heightOf(listener),sy=heightOf(speaker);
    const dx=speaker.x-listener.x,dy=sy-ly,dz=speaker.z-listener.z;
    const distance=Math.hypot(dx,dy,dz);
    const sameInterior=(listener.interior||0)===(speaker.interior||0);
    let pan=0;
    if(sameInterior&&distance<VOICE_RANGE){
      const hd=Math.hypot(dx,dz);
      if(hd>=0.05){
        const r=(listener.yaw||0)*RAD;
        pan=clamp((dx*Math.cos(r)+dz*Math.sin(r))/hd,-1,1);
      }
    }
    return {audible:true,distance,gain:1,pan}
  }
  if(!listener||!speaker||
    !Number.isFinite(listener.x)||!Number.isFinite(listener.z)||
    !Number.isFinite(speaker.x)||!Number.isFinite(speaker.z)){
    return {audible:false,distance:Infinity,gain:0,pan:0}
  }
  const ly=heightOf(listener),sy=heightOf(speaker);
  const dx=speaker.x-listener.x,dy=sy-ly,dz=speaker.z-listener.z;
  const distance=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(distance)||options.muted||options.deafened){
    return {audible:false,distance,gain:0,pan:0}
  }
  const li=listener.interior||0,si=speaker.interior||0;
  if(li!==si){
    return {audible:false,distance,gain:0,pan:0}
  }
  if(li!==0){
    const room=options.room;
    const sameFloor=room?.floorAt
      ?together(room,listener,speaker)
      :room?.upper
        ?Math.abs(ly-sy)<room.upper-room.floor-0.2
        :(li!==RED_GYM_ID||Math.abs(ly-sy)<RED_GYM_GAP);
    if(!sameFloor)return {audible:false,distance,gain:0,pan:0}
  }
  if(distance>=VOICE_RANGE){
    return {audible:false,distance,gain:0,pan:0}
  }
  const gain=distance<=VOICE_FULL
    ?1
    :Math.pow(clamp(1-(distance-VOICE_FULL)/(VOICE_RANGE-VOICE_FULL)),1.8);
  const hd=Math.hypot(dx,dz);
  let pan=0;
  if(hd>=0.05){
    const r=(listener.yaw||0)*RAD;
    const rightX=Math.cos(r),rightZ=Math.sin(r);
    pan=clamp((dx*rightX+dz*rightZ)/hd,-1,1);
  }
  return {audible:gain>0,distance,gain,pan}
}

// ITU-T G.711 mu-law (8-bit @ 16 kHz = 16 KB/s, 640 B per 40 ms frame).
const ULAW_BIAS=0x84;
const ULAW_CLIP=32635;
const ULAW_DECODE=new Float32Array(256);
for(let i=0;i<256;i++){
  const b=(~i)&0xff;
  const sign=b&0x80;
  const exp=(b>>4)&0x07;
  const mantissa=b&0x0f;
  const mag=(((mantissa<<3)+ULAW_BIAS)<<exp)-ULAW_BIAS;
  ULAW_DECODE[i]=(sign?-mag:mag)/32768;
}

export function linearToUlaw(sample){
  let s=Math.max(-32768,Math.min(32767,Math.round(sample)));
  let sign=0;
  if(s<0){sign=0x80;s=-s}
  if(s>ULAW_CLIP)s=ULAW_CLIP;
  s+=ULAW_BIAS;
  let exp=7;
  for(let mask=0x4000;(s&mask)===0&&exp>0;exp--,mask>>=1){}
  const mantissa=(s>>(exp+3))&0x0f;
  return (~(sign|(exp<<4)|mantissa))&0xff
}

export function ulawToLinear(byte){
  return ULAW_DECODE[byte&0xff]
}

export function encodeUlaw(samples){
  const out=new Uint8Array(samples.length);
  for(let i=0;i<samples.length;i++){
    out[i]=linearToUlaw(clamp(samples[i],-1,1)*32767);
  }
  return out
}

export function decodeUlaw(bytes,target){
  const out=target&&target.length===bytes.length?target:new Float32Array(bytes.length);
  for(let i=0;i<bytes.length;i++)out[i]=ULAW_DECODE[bytes[i]];
  return out
}

export function packVoiceFrame(seq,payload){
  if(!(payload instanceof Uint8Array)||payload.length<VOICE_MIN_PAYLOAD||payload.length>VOICE_MAX_PAYLOAD){
    return null
  }
  const out=new Uint8Array(VOICE_CLIENT_HEADER+payload.length);
  out[0]=VOICE_VERSION;
  out[1]=seq&0xff;
  out[2]=(seq>>8)&0xff;
  out[3]=VOICE_CODEC_ULAW;
  out.set(payload,VOICE_CLIENT_HEADER);
  return out
}

export function unpackClientVoiceFrame(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  if(bytes.byteLength<VOICE_CLIENT_HEADER+VOICE_MIN_PAYLOAD||bytes.byteLength>VOICE_CLIENT_HEADER+VOICE_MAX_PAYLOAD){
    return null
  }
  const version=bytes[0],codec=bytes[3];
  if(version!==VOICE_VERSION||codec!==VOICE_CODEC_ULAW)return null;
  const seq=bytes[1]|(bytes[2]<<8);
  return {version,seq,codec,payload:bytes.subarray(VOICE_CLIENT_HEADER)}
}

export function unpackServerVoiceFrame(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  if(bytes.byteLength<VOICE_SERVER_HEADER+VOICE_MIN_PAYLOAD||bytes.byteLength>VOICE_SERVER_HEADER+VOICE_MAX_PAYLOAD){
    return null
  }
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const senderId=view.getUint32(0,true);
  if(!senderId)return null;
  const version=bytes[4],codec=bytes[7];
  if(version!==VOICE_VERSION||codec!==VOICE_CODEC_ULAW)return null;
  const seq=bytes[5]|(bytes[6]<<8);
  return {senderId,version,seq,codec,payload:bytes.subarray(VOICE_SERVER_HEADER)}
}

function setParam(param,value,now){
  if(!param)return;
  if(typeof param.setTargetAtTime==='function')param.setTargetAtTime(value,now,0.03);
  else param.value=value
}

/**
 * WebAudio HRTF spatial mixer supporting both WebRTC MediaStream peers
 * (Friend Rooms) and decoded 16 kHz mu-law PCM streams (Public Campus).
 */
export class SpatialVoiceMixer{
  constructor(audio=null,volume=1){
    this.audio=audio;
    this.ownCtx=null;
    this.ctx=null;
    this.master=null;
    this.compressor=null;
    this.peers=new Map();
    this.muted=false;
    this.deafened=false;
    this.volume=clamp(Number.isFinite(volume)?volume:1,0,VOICE_MAX_VOLUME);
    this.probe=new Float32Array(PROBE_SAMPLES);
  }
  get active(){
    return !this.muted&&!this.deafened
  }
  masterGain(){
    return this.active?this.volume*VOICE_GAIN_BOOST:0
  }
  setVolume(volume){
    this.volume=clamp(Number.isFinite(volume)?volume:1,0,VOICE_MAX_VOLUME);
    this.syncMaster();
    return this.volume
  }
  resume(){
    if(this.ctx&&this.ctx.state==='suspended'){
      this.ctx.resume().catch(()=>{});
    }
    for(const entry of this.peers.values()){
      entry.sink?.play?.().catch(()=>{});
    }
  }
  async ensureContext(){
    if(this.ctx&&this.ctx.state!=='closed'){
      this.resume();
      return this.ctx
    }
    if(this.ctx&&this.ctx.state==='closed'){
      this.prune(new Set());
      if(this.master){try{this.master.disconnect()}catch{}this.master=null}
      if(this.compressor){try{this.compressor.disconnect()}catch{}this.compressor=null}
      this.ctx=null;this.ownCtx=null
    }
    if(this.audio?.enabled&&!this.audio.ctx){
      this.audio.init?.().catch(()=>{});
    }
    const existing=this.audio?.ctx&&this.audio.ctx.state!=='closed'&&typeof this.audio.ctx.createGain==='function'
      ?this.audio.ctx:null;
    if(!existing&&(typeof window==='undefined'||typeof AudioContext==='undefined'))return null;
    const ctx=existing||(this.ownCtx=new AudioContext());
    this.ctx=ctx;
    this.master=ctx.createGain();
    this.master.gain.value=this.masterGain();
    if(typeof ctx.createDynamicsCompressor==='function'){
      const comp=ctx.createDynamicsCompressor();
      comp.threshold.value=-18;
      comp.knee.value=12;
      comp.ratio.value=4;
      comp.attack.value=0.005;
      comp.release.value=0.12;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.compressor=comp
    }else{
      this.master.connect(ctx.destination)
    }
    this.resume();
    return ctx
  }
  setMuted(muted){
    this.muted=!!muted;
    this.syncMaster()
  }
  setDeafened(deafened){
    this.deafened=!!deafened;
    this.syncMaster()
  }
  syncMaster(){
    if(!this.master||!this.ctx)return;
    setParam(this.master.gain,this.masterGain(),this.ctx.currentTime)
  }
  setListener(pose){
    const ctx=this.ctx;
    if(!ctx||!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.z))return;
    const L=ctx.listener;
    if(!L)return;
    const now=ctx.currentTime;
    const y=heightOf(pose)+EAR_HEIGHT;
    const r=(pose.yaw||0)*RAD;
    const fx=Math.sin(r),fz=-Math.cos(r);
    if(L.positionX){
      setParam(L.positionX,pose.x,now);
      setParam(L.positionY,y,now);
      setParam(L.positionZ,pose.z,now);
      setParam(L.forwardX,fx,now);
      setParam(L.forwardY,0,now);
      setParam(L.forwardZ,fz,now);
      setParam(L.upX,0,now);
      setParam(L.upY,1,now);
      setParam(L.upZ,0,now);
    }else if(typeof L.setPosition==='function'){
      L.setPosition(pose.x,y,pose.z);
      L.setOrientation?.(fx,0,fz,0,1,0);
    }
  }
  ensurePeer(id){
    const key=String(id);
    let entry=this.peers.get(key);
    if(entry)return entry;
    const ctx=this.ctx;
    if(!ctx||!this.master)return null;
    const gain=ctx.createGain();
    gain.gain.value=0;
    let panner=null,stereo=null;
    if(typeof ctx.createPanner==='function'){
      panner=ctx.createPanner();
      panner.panningModel='HRTF';
      // Unity distance factor: PannerNode renders full 3D HRTF directionality,
      // while GainNode enforces our exact deterministic 5..35 m curve + cutoff.
      panner.distanceModel='linear';
      panner.refDistance=10000;
      panner.maxDistance=20000;
      panner.rolloffFactor=0;
      panner.coneInnerAngle=360;
      panner.coneOuterAngle=360;
      panner.connect(gain);
    }else if(typeof ctx.createStereoPanner==='function'){
      stereo=ctx.createStereoPanner();
      stereo.connect(gain);
    }
    gain.connect(this.master);
    entry={
      id:key,panner,stereo,gain,input:panner||stereo||gain,
      source:null,analyser:null,sink:null,stream:null,
      nextTime:0,lastSeq:-1,lastSpeakAt:-Infinity,speaking:false
    };
    this.peers.set(key,entry);
    return entry
  }
  async attachStream(id,stream){
    if(!stream)return;
    const ctx=this.ctx&&this.ctx.state!=='closed'?this.ctx:await this.ensureContext();
    if(!ctx)return;
    const entry=this.ensurePeer(id);
    if(!entry)return;
    if(entry.stream===stream)return;
    this.detachStream(entry);
    entry.stream=stream;
    // Chrome requires attaching a remote WebRTC MediaStream to a muted <audio>
    // element so the audio pipeline pumps frames into MediaStreamAudioSourceNode.
    if(typeof document!=='undefined'){
      const sink=document.createElement('audio');
      sink.autoplay=true;
      sink.playsInline=true;
      sink.muted=true;
      sink.srcObject=stream;
      sink.play?.().catch(()=>{});
      entry.sink=sink;
    }
    try{
      const source=ctx.createMediaStreamSource(stream);
      const analyser=ctx.createAnalyser();
      analyser.fftSize=PROBE_SAMPLES;
      source.connect(analyser);
      analyser.connect(entry.input);
      entry.source=source;
      entry.analyser=analyser;
    }catch{
      this.detachStream(entry);
    }
  }
  detachStream(entry){
    if(!entry)return;
    if(entry.source){try{entry.source.disconnect()}catch{}entry.source=null}
    if(entry.analyser){try{entry.analyser.disconnect()}catch{}entry.analyser=null}
    if(entry.sink){
      try{entry.sink.pause();entry.sink.srcObject=null;entry.sink.remove()}catch{}
      entry.sink=null
    }
    entry.stream=null
  }
  pushPacket(id,seq,payload){
    if(!this.active||!payload?.length)return;
    const ctx=this.ctx;
    if(!ctx)return;
    if(ctx.state==='suspended'){
      this.resume();
      if(ctx.state!=='running')return
    }else if(ctx.state!=='running')return;
    const entry=this.ensurePeer(id);
    if(!entry)return;
    const pcm=decodeUlaw(payload);
    let sum=0;
    for(let i=0;i<pcm.length;i++)sum+=pcm[i]*pcm[i];
    const rms=Math.sqrt(sum/pcm.length);
    if(rms>=SPEAK_RMS_THRESHOLD)entry.lastSpeakAt=performance.now();
    // Apply a tiny 2 ms edge ramp on packet boundaries to prevent clicks on drops.
    const ramp=Math.min(32,pcm.length>>2);
    const gap=entry.lastSeq>=0&&((seq-entry.lastSeq+65536)&0xffff)!==1;
    entry.lastSeq=seq;
    if(gap){
      for(let i=0;i<ramp;i++){
        const k=i/ramp;
        pcm[i]*=k;
        pcm[pcm.length-1-i]*=k;
      }
    }
    const buf=ctx.createBuffer(1,pcm.length,VOICE_RATE);
    buf.copyToChannel(pcm,0);
    const src=ctx.createBufferSource();
    src.buffer=buf;
    src.connect(entry.input);
    const now=ctx.currentTime;
    if(entry.nextTime<now+0.008||entry.nextTime>now+0.28){
      entry.nextTime=now+0.045;
    }
    const startAt=entry.nextTime;
    entry.nextTime=startAt+buf.duration;
    src.onended=()=>{try{src.disconnect()}catch{}};
    try{src.start(startAt)}catch{try{src.disconnect()}catch{}}
  }
  updatePeer(id,listener,speaker,options={}){
    const key=String(id);
    const mix=voiceMix(listener,speaker,{...options,deafened:this.deafened||options.deafened});
    const entry=this.peers.get(key);
    if(!entry)return {...mix,speaking:false};
    const ctx=this.ctx;
    if(ctx){
      const now=ctx.currentTime;
      const nearbySpatial=!options.teammate||
        (speaker&&Number.isFinite(speaker.x)&&Number.isFinite(speaker.z)&&
          (listener?.interior||0)===(speaker.interior||0)&&mix.distance<VOICE_RANGE);
      if(entry.panner){
        const px=nearbySpatial&&Number.isFinite(speaker?.x)?speaker.x:listener?.x;
        const pz=nearbySpatial&&Number.isFinite(speaker?.z)?speaker.z:listener?.z;
        const py=(nearbySpatial&&speaker?heightOf(speaker):heightOf(listener))+EAR_HEIGHT;
        if(Number.isFinite(px)&&Number.isFinite(pz)){
          if(entry.panner.positionX){
            setParam(entry.panner.positionX,px,now);
            setParam(entry.panner.positionY,py,now);
            setParam(entry.panner.positionZ,pz,now);
          }else if(typeof entry.panner.setPosition==='function'){
            entry.panner.setPosition(px,py,pz);
          }
        }
      }else if(entry.stereo){
        setParam(entry.stereo.pan,mix.pan,now);
      }
      entry.gain.gain.setTargetAtTime(mix.gain,now,0.035);
    }
    const nowMs=performance.now();
    if(entry.analyser&&mix.audible&&this.active){
      entry.analyser.getFloatTimeDomainData(this.probe);
      let sum=0;
      for(let i=0;i<this.probe.length;i++)sum+=this.probe[i]*this.probe[i];
      if(Math.sqrt(sum/this.probe.length)>=SPEAK_RMS_THRESHOLD)entry.lastSpeakAt=nowMs;
    }
    entry.speaking=mix.audible&&this.active&&!options.muted&&(nowMs-entry.lastSpeakAt<SPEAK_HOLD_MS);
    return {...mix,speaking:entry.speaking}
  }
  removePeer(id){
    const key=String(id);
    const entry=this.peers.get(key);
    if(!entry)return;
    this.detachStream(entry);
    try{entry.panner?.disconnect()}catch{}
    try{entry.stereo?.disconnect()}catch{}
    try{entry.gain?.disconnect()}catch{}
    this.peers.delete(key)
  }
  prune(validIds){
    for(const id of [...this.peers.keys()])if(!validIds.has(id))this.removePeer(id)
  }
  dispose(){
    for(const id of [...this.peers.keys()])this.removePeer(id);
    if(this.master){try{this.master.disconnect()}catch{}this.master=null}
    if(this.compressor){try{this.compressor.disconnect()}catch{}this.compressor=null}
    if(this.ownCtx){
      this.ownCtx.close().catch(()=>{});
      this.ownCtx=null
    }
    this.ctx=null
  }
}
