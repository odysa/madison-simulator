// The wire is a separate, unlit transparency. Treating its quads as
// ordinary street material made the courts behind Allen Garden solid.
import assert from 'node:assert/strict';
import {Batch} from '../src/mesh.js';
import {fieldFixture,fieldWire} from '../src/lakeshore-fixtures.js';
import {drawNet} from '../src/rec-fixtures.js';
import {classify} from '../src/native-surface.js';

const world={altitude:()=>0};
const post={x:-1135,y:0,z:28,a:Math.PI/2};
const wire=new Batch(),frame=new Batch();
for(const finish of [undefined,'iron']){
  fieldFixture(frame,world,{...post,model:'rail',detail:{length:7,height:3.45,finish}},0,wire);
}
for(const tennis of [false,true]){
  drawNet(frame,world,{...post,detail:{tennis,r:tennis?6.4:5.09}},0,wire);
}
const mesh=fieldWire(wire),{geometry,material}=mesh;
const info=classify(material,geometry,mesh);
assert.equal(info.kind,30);
assert.equal(info.transparent,true);
assert.equal(material.depthWrite,false);
assert.equal(mesh.layers.isEnabled(1),false);
assert.deepEqual(new Set(geometry.attributes.tile.array),new Set([0,-1,10,25]));
assert.ok(geometry.attributes.uv.array.every(Number.isFinite));
const solid=frame.mesh({transparent:false});
assert.notEqual(classify(solid.material,solid.geometry,solid).kind,info.kind);
assert.ok(solid.layers.isEnabled(1));
console.log('Transparent field wire, pickets, volleyball and tennis nets passed');
