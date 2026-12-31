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

// Joining a room never requests the microphone until the player explicitly opens mic.
assert.equal(voice.mode,'off');
assert.equal(voice.micOpen,false);
assert.equal(prompts.length,0);

// Removed Push-to-Talk mode is rejected cleanly.
assert.equal(await voice.setMode('ptt'),false);
assert.equal(prompts.length,0);

// Switching off before Web Audio is ready must not even request a mic.
const before=voice.setMode('open');
await voice.setMode('off');
assert.equal(await before,false);
assert.equal(prompts.length,0);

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

voice.dispose();
console.log('Voice consent, 2-state Mic on/off toggle, cancellation, rejoin and capture teardown passed.');
