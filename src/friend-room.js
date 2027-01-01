import {validCar} from './car-wire.js';
import {sessionToken,CODE,PEER,ROOM_SIZE,validSample,validSignal,sample,ROOM_PATH} from './room-wire.js';
import {voiceMix} from './voice-spatial.js';
import {FriendMotion} from './room-motion.js';
import {RoomLink} from './room-link.js';
import {blankProfile,validProfile} from './profile.js';
import {activityCode,checkActivity,receiveActivity,validActivity} from './presence.js';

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
function profile(value){
  if(validProfile(value))return {name:value.name,character:value.character}
}
function description(response){
  return PEER.test(response.peer)&&Number.isSafeInteger(response.now)&&
    Array.isArray(response.members)&&response.members.length>0&&response.members.length<=ROOM_SIZE&&
    response.members.every(row=>Array.isArray(row)&&row.length===4&&typeof row[0]==='string'&&PEER.test(row[0])&&
      Number.isInteger(row[1])&&row[1]>=0&&row[1]<ROOM_SIZE&&Number.isSafeInteger(row[2])&&row[2]>=0&&validSample(row[3]))&&
    response.members.some(m=>m[0]===response.peer)&&
    (response.cars===undefined||response.cars&&typeof response.cars==='object'&&!Array.isArray(response.cars)&&
      Object.entries(response.cars).every(([id,car])=>response.members.some(m=>m[0]===id)&&validCar(car)))&&
    Array.isArray(response.incoming)&&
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
    this.carsSupported=false;this.cars={};
    this.localAudioTrack=null;
    this.onAudioTrack=null;
    this.onHide=()=>this.leave(true);
    // A hidden tab asks for news every 7 s. Catch up on the way back.
    this.onShow=()=>{if(!document.hidden)this.schedule(0)}
  }
  start(){
    if(this.closed||this.started)return;
    this.started=true;
    addEventListener('pagehide',this.onHide);
    document.addEventListener('visibilitychange',this.onShow);
    // Sample at the channel cadence only in a direct room.
    this.clock=setInterval(()=>this.send(),this.direct?66:120);
    this.sync()
  }
  frame(input=this.read()){
    const {state,player,interior,paused,fishing}=input;
    // Private-room workers built before mode 5 reject frame[5]===5 with HTTP 400.
    const wireState=!this.hotdogSupported&&state.mode==='hotdog'?{...state,mode:'walk'}:state;
    return sample(++this.seq,wireState,player,interior,this.greeting,paused||document.hidden,this.direct,fishing)
  }
  send(){
    const now=performance.now();
    for(const peer of this.peers.values())if(peer.dance)checkActivity(peer,null,now);
    if(this.closed||this.status!=='live'||!this.peers.size&&!this.profile&&this.activity===undefined)return;
    const input=this.read(),next=input.profile;
    if(this.localAudioTrack)this.routeVoice(input,now);
    // Profiles use room snapshots even when every pose travels directly.
    // Old workers omit the profile map and stay on the normal poll cycle.
    if(!this.pending&&this.profile&&next&&
       (next.name!==this.profile.name||next.character!==this.profile.character)&&validProfile(next))this.schedule(0);
    if(!this.peers.size&&!this.activity&&!input.snack&&!input.dance)return;
    const s=this.frame(input);
    if(!validSample(s))return;
    const code=this.activity===undefined?0:activityCode(input,s,now,this);
    if(!this.pending&&this.activity!==undefined&&(code!==this.activity||this.activityPending))this.schedule(0);
    if(!this.peers.size)return;
    // Wake the slower transport when a stationary avatar suddenly moves
    // or changes mode, without delaying its next poll on every frame.
    if(!this.pending&&this.fast<this.peers.size&&now-this.lastPost>=160&&
       this.posted&&(!active(this.posted)&&active(s)||s[5]!==this.posted[5]||
       s[8]!==this.posted[8]||s[9]!==this.posted[9]||s[12]!==this.posted[12]))this.schedule(0);
    if(!this.direct||!this.connections.size)return;
    // Keep poses numeric for legacy peers. A lost optional update is
    // repaired by the next normal HTTPS snapshot, even in a direct room.
    if(this.activity!==undefined)for(const link of this.connections.values()){
      if(link.open&&code!==(link.sentActivity??0)&&
         link.send(JSON.stringify({seq:s[0],activity:code}))!==false){
        link.sentActivity=code;
        // A short hold + clear can finish before the first HTTPS write.
        // Confirm even an apparently unchanged value if a direct peer saw it.
        if(code!==this.activity||this.activityPending)this.activityPending=s[0]
      }
    }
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
  // Direct links carry poses only. Ownership changes always go through
  // the same atomic room batch, even when everyone is connected directly.
  setCar(car){
    if(this.closed||!this.carsSupported||!Array.isArray(car)||car.length&&
      (this.status!=='live'||!validCar(car)))return false;
    this.carCommand=car.slice();
    if(!this.pending)this.schedule(0);
    return true
  }
  wave(){
    this.greeting=(this.greeting+1)%256;
    this.gesture()
  }
  gesture(){
    this.send();
    // Commit before drawing a full scene on a software GPU. A timer
    // queued behind it could miss the entire gesture.
    this.gestureQueued=true;
    if(this.pending)return;
    // A user may reply the instant a poll brings in a friend's wave.
    // Limit bursts of gestures independently from ordinary location polls.
    if(performance.now()-(this.lastGesture??-Infinity)<160)return this.schedule(0);
    clearTimeout(this.timer);
    return this.sync()
  }
  enableDirect(){
    if(this.closed||typeof RTCPeerConnection!=='function')return false;
    if(this.direct)return true;
    this.direct=true;
    if(this.started){
      clearInterval(this.clock);
      this.clock=setInterval(()=>this.send(),66);
      this.schedule(0)
    }
    return true
  }
  setLocalAudioTrack(track){
    this.localAudioTrack=track||null;
    if(this.localAudioTrack&&!this.direct)this.enableDirect();
    this.routeVoice(this.localAudioTrack?this.read():null)
  }
  // Use the latest reported position, not the delayed avatar interpolation.
  // Stationary direct peers send a heartbeat every 950 ms. Fail closed on
  // missed updates, reconnects and unlocated peers, keeping pose links alive.
  routeVoice(input,now=performance.now()){
    const {state,interior}=input||{};
    const local=state&&this.status==='live'&&this.localAudioTrack?
      {x:state.x,z:state.z,y:state.foot??0,interior}:null;
    for(const [id,link] of this.connections){
      const peer=this.peers.get(id);
      const last=peer?.motion.samples.at(-1);
      const track=local&&last&&now-peer.voiceAt<2200&&voiceMix(local,last).audible?
        this.localAudioTrack:null;
      if(link.localTrack!==track)link.setAudioTrack(track)
    }
  }
  links(snapshot){
    const now=performance.now(),seen=new Set();
    this.id=snapshot.peer;
    this.carsSupported=snapshot.cars!==undefined;
    this.cars=snapshot.cars??{};
    const map=snapshot.profiles;
    this.profile=map&&typeof map==='object'&&!Array.isArray(map)?
      profile(map[this.id])??blankProfile:undefined;
    const actions=snapshot.activities;
    const supported=actions&&typeof actions==='object'&&!Array.isArray(actions);
    this.activity=supported?(validActivity(actions[this.id])?actions[this.id]:0):undefined;
    for(const [id,seat,age,frame] of snapshot.members){
      if(this.id===id){
        this.seat=seat;
        if(supported&&frame[0]>=this.activityPending)this.activityPending=0;
        continue
      }
      seen.add(id);
      let peer=this.peers.get(id);
      if(!peer){
        peer={id,motion:new FriendMotion()};
        this.peers.set(id,peer)
      }
      const custom=this.profile&&profile(map[id]);
      Object.assign(peer,identities[seat],{seat,age,direct:!!frame[11],
        name:custom?.name||identities[seat].name,character:custom?.character||undefined});
      if(frame[0]>(peer.motion.samples.at(-1)?.seq??-1))peer.voiceAt=now-age;
      peer.motion.receive(frame,now,false,age);
      receiveActivity(peer,supported?actions[id]??0:0,now,frame[0]);
      checkActivity(peer,frame,now);
      if(!this.direct||!frame[11]||age>10000){
        this.disconnect(id);continue
      }
      let link=this.connections.get(id);
      if(!link){
        link=new RoomLink({remote:id,iceServers:this.iceServers,
          onTrack:(stream,track)=>{
            if(!this.closed&&this.connections.get(id)===link)this.onAudioTrack?.(id,stream,track)
          },
          receive:s=>{
            const at=performance.now();
            if(s[0]>(peer.motion.samples.at(-1)?.seq??-1))peer.voiceAt=at;
            peer.motion.receive(s,at,true);
            if(this.localAudioTrack)this.routeVoice(this.read(),at);
            checkActivity(peer,s,at)
          },
          activity:(code,seq)=>{
            if(this.activity!==undefined)receiveActivity(peer,code,performance.now(),seq)
          },
          send:s=>{
            if(this.closed||this.connections.get(id)!==link)return;
            this.outgoing=this.outgoing.filter(m=>m[0]!==id);
            this.outgoing.push(s);this.schedule(0)
          }});
        this.connections.set(id,link)
      }
      // Number offers by the sequence, which never goes back. A new link
      // counting from 1 again would look old to the other side.
      if(id>this.id&&!link.open&&now>=link.retry)link.start(this.seq)
    }
    for(const id of this.peers.keys())if(!seen.has(id)){
      this.disconnect(id);this.peers.delete(id)
    }
    for(const s of snapshot.incoming)this.connections.get(s[0])?.handle(s,s[0]>this.id);
    this.since=snapshot.now;
    this.fast=[...this.connections.values()].filter(l=>l.open&&l.last&&now-l.last<3500).length
  }
  disconnect(id){
    if(this.connections.has(id))this.onAudioTrack?.(id,null,null);
    this.connections.get(id)?.close();this.connections.delete(id);
    this.outgoing=this.outgoing.filter(m=>m[0]!==id)
  }
  async sync(){
    if(this.closed||this.pending)return;
    this.lastPost=performance.now();
    if(this.gestureQueued)this.lastGesture=this.lastPost;
    this.gestureQueued=false;
    const controller=this.pending=new AbortController();
    let timer=setTimeout(()=>{
      // A blocked main thread can queue both this timeout and an already
      // completed response. Give that response one turn to reach us if
      // the timer itself ran late. An unresponsive server still times out.
      if(performance.now()-this.lastPost>9150)timer=setTimeout(()=>controller.abort(),1250);
      else controller.abort()
    },8500);
    const input=this.read(),frame=this.frame(input),outgoing=this.outgoing[0],car=this.carCommand;
    let delay=1700;
    try{
      if(!validSample(frame))throw Error('No current position');
      const code=activityCode(input,frame,performance.now(),this);
      if(this.activity!==undefined&&code!==this.activity)this.activityPending=frame[0];
      const body=JSON.stringify({code:this.code,token:this.token,profile:profile(input.profile),
        activity:(this.activityPending||this.status==='joining'&&code)?code:undefined,
        frame,outgoing,car,listen:this.direct?this.since:undefined});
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
      // A command queued while the last snapshot was in flight must survive.
      // A rate-limited pose keeps its old sequence, so retry with a fresh one.
      if(!this.carsSupported||car&&car===this.carCommand&&
         snapshot.members.some(([id,,,pose])=>id===this.id&&pose[0]>=frame[0]))this.carCommand=undefined;
      this.status='live';this.attempts=0;
      if(this.localAudioTrack)this.routeVoice(this.read());
      const n=this.peers.size;
      const motion=snapshot.members.some(m=>active(m[3]));
      const interval=this.carCommand?0:document.hidden?7000:this.outgoing.length?0:!n?1240:this.fast===n?2650:motion?275:580;
      delay=Math.max(0,interval-(performance.now()-this.lastPost))
    }catch{
      if(this.closed)return;
      this.status='reconnecting';this.attempts++;
      if(this.carCommand||this.cars[this.id])this.carCommand=[];
      this.cars={};
      if(this.localAudioTrack)this.routeVoice(null);
      delay=Math.min(8500,350*2**Math.min(5,this.attempts));
      if(this.attempts>=3){
        for(const id of this.connections.keys())this.disconnect(id);
        this.peers.clear();this.fast=0;this.profile=this.activity=undefined
      }
    }finally{
      clearTimeout(timer);this.pending=null;
      if(!this.closed){
        if(this.gestureQueued&&this.status==='live')this.gesture();
        else this.schedule(delay);
        this.change(this)
      }
    }
  }
  end(status){
    if(this.closed)return;
    this.closed=true;this.status=status;
    removeEventListener('pagehide',this.onHide);
    document.removeEventListener('visibilitychange',this.onShow);
    clearInterval(this.clock);clearTimeout(this.timer);
    this.pending?.abort();
    for(const link of this.connections.values())link.close();
    this.connections.clear();this.peers.clear();this.outgoing.length=0;this.fast=0;this.profile=this.activity=undefined;
    this.carsSupported=false;this.cars={};this.carCommand=undefined;
    this.localAudioTrack=null;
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
