// Self-contained fixture. This test also runs in a checkout of engine/ alone.
import assert from 'node:assert/strict';
import {register,shared} from '../../code/runtime/assets/registry.js';

let reads=0;
const input=shared('test.bin',async path=>{
  assert.equal(path,'test.bin');
  if(++reads===1)throw Error('offline');
  return reads
});
const failed=input.load();
assert.equal(input.load(),failed);
await assert.rejects(failed,/offline/);
assert.deepEqual(await Promise.all([input.load(),input.load()]),[2,2]);
assert.equal(await input.load(),3);

const owned=register('test.bin',async()=>new ArrayBuffer(1));
const [left,right]=await Promise.all([owned.load(),owned.load()]);
assert.notEqual(left,right);
