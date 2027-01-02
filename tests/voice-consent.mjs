import assert from 'node:assert/strict';
import {VoiceController} from '../src/voice.js';

const prompts=[];
const toasts=[];
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  mediaDevices:{getUserMedia:()=>new Promise(resolve=>prompts.push(resolve))}
}});
function grant(resolve){
  const track={enabled:true,stopped:false,stop(){this.stopped=true}};
  resolve({getTracks:()=>[track],getAudioTracks:()=>[track]});
  return track
}
const ctx={
  createMediaStreamSource:()=>({connect(){},disconnect(){}}),
  createAnalyser:()=>({disconnect(){}})
};
const voice=new VoiceController({toast:(msg,ms,sym)=>toasts.push({msg,ms,sym})});
voice.mixer.ensureContext=async()=>ctx;
const room={setLocalAudioTrack(track){this.track=track},enableDirect(){this.direct=true}};
voice.attach(room);

// Joining a room listens automatically without ever requesting the microphone.
assert.equal(voice.mode,'listen');
assert.equal(voice.enabled,true);
assert.equal(voice.micOpen,false);
assert.equal(voice.micUnavailable,false);
assert.equal(prompts.length,0);

// Removed Push-to-Talk mode is rejected cleanly.
assert.equal(await voice.setMode('ptt'),false);
assert.equal(prompts.length,0);

// Switching off before Web Audio is ready must not even request a mic.
const before=voice.setMode('open');
await voice.setMode('off');
assert.equal(await before,false);
assert.equal(prompts.length,0);

// Clicking toggle while in listen mode and cancelling mid-prompt returns to listen (still hears others).
await voice.setMode('listen');
const openingListen=voice.toggle();
await Promise.resolve();
assert.equal(prompts.length,1);
assert.equal(await voice.toggle(),true);
const cancelledListen=grant(prompts.shift());
assert.equal(await openingListen,false);
assert.ok(cancelledListen.stopped);
assert.equal(voice.mode,'listen');
assert.equal(voice.micOpen,false);

// The permission dialog can stay open after switching Off.
const pending=voice.setMode('open');
await Promise.resolve();
await voice.setMode('off');
const late=grant(prompts.shift());
assert.equal(await pending,false);
assert.ok(late.stopped);
assert.equal(voice.mode,'off');
assert.equal(voice.micTrack,null);
assert.equal(room.track,null);

// Clicking toggle while permission is pending cancels cleanly and stops late grants.
const opening=voice.toggle();
await Promise.resolve();
assert.equal(prompts.length,1);
assert.equal(await voice.toggle(),true);
const cancelled=grant(prompts.shift());
assert.equal(await opening,false);
assert.ok(cancelled.stopped);
assert.equal(voice.mode,'off');

// 1-click Mic on -> Mic off (stays listening) -> Mic on (no re-prompt) -> Leave voice.
toasts.length=0;
const firstOpen=voice.toggle();
const duplicate=voice.setMode('open');
await Promise.resolve();
assert.equal(prompts.length,1);
const live=grant(prompts.shift());
assert.ok(await firstOpen);
assert.ok(await duplicate);
assert.equal(voice.mode,'open');
assert.equal(voice.micOpen,true);
assert.equal(room.track,live);
assert.equal(live.stopped,false);
assert.equal(live.enabled,true);
assert.equal(toasts.length,1);
assert.match(toasts[0].msg,/nearby.*35\s*m/i);

// Closing mic mutes immediately without disconnecting audio or re-prompting.
assert.equal(await voice.toggle(),true);
assert.equal(voice.mode,'listen');
assert.equal(voice.enabled,true);
assert.equal(voice.micOpen,false);
assert.equal(live.enabled,false);
assert.equal(live.stopped,false);
assert.equal(prompts.length,0);

// Re-opening mic re-enables immediately without calling getUserMedia again and reminds about 35 m range.
assert.equal(await voice.toggle(),true);
assert.equal(voice.mode,'open');
assert.equal(voice.micOpen,true);
assert.equal(live.enabled,true);
assert.equal(prompts.length,0);
assert.equal(toasts.length,2);
assert.match(toasts[1].msg,/nearby.*35\s*m/i);

// Leave voice disconnects completely and stops the hardware mic track.
assert.equal(await voice.setMode('off'),true);
assert.ok(live.stopped);
assert.equal(voice.mode,'off');
assert.equal(voice.micTrack,null);
assert.equal(room.track,null);

// Leaving and immediately rejoining the same room invalidates old grants.
const old=voice.setMode('open');
await Promise.resolve();
voice.detach();
voice.attach(room);
const fresh=voice.setMode('open');
await Promise.resolve();
const obsolete=grant(prompts.shift());
assert.equal(await old,false);
assert.ok(obsolete.stopped);
const current=grant(prompts.shift());
assert.ok(await fresh);
assert.equal(room.track,current);
voice.detach();
assert.ok(current.stopped);

// The public capture worklet might also load after Off.
const moduleReady=Promise.withResolvers();
const loading=Promise.withResolvers();
const world={public:true,setVoiceListen(value){this.listening=value}};
voice.attach(world);
ctx.audioWorklet={addModule(){loading.resolve();return moduleReady.promise}};
const joining=voice.setMode('open');
await Promise.resolve();
const capture=grant(prompts.shift());
await loading.promise;
await voice.setMode('off');
assert.ok(capture.stopped);
moduleReady.resolve();
assert.equal(await joining,false);
assert.equal(world.listening,false);
assert.equal(voice.captureNode,null);
assert.equal(voice.mode,'off');

// A failed setup must release the granted stream before listen-only fallback,
// and toggling mic again retries microphone acquisition.
ctx.createAnalyser=()=>{throw new Error('audio context closed')};
const failed=voice.setMode('open');
await Promise.resolve();
const broken=grant(prompts.shift());
await failed;
assert.ok(broken.stopped);
assert.equal(voice.micTrack,null);
assert.equal(voice.mode,'listen');
assert.equal(voice.micOpen,false);

const retry=voice.toggle();
await Promise.resolve();
assert.equal(prompts.length,1);
const retried=grant(prompts.shift());
await retry;
assert.ok(retried.stopped);
assert.equal(voice.mode,'listen');
assert.equal(voice.micUnavailable,true);

voice.dispose();

// Public Campus: joining starts listening automatically, plays incoming packets
// without getUserMedia, respects Master Sound / voiceVolume / per-peer mute, and
// handles a suspended AudioContext before user gesture without hanging.
{
  const started=[];
  const makeMockCtx=(initialState='running')=>{
    let resumeCalls=0;
    const mock={
      state:initialState,
      currentTime:1,
      destination:{},
      listener:{},
      get resumeCalls(){return resumeCalls},
      resume(){
        resumeCalls++;
        if(mock.allowResume){
          mock.state='running';
          return Promise.resolve();
        }
        // Simulate Chromium autoplay block: resume() stays pending until user gesture.
        return new Promise(()=>{});
      },
      allowResume:initialState==='running',
      createGain(){return {gain:{value:1,setTargetAtTime(v){this.value=v}},connect(){},disconnect(){}}},
      createBuffer(_ch,len,rate){return {duration:len/rate,copyToChannel(){}}},
      createBufferSource(){return {connect(){},disconnect(){},start(t){started.push(t)}}}
    };
    return mock
  };
  const audio={enabled:true,ctx:makeMockCtx('running'),setVoiceDuck(){}};
  const pubVoice=new VoiceController({audio});
  const pubRoom={public:true,closed:false,voiceSupported:true,setVoiceListen(v){this.listening=v}};
  pubVoice.attach(pubRoom);
  assert.equal(pubVoice.mode,'listen');
  assert.equal(pubVoice.micOpen,false);
  assert.equal(pubRoom.listening,true);
  assert.equal(prompts.length,0,'Public Campus auto-listen must never prompt for mic');

  const payload=new Uint8Array(640).fill(0x55);
  pubRoom.onVoice(7,1,payload);
  assert.equal(started.length,1,'incoming voice packet plays immediately in default listen mode');

  // Per-peer mute drops muted peer only.
  pubVoice.togglePeerMute('7');
  pubRoom.onVoice(7,2,payload);
  assert.equal(started.length,1,'muted peer packets must be dropped');
  pubRoom.onVoice(8,1,payload);
  assert.equal(started.length,2,'unmuted peer packets still play');
  pubVoice.togglePeerMute('7');

  // Master Sound OFF silences incoming audio & stops server subscription; ON restores it.
  audio.enabled=false;
  pubVoice.syncAudioState();
  assert.equal(pubRoom.listening,false);
  assert.equal(pubVoice.mixer.muted,true);
  pubRoom.onVoice(7,3,payload);
  assert.equal(started.length,2,'Master Sound OFF must silence incoming voice');
  audio.enabled=true;
  pubVoice.syncAudioState();
  assert.equal(pubRoom.listening,true);
  assert.equal(pubVoice.mixer.muted,false);
  pubRoom.onVoice(7,4,payload);
  assert.equal(started.length,3,'Master Sound ON resumes incoming voice immediately');

  // Suspended AudioContext before user gesture does not deadlock attach/setMode and unlocks cleanly.
  const suspendedCtx=makeMockCtx('suspended');
  const gatedAudio={enabled:true,ctx:suspendedCtx,setVoiceDuck(){}};
  const gatedVoice=new VoiceController({audio:gatedAudio});
  const gatedRoom={public:true,closed:false,voiceSupported:true,setVoiceListen(v){this.listening=v}};
  gatedVoice.attach(gatedRoom);
  assert.equal(gatedVoice.mode,'listen');
  assert.equal(gatedVoice.mixer.ctx,suspendedCtx);
  gatedRoom.onVoice(9,1,payload);
  assert.equal(started.length,3,'suspended AudioContext drops packets cleanly without throwing');
  suspendedCtx.allowResume=true;
  gatedVoice.unlockAudio();
  assert.equal(suspendedCtx.state,'running');
  gatedRoom.onVoice(9,2,payload);
  assert.equal(started.length,4,'packets play immediately once user gesture resumes AudioContext');

  // Friend Room: listener with mic OFF auto-enables direct when a peer advertises direct/voice
  // and attaches remote audio tracks immediately without calling getUserMedia.
  const attachedStreams=[];
  const friendAudio={enabled:false,ctx:makeMockCtx('running'),setVoiceDuck(){}};
  const friendVoice=new VoiceController({audio:friendAudio});
  friendVoice.mixer.attachStream=(id,stream)=>{attachedStreams.push([String(id),stream])};
  const friendRoom={
    public:false,closed:false,direct:false,
    peers:new Map([['peerA',{id:'peerA',direct:true}]]),
    enableDirect(){this.direct=true},
    setLocalAudioTrack(t){this.track=t}
  };
  friendVoice.attach(friendRoom);
  assert.equal(friendVoice.mode,'listen');
  assert.equal(friendRoom.direct,false,'Master Sound OFF does not enable direct prematurely');
  const fakeStream={id:'remote-stream-A'};
  friendRoom.onAudioTrack('peerA',fakeStream);
  assert.equal(attachedStreams.length,0,'remote stream waits while Master Sound is OFF');
  friendAudio.enabled=true;
  friendVoice.syncAudioState();
  assert.equal(friendRoom.direct,true,'Master Sound ON auto-enables direct when a peer wants direct/voice');
  assert.deepEqual(attachedStreams,[['peerA',fakeStream]],'pending remote stream attaches when unmuted');
  assert.equal(prompts.length,0,'Friend Room auto-listen must never call getUserMedia');

  pubVoice.dispose();
  gatedVoice.dispose();
  friendVoice.dispose();
}
console.log('Voice consent, listen-by-default, autoplay unlock, 2-state Mic on/off toggle, cancellation, rejoin and capture teardown passed.');

// A tab switch may continue a live track, never grant a new one.
{
  const doc={hidden:false};
  Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
  const v=new VoiceController();
  v.mixer.ensureContext=async()=>({...ctx,createAnalyser:()=>({disconnect(){}})});
  const room={status:'live',setLocalAudioTrack(track){this.track=track},enableDirect(){}};
  v.attach(room);
  const hide=value=>{doc.hidden=value;v.visibilityChanged()};
  hide(true);
  assert.equal(await v.setMode('open'),false);
  assert.equal(v.micTrack,null);
  hide(false);
  const pending=v.setMode('open');
  await Promise.resolve();
  hide(true);
  const late=grant(prompts.pop());
  assert.equal(await pending,false);
  assert(late.stopped&&!v.micOpen);
  hide(false);
  const open=async()=>{
    const task=v.setMode('open');
    await Promise.resolve();
    const track=grant(prompts.pop());
    assert(await task);
    return track
  };
  const first=await open();
  hide(true);
  assert(v.canTransmit()&&first.enabled);
  v.setBackgroundVoice(false);
  assert(!first.enabled&&v.mixer.muted);
  v.setBackgroundVoice(true);
  assert(!first.enabled&&v.mixer.muted,'no hidden reactivation');
  hide(false);
  assert(first.enabled);
  v.setDeafened(true);
  hide(true);
  v.setDeafened(false);
  assert(!v.canTransmit());
  hide(false);
  v.handleTeamEvent({teamEvent:'state',teamId:1,scope:'team',members:[{id:1},{id:2}]});
  assert(first.stopped&&!v.canTransmit());
  const privateTrack=await open();
  hide(true);
  assert(v.canTransmit());
  v.handleTeamEvent({teamEvent:'state',teamId:0,scope:'team',members:[]});
  hide(false);
  assert(privateTrack.stopped&&!v.canTransmit()&&!v.micOpen,'private speech never falls back to nearby');
  const second=await open();
  hide(true);
  room.status='reconnecting';
  v.syncAudioState();
  room.status='live';
  hide(false);
  assert(second.stopped&&!v.micOpen);
  v.detach();
  delete globalThis.document
}
