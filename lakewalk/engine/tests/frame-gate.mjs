import {strict as assert} from 'node:assert';
import {FrameGate} from '../src/frame-gate.js';
const live=new Set();
let status=2,reads=0,flushes=0,lost=false;
const gl={TIMEOUT_EXPIRED:2,WAIT_FAILED:5,SYNC_GPU_COMMANDS_COMPLETE:7,
  fenceSync(mode,flags){
    assert.equal(mode,7);assert.equal(flags,0);
    const key={};live.add(key);
    return key
  },
  clientWaitSync(s,flags,timeout){
    assert(live.has(s));assert.equal(flags,0);assert.equal(timeout,0);
    reads++;return status
  },
  deleteSync:s=>assert(live.delete(s)),
  isContextLost:()=>lost,
  flush:()=>flushes++
};
const gate=new FrameGate(gl);
assert.equal(gate.ready(0),true);
gate.submit();
assert.equal(live.size,1);
for(let i=1;i<481;i++)assert.equal(gate.ready(gate.posted+i*6),false);
assert.equal(gate.skipped,480);
assert(reads<119,'polls throttled during a slow frame');
status=1;
assert.equal(gate.ready(gate.posted+3000),true);
assert.equal(live.size,0);
assert.equal(gate.ready(gate.posted+3016),true);
gate.submit();gate.submit();
assert.equal(live.size,1);
assert.equal(flushes,3);
status=2;
assert(gate.ready(gate.posted+16000),'lost fence recovery');
status=5;lost=true;
gate.submit();assert(gate.ready(gate.posted+44));
assert(gate.enabled);
lost=false;
gate.submit();assert(gate.ready(gate.posted+44));
assert(!gate.enabled);
gate.submit();assert.equal(live.size,0);
const idle=new FrameGate(gl);
status=1;
idle.submit();
const at=idle.start;
assert(!idle.ready(at+800,true));
assert(!idle.ready(at+1070,true));
assert(idle.ready(at+1600,true),'the lake keeps moving while idle');
idle.submit();
assert(!idle.ready(idle.start+3100,true));
assert(idle.ready(idle.start+3160,false),'immediate steering');
idle.submit();
assert(idle.ready(idle.start+68,true),'normal rAF cadence');
const bypass=new FrameGate({});
bypass.submit();assert(bypass.ready(0));
console.log('Frame gate checked sequential draws, driver fallback, replacement, timeout and loss.');
