import assert from 'node:assert/strict';
import {InstancedBufferGeometry,InstancedInterleavedBuffer,InterleavedBufferAttribute} from 'three';
import {patchView} from '../src/ground-view.js';
import {uploadDetailInstances} from '../src/native-details.js';
import {recoveryURL} from '../src/native-renderer.js';
import {invitation,invitedPiers} from '../src/room-meet.js';

const data=new InstancedInterleavedBuffer(new Float32Array(48),16);
data.array[0]=1;data.array[16]=2;data.array[32]=3;
const geometry=new InstancedBufferGeometry();
geometry.setAttribute('leafOrigin',new InterleavedBufferAttribute(data,3,0));
geometry.instanceCount=3;
const patch=patchView({children:[{geometry}]},1,1);
const entry={buffer:new Float32Array(48),version:-1};
const writes=[];
const queue={writeBuffer(dst,offset,src,start,count){
  writes.push([offset,count]);
  dst.set(src.subarray(start,start+count),offset/src.BYTES_PER_ELEMENT)
}};
function draw(sees,expected){
  patch.apply(sees?{sees}:null);
  uploadDetailInstances(queue,entry,data,geometry.instanceCount);
  assert.equal(geometry.instanceCount,expected.length);
  assert.deepEqual(expected.map((_,i)=>entry.buffer[i*16]),expected)
}
draw(x=>x===1,[1]);
draw(null,[1,2,3]);
draw(x=>x<=2,[1,2]);
draw(null,[1,2,3]);
assert.deepEqual(writes,[[0,16],[64,32]]);
draw(x=>x===3,[3]);
draw(null,[1,2,3]);

const code='ABCDEFGHJKLMNPQR';
const base='https://example.org/?renderer=webgpu&quality=high';
const recover=room=>recoveryURL(base,{friends:{room},world:{summerPiers:false}});
const url=recover({code});
assert.equal(invitation(url.hash),code);
assert.equal(invitedPiers(url),false);
assert.equal(url.search.includes(code),false);
assert.equal(url.searchParams.get('renderer'),'webgl2');
assert.equal(url.searchParams.get('quality'),'high');
for(const room of [null,{code,closed:true},{code,public:true},{code:'invalid'}]){
  assert.equal(recover(room).hash,'')
}
console.log('Leaf prefix reuse and private-room fallback invitations passed.');
