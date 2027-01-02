// The public campus has no room code or peer connections. One socket owns
// one temporary identity. The server picks the visible set on every tick.
import {validCar} from './car-wire.js';
import {blankProfile,validProfile,validName} from './profile.js';
import {identities} from './friend-room.js';
import {FriendMotion} from './room-motion.js';
import {sample,validSample} from './room-wire.js';
import {activityCode,checkActivity,receiveActivity,validActivity} from './presence.js';
import {unpackServerVoiceFrame,VOICE_CODEC_HOTDOG_PA,VOICE_CODEC_RADIO} from './voice-spatial.js';

export const WORLD_NEARBY=100;
export const WORLD_BIN_VERSION=2;
export const CHAT_LIMIT=160;
const GUARDED_MIC=4;
const BIN_FULL=1<<0,BIN_HOTDOG=1<<1,BIN_PEERS=1<<2,BIN_GONE=1<<3,BIN_CONTROL=1<<4,BIN_MARKER=1<<7;
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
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
    const url=new URL('/api/world/v1?teamMap=1',host);
    if(url.protocol==='https:')url.protocol='wss:';
    if(url.protocol==='http:')url.protocol='ws:';
    url.searchParams.set('roster','1');
    url.searchParams.set('campusMap','1');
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
function validMap(map,valid,self,seen,allowSelf=false){
  if(map===undefined)return true;
  if(!map||typeof map!=='object'||Array.isArray(map))return false;
  for(const [id,value] of Object.entries(map)){
    if(String(+id)!==id||!allowSelf&&+id===self||!seen.has(+id)||!valid(value))return false
  }
  return true
}
function validSnapshot({self,online,nearby,profiles,activities,hotdog,voice,radio,parkedRadio,team,bin,cars,hunt}){
  if(!positive(self)||!positive(online)||!Array.isArray(nearby)||
    nearby.length>WORLD_NEARBY||nearby.length>=online||!validHotdog(hotdog)||
    (voice!==undefined&&typeof voice!=='boolean')||
    (radio!==undefined&&typeof radio!=='boolean')||
    (parkedRadio!==undefined&&typeof parkedRadio!=='boolean')||
    (team!==undefined&&typeof team!=='boolean')||
    (bin!==undefined&&typeof bin!=='boolean'))return false;
  const seen=new Set([self]);
  for(const row of nearby){
    if(!Array.isArray(row)||row.length!==2||!positive(row[0])||seen.has(row[0])||
      !validSample(row[1])||row[1][11])return false;
    seen.add(row[0])
  }
  return validHunt(hunt)&&validMap(cars,validCar,self,seen,true)&&
    validMap(profiles,validProfile,self,seen)&&validMap(activities,validActivity,self,seen)
}
const CONTROL_KEYS=new Set(['hunt','cars','profiles','activities']);
function validControl(ctrl,self,seen){
  if(!ctrl||typeof ctrl!=='object'||Array.isArray(ctrl))return false;
  for(const key of Object.keys(ctrl))if(!CONTROL_KEYS.has(key))return false;
  return validHunt(ctrl.hunt)&&validMap(ctrl.cars,validCar,self,seen,true)&&
    validMap(ctrl.profiles,validProfile,self,seen)&&validMap(ctrl.activities,validActivity,self,seen)
}
function readUvarint(bytes,state){
  let val=0,mult=1;
  for(let i=0;i<8;i++){
    if(state.off>=bytes.byteLength)return -1;
    const b=bytes[state.off++];
    if(i===7&&(b&0xf0))return -1;
    val+=(b&0x7f)*mult;
    if((b&0x80)===0)return val;
    mult*=128
  }
  return -1
}
export function unpackWorldDelta(buffer,prevPeers){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  const len=bytes.byteLength;
  if(len<5||len>snapshotLimit||bytes[0]!==WORLD_BIN_VERSION||bytes[1]!==0)return null;
  const dv=new DataView(bytes.buffer,bytes.byteOffset,len);
  const online=dv.getUint16(2,true);
  const flags=bytes[4];
  if(!positive(online)||!(flags&BIN_MARKER)||(flags&0x60))return null;
  const full=!!(flags&BIN_FULL),hasHotdog=!!(flags&BIN_HOTDOG),
    hasPeers=!!(flags&BIN_PEERS),hasGone=!!(flags&BIN_GONE),hasControl=!!(flags&BIN_CONTROL);
  if(full&&hasGone)return null;
  const state={off:5};
  let hotdog;
  if(hasHotdog){
    const driver=readUvarint(bytes,state);
    if(driver<0||state.off+12>len)return null;
    const x=dv.getInt32(state.off,true),z=dv.getInt32(state.off+4,true),
      y=dv.getInt16(state.off+8,true),yaw=dv.getUint16(state.off+10,true);
    state.off+=12;
    hotdog=[driver,x,z,y,yaw];
    if(!validHotdog(hotdog))return null
  }
  const gone=[];
  const goneSet=new Set();
  if(hasGone){
    if(state.off+2>len)return null;
    const count=dv.getUint16(state.off,true);
    state.off+=2;
    if(count<1||count>WORLD_NEARBY)return null;
    for(let i=0;i<count;i++){
      const seat=readUvarint(bytes,state);
      if(!positive(seat)||goneSet.has(seat))return null;
      goneSet.add(seat);
      gone.push(seat)
    }
  }
  const changed=[];
  if(hasPeers){
    if(state.off+10>len)return null;
    const baseX=dv.getInt32(state.off,true),baseZ=dv.getInt32(state.off+4,true),
      count=dv.getUint16(state.off+8,true);
    state.off+=10;
    if(count<1||count>WORLD_NEARBY)return null;
    const seen=new Set();
    for(let i=0;i<count;i++){
      const seat=readUvarint(bytes,state);
      if(!positive(seat)||seen.has(seat)||goneSet.has(seat))return null;
      seen.add(seat);
      const rawSeq=readUvarint(bytes,state);
      if(!positive(rawSeq)||state.off+14>len)return null;
      const id=String(seat);
      const prev=!full?prevPeers?.get(id):undefined;
      const seq=prev?prev.lastSeq+rawSeq:rawSeq;
      const dx=dv.getInt16(state.off,true),dz=dv.getInt16(state.off+2,true),
        y=dv.getInt16(state.off+4,true),ymp=dv.getUint16(state.off+6,true),
        vx=dv.getInt16(state.off+8,true),vz=dv.getInt16(state.off+10,true),
        iaf=bytes[state.off+12],greeting=bytes[state.off+13];
      state.off+=14;
      const yaw=ymp&0x0fff,mode=(ymp>>12)&0x07,paused=(ymp>>15)&1;
      const interior=iaf&0x1f,actTag=(iaf>>5)&0x03,far=!!(iaf&0x80);
      const frame=[seq,baseX+dx,baseZ+dz,y,yaw,mode,vx,vz,interior,greeting,paused,0,actTag];
      if(actTag===1||actTag===2){
        if(state.off+10>len)return null;
        for(let j=0;j<5;j++)frame.push(dv.getInt16(state.off+j*2,true));
        state.off+=10
      }
      if(!validSample(frame)||frame[11])return null;
      changed.push({seat,id,frame,far})
    }
  }
  let control;
  if(hasControl){
    const ctrlLen=readUvarint(bytes,state);
    if(ctrlLen<2||state.off+ctrlLen!==len)return null;
    try{
      control=JSON.parse(utf8Decoder.decode(bytes.subarray(state.off,state.off+ctrlLen)))
    }catch{return null}
    if(!control||typeof control!=='object'||Array.isArray(control))return null;
    state.off+=ctrlLen
  }else if(state.off!==len)return null;
  return {full,online,hotdog,gone,changed,control}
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
  if(data.teamEvent==='positions'){
    return positive(data.teamId)&&Array.isArray(data.points)&&data.points.length<=7&&
      data.points.every(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isSafeInteger)&&
        positive(p[0])&&p[1]>=-358400&&p[1]<=179200&&p[2]>=-179200&&p[2]<=128000&&p[3]>=0&&p[3]<3600)
  }
  if(data.teamEvent==='state'){
    return Number.isSafeInteger(data.teamId)&&data.teamId>=0&&
      (data.scope==='team'||data.scope==='all')&&
      Array.isArray(data.members)&&data.members.length<=16&&
      data.members.every(m=>m&&positive(m.id)&&(m.name===undefined||m.name===''||validName(m.name)))
  }
  return false
}

// Keep names out of peers. That map drives avatar rendering, proximity
// voice, gestures and map pins. Map labels and Friends can use the directory.
function campusRoster(rows,self){
  if(!Array.isArray(rows)||rows.length>65535)return null;
  const names=new Map();
  for(const row of rows){
    if(!positive(row?.id)||!validName(row.name)||Object.keys(row).length!==2)return null;
    const id=String(row.id);
    if(names.has(id))return null;
    names.set(id,row.name||worldIdentity(row.id).name)
  }
  return names.has(self)?names:null
}

function campusPins(rows,self){
  if(!self||!Array.isArray(rows)||rows.length>65535)return null;
  const pins=new Map();
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==3)return null;
    const [seat,x,z]=row,id=String(seat);
    if(!positive(seat)||pins.has(id)||!Number.isInteger(x)||!Number.isInteger(z)||
      x< -358400||x>179200||z< -179200||z>128000)return null;
    pins.set(id,{x:x/100,z:z/100})
  }
  pins.delete(self);
  return pins
}

export class World{
  campusPositions=new Map();
  campusMapSupported=false;
  public=true;
  status='joining';
  peers=new Map();
  attempts=0;
  greeting=0;
  seq=0;
  voiceSupported=false;
  radioSupported=false;
  parkedRadioSupported=false;
  voiceListening=false;
  voiceSent=false;
  teamSupported=false;
  teamPositions=new Map();
  mapTeamId=0;
  mapMembers=new Set();
  binSupported=false;
  binSent=false;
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
        const bytes=new Uint8Array(event.data);
        if(bytes.byteLength>=5&&bytes[0]===WORLD_BIN_VERSION&&(bytes[4]&BIN_MARKER)){
          this.receiveBinary(bytes);
          return
        }
        const packet=unpackServerVoiceFrame(bytes);
        if(packet)this.onVoice?.(packet.senderId,packet.seq,packet.payload,packet.codec);
        return
      }
      let data;
      try{
        if(typeof event.data!=='string'||event.data.length>snapshotLimit&&
          (event.data.length>65535*96||
           !event.data.startsWith('{"roster":')&&!event.data.startsWith('{"campusMap":')))return this.retry();
        data=JSON.parse(event.data);
        if(data.campusMap!==undefined){
          const pins=campusPins(data.campusMap,this.id);
          if(!pins||Object.keys(data).length!==1)return this.retry();
          this.campusPositions=pins;
          this.campusMapSupported=true;
          this.onTeamMap?.();
          return
        }
        if(data.roster!==undefined){
          const names=campusRoster(data.roster,this.id);
          if(!names||Object.keys(data).length!==1)return this.retry();
          this.roster=names;
          this.change(this);
          return
        }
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
  syncBin(){
    const ws=this.socket;
    if(!this.binSupported||this.binSent||ws?.readyState!==WebSocket.OPEN||ws.bufferedAmount>1024)return;
    ws.send(JSON.stringify({bin:true}));
    this.binSent=true
  }
  sendVoice(packet,audience){
    if(packet[3]===VOICE_CODEC_RADIO&&!this.radioSupported)return false;
    if(packet[3]===VOICE_CODEC_HOTDOG_PA&&!this.parkedRadioSupported)return false;
    const ws=this.socket;
    if(this.status!=='live'||!this.voiceSupported||ws?.readyState!==WebSocket.OPEN||
      ws.bufferedAmount>8192)return false;
    // A membership change can reach the relay before its notification
    // reaches this tab. Bind mic frames to the expected audience.
    if(audience&&this.voiceGuard){
      const {ids,team,all}=audience;
      const guarded=new Uint8Array(packet.length+6+4*ids.length);
      guarded.set(packet.subarray(0,4));
      guarded[3]=GUARDED_MIC;
      const view=new DataView(guarded.buffer);
      view.setUint32(4,team,true);
      guarded[8]=+all;
      guarded[9]=ids.length;
      ids.forEach((id,i)=>view.setUint32(10+4*i,Number(id),true));
      guarded.set(packet.subarray(4),10+4*ids.length);
      packet=guarded
    }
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
    if(data.teamEvent==='positions'){
      if(data.teamId!==this.mapTeamId||this.status!=='live')return;
      this.teamPositions.clear();
      for(const [seat,x,z,yaw] of data.points){
        if(this.mapMembers.has(seat)&&String(seat)!==this.id)this.teamPositions.set(String(seat),{x:x/100,z:z/100,yaw:yaw/10})
      }
      // A stalled location stream must not leave stale pins on an open map.
      clearTimeout(this.mapExpiry);
      this.mapExpiry=setTimeout(()=>{
        this.teamPositions.clear();
        this.onTeamMap?.()
      },3000);
      this.onTeamMap?.();
      return
    }
    if(data.teamEvent==='state'){
      clearTimeout(this.mapExpiry);
      this.mapTeamId=data.teamId;
      this.mapMembers=new Set(data.members.map(m=>m.id));
      this.teamPositions.clear();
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
  receive({self,online,nearby,profiles,activities,hotdog,voice,voiceGuard,radio,parkedRadio,team,bin,cars,hunt}){
    this.hunt=hunt;
    this.carsSupported=cars!==undefined;
    this.cars=cars??{};
    this.hotdog=hotdog??null;
    if(hotdog!==undefined)this.hotdogSupported=true;
    if(voice===true)this.voiceSupported=true;
    if(voiceGuard===true)this.voiceGuard=true;
    if(radio===true)this.radioSupported=true;
    if(parkedRadio===true)this.parkedRadioSupported=true;
    if(team===true)this.teamSupported=true;
    this.syncVoiceListen();
    if(bin===true)this.binSupported=true;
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
      peer.lastSeq=frame[0];
      peer.motion.receive(frame,now,true,0,!!this.cars?.[id]?.[4]);
      peer.age=now-peer.motion.samples.at(-1).at;
      next.set(id,peer)
    }
    this.peers=next;
    this.syncBin();
    this.change(this)
  }
  receiveBinary(bytes){
    if(!this.seat)return this.retry();
    const delta=unpackWorldDelta(bytes,this.peers);
    if(!delta)return this.retry();
    const {full,online,hotdog,gone,changed,control}=delta;
    for(const seat of gone)if(seat===this.seat)return this.retry();
    for(const item of changed)if(item.seat===this.seat)return this.retry();
    const next=full?new Map():new Map(this.peers);
    if(!full)for(const seat of gone)next.delete(String(seat));
    const now=this.received=performance.now();
    const updated=[];
    for(const {seat,id,frame,far} of changed){
      const peer=this.peers.get(id)??{id,seat,...worldIdentity(seat),motion:new FriendMotion()};
      next.set(id,peer);
      updated.push({peer,frame,far})
    }
    if(next.size>WORLD_NEARBY||next.size>=online)return this.retry();
    if(control){
      const seen=new Set([this.seat]);
      for(const peer of next.values())seen.add(peer.seat);
      if(!validControl(control,this.seat,seen))return this.retry()
    }
    this.online=online;
    if(hotdog!==undefined){this.hotdog=hotdog;this.hotdogSupported=true}
    if(control?.hunt!==undefined)this.hunt=control.hunt;
    if(control?.cars!==undefined){this.carsSupported=true;this.cars=control.cars}
    if(control?.profiles){
      for(const [id,choice] of Object.entries(control.profiles)){
        const peer=next.get(id);
        if(!peer)continue;
        peer.name=choice.name||worldIdentity(peer.seat).name;
        peer.character=choice.character||undefined
      }
    }
    if(control?.activities){
      for(const [id,code] of Object.entries(control.activities)){
        const peer=next.get(id);
        if(peer)receiveActivity(peer,code,now)
      }
    }
    for(const {peer,frame,far} of updated){
      if(peer.activity)checkActivity(peer,frame,now);
      peer.lastSeq=frame[0];
      peer.motion.receive(frame,now,!far,0,!!this.cars?.[peer.id]?.[4])
    }
    for(const peer of next.values()){
      const last=peer.motion.samples.at(-1);
      if(last)peer.age=now-last.at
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
    this.campusPositions.clear();this.campusMapSupported=false;
    this.roster=undefined;this.online=0;
    this.peers.clear();this.profile=this.activity=undefined;
    this.hunt=null;this.carsSupported=false;this.cars={};
    this.hotdog=null;this.hotdogSupported=false;
    this.voiceGuard=false;this.voiceSupported=false;this.radioSupported=false;this.parkedRadioSupported=false;this.voiceSent=false;
    this.teamSupported=false;
    clearTimeout(this.mapExpiry);
    if(this.mapTeamId)this.onTeamEvent?.({teamEvent:'state',teamId:0,scope:'team',members:[]});
    this.mapTeamId=0;this.mapMembers.clear();this.teamPositions.clear();
    this.binSupported=false;this.binSent=false;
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
