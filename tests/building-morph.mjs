import assert from 'node:assert/strict';
import * as T from 'three';
import {wallDeltas,flattenToWall,buildingBand,facadeMorph} from '../src/building-morph.js';
import {letterVertex} from '../src/landmark-letters.js';
import {objVert} from '../src/light.js';
import {apertureVertex} from '../src/building-glazing.js';

const m={pos:[1,2,3.15,1,2,3.08,1,2,3.6]};
flattenToWall(m,0,1,3,0,1,1.9);
const deltas=wallDeltas(m);
assert(Math.abs(deltas[2]/508+.15)<.001);
assert(Math.abs(deltas[1]/508+.10)<.001);
assert.equal(deltas[8],0);
for(const vertex of [objVert,letterVertex(objVert)]){
  const mat=new T.ShaderMaterial({vertexShader:apertureVertex(vertex)});
  facadeMorph(mat);
  assert(mat.vertexShader.includes('wallBlend*wallDelta'));
  assert(mat.vertexShader.endsWith(vertex.slice(vertex.indexOf('gl_Position='))));
}
for(const [a,b,width] of [[0,1,12],[1,2,24],[2,1,24],[1,0,12]]){
  const band=buildingBand({x:0,z:0,lod:b,d:60},a,128);
  const direction=Math.sign(b-a);
  assert.equal(band.finer,-direction);
  assert.equal(band.advance(-60,40,0,0),0);
  for(let i=1;i<=12;i++)
    assert(Math.abs(band.advance(-60-direction*width*i/12,40,i*.05,.05)-i/12)<1e-6)
}
console.log('Wall morph and both travel directions passed');
