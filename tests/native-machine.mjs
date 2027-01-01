import * as T from 'three';
import assert from 'node:assert/strict';
import {each} from './motorcycles.mjs';
import {Motorcycles} from '../src/motorcycle.js';
import {MotorcycleShadow} from '../src/motorcycle-shadow.js';
import {classify} from '../src/native-surface.js';
import {writeMachine} from '../src/native-machine.js';

const scene=new T.Scene(),light={sun:new T.Vector3(.654,.602,.458),u:{}};
const row=new Float32Array(64);
await each((bike,model)=>{
  const r={bones:0,skin:new Float32Array(256)};
  const shop=new Motorcycles(light,bike,model),machine=shop.create(2);
  machine.pose(2.3,{steer:.25,dive:.04,stop:.8});
  for(const o of [machine.solid,machine.glass]){
    if(!o.visible)continue;
    const m=o.material;
    assert.equal(classify(m,o.geometry,o).kind,62);
    assert(writeMachine(r,row,0,o,m));
    assert(Math.abs(row[39]-.8)<1e-6);
    assert(o.geometry.attributes.joint);
    assert(m.uniforms.moves.value.every(mat=>mat.elements.every(Number.isFinite)));
  }
  const shadow=new MotorcycleShadow(scene,light,bike);
  shadow.place({floor:()=>0},{x:2,z:3,dx:0,dz:1,grade:.1,resting:1,lean:.05});
  const o=shadow.mesh;
  assert.equal(classify(o.material,o.geometry,o).kind,63);
  assert(writeMachine(r,row,0,o,o.material));
  assert.equal(row[36],bike.shadow.length);
  assert.equal(row[34],1);
  assert.equal(r.bones,1+Math.ceil(bike.shadow.length/2));
  assert(r.skin.every(Number.isFinite)&&row.every(Number.isFinite));
  shadow.dispose();machine.dispose();shop.dispose()
});
