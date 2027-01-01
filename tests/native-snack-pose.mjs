// Check transitions between servings without a GPU. In particular the
// packed gate can exceed 2048 even though ingredient IDs must stay exact.
import assert from 'node:assert/strict';
import * as T from 'three';
import {snackFor} from '../src/snack-menu.js';
import {serving} from '../src/snack-model.js';
import {SnackRig} from '../src/snack-rig.js';
import {SnackEffect} from '../src/snack-effect.js';
import {MeshCache} from '../src/native-mesh.js';
import {classify} from '../src/native-surface.js';
import {writeSnack} from '../src/native-snack.js';

globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
const cache=new MeshCache({
  createBuffer:({size})=>({size,destroy(){}}),
  queue:{writeBuffer(buffer,offset,data){buffer.data=data.slice()}}
});
const rig=new SnackRig(),effect=new SnackEffect();
const camera=new T.PerspectiveCamera(60,16/9,.05,100.);
const data=new Float32Array(64),renderer={bones:1,skin:new Float32Array(16*13)};
const holdPoints=[new T.Vector4(.1,.2,.3,.4),new T.Vector4()];
let crumbs=0,gated=0;
for(const key of ['brat-stand/brat','ians/mac','canes/box','stiftskeller/tap']){
  const info=snackFor(key),order=serving(info),{opaque}=order;
  rig.select(info,order.spec,info.portions);
  const packed=cache.mesh(opaque).vertex.data;
  const words=new Uint16Array(packed.buffer);
  for(let i=0;i<opaque.attributes.tile.count;i++){
    const k=i*22+10,original=opaque.attributes.tile.getX(i);
    assert.equal(T.DataUtils.fromHalfFloat(words[k+7])+512*T.DataUtils.fromHalfFloat(words[k+11]),original);
    if(original>2048)gated++
  }
  rig.taste(false,false);
  for(let i=0;i<15;i++){
    rig.tick(rig.duration/16,false);rig.pose(camera,null);
    const values={pantry:{},poses:rig.poses,joints:rig.arms.joints,eyePose:camera.matrixWorld,lamp:new T.Vector3(0,1,0),
      snackVP:new T.Matrix4(),notch:rig.cut,liquid:new T.Vector4(),fridge:new T.Vector4(),wave:rig.tilt,floating:rig.floating,
      portions:rig.portions,drained:rig.level,loaded:+rig.loaded,dressed:1,served:rig.life,inside:0,late:0,variant:0,cuisine:0,
      meter:1,shadeStep:1/256,shadePitch:.002,holdPoints};
    const m={uniforms:Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}]))};
    assert.equal(classify(m,opaque,{}).kind,64);
    renderer.bones=1;
    assert(writeSnack(renderer,data,0,m));
    assert.equal(data[32],rig.portions);assert.equal(data[34],+rig.loaded);
    assert(Math.abs(data[33]-rig.level)<.00001);
    assert.deepEqual(renderer.skin.slice(16,32),Float32Array.from(rig.poses[0].elements));
    assert.deepEqual(renderer.skin.slice(192,196),Float32Array.from(rig.cut.toArray()));
    assert(!writeSnack(renderer,data,0,m),'overflow must skip a draw without overrunning the palette');
    effect.update(rig,false,false);
    if(effect.mesh.visible&&rig.crumb>0){
      assert.equal(classify(effect.mesh.material,effect.mesh.geometry,effect.mesh).kind,65);
      assert(writeSnack(renderer,data,0,effect.mesh.material));
      assert.equal(data[35],0);assert(Math.abs(data[37]-rig.crumb)<.00001);crumbs++
    }
  }
  order.dispose()
}
assert(crumbs>0&&gated>0);
effect.dispose();
console.log({crumbs,gated})
