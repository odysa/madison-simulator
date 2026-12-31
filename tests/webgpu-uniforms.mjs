// Real TSL update hooks. An equal value from another wrapper must never
// deduplicate an actor pose, and the next render must see replacement arrays.
import assert from 'node:assert/strict';
import {Vector4} from 'three/webgpu';
import {live,liveArray} from '../src/webgpu/campus-uniforms.js';

const weather={value:1},climate={value:1};
const scalar=live(weather);
assert.equal(scalar,live(weather));
assert.notEqual(scalar,live(climate));
weather.value=.41;
scalar.update({});
assert.equal(scalar.value,.41);
assert.equal(live(climate).value,1);
const at={value:[new Vector4(2,3,4,5),new Vector4(1,1,1,1)]};
const node=liveArray(at);
assert.equal(node,liveArray(at));
assert.notEqual(node,liveArray({value:at.value}));
assert.notEqual(node,liveArray(at,'ivec4'));
// Emulate the buffer created by UniformArrayNode.setup without a GPU.
node.value=new Float32Array(8);
node.update({});
assert.deepEqual(Array.from(node.value),[2,3,4,5,1,1,1,1]);
at.value=[new Vector4(6,7,8,9),new Vector4(4,3,2,1)];
node.update({});
assert.deepEqual(Array.from(node.value),[6,7,8,9,4,3,2,1]);
at.value[0].setScalar(4);
node.update({});
assert.deepEqual(Array.from(node.value),[4,4,4,4,4,3,2,1]);
console.log('TSL scalar, array ownership and live updates passed');
