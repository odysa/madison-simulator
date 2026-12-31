import assert from 'node:assert/strict';
import {holdToTalk,TALK_CODE} from '../src/voice-keys.js';

const events=[];
const voice={
  active:true,
  deafened:false,
  mode:'ptt',
  pttReady:true,
  setPtt:held=>events.push(held),
  toggleTalkMode:()=>{
    voice.mode=voice.mode==='open'?'ptt':'open';
    voice.pttReady=voice.mode==='ptt';
    events.push('mode:'+voice.mode);
    return true
  }
};
const press=(options={})=>holdToTalk({code:'Backquote',target:{},preventDefault(){events.push('handled')},...options},voice);

// Keep G available to assist() even when the microphone is armed.
assert.equal(press({code:'KeyG'}),false);
for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{tagName:'SELECT'},{isContentEditable:true}]){
  assert.equal(press({target}),false)
}
assert.equal(press({isComposing:true}),false);
assert.equal(press({metaKey:true}),false);
assert.equal(press({ctrlKey:true}),false);
assert.equal(press({altKey:true}),false);
voice.pttReady=false;
assert.equal(press(),false);
assert.deepEqual(events,[]);
voice.pttReady=true;
assert.equal(TALK_CODE,'Backquote');
assert.equal(press(),true);
assert.equal(press({repeat:true}),true);
assert.deepEqual(events,['handled',true,'handled']);

// Shift+Backquote toggles between Push-to-Talk and Open Mic while voice is active.
events.length=0;
assert.equal(press({shiftKey:true}),true);
assert.equal(voice.mode,'open');
assert.equal(press({shiftKey:true,repeat:true}),true);
assert.equal(voice.mode,'open');
assert.equal(press({shiftKey:true}),true);
assert.equal(voice.mode,'ptt');
assert.deepEqual(events,['handled','mode:open','handled','handled','mode:ptt']);

// Shift+Backquote never silently requests the microphone from Off or while deafened.
events.length=0;
voice.mode='off';voice.pttReady=false;
assert.equal(press({shiftKey:true}),false);
voice.mode='open';voice.deafened=true;
assert.equal(press({shiftKey:true}),false);
assert.deepEqual(events,[]);
console.log('Voice key preserves route following, composition, text entry, and toggles Open Mic with Shift+Backquote.');
