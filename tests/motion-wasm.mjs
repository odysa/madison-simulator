import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {motionRows,refitPeople,rigidModel} from '../src/ray-people.js';
import {textureWidth} from '../src/ray-bvh.js';

import {pavement} from '../src/walk-bridge.js';
import {motionRefitter,motionKernel} from '../src/motion-kernel.js';
import {coachGeometry} from '../src/bus-coach.js';
import {plainBody} from '../src/bus-paint.js';

const b=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const cast=decodeVisitors(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
const actors=[...cast.values()].map((asset,i)=>{
  const mesh=new T.Object3D();
  mesh.position.set(-709+2*i,4.2,-83.2);
  mesh.rotation.y=i*.454;
  return {mesh,visitor:{asset,pose:Array.from({length:15},()=>new T.Matrix4())}}
});
assert(await pavement().ready);
const kernel=motionRefitter();
const geo=coachGeometry('long',false);
const extras=[0,1].map(i=>{
  const {position,color,ids}=plainBody(geo,'long',i>0);
  return {matrix:new T.Matrix4().makeTranslation(i,2,-45),model:rigidModel(position,color,ids)}
});
function makeAtlas(){
  const height=3+motionRows(7);
  const data=new Float32Array(textureWidth*height*4).fill(7);
  const texture=new T.DataTexture(data,textureWidth,height,T.RGBAFormat,T.FloatType);
  const range=new T.Vector2();
  return {data,range,update:(people,extra,fn)=>refitPeople(texture,range,3*textureWidth,people,5,extra,null,fn)}
}
const js=makeAtlas(),rust=makeAtlas();
let calls=0;
function checked(...args){
  assert.equal(kernel(...args),true);
  calls++;
  return true
}
function check(people,pieces,fn=checked){
  assert.deepEqual(js.update(people,pieces,null),rust.update(people,pieces,fn));
  assert.deepEqual(js.range,rust.range);
  assert(Buffer.from(js.data.buffer).equals(Buffer.from(rust.data.buffer)));
}
for(let i=0;i<actors.length;i++){
  actors[i].visitor.pose[3].makeRotationX(i*.3);
  actors[i].visitor.shader={uniforms:{coat:{value:new T.Vector3(.9,.8,.5)}}};
  extras[0].matrix.makeRotationY(.45*i);
  check(actors.slice(i,i+5),extras)
}
assert(calls>actors.length*2);
check([],extras,motionKernel({}));
check(actors.slice(0,5),extras,motionKernel({}));
console.log('Byte-identical motion refits:',calls);
if(process.argv.includes('--bench')){
  for(const [n,pieces] of [[0,extras],[2,[]],[5,[]],[5,extras]]){
    const people=actors.slice(0,n);
    const times=[[],[]];
    const stats=js.update(people,pieces,null);
    function run(k,i){
      const atlas=k?rust:js,fn=k?kernel:null;
      const start=performance.now();
      for(let j=0;j<8;j++){
        if(n)people[0].mesh.rotation.y=.02*j;
        extras[0].matrix.makeRotationY(.01*j);
        atlas.update(people,pieces,fn)
      }
      if(i>=0)times[k].push((performance.now()-start)/8)
    }
    for(let i=-10;i<40;i++){
      run(i&1,i);run(1-(i&1),i);
      assert(Buffer.from(js.data.buffer).equals(Buffer.from(rust.data.buffer)))
    }
    console.log(n,pieces.length,stats.faces,times.map(a=>{
      a.sort((x,y)=>x-y);
      return {p50:a[19],p95:a[37]}
    }))
  }
}
