// CPU only. A zoomed camera can inspect a far actor up close.
import assert from 'node:assert/strict';
import * as T from 'three';
import {visitorMaterial} from '../src/life-visitor-material.js';

const source={id:'f09',joints:{REye:[-.031,1.58,.079],Pelvis:[0,.937,0],
  'R Finger2':[-.64,.98,.033]}};
const actor={style:13,counter:true,u:{}};
const shader=visitorMaterial(source,[],actor,new T.Matrix3(),{});
const scene=new T.Scene(),root=new T.Group(),mesh=new T.Mesh();
const camera=new T.PerspectiveCamera(65,1.833,.06,1000);
const target={samples:0},renderer={getRenderTarget:()=>target};
scene.add(root,camera);root.add(mesh);
root.position.set(35,3,-5);
mesh.position.set(-2,0,4);
camera.position.set(33,3,0);
const initial=shader.version;
function sample(distance,zoom,samples,far){
  camera.position.z=distance-1;
  camera.zoom=zoom;camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  target.samples=samples;
  shader.onBeforeRender(renderer,scene,camera,mesh.geometry,mesh);
  assert.equal(!!shader.defines.FAR_VISITOR,far);
  assert.equal(shader.uniforms.coverageOn.value,samples>1?1:0);
  assert(Number.isFinite(shader.uniforms.range.value));
  return shader.version-initial
}
assert.equal(sample(5,1,4,false),0);
assert.equal(sample(51,1,4,true),1);
assert.equal(sample(49,1,0,true),1);
assert.equal(sample(49,7,0,false),2);
assert.equal(sample(49,5,4,false),2);
shader.defines.INDOOR_VISITOR=1;
assert.equal(sample(16,1,0,true),3);
assert.equal(sample(7,1,0,false),4);
assert.equal(shader.defines.INDOOR_VISITOR,1);
assert.equal(shader.uniforms.apron.value,2);
assert.equal(shader.uniforms.coat.value.isMatrix3,true);
assert.equal(shader.uniforms.cuff,undefined);
const attrs={region:new T.Uint8BufferAttribute([0],1),
  mimic:new T.Uint8BufferAttribute([0,0,0,0],4,true)};
source.geometry={attributes:attrs};
const legacy=visitorMaterial(source,[],actor,new T.Matrix3(),{});
assert.equal(legacy.defines.LEGACY_VISITOR,1);
assert(legacy.uniforms.cuff.value.isVector2);
attrs.mimic.setZ(0,1);
const updated=visitorMaterial(source,[],actor,new T.Matrix3(),{});
assert.equal(updated.defines.LEGACY_VISITOR,undefined);
assert.equal(updated.uniforms.cuff,undefined);
console.log('Four detail changes. Preserved coverage, interior and palette settings. Both mask formats recognized.');
