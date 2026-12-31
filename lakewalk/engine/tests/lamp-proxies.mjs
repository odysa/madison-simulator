import assert from 'node:assert/strict';
import * as T from 'three';
import {lampCenter,lampWeight,poolUniforms,updateLampProxies} from '../src/lamp-proxies.js';

const one={kind:'street_lamp',x:0,y:0,z:0,a:0};
const arm=lampCenter({...one,kind:'mall-light',a:Math.PI/2});
assert(Math.abs(arm.x+1.1)<1.e-6&&arm.y===4.32&&arm.spot);
const u={...poolUniforms(),twilight:{value:1},haze:{value:.0006}};
const game={camera:new T.PerspectiveCamera(),scene:new T.Scene(),light:{u},
  life:{street:{tiles:{near:()=>[one]}}}};
function test(d,boundary){
  game.camera.position.x=d;
  const w=lampWeight(d,boundary);
  updateLampProxies(game,new Map([[one,w]]));
  const {mesh}=game.lampProxies;
  assert.equal(game.scene.children.length,1);
  assert.equal(mesh.geometry.instanceCount,1);
  assert(mesh.material.depthTest&&!mesh.material.depthWrite);
  const gpu=mesh.geometry.attributes.emitter.getX(0);
  assert(Math.abs(w-gpu)<.004);
  const {image}=u.lampPools.value;
  const origin=u.poolOrigin.value;
  const center=image.data[(-origin.y*image.width-origin.x)/2];
  return {w,center}
}
const expected=test(80,65).center;
assert(expected>120&&expected<180);
for(const boundary of [65,23]){
  let previous=1;
  for(let i=0;i<=160;i++){
    const {w,center}=test(boundary-15+i*.1,boundary);
    assert(w<=previous&&previous-w<.011);
    assert(Math.abs(w+center/expected-1)<.013,'Missing or duplicated flux');
    previous=w
  }
}
const version=u.lampPools.value.version;
test(24,23);
assert.equal(u.lampPools.value.version,version);
u.twilight.value=0;updateLampProxies(game);
assert.equal(game.lampProxies.mesh.visible,false);
console.log('Proxy boundary, snapped pool field, complementary brightness and daylight passed');
