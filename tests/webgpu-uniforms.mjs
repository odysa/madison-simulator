// Real TSL update hooks. An equal value from another wrapper must never
// deduplicate an actor pose, and the next render must see replacement arrays.
import assert from 'node:assert/strict';
import {Matrix4,Vector3,Vector4} from 'three/webgpu';
import {sharedUniformGroup} from 'three/tsl';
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
// An unchanged slot is still checked for in-place edits every render.
function changed(node,expected){
  const group=node.getGroup();
  const version=group.version;
  node.update({});
  assert.equal(group.version-version,expected?1:0)
}
changed(node,false);
at.value[1].w=.1;
changed(node,true);
changed(node,false); // .1 isn't exactly representable as f32
at.value[1].w+=1e-14;
changed(node,false);
at.value=at.value.map(v=>v.clone());
changed(node,false);
const bones={value:[new Matrix4(),new Matrix4()]};
const pose=liveArray(bones,'mat4');
assert.notEqual(pose.getGroup(),liveArray({value:bones.value},'mat4').getGroup());
pose.value=new Float32Array(32);
changed(pose,true);
changed(pose,false);
bones.value[1].elements[15]=.87;
changed(pose,true);
assert.equal(pose.value[31],Math.fround(.87));
bones.value=bones.value.map(b=>b.clone());
changed(pose,false);
bones.value[0].makeTranslation(.13,.2,.8);
changed(pose,true);
assert.equal(pose.value[12],Math.fround(.13));
// A new shader setup repacks data before the callback. Other render
// targets must still be notified, even if the new CPU buffer is current.
pose.value=pose.value.slice();
changed(pose,true);
changed(pose,false);
const lamp=sharedUniformGroup('campusHeadlights');
const to={value:[new Vector3(.1,.5,.7)]},direction=liveArray(to,'vec3',lamp);
const origin=liveArray(at,'vec4',lamp);
assert.equal(direction.getGroup(),origin.getGroup());
direction.value=new Float32Array(4);
origin.value=new Float32Array(8);
changed(direction,true);
changed(origin,true);
changed(direction,false);
to.value[0].negate();
changed(direction,true);
assert.equal(direction.value[2],Math.fround(-.7));
assert.equal(direction.value[3],0);
assert.equal(direction.getGroup().version,origin.getGroup().version);
console.log('TSL scalar, array ownership, grouped versions and live updates passed');
