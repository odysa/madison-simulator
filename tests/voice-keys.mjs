import assert from 'node:assert/strict';
import {toggleMicKey,MIC_CODE,MIC_LABEL} from '../src/voice-keys.js';

const events=[];
const voice={
  active:true,
  room:{public:false},
  mode:'off',
  toggle(){
    this.mode=this.mode==='open'?'listen':'open';
    events.push('toggle:'+this.mode);
    return true
  }
};
const press=(options={})=>toggleMicKey({code:'KeyT',target:{},preventDefault(){events.push('handled')},...options},voice);

// Keep G (route following), M (campus map), and V (friends) untouched.
assert.equal(press({code:'KeyG'}),false);
assert.equal(press({code:'KeyM'}),false);
assert.equal(press({code:'KeyV'}),false);
assert.equal(press({code:'Backquote'}),false);
for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{tagName:'SELECT'},{isContentEditable:true}]){
  assert.equal(press({target}),false)
}
assert.equal(press({isComposing:true}),false);
assert.equal(press({metaKey:true}),false);
assert.equal(press({ctrlKey:true}),false);
assert.equal(press({altKey:true}),false);
assert.equal(press({shiftKey:true}),false);
assert.deepEqual(events,[]);

// Never toggle or request mic in solo play or when server voice is unsupported.
voice.active=false;
assert.equal(press(),false);
voice.active=true;
voice.room={public:true,voiceSupported:false};
assert.equal(press(),false);
assert.deepEqual(events,[]);

// KeyT ("T" for Talk) cleanly toggles Mic on / Mic off with repeat suppression.
voice.room={public:true,voiceSupported:true};
assert.equal(MIC_CODE,'KeyT');
assert.equal(MIC_LABEL,'T');
assert.equal(press(),true);
assert.equal(voice.mode,'open');
assert.equal(press({repeat:true}),true);
assert.equal(voice.mode,'open');
assert.equal(press(),true);
assert.equal(voice.mode,'listen');
assert.equal(press(),true);
assert.equal(voice.mode,'open');
assert.deepEqual(events,['handled','toggle:open','handled','handled','toggle:listen','handled','toggle:open']);

console.log('Voice key preserves map/route/friends/text entry and toggles Mic on/off cleanly with T.');
