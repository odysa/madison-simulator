// Exercise the real per-patch path, including mirrored-only origins,
// unchanged slots, multi-frame upload unions and fallbacks after growth.
import assert from 'node:assert/strict';
import * as T from 'three';
import {GroundView,patchView} from '../src/ground-view.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {random} from '../src/geo.js';

await pavement().ready;
const wasm=nativeKernels(),r=random(41191);
let batches=0,frames=0,traps=0;
const tracked={...wasm,ground_select(...args){batches++;return wasm.ground_select(...args)}};
const broken={...wasm,ground_select(){traps++;throw Error('ground trap')}};
for(const q of [0,1,2])for(const kind of [1,2,3]){
  const grass=kind===2,n=grass?196:1567,offset=grass?12:0;
  const source=new Float32Array(n*16),tint=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    source.set([16*r()-8,r()*4,16*r()-8],i*16+offset);
    tint[3*i]=source[16*i+7]=i
  }
  const build=()=>{
    const Layout=grass?T.InstancedBufferAttribute:T.InstancedInterleavedBuffer;
    const data=new Layout(source.slice(),16);
    const color=new T.InstancedBufferAttribute(tint.slice(),3);
    const g={instanceCount:n,attributes:{leafOrigin:{data}}};
    const mesh={count:n,instanceMatrix:data,instanceColor:color,children:[{geometry:g}]};
    const patch=patchView(mesh,kind,q),cells=new Map([[0,{userData:{patch}}]]);
    return {patch,view:new GroundView(),cells,size:()=>grass?mesh.count:g.instanceCount,
      buffers:grass?[data,color]:[data]}
  };
  const a=build(),b=build(),cam=new T.PerspectiveCamera();
  for(let i=0;i<76;i++){
    cam.position.set(i?20*r()-10:0,i?r()*10-3:1,i?20*r()-10:3);
    cam.rotation.set(i?r()*2-1:0,i?6.28*r():0,r()-.5,'YXZ');
    cam.fov=12+r()*97;cam.aspect=.4+r()*2;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    if(i===5)wasm.memory.grow(1);
    a.view.render(a.cells,cam,!!(i&1),null);
    b.view.render(b.cells,cam,!!(i&1),!q&&!i?broken:tracked);
    if(i%17===16)for(const {patch,view} of [a,b]){patch.apply(null);view.changed=true}
    assert.equal(a.size(),b.size());
    for(let j=0;j<a.buffers.length;j++){
      const u=a.buffers[j],v=b.buffers[j];
      assert.deepEqual(u.array,v.array);
      assert.deepEqual(u.updateRanges,v.updateRanges);
      assert.equal(u.version,v.version);
      if(i%3===0){u.clearUpdateRanges();v.clearUpdateRanges()}
    }
    frames++
  }
}
assert.equal(traps,1);
assert(batches>300);
console.log({batches,frames,traps})
