// Reflection camera, clip plane and attachment lifetime without a GPU.
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {water} from '../src/pond-site.js';
import {gardenMirror} from '../src/native-pond.js';

globalThis.GPUTextureUsage={RENDER_ATTACHMENT:1,TEXTURE_BINDING:2};
let allocated=0,freed=0,drawn=0;
const pool=gardenMirror({createTexture({size:[width]}){
  allocated++;
  return {width,createView(){return {width}},destroy(){freed++}}
}});
const cam=new PerspectiveCamera(64,16/9,.065,11200),scene=new Scene();
const game={q:2,weather:{}};
const renderer={
  matrices:new WeakMap(),
  view(mirror,mode){
    assert.equal(mode,3);
    assert.ok(Math.abs(mirror.position.y+cam.position.y-2*water)<1e-5);
    for(const point of [[-1106,water,31],[-1111,water,29]]){
      const a=new Vector3(...point).project(cam),b=new Vector3(...point).project(mirror);
      assert.ok(Math.abs(a.x+b.x)<1e-5&&Math.abs(a.y-b.y)<1e-5);
    }
    assert.ok(new Vector3(-1107,water-1,30).project(mirror).z< -1);
    assert.ok(new Vector3(-1107,water+1,30).project(mirror).z> -1)
  },
  encoder:{beginRenderPass(){return {end(){}}}},
  draw(){assert.equal(pool.view,null);drawn++}
};
function visit(x,y,z){
  cam.position.set(x,y,z);cam.lookAt(-1109,water,29);cam.updateMatrixWorld(true);
  pool.update(renderer,game,scene,cam)
}
visit(572,9,240);visit(-1101,water-.1,30);
assert.equal(allocated,0);
visit(-1100,8,30);visit(-1101,8,31);
assert.equal(pool.view.width,640);
assert.equal(allocated,2);
visit(-225,17,190);assert.equal(pool.view,null);
game.q=1;visit(-1100,8,33);
assert.equal(pool.view.width,384);
assert.equal(drawn,3);
pool.destroy();assert.equal(freed,4)
