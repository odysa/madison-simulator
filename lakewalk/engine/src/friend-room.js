import {sessionToken,CODE,PEER,ROOM_SIZE,validSample,validSignal,sample,ROOM_PATH} from './room-wire.js';
import {FriendMotion} from './room-motion.js';
import {RoomLink} from './room-link.js';

const host='https://autumn-in-madison.sapphirewombat7.chatgpt.site';
export function roomEndpoint(location){
  if(location.protocol==='file:')return null;
  const override=import.meta.env?.VITE_ROOM_URL;
  if(override)return new URL(ROOM_PATH,override).href;
  if(import.meta.env?.VITE_LOCAL_ROOMS)return new URL(ROOM_PATH,location.origin).href;
  if(location.origin!==host&&location.origin!=='https://odysa.github.io')return null;
  return new URL(ROOM_PATH,host).href
}
export const identities=[
  {name:'Cardinal',color:'#b9303b',ink:'#fff'},
  {name:'Blue Jay',color:'#1b548a',ink:'#fff'},
  {name:'Mallard',color:'#007866',ink:'#fff'},
  {name:'Oriole',color:'#f4ad3e',ink:'#231802'}
];
const active=frame=>frame&&!frame[10]&&(Math.abs(frame[6])+Math.abs(frame[7])>5||frame[12]===2);
function description(response){
  return PEER.test(response.peer)&&Number.isSafeInteger(response.now)&&
    Array.isArray(response.members)&&response.members.length>0&&response.members.length<=ROOM_SIZE&&
    response.members.every(row=>Array.isArray(row)&&row.length===4&&typeof row[0]==='string'&&PEER.test(row[0])&&
      Number.isInteger(row[1])&&row[1]>=0&&row[1]<ROOM_SIZE&&Number.isSafeInteger(row[2])&&row[2]>=0&&validSample(row[3]))&&
    response.members.some(m=>m[0]===response.peer)&&Array.isArray(response.incoming)&&
    response.incoming.length<ROOM_SIZE&&response.incoming.every(validSignal)
}

// No network operations or polling are installed until the player chooses
// Create or Join. HTTPS doubles as a slower transport when peer connections
// are blocked. Closing the room stops both paths.
export class FriendRoom{
  constructor({code,endpoint=roomEndpoint(location),direct=false,read,change,iceServers}){
    if(!CODE.test(code)||!endpoint)throw Error('Invalid invitation');
    this.code=code;this.token=sessionToken();this.endpoint=endpoint;
    this.direct=direct&&typeof RTCPeerConnection==='function';
    this.iceServers=iceServers??[{urls:'stun:stun.cloudflare.com:3478'}];
    this.connections=new Map();this.peers=new Map();this.outgoing=[];
    this.greeting=0;this.seq=0;this.attempts=0;this.since=0;
    this.status='joining';
    this.read=read;this.change=change||(()=>{});
    this.lastPost=-10000;this.lastSend=-10000;
    this.fast=0;
    this.onHide=()=>this.leave(true)
  }
  start(){
    if(this.closed||this.started)return;
    this.started=true;
    addEventListener('pagehide',this.onHide);
    // Sample at the channel cadence only in a direct room.
    this.clock=setInterval(()=>this.send(),this.direct?66:120);
    this.sync()
  }
  frame(){
    const {state,player,interior,paused,fishing}=this.read();
    return sample(++this.seq,state,player,interior,this.greeting,paused||document.hidden,this.direct,fishing)
  }
  send(){
    if(this.closed||this.status!=='live'||!this.peers.size)return;
    const now=performance.now(),s=this.frame();
    if(!validSample(s))return;
    // Wake the slower transport when a stationary avatar suddenly moves
    // or changes mode, without delaying its next poll on every frame.
    if(!this.pending&&this.fast<this.peers.size&&now-this.lastPost>=160&&
       this.posted&&(!active(this.posted)&&active(s)||s[5]!==this.posted[5]||
       s[8]!==this.posted[8]||s[9]!==this.posted[9]||s[12]!==this.posted[12]))this.schedule(0);
    if(!this.direct||!this.connections.size)return;
    if(now-this.lastSend<950&&this.previous&&s.every((n,i)=>!i||n===this.previous[i]))return;
    const text=JSON.stringify(s);
    this.previous=s;this.lastSend=now;
    for(const link of this.connections.values())link.send(text)
  }
  schedule(ms){
    if(this.closed||this.pending)return;
    clearTimeout(this.timer);
    const delay=Math.max(160-(performance.now()-this.lastPost),ms);
    this.timer=setTimeout(()=>this.sync(),delay)
  }
  wave(){
    this.greeting=(this.greeting+1)%256;
    this.send();
    // The Wave button also closes the room panel. Post before that draws
    // the first full scene again on a software renderer.
    if(!this.pending&&performance.now()-this.lastPost>=160){
      clearTimeout(this.timer);
      this.sync()
    }else this.schedule(0)
  }
  links(snapshot){
    const now=performance.now(),seen=new Set();
    this.id=snapshot.peer;
    for(const [id,seat,age,frame] of snapshot.members){
      if(this.id===id){this.seat=seat;continue}
      seen.add(id);
      let peer=this.peers.get(id);
      if(!peer){
        peer={id,motion:new FriendMotion()};
        this.peers.set(id,peer)
      }
      Object.assign(peer,identities[seat],{seat,age});
      peer.motion.receive(frame,now,false,age);
      if(!this.direct||!frame[11]||age>10000){
        this.disconnect(id);continue
      }
      let link=this.connections.get(id);
      if(!link){
        link=new RoomLink({remote:id,iceServers:this.iceServers,
          receive:s=>peer.motion.receive(s,performance.now(),true),
          send:s=>{
            if(this.closed||this.connections.get(id)!==link)return;
            this.outgoing=this.outgoing.filter(m=>m[0]!==id);
            this.outgoing.push(s);this.schedule(0)
          }});
        this.connections.set(id,link)
      }
      if(id>this.id&&!link.open&&now>=link.retry)link.start()
    }
    for(const id of this.peers.keys())if(!seen.has(id)){
      this.disconnect(id);this.peers.delete(id)
    }
    for(const s of snapshot.incoming)this.connections.get(s[0])?.handle(s,s[0]>this.id);
    this.since=snapshot.now;
    this.fast=[...this.connections.values()].filter(l=>l.open&&l.last&&now-l.last<3500).length
  }
  disconnect(id){
    this.connections.get(id)?.close();this.connections.delete(id);
    this.outgoing=this.outgoing.filter(m=>m[0]!==id)
  }
  async sync(){
    if(this.closed||this.pending)return;
    this.lastPost=performance.now();
    const controller=this.pending=new AbortController();
    let timer=setTimeout(()=>{
      // A blocked main thread can queue both this timeout and an already
      // completed response. Give that response one turn to reach us if
      // the timer itself ran late. An unresponsive server still times out.
      if(performance.now()-this.lastPost>9150)timer=setTimeout(()=>controller.abort(),1250);
      else controller.abort()
    },8500);
    const frame=this.frame(),outgoing=this.outgoing[0];
    let delay=1700;
    try{
      if(!validSample(frame))throw Error('No current position');
      const body=JSON.stringify({code:this.code,token:this.token,frame,outgoing,listen:this.direct?this.since:undefined});
      const r=await fetch(this.endpoint,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',
        signal:controller.signal,cache:'no-store'});
      if(this.closed)return;
      if(r.status===409){this.end('full');return}
      if(!r.ok)throw Error('Room unavailable');
      const snapshot=await r.json();
      if(!description(snapshot))throw Error('Unrecognized response');
      if(this.closed)return;
      if(outgoing&&this.outgoing[0]===outgoing)this.outgoing.shift();
      this.posted=frame;
      this.links(snapshot);
      this.status='live';this.attempts=0;
      const n=this.peers.size;
      const motion=snapshot.members.some(m=>active(m[3]));
      const interval=document.hidden?7000:this.outgoing.length?0:!n?1240:this.fast===n?2650:motion?275:580;
      // A wave sent while this request was in flight belongs to the
      // following snapshot. Post it as soon as the service allows.
      delay=this.greeting!==frame[9]?0:Math.max(0,interval-(performance.now()-this.lastPost))
    }catch{
      if(this.closed)return;
      this.status='reconnecting';this.attempts++;
      delay=Math.min(8500,350*2**Math.min(5,this.attempts));
      if(this.attempts>=3){
        for(const id of this.connections.keys())this.disconnect(id);
        this.peers.clear();this.fast=0
      }
    }finally{
      clearTimeout(timer);this.pending=null;
      if(!this.closed){this.schedule(delay);this.change(this)}
    }
  }
  end(status){
    if(this.closed)return;
    this.closed=true;this.status=status;
    removeEventListener('pagehide',this.onHide);
    clearInterval(this.clock);clearTimeout(this.timer);
    this.pending?.abort();
    for(const link of this.connections.values())link.close();
    this.connections.clear();this.peers.clear();this.outgoing.length=0;this.fast=0;
    this.change(this)
  }
  leave(beacon=false){
    if(this.closed)return;
    this.end('left');
    const body=JSON.stringify({code:this.code,token:this.token,leave:true});
    if(beacon&&navigator.sendBeacon?.(this.endpoint,body))return;
    return fetch(this.endpoint,{method:'POST',body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{})
  }
}
