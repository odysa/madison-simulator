// Unit tests for v2 binary world delta decoding, capability negotiation,
// voice coexistence, and FriendMotion interpolation at 10 Hz / 5 Hz / 2 Hz.
import assert from 'node:assert/strict';
import {World,WORLD_BIN_VERSION,unpackWorldDelta} from '../src/world.js';
import {FriendMotion} from '../src/room-motion.js';
import {SharedCars} from '../src/shared-cars.js';
import {danceBeat} from '../src/room-dance.js';
import {sample,validSample} from '../src/room-wire.js';
import {packVoiceFrame,unpackServerVoiceFrame,VOICE_CODEC_ULAW,VOICE_CODEC_RADIO} from '../src/voice-spatial.js';

const BIN_FULL=1<<0,BIN_HOTDOG=1<<1,BIN_PEERS=1<<2,BIN_GONE=1<<3,BIN_CONTROL=1<<4,BIN_MARKER=1<<7;

function writeUvarint(out,val){
  let v=val;
  while(v>=0x80){
    out.push((v%128)|0x80);
    v=Math.floor(v/128)
  }
  out.push(v)
}
function writeU16(out,v){out.push(v&0xff,(v>>8)&0xff)}
function writeI16(out,v){writeU16(out,v&0xffff)}
function writeI32(out,v){out.push(v&0xff,(v>>8)&0xff,(v>>16)&0xff,(v>>24)&0xff)}

function encodeBinPacket({full=false,online=2,hotdog,gone=[],baseX=0,baseZ=0,peers=[],control}){
  const out=[];
  let flags=BIN_MARKER;
  if(full)flags|=BIN_FULL;
  if(hotdog)flags|=BIN_HOTDOG;
  if(peers.length)flags|=BIN_PEERS;
  if(gone.length)flags|=BIN_GONE;
  if(control)flags|=BIN_CONTROL;
  out.push(WORLD_BIN_VERSION,0);
  writeU16(out,online);
  out.push(flags);
  if(hotdog){
    writeUvarint(out,hotdog[0]);
    writeI32(out,hotdog[1]);writeI32(out,hotdog[2]);
    writeI16(out,hotdog[3]);writeU16(out,hotdog[4])
  }
  if(gone.length){
    writeU16(out,gone.length);
    for(const id of gone)writeUvarint(out,id)
  }
  if(peers.length){
    writeI32(out,baseX);writeI32(out,baseZ);writeU16(out,peers.length);
    for(const {seat,seqOrDelta,frame,far=false} of peers){
      writeUvarint(out,seat);
      writeUvarint(out,seqOrDelta);
      writeI16(out,frame[1]-baseX);
      writeI16(out,frame[2]-baseZ);
      writeI16(out,frame[3]);
      const ymp=frame[4]|(frame[5]<<12)|(frame[10]<<15);
      writeU16(out,ymp);
      writeI16(out,frame[6]);
      writeI16(out,frame[7]);
      const iaf=frame[8]|(frame[12]<<5)|(far?0x80:0);
      out.push(iaf,frame[9]);
      if(frame[12]===1||frame[12]===2){
        for(let i=13;i<18;i++)writeI16(out,frame[i])
      }
    }
  }
  if(control){
    const raw=new TextEncoder().encode(JSON.stringify(control));
    writeUvarint(out,raw.length);
    for(const b of raw)out.push(b)
  }
  return new Uint8Array(out)
}

// 1. Lossless decode of full, delta, gone, hotdog, sailing, fishing & 53-bit seat IDs.
{
  const bigSeat=Number.MAX_SAFE_INTEGER-5;
  const sailFrame=[2147483647,179200,128000,22000,3599,4,3500,-3500,31,255,1,0,1,-155,38,-100,100,-100];
  const fishFrame=[100,500,-500,120,900,3,0,0,0,7,0,0,2,-9500,9500,-4500,-180,100];
  assert(validSample(sailFrame)&&validSample(fishFrame));
  const pkt=encodeBinPacket({
    full:true,online:4,
    hotdog:[bigSeat,52674,30153,542,1360],
    baseX:170000,baseZ:120000,
    peers:[{seat:bigSeat,seqOrDelta:sailFrame[0],frame:sailFrame,far:true}],
    control:{profiles:{[String(bigSeat)]:{name:'Alice',character:'f04'}}}
  });
  const dec=unpackWorldDelta(pkt,new Map());
  assert(dec);
  assert.equal(dec.full,true);
  assert.equal(dec.online,4);
  assert.deepEqual(dec.hotdog,[bigSeat,52674,30153,542,1360]);
  assert.equal(dec.changed.length,1);
  assert.equal(dec.changed[0].seat,bigSeat);
  assert.equal(dec.changed[0].far,true);
  assert.deepEqual(dec.changed[0].frame,sailFrame);
  assert.deepEqual(dec.control,{profiles:{[String(bigSeat)]:{name:'Alice',character:'f04'}}});

  // Delta frame with seqDelta + gone + fishing activity.
  const prevPeers=new Map([[String(bigSeat),{lastSeq:100}],['2',{lastSeq:50}]]);
  const deltaPkt=encodeBinPacket({
    full:false,online:3,
    gone:[bigSeat],
    baseX:0,baseZ:0,
    peers:[{seat:2,seqOrDelta:50,frame:fishFrame,far:false}]
  });
  const dec2=unpackWorldDelta(deltaPkt,prevPeers);
  assert(dec2);
  assert.equal(dec2.full,false);
  assert.deepEqual(dec2.gone,[bigSeat]);
  assert.deepEqual(dec2.changed[0].frame,fishFrame);
  assert.equal(dec2.changed[0].far,false);

  // Reject malformed packets.
  assert.equal(unpackWorldDelta(new Uint8Array([2,0,1,0,0x00])),null); // missing marker
  assert.equal(unpackWorldDelta(new Uint8Array([1,0,1,0,0x80])),null); // wrong version
  assert.equal(unpackWorldDelta(new Uint8Array([2,1,1,0,0x80])),null); // non-zero reserved
  assert.equal(unpackWorldDelta(new Uint8Array([2,0,0,0,0x80])),null); // online=0
  assert.equal(unpackWorldDelta(pkt.subarray(0,pkt.length-3)),null);   // truncated
}

// 2. Voice coexistence: server voice frame from seat 2 (byte 0 == 0x02) never collides with world v2.
{
  const ulaw=new Uint8Array(640).fill(0x55);
  const clientVoice=packVoiceFrame(12,ulaw);
  const serverVoice=new Uint8Array(4+clientVoice.length);
  new DataView(serverVoice.buffer).setUint32(0,2,true); // senderId = 2 -> byte 0 is 0x02!
  serverVoice.set(clientVoice,4);
  assert.equal(serverVoice[0],WORLD_BIN_VERSION);
  assert.equal(serverVoice[4]&BIN_MARKER,0);
  assert.equal(unpackWorldDelta(serverVoice,new Map()),null);
  const parsedVoice=unpackServerVoiceFrame(serverVoice);
  assert(parsedVoice&&parsedVoice.senderId===2&&parsedVoice.seq===12);

  // World v2 packet of voice-like length (648 B) is rejected by unpackServerVoiceFrame.
  const worldPkt=encodeBinPacket({
    full:true,online:40,baseX:0,baseZ:0,
    peers:Array.from({length:36},(_,i)=>({
      seat:i+2,seqOrDelta:10,frame:[10,i*100,0,0,0,0,0,0,0,0,0,0,0]
    }))
  });
  assert(worldPkt.length>=168&&worldPkt.length<=968);
  assert.equal(unpackServerVoiceFrame(worldPkt),null);
  assert(unpackWorldDelta(worldPkt,new Map()));
}

// 3. End-to-end World class: legacy server fallback vs v2 binary negotiation & delta state.
{
  let now=1000;
  globalThis.performance={now:()=>now};
  globalThis.document={hidden:false};
  globalThis.addEventListener=()=>{};
  globalThis.removeEventListener=()=>{};

  const sent=[];
  let activeSocket;
  class MockWebSocket{
    static OPEN=1;
    readyState=1;
    bufferedAmount=0;
    binaryType='blob';
    constructor(url){this.url=url;activeSocket=this}
    send(msg){sent.push(msg)}
    close(){this.readyState=3}
  }
  globalThis.WebSocket=MockWebSocket;

  const state={x:0,z:0,foot:0,yaw:0,mode:'walk'};
  const player={forward:0,side:0};
  const read=()=>({state,player,interior:0,paused:false,profile:{name:'',character:''}});

  // Legacy server (no bin:true) -> client NEVER sends {"bin":true}.
  const legacyWorld=new World({endpoint:'ws://127.0.0.1:3000/api/world/v1',read,change:()=>{}});
  legacyWorld.start();
  activeSocket.onopen();
  sent.length=0;
  activeSocket.onmessage({data:JSON.stringify({
    self:1,online:2,nearby:[[2,[1,500,0,0,0,0,0,0,0,0,0,0,0]]],
    profiles:{},activities:{},cars:{},hotdog:[0,52674,30153,542,1360],voice:true
  })});
  assert.equal(legacyWorld.binSupported,false);
  assert.equal(legacyWorld.binSent,false);
  assert.equal(sent.some(m=>typeof m==='string'&&m.includes('"bin"')),false);
  assert.equal(legacyWorld.peers.size,1);
  const pa=packVoiceFrame(8,new Uint8Array(640).fill(255),VOICE_CODEC_RADIO);
  assert.equal(legacyWorld.radioSupported,false);
  assert.equal(legacyWorld.sendVoice(pa),false,'do not send radio to an older server');
  legacyWorld.leave();

  // Upgraded v2 server (bin:true, team:true, voice:true) -> client negotiates all three on one socket.
  sent.length=0;
  const v2World=new World({endpoint:'ws://127.0.0.1:3000/api/world/v1',read,change:()=>{}});
  const voices=[],teamEvents=[];
  v2World.onVoice=(id,seq,payload,codec)=>voices.push({id,seq,len:payload.length,codec});
  v2World.onTeamEvent=ev=>teamEvents.push(ev);
  v2World.start();
  activeSocket.onopen();
  sent.length=0;
  activeSocket.onmessage({data:JSON.stringify({
    self:1,online:2,nearby:[[2,[1,500,0,0,0,0,0,0,0,0,0,0,0]]],
    profiles:{},activities:{},cars:{},hotdog:[0,52674,30153,542,1360],voice:true,radio:true,team:true,bin:true
  })});
  assert.equal(v2World.binSupported,true);
  assert.equal(v2World.binSent,true);
  assert.equal(v2World.teamSupported,true);
  assert.equal(v2World.voiceSupported,true);
  assert.equal(v2World.radioSupported,true);
  assert(sent.includes('{"bin":true}'));
  assert.equal(v2World.sendTeamInvite(2),true);
  assert(sent.includes('{"teamInvite":2}'));
  activeSocket.onmessage({data:JSON.stringify({teamEvent:'state',teamId:7,scope:'team',members:[{id:1,name:'Me'},{id:2,name:'Peer 2'}]})});
  assert.equal(teamEvents.length,1);
  assert.equal(teamEvents[0].teamId,7);
  assert.equal(teamEvents[0].scope,'team');

  // Receive full binary sync, then incremental delta moving peer 2 + adding peer 3 + profile + car.
  now+=100;
  const sync1=encodeBinPacket({
    full:true,online:2,baseX:0,baseZ:0,
    peers:[{seat:2,seqOrDelta:1,frame:[1,500,0,0,0,0,0,0,0,0,0,0,0]}]
  });
  activeSocket.onmessage({data:sync1.buffer});
  assert.equal(v2World.peers.size,1);

  now+=100;
  const sync2=encodeBinPacket({
    full:false,online:3,baseX:0,baseZ:0,
    peers:[
      {seat:2,seqOrDelta:1,frame:[2,600,0,0,900,0,150,0,0,1,0,0,0]},
      {seat:3,seqOrDelta:10,frame:[10,15000,0,0,0,1,800,0,0,0,0,0,0],far:true}
    ],
    control:{
      profiles:{'3':{name:'Bob',character:'m04'}},
      cars:{'2':[1,600,0,0,1]}
    }
  });
  activeSocket.onmessage({data:sync2.buffer});
  assert.equal(v2World.online,3);
  assert.equal(v2World.peers.size,2);
  assert.equal(v2World.peers.get('2').lastSeq,2);
  assert.equal(v2World.peers.get('2').motion.samples.at(-1).greeting,1);
  assert.equal(v2World.peers.get('3').name,'Bob');
  assert.equal(v2World.peers.get('3').motion.samples.at(-1).fast,false);
  assert.deepEqual(v2World.cars,{'2':[1,600,0,0,1]});

  // Deliver voice frame from seat 2 on the same socket -> routed to onVoice, not receiveBinary.
  const ulaw=new Uint8Array(640).fill(0x2a);
  const cv=packVoiceFrame(7,ulaw);
  const sv=new Uint8Array(4+cv.length);
  new DataView(sv.buffer).setUint32(0,2,true);
  sv.set(cv,4);
  activeSocket.onmessage({data:sv.buffer});
  assert.equal(v2World.sendVoice(pa),true);
  sv.set(pa,4);
  activeSocket.onmessage({data:sv.buffer});
  assert.deepEqual(voices,[{id:2,seq:7,len:640,codec:VOICE_CODEC_ULAW},
    {id:2,seq:8,len:640,codec:VOICE_CODEC_RADIO}]);

  // Gone removes peer 3 while preserving peer 2 and its profile/car unless cars changes.
  now+=100;
  const sync3=encodeBinPacket({full:false,online:2,gone:[3]});
  activeSocket.onmessage({data:sync3.buffer});
  assert.equal(v2World.online,2);
  assert.equal(v2World.peers.size,1);
  assert.equal(v2World.peers.has('3'),false);
  assert.equal(v2World.peers.has('2'),true);
  // The roster is independent of the motion delta and never creates a peer.
  const names=[{id:1,name:''},{id:2,name:'Taylor'},{id:9,name:'Reese'}];
  activeSocket.onmessage({data:encodeBinPacket({full:false,online:3}).buffer});
  activeSocket.onmessage({data:JSON.stringify({roster:names})});
  assert.equal(v2World.roster.get('9'),'Reese');
  const pins=campusMap=>activeSocket.onmessage({data:JSON.stringify({campusMap})});
  pins([[1,0,0],[9,-23456,789]]);
  assert.deepEqual([...v2World.campusPositions],[['9',{x:-234.56,z:7.89}]]);
  assert.equal(v2World.teamPositions.size,0);
  pins([]);
  assert.equal(v2World.campusPositions.size,0);
  pins([[9,300,400]]);
  assert.equal(v2World.online,3);
  assert.equal(v2World.peers.size,1);
  assert(!v2World.peers.has('9'));
  activeSocket.onmessage({data:JSON.stringify({roster:[...names,names[2]]})});
  assert.equal(v2World.status,'reconnecting');
  assert.equal(v2World.campusPositions.size,0);
  assert.equal(v2World.roster,undefined);
  assert.equal(v2World.online,0);
  v2World.leave();
  assert.equal(v2World.radioSupported,false)
}

// 4. FriendMotion smoothness at 10 Hz (fast=true), 5 Hz (fast=true), and 2 Hz (fast=false).
for(const [hz,every,fast] of [[10,100,true],[5,200,true],[2,500,false]]){
  for(const [mode,speed] of [['walk',1.5],['bike',8.0]]){
    const motion=new FriendMotion();
    let sent=0,lastX=null,maxBack=0,maxVelDip=0;
    for(let now=0;now<6000;now+=1000/60){
      while(now>=sent*every+15){
        const t=sent*every;
        sent++;
        const s=sample(sent,{x:speed*t/1000,z:0,foot:0,yaw:90,mode},{forward:speed,side:0},0,0,false,false);
        motion.receive(s,now,fast)
      }
      const at=motion.read(now);
      if(at&&now>1500){
        if(lastX!==null)maxBack=Math.max(maxBack,lastX-at.x);
        maxVelDip=Math.max(maxVelDip,Math.abs(at.forward-speed)/speed);
        lastX=at.x
      }
    }
    assert(maxBack<0.001,`${hz}Hz ${mode}: backward jump ${maxBack}`);
    assert(maxVelDip<0.01,`${hz}Hz ${mode}: velocity faded by ${(maxVelDip*100).toFixed(1)}%`)
  }
}

console.log('World binary v2 decode, negotiation, voice coexistence, and 10/5/2 Hz motion tests passed');

// 5. End-to-end replay checks (100 ms ticks, 40 ms transit delay, 60 Hz playback)
// mirroring Go server cadence, hysteresis, fast-vehicle 10 Hz, immediate stop & activity flush.
{
  const FAR_ENTER_SQ=10800*10800,FAR_EXIT_SQ=9200*9200,MID_SQ=10000*10000,NEAR_SQ=4000*4000;
  function simServerAndReplay({seatId=2,ticks,makeTick,isCar=false,isDance=false,inward=false}){
    let now=0;
    globalThis.performance={now:()=>now};
    globalThis.document={hidden:false};
    globalThis.addEventListener=()=>{};
    globalThis.removeEventListener=()=>{};
    class MockWS{static OPEN=1;readyState=1;bufferedAmount=0;send(){}close(){this.readyState=3}}
    globalThis.WebSocket=MockWS;

    const runOne=useBin=>{
      const world=new World({
        endpoint:'ws://local/api/world/v1',
        read:()=>({state:{x:0,z:0,foot:0,yaw:0,mode:'walk'},player:{forward:0,side:0},interior:0,paused:false,profile:{name:'',character:''}}),
        change:()=>{}
      });
      world.socket=new MockWS();
      world.status='live';
      const cars={
        game:{life:{street:{parkedCars:()=>[],remove(){},restoreCar(){}}}},
        list:[],discard(c){const i=this.list.indexOf(c);if(i>=0)this.list.splice(i,1)}
      };
      const shared=new SharedCars(cars);

      // Generate server packets at 100 ms ticks with 40 ms transit delay.
      const queue=[];
      let st=null;
      for(let k=0;k<=ticks;k++){
        const cur=makeTick(k);
        const at=k*100+40;
        if(k===0){
          const snap={
            self:1,online:2,nearby:[[seatId,cur.frame]],
            profiles:{},activities:cur.activity?{[String(seatId)]:cur.activity}:{},
            cars:cur.car?{[String(seatId)]:cur.car}:{},
            hotdog:[0,52674,30153,542,1360],voice:true,team:true,bin:true
          };
          queue.push({at,json:snap});
          continue
        }
        if(!useBin){
          const snap={
            self:1,online:2,nearby:[[seatId,cur.frame]],
            cars:cur.car?{[String(seatId)]:cur.car}:{},
            hotdog:[0,52674,30153,542,1360]
          };
          if(cur.activity!==cur.prevActivity)snap.activities={[String(seatId)]:cur.activity};
          queue.push({at,json:snap});
          continue
        }
        const distSq=cur.frame[1]*cur.frame[1]+cur.frame[2]*cur.frame[2];
        const fastVehicle=!!cur.car||cur.frame[5]===5||(Math.abs(cur.frame[6])+Math.abs(cur.frame[7])>1200);
        let period=2,far=false;
        if(fastVehicle||distSq<=NEAR_SQ){period=1;far=false}
        else if(!st){far=distSq>MID_SQ;period=far?5:2}
        else if(st.far){far=!(distSq<FAR_EXIT_SQ);period=far?5:2}
        else{far=distSq>FAR_ENTER_SQ;period=far?5:2}

        if(!st){
          const ctrl={};
          if(cur.car)ctrl.cars={[String(seatId)]:cur.car};
          if(cur.activity)ctrl.activities={[String(seatId)]:cur.activity};
          queue.push({at,bin:encodeBinPacket({
            full:true,online:2,hotdog:[0,52674,30153,542,1360],
            baseX:0,baseZ:0,
            peers:[{seat:seatId,seqOrDelta:cur.frame[0],frame:cur.frame,far}],
            control:Object.keys(ctrl).length?ctrl:undefined
          })});
          st={seq:cur.frame[0],tick:k,vx:cur.frame[6],vz:cur.frame[7],far,act:cur.activity,car:!!cur.car};
          continue
        }
        const actChanged=cur.activity!==st.act;
        const wasMoving=Math.abs(st.vx)+Math.abs(st.vz)>5;
        const movingNow=Math.abs(cur.frame[6])+Math.abs(cur.frame[7])>5;
        const dvx=cur.frame[6]-st.vx,dvz=cur.frame[7]-st.vz;
        const velChanged=wasMoving!==movingNow||dvx*dvx+dvz*dvz>120*120;
        const sendPose=cur.frame[0]>st.seq&&(period===1||far!==st.far||actChanged||velChanged||
          (k+seatId)%period===0||k-st.tick>=period);
        const ctrl={};
        if(actChanged)ctrl.activities={[String(seatId)]:cur.activity};
        if(!!cur.car!==st.car)ctrl.cars=cur.car?{[String(seatId)]:cur.car}:{};
        if(sendPose||Object.keys(ctrl).length){
          queue.push({at,bin:encodeBinPacket({
            full:false,online:2,baseX:0,baseZ:0,
            peers:sendPose?[{seat:seatId,seqOrDelta:cur.frame[0]-st.seq,frame:cur.frame,far}]:[],
            control:Object.keys(ctrl).length?ctrl:undefined
          })});
          if(sendPose){st.seq=cur.frame[0];st.tick=k;st.vx=cur.frame[6];st.vz=cur.frame[7];st.far=far}
          st.act=cur.activity;st.car=!!cur.car
        }
      }

      let qi=0,lastX=null,lastZ=null,maxBack=0,maxFwd=0,dancePositive=0;
      const id=String(seatId);
      const totalMs=ticks*100+200;
      for(let t=0;t<=totalMs;t+=1000/60){
        now=t;
        while(qi<queue.length&&queue[qi].at<=t){
          const ev=queue[qi++];
          if(ev.json)world.receive(ev.json);
          else world.receiveBinary(ev.bin)
        }
        const peer=world.peers.get(id);
        if(!peer)continue;
        if(isCar){
          shared.update(world);
          const car=cars.list[0];
          if(!car)continue;
          if(t>=600&&lastX!==null){
            maxFwd=Math.max(maxFwd,car.x-lastX);
            maxBack=Math.max(maxBack,lastX-car.x)
          }
          lastX=car.x
        }else{
          const p=peer.motion.read(t);
          if(!p)continue;
          if(isDance){
            const step=lastX===null?0:Math.hypot(p.x-lastX,p.z-lastZ);
            const speed=Math.hypot(p.forward,p.side);
            const moving=!p.paused&&(speed>0.14||step>0.019);
            const beat=peer.dance?danceBeat(peer.dance,p.mode==='walk'&&!peer.snack&&!p.fishing,
              moving||step>0.019||speed>0.07,t,false):0;
            if(beat>0)dancePositive++
          }else if(t>=600&&lastX!==null){
            const prog=inward?(lastX-p.x):(p.x-lastX);
            maxFwd=Math.max(maxFwd,prog);
            maxBack=Math.max(maxBack,-prog)
          }
          lastX=p.x;lastZ=p.z
        }
      }
      return {maxBack,maxFwd,dancePositive}
    };
    return {json:runOne(false),bin:runOne(true)}
  }

  // 5a. Bike 150 m away, 10 m/s, stopped immediately after tick 12 (all 5 seat-ID phases).
  for(let seatId=2;seatId<=6;seatId++){
    const res=simServerAndReplay({
      seatId,ticks:32,
      makeTick:k=>({
        frame:k<=12?[k+1,k*100,15000,0,900,1,1000,0,0,0,0,0,0]:[k+1,1200,15000,0,900,1,0,0,0,0,0,0,0],
        activity:0,prevActivity:0
      })
    });
    assert(res.json.maxBack<=0.001,`bike stop json back ${res.json.maxBack}`);
    assert(res.bin.maxBack<=0.01,`bike stop seat=${seatId} bin back ${res.bin.maxBack}`)
  }

  // 5b. Claimed car at (-60, 120) east at 43 m/s through SharedCars.update.
  {
    const res=simServerAndReplay({
      seatId:2,ticks:30,isCar:true,
      makeTick:k=>({
        frame:[k+1,-6000+k*430,12000,0,900,0,3500,0,0,0,0,0,0],
        car:[1,-6000,12000,101,1],activity:0,prevActivity:0
      })
    });
    assert(Math.abs(res.json.maxFwd-43/60)<0.05,`car json fwd ${res.json.maxFwd}`);
    assert(Math.abs(res.bin.maxFwd-res.json.maxFwd)<0.05,`car bin fwd ${res.bin.maxFwd} vs json ${res.json.maxFwd}`)
  }

  // 5c. Walker 150 m away stopped and sent activity 3073 at tick 3 (all 5 seat-ID phases).
  for(let seatId=2;seatId<=6;seatId++){
    const res=simServerAndReplay({
      seatId,ticks:31,isDance:true,
      makeTick:k=>({
        frame:k<3?[k+1,k*15,15000,0,900,0,145,0,0,0,0,0,0]:[4,30,15000,0,900,0,0,0,0,0,0,0,0],
        activity:k>=3?3073:0,prevActivity:k>3?3073:0
      })
    });
    assert(res.json.dancePositive>=165,`dance json ${res.json.dancePositive}`);
    assert(res.bin.dancePositive>=150,`dance seat=${seatId} bin ${res.bin.dancePositive}`)
  }

  // 5d. Cyclist at 8 m/s crossing 100 m tier boundary outward AND inward (all 5 seat-ID phases).
  for(let seatId=2;seatId<=6;seatId++){
    const out=simServerAndReplay({
      seatId,ticks:100,
      makeTick:k=>({frame:[k+1,6000+k*80,0,0,900,1,800,0,0,0,0,0,0],activity:0,prevActivity:0})
    });
    assert(out.bin.maxBack<=0.02,`outward seat=${seatId} maxBack=${out.bin.maxBack}`);
    assert(out.bin.maxFwd<=0.20,`outward seat=${seatId} maxFwd=${out.bin.maxFwd}`);

    const inn=simServerAndReplay({
      seatId,ticks:100,inward:true,
      makeTick:k=>({frame:[k+1,14000-k*80,0,0,2700,1,800,0,0,0,0,0,0],activity:0,prevActivity:0})
    });
    assert(inn.bin.maxBack<=0.02,`inward seat=${seatId} maxBack=${inn.bin.maxBack}`);
    assert(inn.bin.maxFwd<=0.20,`inward seat=${seatId} maxFwd=${inn.bin.maxFwd}`)
  }

  // 5e. Constant 10 m/s bike control at 150 m.
  {
    const res=simServerAndReplay({
      seatId:2,ticks:32,
      makeTick:k=>({frame:[k+1,k*100,15000,0,900,1,1000,0,0,0,0,0,0],activity:0,prevActivity:0})
    });
    assert.equal(res.json.maxBack,0);
    assert.equal(res.bin.maxBack,0)
  }
  console.log('End-to-end replay checks (sudden stop, 43 m/s car, far-tier dance, tier boundary, constant bike) passed')
}
