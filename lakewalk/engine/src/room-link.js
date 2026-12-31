// One data-only connection per pair. The lower public ID always initiates,
// even if both devices join together. Wait for ICE candidates in a single
// description so signaling remains bounded on a slow connection.
import {validSample,validSignal} from './room-wire.js';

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
  constructor({remote,send,receive,iceServers}){
    Object.assign(this,{remote,signal:send,receive,iceServers});
    this.generation=0;
    this.retry=0;
    this.last=0
  }
  get open(){return this.channel?.readyState==='open'}
  close(){
    const c=this.pc,d=this.channel;
    this.pc=this.channel=null;
    if(d){d.onmessage=null;d.close()}
    if(c){c.ondatachannel=null;c.close()}
  }
  connect(){
    this.close();
    this.retry=performance.now()+16000;
    const pc=this.pc=new RTCPeerConnection({iceServers:this.iceServers});
    pc.ondatachannel=e=>this.accept(pc,e.channel);
    return pc
  }
  accept(pc,c){
    if(pc!==this.pc||this.channel||c.label!=='poses-v1'){c.close();return}
    this.channel=c;
    c.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>210||c!==this.channel)return;
      let frame;
      try{frame=JSON.parse(e.data)}catch{return}
      if(validSample(frame)){this.last=performance.now();this.receive(frame)}
    }
  }
  async describe(pc,generation,description){
    if(pc!==this.pc)return;
    await pc.setLocalDescription(description);
    await gathering(pc);
    if(pc!==this.pc||!pc.localDescription)return;
    const {sdp,type}=pc.localDescription;
    const outgoing=[this.remote,generation,type,sdp];
    if(validSignal(outgoing))this.signal(outgoing)
  }
  async start(){
    const generation=++this.generation;
    try{
      const pc=this.connect();
      this.accept(pc,pc.createDataChannel('poses-v1',{ordered:false,maxRetransmits:0}));
      await this.describe(pc,generation,await pc.createOffer())
    }catch{if(this.generation===generation)this.close()}
  }
  async handle([from,generation,type,sdp],leader){
    if(from!==this.remote||this.open)return;
    try{
      if(type==='answer'&&leader&&this.pc?.signalingState==='have-local-offer'&&generation===this.generation){
        await this.pc.setRemoteDescription({type,sdp})
      }else if(type==='offer'&&!leader&&generation>this.generation){
        this.generation=generation;
        const pc=this.connect();
        await pc.setRemoteDescription({type,sdp});
        if(pc===this.pc)await this.describe(pc,generation,await pc.createAnswer())
      }
    }catch{if(this.generation===generation)this.close()}
  }
  send(text){
    if(this.open&&this.channel.bufferedAmount<2048){
      try{this.channel.send(text)}catch{this.close()}
    }
  }
}
