import {strict as assert} from 'node:assert';
import * as T from 'three';
import {DistrictView} from '../src/district-view.js';

const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,300),view=new DistrictView();
const wall=(x,z)=>{
  const g=new T.BoxGeometry(1,36,3);g.translate(x,0,z);g.computeBoundingSphere();
  const part=new T.Mesh(g);scene.add(part);return part
};
const visible=wall(0,-8),hidden=wall(8,-8),old=wall(0,-15),outside=wall(45,-9);
old.visible=false;
const stream={active:new Map([['b0_0',{node:visible}],['b0_1',{node:hidden}],['b0_2',{node:old}],['t0_0',{node:outside}]])};
const draw=()=>view.draw({render(){
  assert(visible.visible&&!hidden.visible&&!old.visible&&outside.visible);
  assert(view.frustum.intersectsSphere(hidden.geometry.boundingSphere));
  throw Error('abort')
}},scene,cam,stream);
assert.throws(draw,/abort/);
assert(visible.visible&&hidden.visible&&!old.visible&&outside.visible);
cam.lookAt(8,0,-8);cam.updateMatrixWorld();
view.draw({render(){assert(hidden.visible)}},scene,cam,stream);
console.log('Tight wall bounds, rotation and pass cleanup checked.');
