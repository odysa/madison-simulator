import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network} from '../src/bus-net.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

const lines=JSON.parse(gunzipSync(readFileSync(new URL('../public/world/bus-lines.gz',import.meta.url))));
await pavement().ready;
const wasm=nativeKernels();
let calls=0,samples=0;
const tracked={...wasm,bus_limits(...args){
  if(++calls===3)wasm.memory.grow(1);
  return wasm.bus_limits(...args)
}};
const js=network(lines),rust=network(lines);
for(const l of rust.lines){
  assert(!l.x);
  const ref=js.lines[l.i].open(null);
  assert.equal(l.open(tracked),l);
  assert.equal(l.count,ref.count);
  for(const axis of ['x','z','cap']){
    assert.notEqual(l[axis].buffer,wasm.memory.buffer);
    assert.deepEqual(l[axis],ref[axis],l.key+' '+axis)
  }
  samples+=l.count;
  l.open(tracked)
}
assert.equal(calls,lines.lines.length);
const broken={...wasm,bus_limits(){throw Error('failed after extension')}};
const spare=network(lines).lines[0].open(broken);
for(const axis of ['x','z','cap'])assert.deepEqual(spare[axis],js.lines[0][axis]);
console.log({calls,samples})
