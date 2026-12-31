import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {forest} from '../src/webgpu/forest.js';
import {identity} from '../src/foliage.js';
import {distantStand} from '../src/treeline.js';

const load=id=>gunzipSync(readFileSync('public/world/'+id+'.gz'));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
w.setPiers(true);
const trees=w.trees.filter(([x,z])=>Math.hypot(x-41,z-30)<=500);
const group=await forest(w,{width:1,height:1});
assert.equal(group.userData.treeCount,trees.length);
assert.equal(group.children.length,1);
const {geometry:g,material:m}=group.children[0];
const expected=distantStand(trees,w,{},identity).children[0].geometry;
assert.equal(g.index.count,trees.length*6);
assert.deepEqual(g.index.array,expected.index.array);
for(const [a,b] of [['position','position'],['profile','normal'],['tint','tint']])
  assert.deepEqual(g.attributes[a].array,expected.attributes[b].array);
assert.deepEqual(g.attributes.uv.array,new Float32Array(expected.attributes.uv.array));
assert(m.isNodeMaterial&&m.positionNode&&m.colorNode&&m.opacityNode&&m.alphaTest>0);
console.log('Terrace TSL billboard geometry matches',trees.length,'surveyed trees');
