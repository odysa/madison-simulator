// These are the ordinary game meshes. Only device uploads are recorded.
import assert from 'node:assert/strict';
import * as T from 'three';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {decodeVisitors} from '../src/visitor-library.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {Filament,FishingWake} from '../src/fishing-effects.js';
import {RodRig} from '../src/fishing-rod.js';
import {MeshCache} from '../src/native-mesh.js';
import {classify} from '../src/native-surface.js';
import {writeWaterfront,waterfrontPass} from '../src/native-waterfront.js';

const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const scene=new T.Scene(),light={u:{},visitors,sun:new T.Vector3(.65,.6,.46).normalize()};
const boat=new SailingBoat(scene,light,{remote:true,number:73});
const packet=o=>classify(o.material,o.geometry,o);
const sail=boat.root.getObjectByName('Mainsail and telltales');
assert.equal(packet(boat.seal).kind,44);
assert.equal(waterfrontPass({seal:'depth'},packet(boat.seal)),'depth');
assert.equal(packet(boat.wash).kind,45);
assert.equal(packet(boat.hull).kind,47);
assert.equal(packet(sail).kind,46);
const data=new Float32Array(128);
writeWaterfront(null,packet(sail).kind,sail.material.uniforms,data,64);
assert.deepEqual([...data.slice(88,90)],[7,3]);

globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
const cache=new MeshCache({
  createBuffer({size}){return {size,destroy(){}}},
  queue:{writeBuffer(buf,off,v){buf.upload=v.slice()}}
});
const g=new T.BufferGeometry();
g.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
g.setAttribute('joint',new T.Float32BufferAttribute([2],1));
const bird=new T.InstancedMesh(g,new T.MeshBasicMaterial(),1);
g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array([.5,-.25,0,.875]),4));
assert.equal(packet(bird).kind,40);
assert.deepEqual([...cache.instance(bird).upload.slice(16)],[.5,-.25,0,.875]);
g.attributes.motion.setW(0,.25);
g.attributes.motion.needsUpdate=true;
assert.equal(cache.instance(bird).upload[19],.25);

for(const [attribute,kind] of [['flow',41],['trail',42]]){
  const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({transparent:true}));
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  mesh.geometry.setAttribute(attribute,new T.Float32BufferAttribute([.5,1,-2,.25],4));
  assert.equal(packet(mesh).kind,kind);
  const bits=new Uint16Array(cache.mesh(mesh.geometry).vertex.upload.buffer);
  assert.deepEqual(Array.from(bits.slice(18),T.DataUtils.fromHalfFloat),[.5,1,-2,.25])
}

// Each monofilament segment starts as a pair of identical vertices.
// Both tangents and side signs are required to reconstruct its width.
const tip=new T.Vector3(.15,.1,-1);
const rod={rings:[new T.Vector3(0,0,-.6),tip],tip,lureEye:new T.Vector3(.3,-.4,-4),eye:new T.Matrix4()};
const filament=new Filament(scene,rod);
filament.update({tension:.45,clock:1.2},1920,1080,false);
const line=filament.mesh;
assert.equal(packet(line).kind,48);
const packed=cache.mesh(line.geometry).vertex.upload;
const halves=new Uint16Array(packed.buffer);
const vertex=i=>{
  const j=i*11;
  const tx=packed[j+3],ty=packed[j+4];
  const sign=T.DataUtils.fromHalfFloat(halves[2*j+13]);
  assert.equal(sign,i%2?1:-1);
  const length=Math.hypot(tx,ty);
  assert(length>.00001);
  return [packed[j]*1080/-packed[j+2]-ty/length*sign,packed[j+1]*1080/-packed[j+2]+tx/length*sign]
};
const index=line.geometry.index.array;
for(let i=0;i<index.length;i+=3){
  const [x,y]=vertex(index[i]),[a,b]=vertex(index[i+1]),[c,d]=vertex(index[i+2]);
  assert(Math.abs((a-x)*(d-y)-(b-y)*(c-x))>.01,'collapsed line triangle')
}
const first=packed.slice(-11);
rod.lureEye.x++;cache.begin();
filament.update({tension:.45,clock:1.2},1920,1080,false);
assert.notDeepEqual(cache.mesh(line.geometry).vertex.upload.slice(-11),first);
// Tackle pose data must never overwrite a previous actor or splash.
const recorder={skin:new Float32Array(18*16).fill(-1),bones:2};
const splashes=new FishingWake(scene,light);
splashes.mark(20,-3,9,.5);
writeWaterfront(recorder,packet(splashes.mesh).kind,splashes.u,data,0);
assert.equal(data[29],2);
assert.equal(recorder.bones,5);
const rig=new RodRig(scene,light,new T.Texture());
assert.equal(packet(rig.rod).kind,50);
rig.bail.makeTranslation(4,5,6);
rig.hands[1].set(20,30,40);
writeWaterfront(recorder,50,rig.paint.uniforms,data,64);
assert.equal(data[93],5);
assert.equal(recorder.bones,18);
const skin=recorder.skin;
assert(skin.slice(0,32).every(x=>x===-1));
assert.deepEqual([...skin.slice(32,36)],[20,-3,9,.5]);
assert.deepEqual([...skin.slice(16*16+12,17*16)],[4,5,6,1]);
assert.deepEqual([...skin.slice(-4,-1)],[20,30,40]);
cache.destroy();
boat.dispose();
console.log('Native shore data, visiting sail, seal, wake coordinates, bird motion, monofilament and tackle passed.');
