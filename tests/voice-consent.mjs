import assert from 'node:assert/strict';
import {VoiceController} from '../src/voice.js';

const prompts=[];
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
const voice=new VoiceController();
voice.mixer.ensureContext=async()=>ctx;
const room={setLocalAudioTrack(track){this.track=track}};
voice.attach(room);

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

// A stale grant must not supersede a newer mode or stop its stream.
const open=voice.setMode('open');
await Promise.resolve();
const ptt=voice.setMode('ptt');
const duplicate=voice.setMode('ptt');
await Promise.resolve();
assert.equal(prompts.length,2);
const latest=grant(prompts.pop());
assert.ok(await ptt);
assert.ok(await duplicate);
const stale=grant(prompts.shift());
assert.equal(await open,false);
assert.ok(stale.stopped);
assert.equal(room.track,latest);
assert.equal(latest.stopped,false);
assert.equal(latest.enabled,false);
assert.equal(voice.mode,'ptt');
voice.setPtt(true);
assert.ok(latest.enabled);
voice.setPtt(false);
assert.equal(latest.enabled,false);
await voice.setMode('open');
assert.ok(latest.enabled);
assert.equal(voice.preferredMode,'open');
assert.equal(voice.toggleTalkMode(),true);
assert.equal(voice.mode,'ptt');
assert.equal(latest.enabled,false);
assert.equal(voice.toggleTalkMode(),true);
assert.equal(voice.mode,'open');
assert.ok(latest.enabled);
voice.setDeafened(true);
assert.equal(voice.toggleTalkMode(),false);
voice.setDeafened(false);
const switching=voice.setMode('ptt');
assert.equal(latest.enabled,false);
await switching;
voice.detach();
assert.ok(latest.stopped);

// Leaving and immediately rejoining the same room invalidates old grants.
voice.attach(room);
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

// A failed setup must release the granted stream before listen-only fallback.
ctx.createAnalyser=()=>{throw new Error('audio context closed')};
const failed=voice.setMode('ptt');
await Promise.resolve();
const broken=grant(prompts.shift());
await failed;
assert.ok(broken.stopped);
assert.equal(voice.micTrack,null);
assert.equal(voice.mode,'listen');
voice.dispose();
console.log('Voice consent, cancellation, rejoin, capture teardown and mode transitions passed.');
