// One connection per pair for poses and optional audio. The lower public ID always initiates,
// even if both devices join together. Wait for ICE candidates in a single
// description so signaling remains bounded on a slow connection.
import {validSample,validSignal} from './room-wire.js';
import {validActivity} from './presence.js';

function gathering(pc){
  if(pc.iceGatheringState==='complete')return Promise.resolve();
  return new Promise(resolve=>{
    const complete=()=>{if(pc.iceGatheringState==='complete')finish()};
    const timeout=setTimeout(finish,2200);
    function finish(){
      clearTimeout(timeout);pc.removeEventListener('icegatheringstatechange',complete);resolve()
    }
    pc.addEventListener('icegatheringstatechange',complete)
  })
}
export class RoomLink {
  constructor({remote,send,receive,activity,team,turns,onOpen,onTrack,localTrack=null,iceServers}){
    Object.assign(this,{remote,signal:send,receive,activity,team,turns,onOpen,onTrack,localTrack,iceServers});
    this.generation=0;
    this.retry=0;
    this.last=0;
    this.audioSender=null;
    this.requestAt=0
  }
  // A dead channel can read as open for minutes, and ICE also reports a weak
  // signal that heals by itself. Ten silent seconds tell the two apart.
  get open(){
    return this.channel?.readyState==='open'&&
      !(performance.now()-this.last>10000&&/disconnected|failed/.test(this.pc?.iceConnectionState))
  }
  close(){
    const c=this.pc,d=this.channel;
    this.pc=this.channel=this.audioSender=null;
    this.requestAt=0;
    if(d){d.onopen=d.onmessage=null;d.close()}
    if(c){c.ondatachannel=null;c.ontrack=null;c.close()}
  }
  connect(){
    this.close();
    this.retry=performance.now()+16000;
    const pc=this.pc=new RTCPeerConnection({iceServers:this.iceServers});
    pc.ondatachannel=e=>this.accept(pc,e.channel);
    pc.ontrack=e=>{
      if(pc!==this.pc||e.track?.kind!=='audio')return;
      const stream=e.streams?.[0]||(typeof MediaStream==='function'?new MediaStream([e.track]):null);
      if(stream)this.onTrack?.(stream,e.track)
    };
    return pc
  }
  // Only the lower ID makes offers, including audio upgrades. An unordered
  // channel can lose the higher ID's request, so repeat it on later pose
  // sends until the single bidirectional audio transceiver is negotiated.
  requestAudio(){
    if(!this.localTrack||this.audioSender||!this.open)return;
    if(this.leader)this.offerAudio();
    else if(performance.now()>=this.requestAt){
      this.requestAt=performance.now()+1000;
      try{this.channel.send('"voice-v1"')}catch{this.close()}
    }
  }
  async offerAudio(){
    const pc=this.pc;
    if(!this.leader||this.audioSender||pc?.signalingState!=='stable')return;
    try{
      // Never initiate capture here. An out-of-range or listening peer
      // negotiates a sender with no track, ready for later replaceTrack.
      this.audioSender=pc.addTransceiver(this.localTrack||'audio',{direction:'sendrecv'}).sender;
      const generation=++this.generation;
      await this.describe(pc,generation,await pc.createOffer())
    }catch{if(this.pc===pc)this.close()}
  }
  async setAudioTrack(track){
    this.localTrack=track||null;
    const pc=this.pc;
    if(!this.audioSender){this.requestAudio();return}
    try{await this.audioSender.replaceTrack(this.localTrack)}
    catch{if(this.pc===pc)this.close()}
  }
  accept(pc,c){
    if(pc!==this.pc||this.channel||c.label!=='poses-v1'){c.close();return}
    this.channel=c;
    this.sentActivity=0;
    c.onopen=()=>{this.requestAudio();this.onOpen?.()};
    if(this.open){this.requestAudio();this.onOpen?.()}
    c.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>512||c!==this.channel)return;
      let frame;
      try{frame=JSON.parse(e.data)}catch{return}
      if(frame==='voice-v1')this.offerAudio();
      else if(e.data.length<=210&&validSample(frame)){this.last=performance.now();this.receive(frame)}
      else if(validActivity(frame?.activity)&&Number.isInteger(frame.seq)&&frame.seq>0&&frame.seq<=2147483647&&
        Object.keys(frame).length===2)this.activity?.(frame.activity,frame.seq)
      else if(Array.isArray(frame?.turns))this.turns?.(frame.turns)
      else if(frame&&typeof frame.team==='string')this.team?.(frame)
    }
  }
  async describe(pc,generation,description){
    if(pc!==this.pc)return;
    await pc.setLocalDescription(description);
    await gathering(pc);
    if(pc!==this.pc||!pc.localDescription)return;
    const {sdp,type}=pc.localDescription;
    const outgoing=[this.remote,generation,type,sdp];
    if(!validSignal(outgoing))throw Error('Invalid session description');
    this.signal(outgoing)
  }
  async start(generation){
    this.leader=true;
    this.generation=generation;
    try{
      const pc=this.connect();
      this.accept(pc,pc.createDataChannel('poses-v1',{ordered:false,maxRetransmits:0}));
      await this.describe(pc,generation,await pc.createOffer())
    }catch{if(this.generation===generation)this.close()}
  }
  async handle([from,generation,type,sdp],leader){
    if(from!==this.remote)return;
    let pc=this.pc;
    try{
      if(type==='answer'&&leader&&pc?.signalingState==='have-local-offer'&&generation===this.generation){
        await pc.setRemoteDescription({type,sdp})
      }else if(type==='offer'&&!leader&&generation>this.generation){
        this.leader=false;
        this.generation=generation;
        const audio=sdp.includes('\r\nm=audio ');
        // A new data-only offer always starts a fresh connection, including
        // after a silent dropout. Audio upgrades retain the live pose channel.
        if(!audio||!pc)pc=this.connect();
        await pc.setRemoteDescription({type,sdp});
        if(pc!==this.pc)return;
        if(audio){
          const transceiver=pc.getTransceivers().find(t=>t.receiver.track.kind==='audio');
          transceiver.direction='sendrecv';
          this.audioSender=transceiver.sender;
          if(this.localTrack)await this.setAudioTrack(this.localTrack)
        }
        if(pc===this.pc)await this.describe(pc,generation,await pc.createAnswer())
      }
    }catch{if(pc===this.pc)this.close()}
  }
  send(text){
    if(this.open&&this.channel.bufferedAmount<2048){
      try{
        this.channel.send(text);
        if(this.localTrack&&!this.audioSender)this.requestAudio();
        return true
      }catch{this.close()}
    }
    return false
  }
  sendTeam(payload){
    if(!this.open||this.channel.bufferedAmount>=4096)return false;
    try{
      this.channel.send(JSON.stringify(payload));
      return true
    }catch{this.close();return false}
  }
}
