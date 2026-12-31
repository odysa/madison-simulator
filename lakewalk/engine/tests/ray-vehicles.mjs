import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Lake} from '../src/lake.js';
import {Traffic} from '../src/life-traffic.js';
import {VehicleField} from '../src/ray-vehicles.js';
import {refitPeople,motionRows} from '../src/ray-people.js';

const load=x=>gunzipSync(readFileSync('public/world/'+x+'.gz'));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.62,.64,.47)};
const lake=new Lake(scene,w,light),traffic=new Traffic(scene,w,light,{uniforms:{}});
const c=new T.PerspectiveCamera(66,1.78,.065,11200);
const nearSails={value:[new T.Vector4(),new T.Vector4()]};
const game={camera:c,lake,life:{traffic},weather:{waterUniforms:{nearSails}}};
const field=new VehicleField(),rows=motionRows(2),width=1024;
const data=new Float32Array(width*(rows+1)*4),range=new T.Vector2();
const map=new T.DataTexture(data,width,rows+1,T.RGBAFormat,T.FloatType);
function check(){
  const parts=field.update(game,2);
  const stats=refitPeople(map,range,width,[],0,parts);
  assert(stats.rigid>=1&&stats.rigid<=2);
  assert(stats.rows<=rows&&stats.faces>450);
  assert(!data.some(x=>!isFinite(x)));
  const boxes=[];
  let root=range.x;
  for(const p of parts){
    const k=4*root;
    const box=new T.Box3(new T.Vector3().fromArray(data,k),new T.Vector3().fromArray(data,k+4));
    assert(box.containsPoint(new T.Vector3().fromArray(p.model.output,p.model.faces[4])));
    root=data[k+3];boxes.push(box);
  }
  assert.equal(root,range.y);
  return boxes
}
for(const boat of lake.fleet){
  c.position.set(boat.x,.86,boat.z);
  lake.update(12,c);
  c.position.copy(boat.boat.position);c.position.y=.86;
  const bounds=check()[0],center=new T.Vector3().setFromMatrixPosition(boat.boat.matrixWorld);
  const span=bounds.getSize(new T.Vector3());
  assert(span.y>3.4&&Math.hypot(span.x,span.z)>boat.L*.846);
  assert(bounds.distanceToPoint(center)<.83);
  assert.equal(nearSails.value[0].w,1)
}
traffic.begin(12);
traffic.group.visible=true;
const kinds=new Set();
for(const v of traffic.flow.units){
  if(Math.min(v.s,v.lane.length-v.s)<5)continue;
  c.position.set(v.x,w.altitude(v.x,v.z)+1.68,v.z);
  assert(!v.mesh,'offscreen test depends on a visible vehicle');
  const box=check()[0],mid=box.getCenter(new T.Vector3());
  assert.equal(nearSails.value[0].w,0);
  assert(Math.hypot(mid.x-v.x,mid.z-v.z)<1.2);
  const key=v.bus?'bus':'car';
  kinds.add(key);
  assert(box.getSize(new T.Vector3()).y>(v.bus?2.5:1));
}
assert.deepEqual([...kinds].sort(),['bus','car']);
assert.deepEqual(field.update(game,0),[]);
console.log(lake.fleet.length,'sailboats with world transforms, bus and car outside the field of view pass.')
