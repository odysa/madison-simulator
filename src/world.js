// The public campus has no room code or peer connections. One socket owns
// one temporary identity. The server picks the visible set on every tick.
import {validCar} from './car-wire.js';
import {blankProfile,validProfile,validName} from './profile.js';
import {identities} from './friend-room.js';
import {FriendMotion} from './room-motion.js';
import {sample,validSample} from './room-wire.js';
import {activityCode,checkActivity,receiveActivity,validActivity} from './presence.js';
import {unpackServerVoiceFrame} from './voice-spatial.js';

export const WORLD_NEARBY=100;
export const CHAT_LIMIT=160;
function validChat(text){
  return typeof text==='string'&&text.trim()&&Array.from(text).length<=CHAT_LIMIT&&
    !/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u.test(text)
}
// Bounded movement rows plus an optional nickname and outfit per player.
const snapshotLimit=1024+WORLD_NEARBY*(232+112+56);
export function worldEndpoint(location){
  const host=import.meta.env?.VITE_WORLD_URL;
  if(!host||location.protocol==='file:')return null;
  try{
    const url=new URL('/api/world/v1',host);
    if(url.protocol==='https:')url.protocol='wss:';
    if(url.protocol==='http:')url.protocol='ws:';
    if(url.protocol==='wss:'||url.protocol==='ws:'&&location.protocol==='http:')return url.href
  }catch{}
  return null
}
// A title screen check must never reserve a seat or send a player pose.
export async function worldAvailable(endpoint){
  const url=new URL('/healthz',endpoint);
  url.protocol=url.protocol==='wss:'?'https:':'http:';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4000);
  try{
    const response=await fetch(url,{signal:controller.signal,cache:'no-store',
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    return response.status===204
  }catch{return false}
  finally{clearTimeout(timer)}
}
export function worldIdentity(seat){
  if(!seat)return;
  const bird=identities[seat%identities.length];
  return {...bird,name:bird.name+' '+seat}
}
const positive=n=>Number.isSafeInteger(n)&&n>0;
function validHotdog(v){
  return v===undefined||(Array.isArray(v)&&v.length===5&&v.every(n=>Number.isInteger(n))&&
    v[0]>=0&&v[1]>=-358400&&v[1]<=179200&&v[2]>=-179200&&v[2]<=128000&&
    v[3]>=-400&&v[3]<=22000&&v[4]>=0&&v[4]<=3599)
}
function validHunt(h){
  return h===undefined||h&&['idle','busy','lobby','hide','seek','over'].includes(h.phase)&&
    [h.x,h.z,h.seconds,h.seeker].every(Number.isSafeInteger)&&h.seconds>=0&&
    ['','props','seeker'].includes(h.winner)&&h.players&&typeof h.players==='object'&&
    !Array.isArray(h.players)&&Object.keys(h.players).length<=12&&
    Object.entries(h.players).every(([id,role])=>positive(+id)&&Number.isInteger(role)&&role>=-1&&role<=3)
}
function validSnapshot({self,online,nearby,profiles,activities,hotdog,voice,team,cars,hunt}){
  if(!positive(self)||!positive(online)||!Array.isArray(nearby)||
    nearby.length>WORLD_NEARBY||nearby.length>=online||!validHotdog(hotdog)||
    (voice!==undefined&&typeof voice!=='boolean')||
    (team!==undefined&&typeof team!=='boolean'))return false;
  const seen=new Set([self]);
  for(const row of nearby){
    if(!Array.isArray(row)||row.length!==2||!positive(row[0])||seen.has(row[0])||
      !validSample(row[1])||row[1][11])return false;
    seen.add(row[0])
  }
  function validMap(map,valid,allowSelf=false){
    if(map===undefined)return true;
    if(!map||typeof map!=='object'||Array.isArray(map))return false;
    for(const [id,value] of Object.entries(map)){
      if(String(+id)!==id||!allowSelf&&+id===self||!seen.has(+id)||!valid(value))return false
    }
    return true
  }
  return validHunt(hunt)&&validMap(cars,validCar,true)&&validMap(profiles,validProfile)&&validMap(activities,validActivity)
}
const TEAM_RESULTS=new Set(['sent','accepted','declined','expired','full','busy','offline']);
function validTeamEvent(data){
  if(!data||typeof data!=='object')return false;
  if(data.teamEvent==='invite'){
    return positive(data.from)&&(data.name===undefined||data.name===''||validName(data.name))&&
      positive(data.expiresMs)&&data.expiresMs<=60000
  }
  if(data.teamEvent==='inviteResult'){
    return positive(data.target)&&TEAM_RESULTS.has(data.status)
  }
  if(data.teamEvent==='state'){
    return Number.isSafeInteger(data.teamId)&&data.teamId>=0&&
      (data.scope==='team'||data.scope==='all')&&
      Array.isArray(data.members)&&data.members.length<=16&&
      data.members.every(m=>m&&positive(m.id)&&(m.name===undefined||m.name===''||validName(m.name)))
  }
  return false
}

export class World{
  public=true;
  status='joining';
  peers=new Map();
  attempts=0;
  greeting=0;
  seq=0;
  voiceSupported=false;
  voiceListening=false;
  voiceSent=false;
  teamSupported=false;
  constructor({endpoint,read,change}){
    Object.assign(this,{endpoint,read,change});
    this.onHide=()=>this.leave()
  }
  start(){
    if(this.started||this.closed)return;
    this.started=true;
    addEventListener('pagehide',this.onHide);
    this.connect()
  }
  connect(){
    let ws;
    try{ws=this.socket=new WebSocket(this.endpoint)}
    catch{this.retry();return}
    ws.binaryType='arraybuffer';
    this.previous=null;
    this.received=performance.now();
    ws.onopen=()=>this.send();
    ws.onmessage=event=>{
      if(event.data instanceof ArrayBuffer){
        const packet=unpackServerVoiceFrame(event.data);
        if(packet)this.onVoice?.(packet.senderId,packet.seq,packet.payload);
        return
      }
      let data;
      try{
        if(typeof event.data!=='string'||event.data.length>snapshotLimit)return this.retry();
        data=JSON.parse(event.data);
        if(data.chat!==undefined||data.chatError!==undefined){
          if(data.name!==undefined&&!validName(data.name))return this.retry();
          if(!(positive(data.from)&&validChat(data.chat))&&!['rate','invalid'].includes(data.chatError))return this.retry()
        }else if(data.teamEvent!==undefined){
          if(!validTeamEvent(data))return this.retry()
        }else if(!validSnapshot(data))return this.retry()
      }catch{this.retry();return}
      if(data.chat!==undefined||data.chatError!==undefined)this.onChat?.(data);
      else if(data.teamEvent!==undefined)this.handleTeamEvent(data);
      else this.receive(data)
    };
    ws.onclose=e=>e.code===1013?this.leave('full'):this.retry();
    this.clock=setInterval(()=>{
      if(performance.now()-this.received>(this.status==='joining'?6000:15000))this.retry();
      else this.send()
    },100)
  }
  chat(text){
    if(this.status!=='live'||!validChat(text)||this.socket?.readyState!==WebSocket.OPEN||
      this.socket.bufferedAmount>1024)return false;
    this.socket.send(JSON.stringify({chat:text.trim()}));
    return true
  }
  huntAction(hunt){
    const ws=this.socket;
    if(!this.hunt||this.status!=='live'||ws?.readyState!==WebSocket.OPEN)return;
    this.send();
    ws.send(JSON.stringify({hunt}))
  }
  setCar(car){
    const ws=this.socket;
    if(!this.carsSupported||this.status!=='live'||ws?.readyState!==WebSocket.OPEN||
      !Array.isArray(car)||car.length&&!validCar(car))return false;
    this.send();
    ws.send(JSON.stringify({car}));
    return true
  }
  setVoiceListen(enabled){
    this.voiceListening=!!enabled;
    this.syncVoiceListen()
  }
  syncVoiceListen(){
    const ws=this.socket;
    if(!this.voiceSupported||this.voiceSent===this.voiceListening||
      ws?.readyState!==WebSocket.OPEN||ws.bufferedAmount>1024)return;
    ws.send(JSON.stringify({voice:this.voiceListening}));
    this.voiceSent=this.voiceListening
  }
  sendVoice(packet){
    const ws=this.socket;
    if(this.status!=='live'||!this.voiceSupported||ws?.readyState!==WebSocket.OPEN||
      ws.bufferedAmount>8192)return false;
    ws.send(packet);
    return true
  }
  handleTeamEvent(data){
    const labelOf=(id,name)=>name||this.peers.get(String(id))?.name||worldIdentity(id)?.name||('Player '+id);
    if(data.teamEvent==='invite'){
      this.onTeamEvent?.({
        teamEvent:'invite',
        from:String(data.from),
        name:labelOf(data.from,data.name),
        expiresMs:data.expiresMs
      });
      return
    }
    if(data.teamEvent==='inviteResult'){
      this.onTeamEvent?.({
        teamEvent:'inviteResult',
        target:String(data.target),
        status:data.status
      });
      return
    }
    if(data.teamEvent==='state'){
      this.onTeamEvent?.({
        teamEvent:'state',
        teamId:data.teamId,
        scope:data.scope,
        members:data.members.map(m=>({id:String(m.id),name:labelOf(m.id,m.name)}))
      });
    }
  }
  sendTeamControl(payload){
    const ws=this.socket;
    if(this.status!=='live'||!this.teamSupported||ws?.readyState!==WebSocket.OPEN||
      ws.bufferedAmount>1024)return false;
    ws.send(JSON.stringify(payload));
    return true
  }
  sendTeamInvite(targetId){
    const id=Number(targetId);
    if(!positive(id)||id===this.seat)return false;
    return this.sendTeamControl({teamInvite:id})
  }
  respondTeamInvite(fromId,accept){
    const id=Number(fromId);
    if(!positive(id))return false;
    return this.sendTeamControl({teamRespond:{from:id,accept:!!accept}})
  }
  leaveTeam(){
    return this.sendTeamControl({teamLeave:true})
  }
  setVoiceScope(scope){
    return this.sendTeamControl({voiceScope:scope==='all'?'all':'team'})
  }
  gesture(){this.send()}
  wave(){
    this.greeting=(this.greeting+1)%256;
    this.send()
  }
  // Older servers interpret every object as chat. Wait for the first
  // profile-capable snapshot before sending a choice, including on reconnect.
  syncProfile(profile=blankProfile){
    const previous=this.profile,ws=this.socket;
    if(!previous||!validProfile(profile)||ws?.readyState!==WebSocket.OPEN||ws.bufferedAmount>1024||
      previous.name===profile.name&&previous.character===profile.character)return;
    ws.send(JSON.stringify({profile}));
    this.profile={...profile}
  }
  syncActivity(input,frame,now){
    if(this.activity===undefined||!frame)return;
    const code=activityCode(input,frame,now,this);
    if(code===this.activity||this.socket?.readyState!==WebSocket.OPEN||this.socket.bufferedAmount>1024)return;
    this.socket.send(JSON.stringify({activity:code}));
    this.activity=code
  }
  send(){
    const now=performance.now();
    for(const peer of this.peers.values())if(peer.dance)checkActivity(peer,null,now);
    const ws=this.socket;
    if(ws?.readyState!==WebSocket.OPEN||ws.bufferedAmount>1024)return;
    const input=this.read(),{state,player,interior,paused,fishing,profile}=input;
    this.syncProfile(profile);
    // Older world servers only accept modes 0..4 and drop the socket on mode 5.
    // Wait until a snapshot advertises `hotdog` support before sending mode 5.
    const wireState=!this.hotdogSupported&&state.mode==='hotdog'?{...state,mode:'walk'}:state;
    const frame=sample(++this.seq,wireState,player,interior,this.greeting,paused||document.hidden,false,fishing);
    if(!validSample(frame))return;
    if(!this.previous||now-this.lastSend>=4000||frame.length!==this.previous.length||
      frame.some((n,i)=>i&&n!==this.previous[i])){
      ws.send(JSON.stringify(frame));
      this.previous=frame;this.lastSend=now
    }
    this.syncActivity(input,frame,now)
  }
  receive({self,online,nearby,profiles,activities,hotdog,voice,team,cars,hunt}){
    this.hunt=hunt;
    this.carsSupported=cars!==undefined;
    this.cars=cars??{};
    this.hotdog=hotdog??null;
    if(hotdog!==undefined)this.hotdogSupported=true;
    if(voice===true)this.voiceSupported=true;
    if(team===true)this.teamSupported=true;
    this.syncVoiceListen();
    if(profiles&&!this.profile){
      this.profile=blankProfile;
      this.syncProfile(this.read().profile)
    }
    const now=this.received=performance.now();
    // A profile-capable world can still predate activities. Older servers
    // interpret unrecognized objects as chat, so negotiate each separately.
    if(!this.id&&activities){
      this.activity=0;
      // The player may have stopped to dance while waiting to join.
      // Send the latest pose first so a stale velocity cannot cancel it.
      this.send()
    }
    this.id=String(self);this.seat=self;this.online=online;
    this.status='live';this.attempts=0;
    const next=new Map();
    for(const [seat,frame] of nearby){
      const id=String(seat);
      const peer=this.peers.get(id)??{id,seat,...worldIdentity(seat),motion:new FriendMotion()};
      const choice=profiles?.[id];
      if(choice){
        peer.name=choice.name||worldIdentity(seat).name;
        peer.character=choice.character||undefined
      }
      if(activities?.[id]!==undefined)receiveActivity(peer,activities[id],now);
      if(peer.activity)checkActivity(peer,frame,now);
      peer.motion.receive(frame,now,true);
      peer.age=now-peer.motion.samples.at(-1).at;
      next.set(id,peer)
    }
    this.peers=next;
    this.change(this)
  }
  disconnect(){
    clearInterval(this.clock);clearTimeout(this.timer);
    const ws=this.socket;
    if(ws){
      ws.onopen=ws.onmessage=ws.onclose=null;
      ws.close();this.socket=null
    }
    this.peers.clear();this.profile=this.activity=undefined;
    this.hunt=null;this.carsSupported=false;this.cars={};
    this.hotdog=null;this.hotdogSupported=false;
    this.voiceSupported=false;this.voiceSent=false;
    this.teamSupported=false;
    this.id=this.seat=undefined
  }
  retry(){
    // Only reconnect an established session. The first attempt can fail
    // even after a successful health check if a proxy blocks upgrades.
    if(this.status==='joining')return this.leave('unavailable');
    this.disconnect();
    this.status='reconnecting';
    const delay=Math.min(8000,500*2**Math.min(4,this.attempts++));
    this.timer=setTimeout(()=>this.connect(),delay*(1+Math.random()*.25));
    this.change(this)
  }
  leave(status='left'){
    if(this.closed)return;
    this.closed=true;this.status=status;
    removeEventListener('pagehide',this.onHide);
    this.disconnect();this.change(this)
  }
}
