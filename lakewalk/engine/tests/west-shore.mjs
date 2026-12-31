// Follow the actual survey west of the playable height field. Probe the
// land, not the water mesh or a distant hill behind a floating building.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {buildHorizon} from '../src/horizon.js';
import {classify,surfaceWGSL} from '../src/native-surface.js';
import {districtSeed,lakeSeed} from '../src/district-packets.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2),load('backdrop'));
const mesh=buildHorizon(w,{u:{},plants:{uniforms:{trees:{value:null}}}});
const west=w.bounds[0],g=mesh.geometry,{position,tile}=g.attributes;
const desc=classify(mesh.material,g,mesh);
assert.equal(desc.kind,5);
assert.equal(desc.extra[0],west);
assert(surfaceWGSL.includes('id>2||point.x>obj.extra.x'));
assert(g.index.count/3<45000&&position.count<65536);

const indices=[];
for(let i=0;i<g.index.count;i+=3){
  const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
  if(tile.getX(a)===1&&[a,b,c].every(k=>position.getX(k)<=west))indices.push(a,b,c)
}
const land=new T.BufferGeometry().setAttribute('position',position).setIndex(indices);
const bank=new T.Mesh(land,new T.MeshBasicMaterial({side:T.DoubleSide}));
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
let samples=0;
function at(x,z){
  ray.ray.origin.set(x,150,z);
  const hit=ray.intersectObject(bank)[0];
  assert(hit&&hit.point.y>0,'missing west bank at '+x+','+z);
  samples++;
  return hit.point.y
}
for(const id of [1039216368,38012334]){
  const b=w.buildings.find(o=>o[0]===id),p=b[6][0];
  const y=at(b.x,b.z);
  // The nominal first storey can be several metres above local grade.
  // Check the actual skirt geometry at the supporting land elevation.
  assert(Math.abs(y-w.altitude(b.x,b.z))<.5);
  const batch=new Batch();
  building(batch,b,w,1);
  const shell=new T.Mesh(batch.geometry(),bank.material);
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const x=(p[i]+p[j])*.5,z=(p[i+1]+p[j+1])*.5;
    const ground=at(x,z);
    const normal=new T.Vector3(p[j+1]-p[i+1],0,p[i]-p[j]).normalize();
    const eye=new T.Vector3(x,ground+.05,z).addScaledVector(normal,-.8);
    const contact=new T.Raycaster(eye,normal,0,1.6).intersectObject(shell);
    assert(contact.length,'missing foundation '+id+' edge '+i)
  }
}
const p=w.shore[0];
for(let i=0;i<p.length-2;i+=2){
  const [x,z,X,Z]=p.slice(i,i+4);
  if(x<-4050||X>=west||z<-1550||z>-960)continue;
  for(let a=Math.min(west-.01,x);a>X;a-=2.5){
    const bankZ=z+(Z-z)*(a-x)/(X-x);
    for(const depth of [2,8,20,48,74])at(a,bankZ+depth)
  }
}
assert(samples>850);
if(process.argv.includes('--v22')){
  const url=path=>new URL('../../'+path,import.meta.url);
  const files=JSON.parse(readFileSync(url('tools/console/active.json')));
  const [game,lab,worker]=files.map(f=>readFileSync(url('dist/assets/'+f),'utf8'));
  for(const bundle of [game,lab]){
    assert(bundle.includes('westBank(t,e,'));
    assert(bundle.includes('id>2||point.x>obj.extra.x'));
    assert(bundle.includes('s=r.bounds.value.x'))
  }
  let lake;
  const self={postMessage:m=>lake=m.lake};
  runInNewContext(worker,{self,console,performance,TextEncoder,TextDecoder,URL});
  self.onmessage({data:{seed:structuredClone(districtSeed(w))}});
  self.onmessage({data:{lake:structuredClone(lakeSeed(w,true))}});
  const pos=Object.fromEntries(lake.attributes).position;
  assert.equal(pos.length,position.array.length);
  assert.equal(lake.indices.index.length,g.index.count);
  for(const i of indices)for(let k=0;k<3;k++)assert.equal(pos[3*i+k],position.array[3*i+k])
}
console.log({samples,vertices:position.count,triangles:g.index.count/3})
