// Protect surface identity and joint mapping across the road mesh transition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../../src/geo.js';
import {Roadside} from '../../src/roadside.js';
import {finish} from '../../src/roadside-material.js';
import {classify} from '../../src/native-surface.js';
const pack=name=>gunzipSync(readFileSync(new URL('../../public/world/'+name+'.gz',import.meta.url)));
const heights=pack('height');
const world=new Campus(JSON.parse(pack('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const street=new Roadside(new T.Scene(),world,{
  solid:new T.ShaderMaterial(),u:{sun:{value:new T.Vector3(.71,.602,.367).normalize()}}
});
assert.equal(finish.threshold,-12);
function sample(z){
  do street.update(-224,z,2); while(street.jobs.length);
  const rows=[],levels=new Set();
  for(const {mesh,fine} of street.active.values()){
    if(!mesh)continue;
    const {position:p,normal,uv,tile}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      if(tile.getX(i)!==finish.threshold)continue;
      const x=p.getX(i),y=p.getY(i),v=p.getZ(i);
      if(x< -232.4||x> -218.7||v<100.8||v>106.8)continue;
      assert.equal(classify(mesh.material,mesh.geometry,mesh).kind,19);
      assert.equal(normal.getY(i),1);
      assert.ok(Math.abs(y-world.altitude(x,v)-.011)<.0001);
      assert.ok(Math.abs(uv.getX(i)-x/1.94)<.0001);
      assert.ok(Math.abs(uv.getY(i)-v/1.94)<.0001);
      rows.push([x,y,v,uv.getX(i),uv.getY(i)]);
      levels.add(fine);
    }
  }
  assert.ok(rows.some(([x])=>x< -224)&&rows.some(([x])=>x> -224));
  return {rows:rows.sort(),levels};
}
const near=sample(108),far=sample(177),returned=sample(108);
assert.deepEqual([...near.levels],[true]);
assert.deepEqual([...far.levels],[false]);
assert.deepEqual(far.rows,near.rows);
assert.deepEqual(returned,near);
console.log('Matched crossing vertices',near.rows.length);
