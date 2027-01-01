// GPUQueue snapshots an upload immediately. Check every lane of the shared
// 80-byte record, including zeroes and partial/cutaway views of the buffer.
import * as T from 'three';
import assert from 'node:assert/strict';
import {packInstances} from '../src/native-mesh.js';
import {packLawn} from '../src/native-lawn.js';
import {random} from '../src/geo.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

assert(await pavement().ready);
const api=nativeKernels(),rng=random(4277);
let calls=0;
const wasm={...api,instance_pack(...args){calls++;return api.instance_pack(...args)}};
const broken={...api,instance_pack(){throw Error('pack')}};
const eye=new T.Vector3(1,2,3),camera=new T.PerspectiveCamera(72,1.5,.1,100);
const f=new T.Frustum();
const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
const groups=[3,63,64,81,144,196,1024,8193,14870];
for(const n of groups){
  const g=new T.BoxGeometry(.47,.81,.65);
  g.userData.radius=.379;
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial(),n+3);
  m.count=n;
  for(let i=0;i<n;i++){
    const matrix=new T.Matrix4().makeRotationY(rng()*6.28);
    matrix.elements[1]=(rng()-.5)*1.3;
    matrix.elements[5]=.4+1.7*rng();
    matrix.elements[9]=(rng()-.5)*1.3;
    matrix.setPosition((rng()-.5)*26,(rng()-.5)*9,(rng()-.5)*26);
    m.setMatrixAt(i,matrix)
  }
  function verify(eligible){
    const js=packInstances(m,null),test=packInstances(m,wasm);
    assert.equal(test.buffer===api.memory.buffer,eligible&&n>=64);
    assert(bytes(js).equals(bytes(test)));
    assert(bytes(js).equals(bytes(packInstances(m,broken))))
  }
  verify(true);
  if(n===196)api.memory.grow(1);
  for(let i=0;i<n;i++)m.setColorAt(i,new T.Color(rng(),rng(),rng()));
  verify(true);
  g.setAttribute('motion',new T.InstancedBufferAttribute(Float32Array.from({length:4*n},()=>rng()),4));
  verify(true);
  g.deleteAttribute('motion');
  const a=new Float32Array(20*(n+2)).fill(-2),b=a.slice();
  for(const name of ['Lawn','Border grass'])for(const q of [0,1,2]){
    m.name=name;
    camera.position.copy(eye);camera.rotation.y=rng()*6.28;camera.updateMatrixWorld();
    f.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const ref=packLawn(m,eye,q,f.planes,a,20,null);
    assert.equal(packLawn(m,eye,q,f.planes,b,20,wasm),ref);
    assert(bytes(a).equals(bytes(b)),name+'/'+n+'/'+q);
    b.fill(-2);
    assert.equal(packLawn(m,eye,q,f.planes,b,20),ref);
    assert(bytes(a).equals(bytes(b)),name+' automatic');
    b.fill(-2);a.fill(-2)
  }
  m.instanceColor=new T.InstancedBufferAttribute(Uint8Array.from({length:n*3},()=>rng()*256),3,true);
  verify(false);
  g.dispose();m.material.dispose();m.dispose()
}
assert.equal(calls,groups.filter(n=>n>=64).length*9);
console.log({calls,groups});
