import assert from 'node:assert/strict';
import * as T from 'three';
import {wallDeltas,flattenToWall,buildingBand,facadeMorph} from '../src/building-morph.js';
import {objVert} from '../src/light.js';
import {apertureVertex} from '../src/building-glazing.js';
import {spawnSync} from 'node:child_process';
const m={pos:[1,2,3.15,1,2,3.08,1,2,3.6]};
flattenToWall(m,0,1,3,0,1,1.9);
const deltas=wallDeltas(m);
assert(Math.abs(deltas[2]/508+.15)<.001);
assert(Math.abs(deltas[1]/508+.10)<.001);
assert.equal(deltas[8],0);
const mat=new T.ShaderMaterial({vertexShader:apertureVertex(objVert)});
facadeMorph(mat);
assert(mat.vertexShader.includes('wallBlend*wallDelta'));
for(const [a,b,width] of [[0,1,12],[1,2,24],[2,1,24],[1,0,12]]){
  const band=buildingBand({x:0,z:0,lod:b,d:60},a,128);
  const direction=Math.sign(b-a);
  assert.equal(band.finer,-direction);
  assert.equal(band.advance(-60,40,0,0),0);
  for(let i=1;i<=12;i++)
    assert(Math.abs(band.advance(-60-direction*width*i/12,40,i*.05,.05)-i/12)<1e-6)
}
const check=spawnSync(process.execPath,['scripts/geometry-audit.mjs',
 '--id=153063316,175079855,107463295,56997837,153060482,102234786,880849781,38019748,870590630,345638666,655265219,345638681','--check-glass']);
assert.equal(check.status,0,check.stdout.toString()+check.stderr.toString());
console.log('Wall morph, both travel directions and 12 facade sites passed');
